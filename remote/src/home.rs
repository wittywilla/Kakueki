//! The server's side. It knows which devices are approved, answers only those, and passes their requests to the server on this computer.
use crate::{JOIN, NO, Net, REMOVED, WEB, carry::{self, BIG, Body, DEVICE, PROOF}, code::Code, endpoint, hex, keep, near, now, own_key, random};
use anyhow::{Context, Result, bail};
use http_body_util::BodyExt;
use hyper::{Request, Response, StatusCode, body::Incoming as Sent, header, service::service_fn};
use hyper_util::rt::TokioIo;
use iroh::{Endpoint, EndpointId, endpoint::{Connection, Incoming, IncomingAddr, WeakConnectionHandle}};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{collections::{BTreeMap, HashMap}, convert::Infallible, net::SocketAddr, path::{Path, PathBuf}, sync::{Arc, Mutex}, time::{Duration, Instant}};
use tokio::{net::TcpStream, sync::Semaphore, time::timeout};

/// How long an invitation waits, and how many wrong secrets end it.
pub const WAITS: Duration = Duration::from_secs(600);
const TRIES: u32 = 5;
/// Connections being set up at once. More than this and new ones are dropped, so a flood can't fill the memory.
/// Callers from the internet have their own count, so they can't keep out the people at home.
const ARRIVING: usize = 32;

#[derive(Clone, Serialize, Deserialize)]
pub struct Device { pub name: String, pub added: u64, pub seen: u64, /** When it last connected straight from the internet. 0 is never, so its owner can be told it hasn't worked yet. */ #[serde(default)] pub away: u64 }
struct Invitation { hash: [u8; 32], until: Instant, tries: u32 }

/// What the server tells an approved device each time, so it can find its way home later.
#[derive(Serialize, Deserialize)]
pub(crate) struct Whereabouts { pub at: Vec<SocketAddr>, pub meet: Option<String>, #[serde(default)] pub out: Vec<String> }

struct Inner { dir: PathBuf, to: SocketAddr, net: Net, out: Mutex<Vec<String>>, devices: Mutex<BTreeMap<String, Device>>, live: Mutex<HashMap<EndpointId, Vec<WeakConnectionHandle>>>, invitation: Mutex<Option<Invitation>>, arriving: [Arc<Semaphore>; 2] }
#[derive(Clone)] pub struct Home { ep: Endpoint, my: Arc<Inner> }

impl Home {
    /// `to` is the Kakueki server on this computer. `dir` is where the key and the list of devices are kept.
    pub async fn open(dir: &Path, to: SocketAddr, net: Net) -> Result<Home> {
        let key = own_key(dir)?; let read = |f: &str| match std::fs::read_to_string(dir.join(f)) { Ok(t) => Ok(Some(t)), Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None), Err(e) => Err(e) };
        let devices = read("devices.json")?.map(|t| serde_json::from_str(&t)).transpose().context("devices.json is damaged, so nobody is let in")?.unwrap_or_default();
        // The same port each time, so a device at home finds the server without any help.
        let port = match net.port { Some(p) => p, None => read("remote.port")?.and_then(|t| t.trim().parse().ok()).unwrap_or(0) };
        let ep = match endpoint(key.clone(), &net, port, vec![WEB.to_vec()]).await { Err(_) if port != 0 && net.port.is_none() => endpoint(key, &net, 0, vec![WEB.to_vec()]).await?, e => e? };
        if let Some(a) = ep.bound_sockets().iter().find(|a| a.is_ipv4()) { keep(&dir.join("remote.port"), a.port().to_string().as_bytes())?; }
        let home = Home { ep, my: Arc::new(Inner { dir: dir.into(), to, out: Mutex::new(net.out.clone()), net, devices: Mutex::new(devices), live: Mutex::default(), invitation: Mutex::new(None), arriving: [Arc::new(Semaphore::new(ARRIVING)), Arc::new(Semaphore::new(ARRIVING))] }) };
        tokio::spawn(home.clone().listen()); Ok(home)
    }
    pub fn id(&self) -> EndpointId { self.ep.id() }
    pub fn at(&self) -> Vec<SocketAddr> { let mut v: Vec<_> = self.ep.addr().ip_addrs().copied().filter(|a| near(a.ip())).collect(); v.truncate(16); v }
    /// The owner changed where this server is on the internet. Devices hear it the next time they connect. Empty means no new caller is heard from there.
    pub fn set_out(&self, out: Vec<String>) { *self.my.out.lock().unwrap() = out; }
    fn out(&self) -> Vec<String> { self.my.out.lock().unwrap().clone() }
    pub async fn online(&self) { self.ep.online().await }
    pub fn devices(&self) -> BTreeMap<String, Device> { self.my.devices.lock().unwrap().clone() }
    /// How each device is connected now: `direct` or `meet`.
    pub fn connected(&self) -> BTreeMap<String, &'static str> { self.my.live.lock().unwrap().iter().filter_map(|(id, v)| Some((id.to_string(), v.iter().rev().filter_map(|w| w.upgrade()).find(|c| c.close_reason().is_none()).map(|c| how(&c))?))).collect() }
    pub async fn close(&self) { self.ep.close().await }

