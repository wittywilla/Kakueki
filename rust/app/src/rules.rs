//! The app's decisions, kept apart from the window so they can be tested without one. They follow desktop/src/rules.mjs.
use std::{io, net::TcpListener, path::{Path, PathBuf}, thread::sleep, time::Duration};
use tauri::{Url, webview::PermissionKind};

/// Only the microphone. A request for a camera as well is refused as a whole.
pub fn may_ask(kind: PermissionKind) -> bool { kind == PermissionKind::Microphone }
pub fn opens_outside(url: &Url) -> bool { url.scheme() == "https" }

fn take(port: u16) -> io::Result<TcpListener> { let l = TcpListener::bind(("127.0.0.1", port))?; l.set_nonblocking(true)?; Ok(l) }
/// The saved port, or a new one below the range systems hand out to other programs. The last answer says it's for now only, because the usual port is taken.
pub fn pick_port(saved: Option<u64>) -> io::Result<(TcpListener, u16, bool)> {
    let saved = saved.and_then(|p| u16::try_from(p).ok()).filter(|p| *p > 1023);
    if let Some(p) = saved { for _ in 0..20 { if let Ok(l) = take(p) { return Ok((l, p, false)); } sleep(Duration::from_millis(100)); } }
    for _ in 0..200 { let p = 20000 + u16::from_le_bytes(kakueki_server::accounts::random::<2>()) % 10000; if Some(p) != saved && let Ok(l) = take(p) { return Ok((l, p, saved.is_some())); } }
    Err(io::Error::other("No free port was found."))
}
/// A little text file the page made, like the recovery code. WebKitGTK asks about it as if it were a new page, before it's saved.
pub fn is_note(u: &Url) -> bool { cfg!(target_os = "linux") && u.as_str().starts_with("data:text/plain") }
/// "code.txt", then "code 2.txt", so nothing is ever replaced.
pub fn free_name(dir: &Path, name: &Path) -> PathBuf {
    let (stem, ext) = (name.file_stem().unwrap_or_default().to_string_lossy(), name.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default());
    (1..).map(|n| dir.join(if n == 1 { format!("{stem}{ext}") } else { format!("{stem} {n}{ext}") })).find(|p| !p.exists()).unwrap()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn links() { for (u, yes) in [("https://github.com/x", true), ("http://example.org", false), ("file:///etc/hosts", false), ("smb://x/y", false)] { assert_eq!(opens_outside(&Url::parse(u).unwrap()), yes, "{u}"); } }
    #[test] fn notes() { let is = |u: &str| is_note(&Url::parse(u).unwrap()); assert_eq!(is("data:text/plain;charset=utf-8,hello"), cfg!(target_os = "linux")); for u in ["data:text/html,hello", "https://example.org/data:text/plain"] { assert!(!is(u)); } }
    #[test] fn microphone_only() { assert!(may_ask(PermissionKind::Microphone)); for k in [PermissionKind::Camera, PermissionKind::DisplayCapture, PermissionKind::Notifications, PermissionKind::Geolocation, PermissionKind::Other] { assert!(!may_ask(k)); } }
    #[test] fn ports() {
        let (l, p, guest) = pick_port(None).unwrap(); assert!((20000..30000).contains(&p) && !guest);
        let (_l2, p2, guest) = pick_port(Some(p.into())).unwrap(); assert!(p2 != p && guest); drop(l); let (_l3, p3, guest) = pick_port(Some(p.into())).unwrap(); assert!(p3 == p && !guest); assert!(!pick_port(Some(80)).unwrap().2);
    }
    #[test] fn names() { let d = std::env::temp_dir().join(format!("kk-names-{}", std::process::id())); std::fs::create_dir_all(&d).unwrap(); std::fs::write(d.join("a.txt"), "").unwrap(); assert_eq!(free_name(&d, Path::new("a.txt")), d.join("a 2.txt")); assert_eq!(free_name(&d, Path::new("b")), d.join("b")); std::fs::remove_dir_all(d).unwrap(); }
}
