//! The app's side. The app opens an address on the device itself, and this passes the requests to the server at home, wherever the device is.
use crate::{JOIN, NO, Net, REMOVED, WEB, carry::{self, Body}, code::{Code, outside}, endpoint, hex, home::{Whereabouts, how}, keep, near, own_key, random};
use anyhow::{Context, Result, bail};
use http_body_util::{BodyExt, Empty};
use hyper::{Method, Request, Response, StatusCode, body::Incoming as Sent, header, service::service_fn};
use hyper_util::rt::TokioIo;
use iroh::{Endpoint, EndpointAddr, EndpointId, RelayUrl, endpoint::{ApplicationClose, Connection, ConnectionError}};
use serde::{Deserialize, Serialize};
use std::{net::SocketAddr, path::{Path, PathBuf}, sync::{Arc, Mutex}, time::Duration};
use tokio::{net::TcpListener, sync::{Notify, watch}, time::{Instant, timeout, timeout_at}};

/// The server this device has joined.
#[derive(Clone, Serialize, Deserialize)]
struct Server { id: EndpointId, at: Vec<SocketAddr>, meet: Option<String>, #[serde(default)] out: Vec<String> }

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum State { Looking, Direct, Meet, /** The owner removed this device while it was connected. */ Removed }

struct Inner { dir: PathBuf, server: Mutex<Server>, line: watch::Sender<Option<Connection>>, state: watch::Sender<State>, hurry: Notify, /** When the line was lost, or when there was last a reason to hope. */ since: Mutex<Instant>, key: String, port: u16, near_only: bool, far: bool }
#[derive(Clone)] pub struct Away { ep: Endpoint, my: Arc<Inner> }

/// This device's own name, to give to the server when signing in at home.
pub fn id(dir: &Path) -> Result<EndpointId> { Ok(own_key(dir)?.public()) }

/// Remembers a server that has already approved this device.
pub fn remember(dir: &Path, c: &Code) -> Result<()> { keep(&dir.join("server.json"), &serde_json::to_vec(&Server { id: c.server, at: c.at.clone(), meet: c.meet.as_ref().map(|m| m.to_string()), out: c.out.clone() })?) }

/// Uses a code to join a server. This only works at home, on the same network.
pub async fn join(dir: &Path, c: &Code, name: &str, net: &Net) -> Result<()> {
    let ep = endpoint(own_key(dir)?, &Net { meet: None, only_meet: false, ..net.clone() }, 0, vec![]).await?;
    let done = timeout(Duration::from_secs(15), async {
        let at = EndpointAddr::new(c.server).with_addrs(c.at.iter().filter(|a| near(a.ip())).map(|a| iroh::TransportAddr::Ip(*a))); let line = ep.connect(at, JOIN).await?;
        let (mut send, mut recv) = line.open_bi().await?; send.write_all(&serde_json::to_vec(&serde_json::json!({ "secret": c.secret, "name": name }))?).await?; send.finish()?;
        if recv.read_to_end(10).await? != b"ok" { bail!("no"); } line.close(0u32.into(), b""); Ok(())
    }).await;
    ep.close().await; done.context("the server didn't answer")?.context("the server didn't accept this code")?; remember(dir, c)
}

impl Away {
    /// With `near_only`, this never uses the internet: it's the switch a person has for themselves.
    pub async fn open(dir: &Path, port: u16, mut net: Net, near_only: bool) -> Result<Away> {
        let server: Server = serde_json::from_slice(&std::fs::read(dir.join("server.json")).context("this device hasn't joined a server")?)?;
        if near_only { net.meet = None; } else if net.meet.is_none() { net.meet = server.meet.as_ref().and_then(|m| m.parse().ok()); }
        let desk = TcpListener::bind(("127.0.0.1", port)).await?; let port = desk.local_addr()?.port();
        let away = Away { ep: endpoint(own_key(dir)?, &net, 0, vec![]).await?, my: Arc::new(Inner { dir: dir.into(), server: Mutex::new(server), line: watch::channel(None).0, state: watch::channel(State::Looking).0, hurry: Notify::new(), since: Mutex::new(Instant::now()), key: hex(&random::<32>()), port, near_only, far: net.far }) };
        tokio::spawn(away.clone().stay()); tokio::spawn(away.clone().answer(desk)); Ok(away)
    }
    /// What the app's own web view opens first. Other apps on the device can reach the port too, but they don't have this key.
    pub fn door(&self) -> String { format!("http://127.0.0.1:{}/kakueki-open/{}", self.my.port, self.my.key) }
    pub fn state(&self) -> watch::Receiver<State> { self.my.state.subscribe() }
    /// The app calls this when it comes back to the front, or when the phone changes network.
    pub async fn wake(&self) { self.hope(); self.ep.network_change().await; self.my.hurry.notify_one(); }
    fn hope(&self) { *self.my.since.lock().unwrap() = Instant::now(); }
    pub async fn close(&self) { self.ep.close().await }