    /// Approves a device. The server calls this when someone signs in at home and their app says which key is its own.
    pub fn allow(&self, id: EndpointId, name: &str) -> Result<()> {
        let mut d = self.my.devices.lock().unwrap(); let was = d.clone(); let name: String = name.chars().filter(|c| !c.is_control()).take(40).collect();
        d.entry(id.to_string()).and_modify(|x| x.name = name.clone()).or_insert(Device { name, added: now(), seen: 0, away: 0 });
        self.save(&d).inspect_err(|_| *d = was)
    }
    /// Takes a device off the list and ends what it's doing, in that order.
    pub fn remove(&self, id: EndpointId) -> Result<bool> {
        let there = { let mut d = self.my.devices.lock().unwrap(); let there = d.remove(&id.to_string()).is_some(); let saved = self.save(&d); self.cut(id); saved?; there };
        Ok(there)
    }
    fn cut(&self, id: EndpointId) { for c in self.my.live.lock().unwrap().remove(&id).into_iter().flatten().filter_map(|w| w.upgrade()) { c.close(REMOVED.into(), b"removed"); } }
    fn save(&self, d: &BTreeMap<String, Device>) -> Result<()> { keep(&self.my.dir.join("devices.json"), &serde_json::to_vec_pretty(d)?) }
    fn knows(&self, id: EndpointId) -> bool { self.my.devices.lock().unwrap().contains_key(&id.to_string()) }

    /// Makes a code for one new device. A new one replaces the last.
    pub fn invite(&self, waits: Duration) -> Code {
        let secret = hex(&random::<16>()); *self.my.invitation.lock().unwrap() = Some(Invitation { hash: Sha256::digest(&secret).into(), until: Instant::now() + waits, tries: 0 });
        self.ep.set_alpns(vec![WEB.to_vec(), JOIN.to_vec()]); let h = self.clone(); tokio::spawn(async move { tokio::time::sleep(waits).await; h.inviting(); });
        Code { server: self.id(), secret, meet: self.my.net.meet.clone(), at: self.at(), out: self.out() }
    }
    fn inviting(&self) -> bool { let mut i = self.my.invitation.lock().unwrap(); if i.as_ref().is_some_and(|x| Instant::now() >= x.until || x.tries >= TRIES) { *i = None; } if i.is_none() { self.ep.set_alpns(vec![WEB.to_vec()]); } i.is_some() }

    async fn listen(self) {
        while let Some(i) = self.ep.accept().await {
            let Some(far) = self.welcome(&i) else { i.ignore(); continue };
            // Someone on the internet first has to prove they're at the address they call from. A flood with made-up ones costs nothing, and can't be turned on others.
            if far && !i.remote_addr_validated() { let _ = i.retry(); continue; }
            let Ok(turn) = self.my.arriving[far as usize].clone().try_acquire_owned() else { i.ignore(); continue }; let h = self.clone();
            tokio::spawn(async move { let c = timeout(Duration::from_secs(if far { 5 } else { 10 }), async { i.accept()?.await.map_err(anyhow::Error::from) }).await; drop(turn); if let Ok(Ok(c)) = c { h.meet(c, far).await; } });
        }
    }
    /// Decides before a single byte goes back. A handshake would tell a stranger this home's addresses, so they don't get that far.
    /// Through the meeting point, which has checked who is calling, only approved devices are heard. Nobody is heard straight from the
    /// internet unless the owner opened a port for it. Then there has to be a handshake before it's known who is calling, and strangers
    /// are shut out right after it. The answer says whether they're calling from the internet.
    fn welcome(&self, i: &Incoming) -> Option<bool> { match i.remote_addr() { IncomingAddr::Relay { endpoint_id, .. } => self.knows(endpoint_id).then_some(false), IncomingAddr::Ip(a) if self.my.net.near(a.ip()) => Some(false), IncomingAddr::Ip(_) => (!self.my.out.lock().unwrap().is_empty()).then_some(true), _ => None } }

