//! Finding this server from other devices at home: its addresses, the link for a phone, and the name kakueki.local. Follows server/home.js.
//! Nothing here opens the server to anyone. `host` decides where it listens, and that's this computer alone until the owner says otherwise.
use serde_json::{Value, json};
use socket2::{Domain, Protocol, Socket, Type};
use std::{io::{ErrorKind, Read}, net::{IpAddr, Ipv4Addr, SocketAddr, SocketAddrV4, UdpSocket}, path::Path, sync::{Arc, Mutex, atomic::{AtomicBool, Ordering}}, thread, time::{Duration, Instant}};

pub const NAME: &str = "kakueki.local";
/// One of this computer's addresses, and how much of it the network shares.
#[derive(Clone, Debug, PartialEq)] pub struct Card { pub name: String, pub ip: Ipv4Addr, pub mask: Ipv4Addr }
impl Card { fn near(&self, ip: Ipv4Addr) -> bool { !self.mask.is_unspecified() && (u32::from(ip) ^ u32::from(self.ip)) & u32::from(self.mask) == 0 } }

pub fn loopback(host: &str) -> bool { host.starts_with("127.") || host == "::1" || host == "localhost" }
pub fn in_docker() -> bool { Path::new("/.dockerenv").exists() }
/// Addresses that private networks such as Tailscale and NetBird give out: 100.64.0.0/10.
fn is_private_net(ip: Ipv4Addr) -> bool { let [a, b, ..] = ip.octets(); a == 100 && (64..128).contains(&b) }
/// Every address that could be reached from another device, grouped by network card in the system's order.
pub fn cards() -> Vec<Card> {
    let all: Vec<Card> = if_addrs::get_if_addrs().unwrap_or_default().into_iter().filter(|i| i.is_oper_up()).filter_map(|i| match i.addr { if_addrs::IfAddr::V4(a) if !a.ip.is_loopback() && !a.ip.is_link_local() => Some(Card { name: i.name, ip: a.ip, mask: a.netmask }), _ => None }).collect();
    let mut names: Vec<String> = vec![]; for c in &all { if !names.contains(&c.name) { names.push(c.name.clone()); } } let mut all = all; all.sort_by_key(|c| names.iter().position(|n| *n == c.name)); all
}
pub fn home_cards() -> Vec<Card> { let mut c = cards(); c.retain(|c| !is_private_net(c.ip)); c }

/// Where other devices might find this computer. In Docker only the container's own addresses are visible, so none are given.
#[derive(Clone, Debug, PartialEq)] pub struct Whereabouts { pub docker: bool, pub port: u16, pub name: Option<String>, pub home: Vec<Ipv4Addr>, pub away: Vec<Ipv4Addr> }
impl Whereabouts {
    pub fn now(port: u16) -> Whereabouts { Whereabouts::of(&cards(), &gethostname::gethostname().to_string_lossy(), in_docker(), port) }
    pub fn of(cards: &[Card], name: &str, docker: bool, port: u16) -> Whereabouts {
        let host = name.split('.').next().unwrap_or("").to_lowercase(); let fine = !host.is_empty() && host.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-');
        let (away, home) = cards.iter().filter(|_| !docker).map(|c| c.ip).partition(|ip| is_private_net(*ip)); Whereabouts { docker, port, name: (!docker && fine).then(|| host + ".local"), home, away }
    }
    /// As `net` in GET /api/admin.
    pub fn json(&self) -> Value { let show = |v: &[Ipv4Addr]| v.iter().map(Ipv4Addr::to_string).collect::<Vec<_>>(); json!({ "docker": self.docker, "port": self.port, "name": self.name, "home": show(&self.home), "away": show(&self.away) }) }
}

/// What decides where the server listens.
#[derive(Clone, Copy, Debug, Default)] pub struct Ways<'a> { /** HOST, if it was set. */ pub asked: Option<&'a str>, /** The owner let the home network in: `home` in server.json. */ pub home: bool, /** SECURE_COOKIE=1. */ pub secure: bool, /** The desktop app only ever answers on its own computer. */ pub desktop: bool, /** A trial run of an update, which never opens up. */ pub trial: bool }
pub fn host(w: Ways) -> String {
    let asked = w.asked.filter(|a| !a.is_empty());
    if w.desktop { "127.0.0.1" } else if w.home && !w.secure && !w.trial && asked.is_none_or(loopback) { "0.0.0.0" } else { asked.unwrap_or("127.0.0.1") }.into()
}