    async fn dial(&self) -> Result<Connection> {
        let s = self.my.server.lock().unwrap().clone(); let mut to = EndpointAddr::new(s.id).with_addrs(s.at.iter().filter(|a| !self.my.far && near(a.ip())).map(|a| iroh::TransportAddr::Ip(*a)));
        // The owner's own address on the internet. It's looked up each time, because most homes' addresses change.
        if !self.my.near_only { for o in s.out.iter().filter(|o| outside(o)).take(4) { if let Ok(Ok(all)) = timeout(Duration::from_secs(4), tokio::net::lookup_host(o.as_str())).await { to = to.with_addrs(all.take(4).map(iroh::TransportAddr::Ip)); } } }
        if !self.my.near_only && let Some(m) = s.meet.as_ref().and_then(|m| m.parse::<RelayUrl>().ok()) { to = to.with_relay_url(m); }
        let c = timeout(Duration::from_secs(12), self.ep.connect(to, WEB)).await??;
        // The first thing a server sends. Without it, this device isn't approved.
        let mut r = timeout(Duration::from_secs(12), c.accept_uni()).await??; let w: Whereabouts = serde_json::from_slice(&r.read_to_end(4000).await?)?;
        let new = Server { id: s.id, at: w.at, meet: w.meet, out: w.out }; keep(&self.my.dir.join("server.json"), &serde_json::to_vec(&new)?)?; *self.my.server.lock().unwrap() = new; Ok(c)
    }
    /// Stays connected while the app is open.
    async fn stay(self) {
        let mut wait = 250;
        while !self.ep.is_closed() {
            if let Ok(c) = self.dial().await {
                wait = 250; self.my.line.send_replace(Some(c.clone())); let mut ways = c.paths_stream(); let tell = |s| self.my.state.send_if_modified(|x| { let new = *x != s; *x = s; new });
                let why = loop { tell(if how(&c) == "direct" { State::Direct } else { State::Meet }); tokio::select! { w = c.closed() => break w, w = n0_next(&mut ways) => if w.is_none() { break c.closed().await }, _ = quiet(&c) => c.close(NO.into(), b"") } };
                self.hope(); self.my.line.send_replace(None);
                if matches!(&why, ConnectionError::ApplicationClosed(ApplicationClose { error_code, .. }) if *error_code == REMOVED.into()) { tell(State::Removed); self.ep.close().await; return; }
                tell(State::Looking);
            }
            tokio::select! { _ = tokio::time::sleep(Duration::from_millis(wait)) => {} _ = self.my.hurry.notified() => wait = 250 } wait = (wait * 2).min(8000);
        }
    }
    async fn answer(self, desk: TcpListener) {
        loop {
            let next = tokio::select! { a = desk.accept() => a, _ = self.ep.closed() => return }; let Ok((io, _)) = next else { tokio::time::sleep(Duration::from_millis(50)).await; continue }; let _ = io.set_nodelay(true); let a = self.clone();
            tokio::spawn(async move { let one = service_fn(|r| { let a = a.clone(); async move { a.pass(r).await } }); let _ = hyper::server::conn::http1::Builder::new().serve_connection(TokioIo::new(io), one).await; });
        }
    }
    /// An error here drops the page's connection without an answer. To the page that's the same as being offline, which it knows how to handle.
    async fn pass(&self, mut r: Request<Sent>) -> Result<Response<Body>> {
        let here = format!("127.0.0.1:{}", self.my.port); if r.headers().get(header::HOST).is_none_or(|h| h.as_bytes() != here.as_bytes()) { return Ok(carry::say(StatusCode::MISDIRECTED_REQUEST, "")); }
        let gate = format!("kakueki_door_{}", self.my.port);
        if r.uri().path().strip_prefix("/kakueki-open/") == Some(&self.my.key) {
            return Ok(Response::builder().status(303).header(header::LOCATION, "/").header(header::CACHE_CONTROL, "no-store").header(header::SET_COOKIE, format!("{gate}={}; HttpOnly; SameSite=Strict; Path=/", self.my.key)).body(Empty::new().map_err(|e| match e {}).boxed())?);
        }
        let all: Vec<String> = r.headers().get_all(header::COOKIE).iter().filter_map(|v| v.to_str().ok()).flat_map(|v| v.split(';')).map(|c| c.trim().to_string()).collect();
        if !all.contains(&format!("{gate}={}", self.my.key)) { return Ok(carry::say(StatusCode::FORBIDDEN, "")); }
        // The key to this door stays on this device.
        r.headers_mut().remove(header::COOKIE); let rest = all.into_iter().filter(|c| !c.starts_with("kakueki_door_")).collect::<Vec<_>>().join("; "); if !rest.is_empty() { r.headers_mut().insert(header::COOKIE, rest.parse()?); }
        carry::clean(r.headers_mut());
        // Asking for something twice is harmless, so that's tried again on a new connection. Sending something twice might not be: the page decides.
        let again = (r.method() == Method::GET && !r.headers().contains_key(header::CONTENT_LENGTH)).then(|| { let mut c = Request::new(Empty::<hyper::body::Bytes>::new()); *c.method_mut() = Method::GET; *c.uri_mut() = r.uri().clone(); *c.headers_mut() = r.headers().clone(); c });
        let mut a = match (self.once(r).await, again) { (Err(_), Some(c)) => self.once(c).await?, (a, _) => a? };
        // "Close" was about the line between the two sides. Left in, a download that's cut short could look finished.
        carry::clean(a.headers_mut());
        Ok(a.map(|b| b.boxed()))
    }
    async fn once<B>(&self, r: Request<B>) -> Result<Response<Sent>> where B: hyper::body::Body<Data = hyper::body::Bytes> + Send + 'static, B::Error: Into<Box<dyn std::error::Error + Send + Sync>> {
        // All requests share one wait of five seconds after the line is lost. A page is over a hundred files, so if each waited, opening it offline would take minutes.
        let mut line = self.my.line.subscribe(); let until = *self.my.since.lock().unwrap() + Duration::from_secs(5); let c = timeout_at(until, line.wait_for(|c| c.as_ref().is_some_and(|c| c.close_reason().is_none()))).await??.clone().context("not connected")?;
        let (send, recv) = c.open_bi().await?; carry::send(tokio::io::join(recv, send), r).await
    }
}
/// Ends when nothing at all has arrived for ten seconds. Both sides say something every four, so by then the other one is gone, and waiting longer
/// would only keep the page waiting too.
async fn quiet(c: &Connection) {
    let (mut last, mut since) = (c.stats().udp_rx.datagrams, Instant::now());
    while since.elapsed() < Duration::from_secs(10) { tokio::time::sleep(Duration::from_secs(1)).await; let n = c.stats().udp_rx.datagrams; if n != last { (last, since) = (n, Instant::now()); } }
}
async fn n0_next<S: futures_core::Stream + Unpin>(s: &mut S) -> Option<S::Item> { std::future::poll_fn(|x| std::pin::Pin::new(&mut *s).poll_next(x)).await }
