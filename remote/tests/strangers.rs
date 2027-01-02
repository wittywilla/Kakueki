//! What someone finds out who knows everything about a server except a key it has approved.
#![cfg(feature = "meet")]
use iroh::{Endpoint, EndpointAddr, RelayMode, RelayUrl, SecretKey, TransportAddr, endpoint::presets};
use iroh_relay::server::{RelayConfig, Server, ServerConfig};
use kakueki_remote::{JOIN, Net, WEB, away, home::Home, near, own_key};
use std::{net::SocketAddr, path::PathBuf, time::Duration};
use tokio::time::timeout;

async fn meeting_point() -> (Server, RelayUrl) { let mut c = ServerConfig::default(); c.relay = Some(RelayConfig::new(SocketAddr::from(([127, 0, 0, 1], 0)))); let s = Server::spawn(c).await.unwrap(); let u = format!("http://{}", s.http_addr().unwrap()).parse().unwrap(); (s, u) }
fn folder(n: &str) -> PathBuf { let d = std::env::temp_dir().join(format!("kk-remote-{}-{n}", std::process::id())); let _ = std::fs::remove_dir_all(&d); std::fs::create_dir_all(&d).unwrap(); d }
fn here(meet: &RelayUrl) -> Net { Net { meet: Some(meet.clone()), only_here: true, ..Net::default() } }
async fn stranger(meet: &RelayUrl, n: u8) -> Endpoint { let e = Endpoint::builder(presets::Minimal).secret_key(SecretKey::from_bytes(&[n; 32])).clear_ip_transports().bind_addr("127.0.0.1:0").unwrap().relay_mode(RelayMode::custom([meet.clone()])).bind().await.unwrap(); timeout(Duration::from_secs(20), e.online()).await.expect("no meeting point"); e }
const NOBODY: &str = "127.0.0.1:9";

#[tokio::test(flavor = "multi_thread")]
async fn through_the_meeting_point_a_stranger_hears_nothing_at_all() {
    let (_s, meet) = meeting_point().await; let d = folder("silent"); let h = Home::open(&d, NOBODY.parse().unwrap(), here(&meet)).await.unwrap(); h.online().await;
    let e = stranger(&meet, 1).await; let to = EndpointAddr::new(h.id()).with_relay_url(meet.clone());
    // Even while an invitation is open, because joining only works at home.
    h.invite(Duration::from_secs(60));
    for what in [WEB, JOIN] { assert!(!matches!(timeout(Duration::from_secs(4), e.connect(to.clone(), what)).await, Ok(Ok(_))), "a stranger got an answer"); }
    let learned: Vec<_> = e.remote_info(h.id()).await.map(|i| i.addrs().filter(|a| matches!(a.addr(), TransportAddr::Ip(_))).map(|a| format!("{a:?}")).collect()).unwrap_or_default();
    assert!(learned.is_empty(), "a stranger learned where the server is: {learned:?}");
    // The same address, the same way, with a key that's approved: that's the only difference.
    h.allow(e.id(), "Friend").unwrap(); let c = timeout(Duration::from_secs(10), e.connect(to, WEB)).await.unwrap().unwrap(); assert!(timeout(Duration::from_secs(5), c.accept_uni()).await.unwrap().is_ok());
    h.close().await; e.close().await; let _ = std::fs::remove_dir_all(d);
}

#[tokio::test(flavor = "multi_thread")]
async fn on_the_same_network_a_stranger_is_shut_out_without_a_word() {
    let (_s, meet) = meeting_point().await; let d = folder("near"); let h = Home::open(&d, NOBODY.parse().unwrap(), here(&meet)).await.unwrap(); let e = stranger(&meet, 2).await;
    let to = EndpointAddr::new(h.id()).with_addrs(h.at().into_iter().map(TransportAddr::Ip)); assert!(!h.at().is_empty());
    if let Ok(Ok(c)) = timeout(Duration::from_secs(5), e.connect(to.clone(), WEB)).await {
        let why = timeout(Duration::from_secs(5), c.closed()).await.expect("left open").to_string(); assert!(!why.to_lowercase().contains("kakueki") && !why.contains("removed"), "{why}"); assert!(c.accept_uni().await.is_err());
    }
    // With no invitation, the server doesn't even admit that joining exists.
    assert!(!matches!(timeout(Duration::from_secs(5), e.connect(to, JOIN)).await, Ok(Ok(_)))); assert!(h.devices().is_empty());
    h.close().await; e.close().await; let _ = std::fs::remove_dir_all(d);
}