/// The address this computer uses to reach its network. Connecting a UDP socket picks a route without sending anything.
fn main_address(home: &[Ipv4Addr]) -> Option<Ipv4Addr> {
    let route = UdpSocket::bind("0.0.0.0:0").and_then(|s| { s.connect("192.0.2.1:9")?; s.local_addr() }).ok().and_then(|a| match a.ip() { IpAddr::V4(a) => Some(a), IpAddr::V6(_) => None });
    route.filter(|a| home.contains(a)).or(home.first().copied())
}
/// Is Kakueki answering over https at this address, through Caddy for example? Only this computer's own address is ever tried, and only to see if it answers, so the certificate doesn't matter.
fn answers_https(at: Ipv4Addr, port: u16) -> bool {
    let web = crate::engines::web().tls_config(crate::engines::tls().disable_verification(true).build()).max_redirects(0).max_redirects_will_error(false).timeout_global(Some(Duration::from_millis(1200))).build().new_agent(); let Ok(r) = web.get(format!("https://{at}:{port}/api/status")).call() else { return false };
    let good = r.status() == 200; let mut t = Vec::new(); good && r.into_body().into_reader().take(5001).read_to_end(&mut t).is_ok() && t.len() <= 5000 && t.windows(12).any(|w| w == b"\"needsSetup\"")
}
/// The best link for a phone on the same network, or None when no other device could open this server yet. `host` is where the server listens. The page draws the code for it (client/qr.js).
pub fn phone_link(host: Option<IpAddr>, secure: bool, net: &Whereabouts, https_port: u16) -> Option<String> {
    let at = if net.docker { None } else { main_address(&net.home) }?;
    if answers_https(at, https_port) { return Some(if https_port == 443 { format!("https://{at}/") } else { format!("https://{at}:{https_port}/") }); }
    (!secure && host.is_some_and(|h| h.is_unspecified() || h == IpAddr::V4(at))).then(|| format!("http://{at}:{}/", net.port))
}

/// What one running server knows about its home network. Make it once the address is known, and keep it: dropping it takes the name back.
pub struct Nearby { at: SocketAddr, secure: bool, quiet: bool, known: Mutex<Option<Announced>> }
impl Nearby {
    /// `at` is where the server listens. `quiet` is for the desktop app and trial runs, which never announce themselves.
    pub fn new(at: SocketAddr, secure: bool, quiet: bool) -> Nearby { Nearby { at, secure, quiet, known: Mutex::new(None) } }
    /// Announces kakueki.local if anyone could use it, and gives the name. Takes most of a second, so call it from a thread of its own.
    pub fn greet(&self) -> Option<String> {
        if self.quiet || (self.at.ip().is_loopback() && !self.secure) { return None; }
        let a = announce(Announce::default())?; let n = a.name.clone(); *self.known.lock().unwrap_or_else(|e| e.into_inner()) = Some(a); Some(n)
    }
    /// The answer to GET /api/admin/nearby.
    pub fn json(&self) -> Value {
        let link = phone_link(Some(self.at.ip()), self.secure, &self.net(), 443); json!({ "link": link, "name": self.known.lock().unwrap_or_else(|e| e.into_inner()).as_ref().map(|k| k.name.clone()), "listening": !self.at.ip().is_loopback() })
    }
    pub fn net(&self) -> Whereabouts { Whereabouts::now(self.at.port()) }
}

// ---- kakueki.local: a small answerer for multicast DNS, the way devices at home find each other by name.
#[derive(Clone, Debug, PartialEq)] pub struct Question { pub name: String, pub kind: u16, pub unicast: bool }
#[derive(Clone, Debug, PartialEq)] pub struct Record { pub name: String, pub kind: u16, pub data: Vec<u8> }
#[derive(Clone, Debug, PartialEq)] pub struct Packet { pub id: u16, pub reply: bool, pub questions: Vec<Question>, pub answers: Vec<Record> }

