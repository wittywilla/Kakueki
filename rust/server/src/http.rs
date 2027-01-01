//! Puts a server on a local port.
use crate::{AnyError, Body, Request, Server, log};
use axum::{serve::{Listener, ListenerExt}, Router, body::{Body as Out, to_bytes}, extract::{ConnectInfo, State}, http::{Request as In, Response, header}};
use std::{io::ErrorKind, net::SocketAddr, sync::{Arc, Weak}, time::Duration};
use tokio::{net::{TcpListener, TcpStream}, sync::Notify};
use tokio_util::io::ReaderStream;

const MOST: usize = 3_000_000;
#[derive(Clone)] struct Here(Weak<Server>, u16); // weak, so that a request which never finishes arriving can't keep a stopped server alive

/// One listener for every server in turn, so the port is never let go in a restart. On Windows, a copy made with `try_clone` never heard anyone knock.
struct Lent(Arc<TcpListener>);
impl Listener for Lent {
    type Io = TcpStream; type Addr = SocketAddr;
    async fn accept(&mut self) -> (TcpStream, SocketAddr) { loop { match self.0.accept().await { Ok(a) => return a, Err(e) if matches!(e.kind(), ErrorKind::ConnectionRefused | ErrorKind::ConnectionAborted | ErrorKind::ConnectionReset) => {} Err(e) => { log::warn(e); tokio::time::sleep(Duration::from_secs(1)).await; } } } }
    fn local_addr(&self) -> std::io::Result<SocketAddr> { self.0.local_addr() }
}

/// Answers until `Server::stop` is called. Answers already being made get two seconds. To restart, open the server again and serve it again.
pub async fn serve(listener: impl Into<Arc<TcpListener>>, server: Arc<Server>) -> Result<(), AnyError> {
    let listener = listener.into(); let port = listener.local_addr()?.port(); server.look_after(); let app = Router::new().fallback(one).with_state(Here(Arc::downgrade(&server), port)); let asked = Arc::new(Notify::new()); let a = asked.clone();
    let all = axum::serve(Lent(listener).tap_io(|_| {}), app.into_make_service_with_connect_info::<SocketAddr>()).with_graceful_shutdown(async move { server.stopped.notified().await; a.notify_one(); });
    tokio::select! { r = all => Ok(r?), _ = async { asked.notified().await; tokio::time::sleep(Duration::from_secs(2)).await } => Ok(()) }
}

/// After `serve`: lets go of the server, and waits until nothing is using its files. No means something still is after 40 seconds.
pub async fn finish(server: Arc<Server>) -> bool { let gone = server.gone(); let _ = tokio::task::spawn_blocking(move || drop(server)).await; tokio::time::timeout(Duration::from_secs(40), gone.wait()).await.is_ok() }

async fn one(State(Here(server, port)): State<Here>, ConnectInfo(from): ConnectInfo<SocketAddr>, r: In<Out>) -> Response<Out> {
    let (head, body) = r.into_parts(); let h = |k: header::HeaderName| head.headers.get(k).and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    let plain = |status, t: &'static str| { let mut out = Response::builder().status(status).header("content-type", "application/json").header("cache-control", "no-store"); for (k, v) in crate::ALWAYS { out = out.header(k, v); } out.body(Out::from(t)).unwrap() };
    let Ok(body) = to_bytes(body, MOST).await else { return plain(413, if head.uri.path() == "/api/listen" { r#"{"error":"That recording is too long."}"# } else { r#"{"error":"Too much data."}"# }) };
    let r = Request { method: head.method.to_string(), target: head.uri.path_and_query().map_or("/".into(), |p| p.to_string()), kind: h(header::CONTENT_TYPE), cookie: h(header::COOKIE), range: h(header::RANGE), if_none_match: h(header::IF_NONE_MATCH), body: body.into(), from: from.ip().to_string(), port };
    let Some(server) = server.upgrade() else { return plain(503, r#"{"error":"Kakueki is restarting. Try again in a moment."}"#) };
    // The database and the password sums would hold everyone else up, so they get a thread of their own.
    let a = match tokio::task::spawn_blocking(move || server.answer(&r)).await { Ok(a) => a, Err(e) => { log::error(e); return plain(500, r#"{"error":"Something went wrong on the server. Its log will have the details."}"#) } };
    let mut out = Response::builder().status(a.status); for (k, v) in a.headers { out = out.header(k, v); }
    let body = match a.body { Body::Bytes(b) => Out::from(b), Body::File(p) => match tokio::fs::File::open(p).await { Ok(f) => Out::from_stream(ReaderStream::with_capacity(f, 1 << 18)), Err(_) => return plain(500, "") } };
    out.body(body).unwrap_or_else(|_| plain(500, ""))
}
