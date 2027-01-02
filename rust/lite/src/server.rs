//! Which addresses the app may open. `isHome` in mobile/shared/address.js, Server.swift and Server.kt hold the same rules, and mobile/test/addresses.json checks them all.
use std::net::{Ipv4Addr, Ipv6Addr};
use tauri::Url;

pub const DEMO: &str = "https://kakueki.app/demo/";

/// The one server this app talks to. Everything else opens in the browser.
#[derive(Clone, Debug, PartialEq)] pub struct Server { pub url: Url }
impl Server {
    /// Nothing unless the address is https, or plain http on a home or private network. The website's own address means the demo.
    pub fn of(text: &str) -> Option<Self> {
        let u = Url::parse(text).ok().filter(|u| u.username().is_empty() && u.password().is_none() && u.has_host())?; if !(u.scheme() == "https" || u.scheme() == "http" && is_home(&u)) { return None; }
        let root = u.join("/").ok()?; Some(Self { url: if root.as_str() == "https://kakueki.app/" { Url::parse(DEMO).unwrap() } else { root } })
    }
    pub fn is_demo(&self) -> bool { self.url.as_str() == DEMO }
    pub fn owns(&self, u: &Url) -> bool { matches!(u.scheme(), "http" | "https") && self.shares_origin(u) && u.username().is_empty() && u.password().is_none() && u.path().starts_with(self.url.path()) }
    /// Also true of a blob: address the server's page made.
    pub fn shares_origin(&self, u: &Url) -> bool { u.origin() == self.url.origin() }
    /// How people know it: kakueki.example.com, or 192.168.1.20:4649.
    pub fn name(&self) -> String { let h = self.url.host_str().unwrap_or_default(); self.url.port().map_or(h.into(), |p| format!("{h}:{p}")) }
}
/// Names and numbers that only exist on a home or private network. 100.64 to 100.127 is Tailscale's.
pub fn is_home(u: &Url) -> bool {
    let h = u.host_str().unwrap_or_default();
    if let Ok(a) = h.parse::<Ipv4Addr>() { let [x, y, ..] = a.octets(); return a.is_private() || a.is_loopback() || a.is_link_local() || x == 100 && (64..128).contains(&y); }
    if let Ok(a) = h.trim_matches(['[', ']']).parse::<Ipv6Addr>() { return a.is_loopback() || a.is_unique_local() || a.is_unicast_link_local(); }
    !h.is_empty() && (h == "localhost" || h.ends_with(".local") || !h.contains('.'))
}
pub fn is_this_computer(u: &Url) -> bool { matches!(u.host_str(), Some("localhost" | "[::1]")) || u.host_str().and_then(|h| h.parse::<Ipv4Addr>().ok()).is_some_and(|a| a.is_loopback()) }

#[cfg(test)]
mod tests {
    use super::*;
    fn url(u: &str) -> Url { Url::parse(u).unwrap() }
    #[test] fn the_same_rules_as_the_phones() {
        let all: serde_json::Value = serde_json::from_str(include_str!("../../../mobile/test/addresses.json")).unwrap();
        for (u, ok) in all["open"].as_object().unwrap() { assert_eq!(Server::of(u).is_some(), ok.as_bool().unwrap(), "{u}"); }
        for (k, yes) in [("same", true), ("other", false)] { for p in all[k].as_array().unwrap() { let (a, b) = (p[0].as_str().unwrap(), p[1].as_str().unwrap()); assert_eq!(Server::of(a).unwrap().owns(&url(b)), yes, "{a} {b}"); } }
    }
    #[test] fn tricks() {
        for u in ["http://2130706433.example/", "http://[::ffff:8.8.8.8]/", "http://localhost.evil.example/", "http://134744072/", "data:text/html,x", "blob:https://a.example/1"] { assert!(Server::of(u).is_none(), "{u}"); }
        assert_eq!(Server::of("http://0x7f.1:4649/x?y#z").unwrap().url.as_str(), "http://127.0.0.1:4649/"); assert!(Server::of("https://kakueki.app").unwrap().is_demo());
        let s = Server::of("https://a.example").unwrap(); assert!(s.shares_origin(&url("blob:https://a.example/1")) && !s.owns(&url("blob:https://a.example/1"))); assert!(!s.shares_origin(&url("blob:https://b.example/1")) && !s.owns(&url("data:text/plain,x")));
        assert_eq!(Server::of("http://192.168.1.20:4649").unwrap().name(), "192.168.1.20:4649");
    }
}