fn two(b: &[u8], at: usize) -> Option<u16> { Some(u16::from_be_bytes(b.get(at..at.checked_add(2)?)?.try_into().ok()?)) }
/// A name, and where it ends. Names can point back to earlier ones, so the number of steps is limited.
fn read_name(b: &[u8], mut at: usize) -> Option<(String, usize)> {
    let (mut out, mut end) = (Vec::new(), None);
    for _ in 0..40 {
        let n = *b.get(at)?; if n == 0 { return Some((out.join(".").to_lowercase(), end.unwrap_or(at + 1))); }
        if n & 0xc0 == 0xc0 { end = end.or(Some(at + 2)); at = usize::from(n & 0x3f) << 8 | usize::from(*b.get(at + 1)?); } else { let to = at + 1 + usize::from(n); out.push(b.get(at + 1..to)?.iter().map(|c| *c as char).collect::<String>()); at = to; }
    }
    None
}
/// Reads a packet, or gives None for anything that isn't a whole one. It comes from the network, so nothing in it is trusted.
pub fn parse(b: &[u8]) -> Option<Packet> {
    let (reply, mut at) = (two(b, 2)? & 0x8000 != 0, 12); let mut p = Packet { id: two(b, 0)?, reply, questions: vec![], answers: vec![] };
    for _ in 0..two(b, 4)? { let (name, e) = read_name(b, at)?; p.questions.push(Question { name, kind: two(b, e)?, unicast: two(b, e + 2)? & 0x8000 != 0 }); at = e + 4; }
    if reply { for _ in 0..two(b, 6)? { let (name, e) = read_name(b, at)?; let (kind, len) = (two(b, e)?, usize::from(two(b, e + 8)?)); p.answers.push(Record { name, kind, data: b.get(e + 10..e + 10 + len)?.to_vec() }); at = e + 10 + len; } }
    Some(p)
}
fn label(name: &str) -> Vec<u8> { name.split('.').flat_map(|p| [&[p.len() as u8], p.as_bytes()].concat()).chain([0]).collect() }
fn head(id: u16, flags: u16, questions: u16, answers: u16) -> Vec<u8> { [id, flags, questions, answers, 0, 0].iter().flat_map(|v| v.to_be_bytes()).collect() }
pub fn question(name: &str) -> Vec<u8> { [head(0, 0, 1, 0), label(name), vec![0, 1, 0, 1]].concat() }
/// The last record says there's no IPv6 address, so devices don't wait for one. "Legacy" askers, given by their number and what they asked for, want their question back and a short life.
pub fn answer(ips: &[Ipv4Addr], name: &str, legacy: Option<(u16, u16)>) -> Vec<u8> {
    let rec = |kind: u16, data: &[u8]| [&label(name)[..], &kind.to_be_bytes(), &(if legacy.is_some() { 1u16 } else { 0x8001 }).to_be_bytes(), &(if legacy.is_some() { 10u32 } else { 120 }).to_be_bytes(), &(data.len() as u16).to_be_bytes(), data].concat();
    let mut b = head(legacy.map_or(0, |l| l.0), 0x8400, u16::from(legacy.is_some()), ips.len() as u16 + 1); if let Some((_, kind)) = legacy { b.extend(label(name)); b.extend(kind.to_be_bytes()); b.extend([0, 1]); }
    for ip in ips { b.extend(rec(1, &ip.octets())); } b.extend(rec(47, &[&label(name)[..], &[0, 1, 0x40]].concat())); b
}

/// Ways to announce a name. Tests use a port and a name of their own.
pub struct Announce { pub name: String, pub port: u16, pub wait: Duration, pub cards: fn() -> Vec<Card> }
impl Default for Announce { fn default() -> Self { Announce { name: NAME.into(), port: 5353, wait: Duration::from_millis(700), cards: home_cards } } }
const GROUP: Ipv4Addr = Ipv4Addr::new(224, 0, 0, 251);
/// The name is this server's until this is dropped.
pub struct Announced { pub name: String, stop: Arc<AtomicBool>, done: Option<thread::JoinHandle<()>> }
impl Drop for Announced { fn drop(&mut self) { self.stop.store(true, Ordering::Relaxed); if let Some(t) = self.done.take() { let _ = t.join(); } } }