#[tokio::test(flavor = "multi_thread")]
async fn a_code_works_once_for_a_while_and_never_by_guessing() {
    let (_s, meet) = meeting_point().await; let (d, a, b) = (folder("code"), folder("code-a"), folder("code-b")); let h = Home::open(&d, NOBODY.parse().unwrap(), here(&meet)).await.unwrap(); let net = here(&meet);
    let good = h.invite(Duration::from_secs(60)); away::join(&a, own_key(&a).unwrap(), &good, "Phone", &net).await.unwrap(); assert!(away::join(&b, own_key(&b).unwrap(), &good, "Again", &net).await.is_err()); assert_eq!(h.devices().len(), 1);
    let real = h.invite(Duration::from_secs(60)); let mut wrong = real.clone(); wrong.secret = "0".repeat(32); for _ in 0..5 { assert!(away::join(&b, own_key(&b).unwrap(), &wrong, "Guess", &net).await.is_err()); }
    assert!(away::join(&b, own_key(&b).unwrap(), &real, "Late", &net).await.is_err(), "five wrong tries should end the invitation");
    let old = h.invite(Duration::from_millis(300)); tokio::time::sleep(Duration::from_millis(600)).await; assert!(away::join(&b, own_key(&b).unwrap(), &old, "Old", &net).await.is_err());
    // A real code for a server that isn't this one: whoever answers has to have that server's key.
    let mut fake = h.invite(Duration::from_secs(60)); fake.server = SecretKey::from_bytes(&[9; 32]).public(); assert!(away::join(&b, own_key(&b).unwrap(), &fake, "Fooled", &net).await.is_err()); assert_eq!(h.devices().len(), 1);
    h.close().await; for x in [d, a, b] { let _ = std::fs::remove_dir_all(x); }
}

// The owner opened a port, so strangers can reach it. They still get nothing, and being approved only ever happens at home.
#[tokio::test(flavor = "multi_thread")]
async fn from_the_internet_an_open_port_helps_only_approved_devices() {
    let d = folder("open"); let e = Endpoint::builder(presets::Minimal).secret_key(SecretKey::from_bytes(&[4; 32])).clear_ip_transports().bind_addr("127.0.0.1:0").unwrap().relay_mode(RelayMode::Disabled).bind().await.unwrap();
    let closed = Home::open(&d, NOBODY.parse().unwrap(), Net { only_here: true, far: true, ..Net::default() }).await.unwrap(); let to = |h: &Home| EndpointAddr::new(h.id()).with_addrs(h.at().into_iter().map(TransportAddr::Ip)); closed.allow(e.id(), "Friend").unwrap();
    assert!(!matches!(timeout(Duration::from_secs(4), e.connect(to(&closed), WEB)).await, Ok(Ok(_))), "no port was opened, so not even a friend is heard"); closed.remove(e.id()).unwrap(); closed.close().await;
    let h = Home::open(&d, NOBODY.parse().unwrap(), Net { only_here: true, far: true, out: vec!["home.example:4650".into()], ..Net::default() }).await.unwrap(); let code = h.invite(Duration::from_secs(60));
    for what in [WEB, JOIN] { if let Ok(Ok(c)) = timeout(Duration::from_secs(5), e.connect(to(&h), what)).await { timeout(Duration::from_secs(5), c.closed()).await.expect("left open"); assert!(c.accept_uni().await.is_err()); } }
    let a = folder("open-a"); assert!(away::join(&a, own_key(&a).unwrap(), &code, "From far", &Net { only_here: true, ..Net::default() }).await.is_err(), "a real code works only at home"); assert!(h.devices().is_empty());
    // A burst of rubbish from the internet doesn't keep a friend out.
    h.allow(e.id(), "Friend").unwrap(); let s = tokio::net::UdpSocket::bind("127.0.0.1:0").await.unwrap(); for _ in 0..2000 { let _ = s.send_to(&[0xc3; 1200], h.at()[0]).await; }
    let c = timeout(Duration::from_secs(10), e.connect(to(&h), WEB)).await.unwrap().unwrap(); assert!(timeout(Duration::from_secs(5), c.accept_uni()).await.unwrap().is_ok()); assert!(h.devices()[&e.id().to_string()].away > 0, "the owner can see that it works");
    h.close().await; e.close().await; for x in [d, a] { let _ = std::fs::remove_dir_all(x); }
}

#[cfg(unix)]
#[tokio::test(flavor = "multi_thread")]
async fn keys_are_private_files_and_a_damaged_list_lets_nobody_in() {
    use std::os::unix::fs::PermissionsExt; let (_s, meet) = meeting_point().await; let d = folder("files"); let h = Home::open(&d, NOBODY.parse().unwrap(), here(&meet)).await.unwrap(); h.allow(SecretKey::from_bytes(&[3; 32]).public(), "x").unwrap(); let id = h.id(); h.close().await;
    for f in ["remote.key", "devices.json"] { assert_eq!(std::fs::metadata(d.join(f)).unwrap().permissions().mode() & 0o777, 0o600, "{f}"); }
    std::fs::write(d.join("devices.json"), "{oops").unwrap(); assert!(Home::open(&d, NOBODY.parse().unwrap(), here(&meet)).await.is_err());
    std::fs::write(d.join("devices.json"), "{}").unwrap(); let h = Home::open(&d, NOBODY.parse().unwrap(), here(&meet)).await.unwrap(); assert_eq!(h.id(), id, "the server keeps its name"); h.close().await; let _ = std::fs::remove_dir_all(d);
}

#[test] fn home_and_the_internet_are_told_apart() {
    for a in ["127.0.0.1", "10.1.2.3", "192.168.1.9", "172.16.0.1", "169.254.3.4", "::1", "fd12::1", "fe80::1", "::ffff:192.168.1.9"] { assert!(near(a.parse().unwrap()), "{a}"); }
    for a in ["8.8.8.8", "172.32.0.1", "100.64.0.1", "2001:db8::1", "::ffff:8.8.8.8", "0.0.0.0"] { assert!(!near(a.parse().unwrap()), "{a}"); }
}
