//! Asks an address for /api/status and passes on whatever it says. mobile/shared/address.js decides whether that's Kakueki, and has the words for each reason here.
use crate::server::{DEMO, Server, is_home, is_this_computer};
use serde_json::{Value, json};
use std::{io::{self, ErrorKind}, net::UdpSocket, sync::Arc, time::Duration};
use tauri::Url;
use ureq::{Agent, Error, tls::{RootCerts, TlsConfig}};

const MOST: u64 = 20_000;

/// Certificates are judged the way the system does it, so a home server's own certificate works once this computer trusts it. Nothing here can skip that.
#[allow(deprecated)] // names one TLS library, so that two aren't packed
fn agent() -> Agent {
    let tls = TlsConfig::builder().root_certs(RootCerts::PlatformVerifier).unversioned_rustls_crypto_provider(Arc::new(rustls::crypto::ring::default_provider())).build();
    Agent::config_builder().timeout_connect(Some(Duration::from_secs(7))).timeout_global(Some(Duration::from_secs(10))).max_redirects(0).max_redirects_will_error(false).http_status_as_error(false).proxy(None).user_agent(concat!("KakuekiLite/", env!("CARGO_PKG_VERSION"))).tls_config(tls).build().new_agent()
}

/// { status, url, body } or { failed }
pub fn check(s: &Server) -> Value {
    if !is_this_computer(&s.url) && !online() { return json!({ "failed": "offline" }); }
    let agent = agent(); let mut at = if s.is_demo() { s.url.clone() } else { s.url.join("api/status").unwrap() };
    // Redirects are followed by hand, so that one can't lead to an address the app wouldn't open itself.
    for _ in 0..5 {
        if Server::of(at.as_str()).is_none() { return json!({ "failed": "insecure" }); }
        let mut r = match agent.get(at.as_str()).call() { Ok(r) => r, Err(e) => return json!({ "failed": why(&e, &at) }) }; let status = r.status().as_u16();
        if let (300..=399, Some(next)) = (status, r.headers().get("location").and_then(|l| l.to_str().ok()).and_then(|l| at.join(l).ok())) { at = next; continue; }
        // The demo has no server behind it, so there's no status to ask for.
        if s.is_demo() && status == 200 { return json!({ "status": 200, "url": DEMO, "body": r#"{"user":null,"needsSetup":false,"signup":false}"# }); }
        let body = r.body_mut().with_config().limit(MOST).lossy_utf8(true).read_to_string().unwrap_or_default(); return json!({ "status": status, "url": at.as_str(), "body": body });
    }
    json!({ "failed": "other" })
}
/// The same answer, as a reason it can't be opened. Nothing means it can.
pub fn trouble(r: &Value) -> Option<&'static str> {
    const ALL: [&str; 9] = ["offline", "insecure", "other", "notfound", "refused", "timeout", "network", "cert", "tls"];
    if let Some(f) = r["failed"].as_str() { return Some(ALL.into_iter().find(|w| *w == f).unwrap_or("timeout")); }
    let s: Value = r["body"].as_str().and_then(|b| serde_json::from_str(b).ok()).unwrap_or_default();
    if r["status"] == 200 && s["needsSetup"].is_boolean() && s["signup"].is_boolean() && s.get("user").is_some() { return None; }
    Some(if matches!(r["status"].as_u64(), Some(502..=504)) { "asleep" } else { "other" })
}

fn why(e: &Error, at: &Url) -> &'static str {
    match e {
        Error::HostNotFound => "notfound", Error::Rustls(e) => secure(e), Error::Tls(_) => "tls", Error::Io(e) => io_why(e, at), Error::Http(_) | Error::Protocol(_) | Error::BodyExceedsLimit(_) => if at.scheme() == "https" { "tls" } else { "other" }, _ => "timeout",
    }
}
fn secure(e: &rustls::Error) -> &'static str { if matches!(e, rustls::Error::InvalidCertificate(_) | rustls::Error::NoCertificatesPresented) { "cert" } else { "tls" } }
fn io_why(e: &io::Error, at: &Url) -> &'static str {
    if let Some(e) = e.get_ref().and_then(|e| e.downcast_ref::<rustls::Error>()) { return secure(e); }
    match e.kind() {
        ErrorKind::ConnectionRefused => "refused", ErrorKind::NetworkUnreachable | ErrorKind::NetworkDown => "offline",
        // macOS says this when the person hasn't let the app use the home network, and also when that computer is asleep.
        ErrorKind::HostUnreachable if cfg!(target_os = "macos") && is_home(at) => "network",
        ErrorKind::InvalidData | ErrorKind::UnexpectedEof | ErrorKind::ConnectionReset => if at.scheme() == "https" { "tls" } else { "other" }, _ => "timeout",
    }
}
/// Whether this computer is on any network. Choosing a way out sends nothing.
fn online() -> bool { let way = |from: &str, to: &str| UdpSocket::bind(from).and_then(|s| s.connect(to)).is_ok(); way("0.0.0.0:0", "192.0.2.1:9") || way("[::]:0", "[2001:db8::1]:9") || way("0.0.0.0:0", "192.168.1.1:9") }

#[cfg(test)]
mod tests {
    use super::*;
    use std::{io::{Read, Write}, net::TcpListener, thread};
    fn serve(answers: Vec<String>) -> Server { let l = TcpListener::bind("127.0.0.1:0").unwrap(); let p = l.local_addr().unwrap().port(); thread::spawn(move || for a in answers { let (mut c, _) = l.accept().unwrap(); let _ = c.read(&mut [0; 4096]); let _ = c.write_all(a.as_bytes()); }); Server::of(&format!("http://127.0.0.1:{p}")).unwrap() }
    fn page(head: &str, body: &str) -> String { format!("HTTP/1.1 {head}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len()) }
    #[test] fn answers() {
        let good = r#"{"user":null,"needsSetup":false,"signup":true}"#; assert_eq!(trouble(&check(&serve(vec![page("200 OK", good)]))), None);
        for (a, w) in [(page("200 OK", "<title>Router</title>"), "other"), (page("200 OK", r#"{"user":null}"#), "other"), (page("404 Not Found", good), "other"), (page("502 Bad Gateway", ""), "asleep"), (page("302 Found\r\nLocation: http://kakueki.example.com/", ""), "insecure"), (page("302 Found\r\nLocation: file:///etc/hosts", ""), "insecure")] { assert_eq!(trouble(&check(&serve(vec![a]))), Some(w)); }
        assert_eq!(trouble(&check(&serve(vec![page("302 Found\r\nLocation: /api/status", ""), page("200 OK", good)]))), None);
    }
    #[test] fn nobody_there() {
        let free = { let l = TcpListener::bind("127.0.0.1:0").unwrap(); l.local_addr().unwrap().port() }; assert_eq!(check(&Server::of(&format!("http://127.0.0.1:{free}")).unwrap()), json!({ "failed": "refused" }));
        let plain = serve(vec![page("400 Bad Request", "")]); assert_eq!(check(&Server::of(&plain.url.as_str().replace("http:", "https:")).unwrap()), json!({ "failed": "tls" }));
    }
}