/// Takes the name, or gives None if it can't be used here or another Kakueki has it.
pub fn announce(o: Announce) -> Option<Announced> {
    if in_docker() || (o.cards)().is_empty() { return None; }
    let s = Socket::new(Domain::IPV4, Type::DGRAM, Some(Protocol::UDP)).ok()?; // shared with the system's own answerer, which has the same port
    #[cfg(any(target_vendor = "apple", target_os = "freebsd"))] s.set_reuse_port(true).ok()?;
    #[cfg(not(any(target_vendor = "apple", target_os = "freebsd")))] s.set_reuse_address(true).ok()?;
    s.bind(&SocketAddr::from((Ipv4Addr::UNSPECIFIED, o.port)).into()).ok()?; let s: UdpSocket = s.into(); let _ = s.set_multicast_ttl_v4(255);
    let mut a = Answerer { s, joined: vec![], o }; a.join(); a.send(&question(&a.o.name));
    let t = Instant::now(); while let Some(left) = a.o.wait.checked_sub(t.elapsed()).filter(|d| !d.is_zero()) { if a.hear(left).is_some_and(|(b, from)| a.taken(&b, from)) { return None; } }
    a.send(&answer(&(a.o.cards)().iter().map(|c| c.ip).collect::<Vec<_>>(), &a.o.name, None));
    let (name, stop) = (a.o.name.clone(), Arc::new(AtomicBool::new(false))); let told = stop.clone();
    let done = thread::Builder::new().name("kakueki.local".into()).spawn(move || { let mut t = Instant::now(); while !told.load(Ordering::Relaxed) {
        if let Some((b, from)) = a.hear(Duration::from_millis(500)) { a.reply(&b, from); }
        if t.elapsed() > Duration::from_secs(60) { a.join(); t = Instant::now(); }
    } }).ok()?;
    Some(Announced { name, stop, done: Some(done) })
}
struct Answerer { s: UdpSocket, joined: Vec<Ipv4Addr>, o: Announce }
impl Answerer {
    fn join(&mut self) { for c in (self.o.cards)() { if !self.joined.contains(&c.ip) && self.s.join_multicast_v4(&GROUP, &c.ip).is_ok() { self.joined.push(c.ip); } } }
    fn send(&self, b: &[u8]) { let _ = self.s.send_to(b, (GROUP, self.o.port)); }
    fn hear(&self, wait: Duration) -> Option<(Vec<u8>, SocketAddrV4)> {
        let mut b = vec![0; 9000]; let _ = self.s.set_read_timeout(Some(wait));
        match self.s.recv_from(&mut b) {
            Ok((n, SocketAddr::V4(from))) => { b.truncate(n); Some((b, from)) }
            Err(e) if !matches!(e.kind(), ErrorKind::WouldBlock | ErrorKind::TimedOut) => { thread::sleep(Duration::from_millis(50)); None } // a network that has just gone away, for example
            _ => None,
        }
    }
    /// Has someone else at home just said that the name is theirs?
    fn taken(&self, b: &[u8], from: SocketAddrV4) -> bool {
        parse(b).is_some_and(|m| m.reply && m.answers.iter().any(|a| a.name == self.o.name && a.kind == 1)) && { let c = (self.o.cards)(); c.iter().any(|c| c.near(*from.ip())) && !c.iter().any(|c| c.ip == *from.ip()) }
    }
    /// Only this home's own devices get an answer.
    fn reply(&self, b: &[u8], from: SocketAddrV4) {
        let Some(m) = parse(b).filter(|m| !m.reply) else { return }; let Some(q) = m.questions.iter().find(|q| q.name == self.o.name && matches!(q.kind, 1 | 28 | 255)) else { return };
        let near: Vec<_> = (self.o.cards)().into_iter().filter(|c| c.near(*from.ip())).map(|c| c.ip).collect(); if near.is_empty() { return; }
        let legacy = (from.port() != self.o.port).then_some((m.id, q.kind)); let msg = answer(&near, &self.o.name, legacy); if legacy.is_some() || q.unicast { let _ = self.s.send_to(&msg, from); } else { self.send(&msg); }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const fn ip(a: u8, b: u8, c: u8, d: u8) -> Ipv4Addr { Ipv4Addr::new(a, b, c, d) }
    fn card(name: &str, ip: Ipv4Addr) -> Card { Card { name: name.into(), ip, mask: Ipv4Addr::new(255, 255, 255, 0) } }
    // Addresses set aside for examples, not anyone's.
    fn pretend() -> Vec<Card> { vec![card("en0", ip(192, 0, 2, 20))] }

    #[test]
    fn only_this_computer_until_the_owner_says_otherwise() {
        let w = Ways::default(); let all = |w: Ways<'_>| [None, Some(""), Some("127.0.0.1"), Some("localhost"), Some("::1"), Some("0.0.0.0"), Some("192.0.2.20")].map(|asked| host(Ways { asked, ..w }));
        let asked = ["127.0.0.1", "127.0.0.1", "127.0.0.1", "localhost", "::1", "0.0.0.0", "192.0.2.20"]; assert_eq!(all(w), asked); assert_eq!(all(Ways { home: true, secure: true, ..w }), asked); assert_eq!(all(Ways { home: true, trial: true, ..w }), asked);
        assert_eq!(all(Ways { home: true, ..w }), ["0.0.0.0", "0.0.0.0", "0.0.0.0", "0.0.0.0", "0.0.0.0", "0.0.0.0", "192.0.2.20"]); assert_eq!(all(Ways { home: true, desktop: true, ..w }), ["127.0.0.1"; 7]);
    }
    #[test]
    fn addresses_to_show() {
        let c = [card("en0", ip(192, 0, 2, 20)), card("wt0", ip(100, 74, 76, 17)), card("x", ip(100, 128, 0, 1))]; let w = Whereabouts::of(&c, "My-Mac.lan", false, 4649);
        assert_eq!(w.json(), json!({ "docker": false, "port": 4649, "name": "my-mac.local", "home": ["192.0.2.20", "100.128.0.1"], "away": ["100.74.76.17"] })); assert_eq!(Whereabouts::of(&c, "f00d", true, 1).json(), json!({ "docker": true, "port": 1, "name": null, "home": [], "away": [] }));
        for bad in ["", "私のマック", "a b"] { assert_eq!(Whereabouts::of(&c, bad, false, 1).name, None); }
    }
    #[test]
    fn a_phone_gets_a_link_only_when_it_could_open_it() {
        let net = Whereabouts { docker: false, port: 4649, name: None, home: vec![ip(127, 0, 0, 9)], away: vec![] }; let link = |h: &str, secure| phone_link(h.parse().ok(), secure, &net, 1); let open = Some("http://127.0.0.9:4649/".to_string());
        assert_eq!(link("0.0.0.0", false), open); assert_eq!(link("::", false), open); assert_eq!(link("127.0.0.9", false), open); assert_eq!(link("127.0.0.1", false), None); assert_eq!(link("0.0.0.0", true), None); assert_eq!(phone_link(None, false, &net, 1), None);
        assert_eq!(phone_link("0.0.0.0".parse().ok(), false, &Whereabouts { docker: true, ..net.clone() }, 1), None); assert_eq!(phone_link("0.0.0.0".parse().ok(), false, &Whereabouts { home: vec![], ..net }, 1), None);
        for (secure, quiet) in [(false, false), (true, true)] { let n = Nearby::new("127.0.0.1:4649".parse().unwrap(), secure, quiet); assert_eq!(n.greet(), None); assert_eq!(n.json()["listening"], false); assert_eq!(n.json()["name"], Value::Null); }
    }
    #[test]
    fn the_name_is_left_to_someone_else_at_home_who_has_it() {
        let a = Answerer { s: UdpSocket::bind("127.0.0.1:0").unwrap(), joined: vec![], o: Announce { cards: pretend, ..Default::default() } }; let from = |d| SocketAddrV4::new(ip(192, 0, 2, d), 5353); let theirs = answer(&[ip(192, 0, 2, 30)], NAME, None);
        assert!(a.taken(&theirs, from(30))); assert!(!a.taken(&theirs, from(20)), "that was us"); assert!(!a.taken(&theirs, SocketAddrV4::new(ip(198, 51, 100, 1), 5353)), "not from this network"); assert!(!a.taken(&question(NAME), from(30))); assert!(!a.taken(&answer(&[ip(192, 0, 2, 30)], "other.local", None), from(30)));
        assert!(!Card { mask: Ipv4Addr::UNSPECIFIED, ..pretend()[0].clone() }.near(ip(198, 51, 100, 1)), "a card with no mask isn't near everyone");
    }
}
