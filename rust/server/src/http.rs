//! Puts a server on a local port.
use crate::{AnyError, Body, Request, Server, log};
use axum::{Router, body::{Body as Out, to_bytes}, extract::{ConnectInfo, State}, http::{Request as In, Response, header}};
use std::{net::SocketAddr, sync::Arc};
use tokio::net::TcpListener;
use tokio_util::io::ReaderStream;

const MOST: usize = 3_000_000;
#[derive(Clone)] struct Here(Arc<Server>, u16);

/// Answers until the program ends.
pub async fn serve(listener: TcpListener, server: Arc<Server>) -> Result<(), AnyError> {
    let port = listener.local_addr()?.port(); server.look_after(); let app = Router::new().fallback(one).with_state(Here(server, port));
    Ok(axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>()).await?)
}

async fn one(State(Here(server, port)): State<Here>, ConnectInfo(from): ConnectInfo<SocketAddr>, r: In<Out>) -> Response<Out> {
    let (head, body) = r.into_parts(); let h = |k: header::HeaderName| head.headers.get(k).and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    let plain = |status, t: &'static str| Response::builder().status(status).body(Out::from(t)).unwrap();
    let Ok(body) = to_bytes(body, MOST).await else { return plain(413, r#"{"error":"Too much data."}"#) };
    let r = Request { method: head.method.to_string(), target: head.uri.path_and_query().map_or("/".into(), |p| p.to_string()), kind: h(header::CONTENT_TYPE), cookie: h(header::COOKIE), range: h(header::RANGE), if_none_match: h(header::IF_NONE_MATCH), body: body.into(), from: from.ip().to_string(), port };
    // The database and the password sums would hold everyone else up, so they get a thread of their own.
    let a = match tokio::task::spawn_blocking(move || server.answer(&r)).await { Ok(a) => a, Err(e) => { log::error(e); return plain(500, r#"{"error":"Something went wrong on the server. Its log will have the details."}"#) } };
    let mut out = Response::builder().status(a.status); for (k, v) in a.headers { out = out.header(k, v); }
    let body = match a.body { Body::Bytes(b) => Out::from(b), Body::File(p) => match tokio::fs::File::open(p).await { Ok(f) => Out::from_stream(ReaderStream::with_capacity(f, 1 << 18)), Err(_) => return plain(500, "") } };
    out.body(body).unwrap_or_else(|_| plain(500, ""))
}