    async fn meet(&self, c: Connection, far: bool) {
        // Only now is it certain who this is: the handshake proved they have the key.
        let id = c.remote_id();
        if c.alpn() == JOIN && far { c.close(NO.into(), b""); return; } // only ever at home
        if c.alpn() == JOIN { let ok = timeout(Duration::from_secs(10), self.join(&c)).await; if !matches!(ok, Ok(Ok(()))) { c.close(NO.into(), b""); } return; }
        {   // Held together, so a device that's removed right now is either not let in or already on the list of those to cut off.
            let mut d = self.my.devices.lock().unwrap(); let Some(x) = d.get_mut(&id.to_string()) else { c.close(NO.into(), b""); return };
            x.seen = now(); if far { x.away = x.seen; } let _ = self.save(&d); let mut live = self.my.live.lock().unwrap(); let v = live.entry(id).or_default(); v.retain(|w| w.upgrade().is_some_and(|c| c.close_reason().is_none())); v.push(c.weak_handle());
        }
        let news = Whereabouts { at: self.at(), meet: self.my.net.meet.as_ref().map(|m| m.to_string()), out: self.out() };
        if let (Ok(mut s), Ok(t)) = (c.open_uni().await, serde_json::to_vec(&news)) { let _ = s.write_all(&t).await; let _ = s.finish(); }
        while let Ok((send, recv)) = c.accept_bi().await {
            let (h, c) = (self.clone(), c.clone());
            tokio::spawn(async move {
                let one = service_fn(|r| { let (h, c) = (h.clone(), c.clone()); async move { Ok::<_, Infallible>(h.pass(id, &c, r).await) } });
                let _ = hyper::server::conn::http1::Builder::new().keep_alive(false).serve_connection(TokioIo::new(tokio::io::join(recv, send)), one).await;
            });
        }
    }
    async fn join(&self, c: &Connection) -> Result<()> {
        #[derive(Deserialize)] struct Ask { secret: String, name: String }
        let (mut send, mut recv) = c.accept_bi().await?; let ask: Ask = serde_json::from_slice(&recv.read_to_end(1000).await?)?; let hash: [u8; 32] = Sha256::digest(&ask.secret).into();
        let right = self.inviting() && { let mut i = self.my.invitation.lock().unwrap(); match i.as_mut() { Some(x) if x.hash == hash => { *i = None; true } Some(x) => { x.tries += 1; false } None => false } };
        self.inviting(); if !right { bail!("wrong secret"); }
        self.allow(c.remote_id(), &ask.name)?; send.write_all(b"ok").await?; send.finish()?; c.closed().await; Ok(())
    }
    async fn pass(&self, id: EndpointId, c: &Connection, mut r: Request<Sent>) -> Response<Body> {
        if !self.knows(id) { return carry::say(StatusCode::FORBIDDEN, "This device was removed."); }
        carry::clean(r.headers_mut()); r.headers_mut().insert(DEVICE, id.to_string().parse().unwrap()); if let Some(p) = self.my.net.proof.as_ref().and_then(|p| p.parse().ok()) { r.headers_mut().insert(PROOF, p); }
        let a = async { let to = TcpStream::connect(self.my.to).await?; to.set_nodelay(true)?; carry::send(to, r).await }.await;
        let Ok(mut a) = a else { return carry::say(StatusCode::BAD_GATEWAY, "Kakueki isn't running on the server computer.") };
        let size = a.headers().get(header::CONTENT_LENGTH).and_then(|v| v.to_str().ok()?.parse().ok()).unwrap_or(0u64);
        if size > BIG && how(c) == "meet" { return carry::say(StatusCode::SERVICE_UNAVAILABLE, "This file is too big for the connection you have now. Try again on your home Wi-Fi."); }
        carry::clean(a.headers_mut()); a.map(|b| b.boxed())
    }
}

/// Is the other side on this same network? Nobody knows while there's no path, or when it goes through the meeting point.
pub(crate) fn at_home(c: &Connection, net: &Net) -> Option<bool> { c.paths().iter().find(|p| p.is_selected()).and_then(|p| match p.remote_addr() { iroh::TransportAddr::Ip(a) => Some(net.near(a.ip())), _ => None }) }
/// `direct`, or `meet` when it goes through the meeting point.
pub(crate) fn how(c: &Connection) -> &'static str { if c.paths().iter().any(|p| p.is_selected() && p.is_ip()) { "direct" } else { "meet" } }
