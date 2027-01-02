//! The app's decisions, kept apart from the window so they can be tested without one. They follow desktop/src/rules.mjs.
use serde_json::Value;
use std::{io, net::TcpListener, path::{Path, PathBuf}, thread::sleep, time::Duration};
use tauri::{Url, webview::PermissionKind};

/// Also Electron's id for Kakueki. The data folder is named after it, so it can't be mistaken for the Electron app's folder, "Kakueki".
pub const ID: &str = "app.kakueki.desktop";
pub const FOLDER: &str = "Kakueki Data";

/// Only the microphone, and saving more than one file: Edge asks about the second one, and a no loses it without a word. A request for a camera as well is refused as a whole.
pub fn may_ask(kind: PermissionKind) -> bool { matches!(kind, PermissionKind::Microphone | PermissionKind::AutomaticDownloads) }
/// Web links open in the person's own browser. Anything else, such as file: or another program's links, is dropped.
pub fn opens_outside(url: &Url, home: &Url) -> bool { url.scheme() == "https" && url.origin() != home.origin() }

// ---- Where everything is kept
#[derive(Debug, PartialEq)] pub enum Home { /** This computer's own folder for apps. */ Usual, /** A portable copy keeps everything beside itself, so it can live on a USB stick. */ Beside(PathBuf), /** macOS runs a fresh download from a hidden, temporary place, so "beside itself" would be lost. */ Moved }
/// `marked` says this copy was built as a portable one. An AppImage always is.
pub fn portable_home(os: &str, exe: &Path, appimage: Option<&Path>, marked: bool) -> Home {
    let beside = |p: Option<&Path>| p.and_then(Path::parent).map_or(Home::Usual, |d| Home::Beside(d.join(FOLDER)));
    match os {
        "linux" => beside(appimage),
        "windows" if marked => beside(Some(exe)),
        "macos" if marked => { if exe.components().any(|c| c.as_os_str() == "AppTranslocation") { return Home::Moved; } beside(exe.ancestors().find(|p| p.extension().is_some_and(|e| e == "app"))) }
        _ => Home::Usual,
    }
}
pub fn can_keep(dir: &Path) -> bool { let probe = dir.join(".kakueki-test"); std::fs::create_dir_all(dir).and_then(|_| std::fs::write(&probe, "")).and_then(|_| std::fs::remove_file(&probe)).is_ok() }

// ---- The port
pub fn take(port: u16) -> io::Result<TcpListener> { let l = TcpListener::bind(("127.0.0.1", port))?; l.set_nonblocking(true)?; Ok(l) }
/// Browsers keep sign-ins and saved answers by address, and the port is part of it. So each copy picks a port once, below the range systems hand out to other programs, and stays with it.
/// The last answer says it's for now only, because the usual port is taken.
pub fn pick_port(saved: Option<u64>) -> io::Result<(TcpListener, u16, bool)> {
    let saved = saved.and_then(|p| u16::try_from(p).ok()).filter(|p| *p > 1023);
    if let Some(p) = saved { for _ in 0..30 { if let Ok(l) = take(p) { return Ok((l, p, false)); } sleep(Duration::from_millis(100)); } }
    for _ in 0..200 { let p = 20000 + u16::from_le_bytes(kakueki_server::accounts::random::<2>()) % 10000; if Some(p) != saved && let Ok(l) = take(p) { return Ok((l, p, saved.is_some())); } }
    Err(io::Error::other("No free port was found."))
}

// ---- Another Kakueki server
/// The address of another Kakueki, as someone might type it. Without "http", https is meant.
pub fn server_address(text: &str) -> Option<Url> {
    let t = text.trim(); if t.is_empty() || t.chars().count() > 300 || t.contains(char::is_whitespace) { return None; }
    let full = if t.contains("://") { t.to_string() } else { format!("https://{t}") };
    let u = Url::parse(&full).ok().filter(|u| matches!(u.scheme(), "http" | "https") && u.username().is_empty() && u.password().is_none() && u.has_host())?;
    Url::parse(&format!("{}/", u.origin().ascii_serialization())).ok()
}
pub fn looks_like_kakueki(s: &Value) -> bool { s["needsSetup"].is_boolean() && s["signup"].is_boolean() && s.get("user").is_some() }

/// The small window for choosing another server. It has no scripts: the form's answer is caught before it goes anywhere.
pub const ANSWER: &str = "https://connect.invalid/";
pub fn connect_page(value: &str) -> Url {
    let value: String = value.chars().map(|c| if matches!(c, '&' | '<' | '>' | '"') { format!("&#{};", c as u32) } else { c.to_string() }).collect();
    let html = format!(r#"<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action {ANSWER}"><title>Use another Kakueki server</title>
<style>:root{{color-scheme:light dark}}body{{font:16px/1.5 system-ui,sans-serif;margin:28px;background:Canvas;color:CanvasText}}h1{{font-size:21px;margin:0 0 8px}}p{{margin:0 0 14px}}label{{font-weight:600}}input{{box-sizing:border-box;width:100%;font:inherit;padding:10px 12px;margin:6px 0 14px;border:2px solid GrayText;border-radius:10px;background:Field;color:FieldText}}button{{font:inherit;font-weight:600;padding:10px 18px;border:0;border-radius:10px;background:#1f6aa8;color:#fff}}:focus-visible{{outline:3px solid #f0a020;outline-offset:2px}}.err{{font-weight:600}}.err:empty{{display:none}}</style>
<h1>Use another Kakueki server</h1><p>If you or someone you know already runs Kakueki, this app can open it. Your progress on this computer stays here, and isn't copied to the other server.</p>
<form action="{ANSWER}"><label for="a">Server address</label><input id="a" name="address" value="{}" placeholder="https://my-server.example" autocomplete="off" autocapitalize="off" spellcheck="false" required autofocus aria-describedby="e"><p class="err" id="e" role="alert"></p><button>Connect</button></form></html>"#, value);
    let mut u = String::from("data:text/html;charset=utf-8,"); for b in html.bytes() { if b.is_ascii_alphanumeric() { u.push(b as char) } else { u += &format!("%{b:02X}") } } Url::parse(&u).unwrap()
}
/// Says what's wrong in the page that's open. What was typed stays there, and a screen reader reads the message out.
pub fn explain(error: &str) -> String { format!("(()=>{{const i=document.getElementById('a'),e=document.getElementById('e');e.textContent='';setTimeout(()=>{{e.textContent={};i.setAttribute('aria-invalid','true');i.focus()}},50)}})()", Value::from(error)) }
pub fn answer_of(u: &Url) -> Option<String> { u.as_str().starts_with(ANSWER).then(|| u.query_pairs().find(|(k, _)| k == "address").map_or(String::new(), |(_, v)| v.into_owned())) }

// ---- The window
#[derive(Clone, Copy, Debug)] pub struct Area { pub x: f64, pub y: f64, pub w: f64, pub h: f64 }
#[derive(Debug, PartialEq)] pub struct Place { pub size: (f64, f64), pub least: (f64, f64), /** Which screen, and where on it. Nothing if that screen is gone. */ pub at: Option<(usize, f64, f64)> }
/// Puts the window back where it was, unless that screen is gone. The first area is the main screen.
pub fn place(saved: &Value, areas: &[Area]) -> Place {
    let n = |k: &str| saved[k].as_f64().filter(|v| v.is_finite()); let size = n("width").zip(n("height"));
    let on = size.zip(n("x").zip(n("y"))).and_then(|((w, _), (x, y))| areas.iter().position(|a| x + w > a.x + 80.0 && x < a.x + a.w - 80.0 && y >= a.y - 10.0 && y < a.y + a.h - 60.0).map(|i| (i, x, y)));
    let a = areas.get(on.map_or(0, |o| o.0)).copied().unwrap_or(Area { x: 0.0, y: 0.0, w: 1240.0, h: 880.0 }); let fit = |v: f64, lo: f64, hi: f64| v.min(hi).max(lo.min(hi)).round(); let (w, h) = size.unwrap_or((1240.0, 880.0));
    Place { size: (fit(w, 380.0, a.w), fit(h, 560.0, a.h)), least: (380f64.min(a.w), 560f64.min(a.h)), at: on }
}

/// A little text file the page made, like the recovery code. WebKitGTK asks about it as if it were a new page, before it's saved.
pub fn is_note(u: &Url) -> bool { cfg!(target_os = "linux") && u.as_str().starts_with("data:text/plain") }
/// "code.txt", then "code 2.txt", so nothing is ever replaced.
pub fn free_name(dir: &Path, name: &Path) -> PathBuf {
    let (stem, ext) = (name.file_stem().unwrap_or_default().to_string_lossy(), name.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default());
    (1..).map(|n| dir.join(if n == 1 { format!("{stem}{ext}") } else { format!("{stem} {n}{ext}") })).find(|p| !p.exists()).unwrap()
}
/// An AppImage points programs at the libraries inside it. The person's browser needs the system's own, so those paths are left out.
#[cfg(any(all(target_os = "linux", not(feature = "drive")), test))] pub fn outside_path(value: &str, inside: &str) -> Option<String> { let left: Vec<_> = value.split(':').filter(|p| !p.is_empty() && !p.starts_with(inside)).collect(); (!left.is_empty()).then(|| left.join(":")) }

pub fn shut_in(package: Option<&str>) -> bool { matches!(package, Some("flatpak" | "snap")) }

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    fn url(u: &str) -> Url { Url::parse(u).unwrap() }
    #[test] fn links() {
        let home = url("http://127.0.0.1:23456/"); for (u, yes) in [("https://github.com/x", true), ("http://example.org", false), ("file:///etc/hosts", false), ("smb://x/y", false), ("javascript:alert(1)", false), ("ms-settings:x", false)] { assert_eq!(opens_outside(&url(u), &home), yes, "{u}"); }
        assert!(!opens_outside(&url("https://kk.example/x"), &url("https://kk.example/"))); for u in ["http://127.0.0.1:23457/", "http://localhost:23456/", "http://127.0.0.1:23456@evil.example/", "https://127.0.0.1:23456/", "file:///etc/passwd"] { assert!(url(u).origin() != home.origin(), "{u}"); }
    }
    #[test] fn notes() { let is = |u: &str| is_note(&url(u)); assert_eq!(is("data:text/plain;charset=utf-8,hello"), cfg!(target_os = "linux")); for u in ["data:text/html,hello", "https://example.org/data:text/plain"] { assert!(!is(u)); } }
    #[test] fn microphone_only() { assert!(may_ask(PermissionKind::Microphone)); for k in [PermissionKind::Camera, PermissionKind::DisplayCapture, PermissionKind::Notifications, PermissionKind::Geolocation, PermissionKind::Other] { assert!(!may_ask(k)); } }
    #[test] fn ports() {
        let (l, p, guest) = pick_port(None).unwrap(); assert!((20000..30000).contains(&p) && !guest);
        let (_l2, p2, guest) = pick_port(Some(p.into())).unwrap(); assert!(p2 != p && guest); drop(l); let (_l3, p3, guest) = pick_port(Some(p.into())).unwrap(); assert!(p3 == p && !guest); assert!(!pick_port(Some(80)).unwrap().2);
    }
    #[test] fn names() { let d = std::env::temp_dir().join(format!("kk-names-{}", std::process::id())); std::fs::create_dir_all(&d).unwrap(); std::fs::write(d.join("a.txt"), "").unwrap(); assert_eq!(free_name(&d, Path::new("a.txt")), d.join("a 2.txt")); assert_eq!(free_name(&d, Path::new("b")), d.join("b")); assert!(can_keep(&d.join("new"))); assert!(!can_keep(&d.join("a.txt/x"))); std::fs::remove_dir_all(d).unwrap(); }
    #[test] fn homes() {
        let of = |os, exe: &str, image: Option<&str>, marked| portable_home(os, Path::new(exe), image.map(Path::new), marked); let at = |p: &str| Home::Beside(Path::new(p).join(FOLDER));
        assert_eq!(of("linux", "/usr/bin/kakueki", None, false), Home::Usual); assert_eq!(of("linux", "/tmp/.mount_1/kakueki", Some("/media/usb/K.AppImage"), false), at("/media/usb"));
        assert_eq!(of("windows", "/x/Kakueki.exe", None, false), Home::Usual); assert_eq!(of("windows", "/usb/Kakueki.exe", None, true), at("/usb"));
        let mac = "/Volumes/USB/Kakueki.app/Contents/MacOS/Kakueki"; assert_eq!(of("macos", mac, None, false), Home::Usual); assert_eq!(of("macos", mac, None, true), at("/Volumes/USB")); assert_eq!(of("macos", "/private/var/folders/x/T/AppTranslocation/1-2/d/Kakueki.app/Contents/MacOS/Kakueki", None, true), Home::Moved);
    }
    #[test] fn addresses() {
        for (t, to) in [("kk.example", "https://kk.example/"), (" https://kk.example/#/x ", "https://kk.example/"), ("http://192.168.1.20:4649/", "http://192.168.1.20:4649/"), ("kk.example:8443", "https://kk.example:8443/")] { assert_eq!(server_address(t).unwrap().as_str(), to, "{t}"); }
        for t in ["", "file:///x", "javascript:alert(1)", "two words", "https://me:pw@kk.example", &"x".repeat(301)] { assert!(server_address(t).is_none(), "{t}"); }
        assert!(looks_like_kakueki(&json!({ "user": null, "needsSetup": false, "signup": false }))); for s in [json!(null), json!({}), json!("x"), json!({ "needsSetup": true })] { assert!(!looks_like_kakueki(&s)); }
    }
    #[test] fn connecting() {
        let p = connect_page("\"><script>x</script>"); let html = String::from_utf8(p.path().split_once(',').unwrap().1.split('%').enumerate().flat_map(|(i, s)| if i == 0 { s.as_bytes().to_vec() } else { [vec![u8::from_str_radix(&s[..2], 16).unwrap()], s.as_bytes()[2..].to_vec()].concat() }).collect()).unwrap();
        assert!(!html.contains("<script") && html.contains("default-src 'none'") && html.contains("role=\"alert\""));
        assert_eq!(answer_of(&url("https://connect.invalid/?address=kk.example%3A1")).as_deref(), Some("kk.example:1")); assert!(answer_of(&url("https://connect.invalid.evil.example/?address=x")).is_none());
    }
    #[test] fn windows() {
        let (a, b) = (Area { x: 0.0, y: 25.0, w: 1440.0, h: 850.0 }, Area { x: 1440.0, y: 0.0, w: 1920.0, h: 1080.0 }); assert_eq!(place(&json!(null), &[a]), Place { size: (1240.0, 850.0), least: (380.0, 560.0), at: None });
        assert_eq!(place(&json!(null), &[Area { x: 0.0, y: 0.0, w: 360.0, h: 500.0 }]), Place { size: (360.0, 500.0), least: (360.0, 500.0), at: None });
        let far = json!({ "x": 1600, "y": 50, "width": 1000, "height": 700 }); assert_eq!(place(&far, &[a, b]), Place { size: (1000.0, 700.0), least: (380.0, 560.0), at: Some((1, 1600.0, 50.0)) }); assert_eq!(place(&far, &[a]).at, None, "that screen was unplugged"); assert_eq!(place(&json!({ "width": "x" }), &[a]).size.0, 1240.0); assert_eq!(place(&json!(null), &[]).size, (1240.0, 880.0));
    }
    #[test] fn clean_paths() { assert_eq!(outside_path("/tmp/.mount_1/lib:/usr/lib", "/tmp/.mount_1").as_deref(), Some("/usr/lib")); assert_eq!(outside_path("/tmp/.mount_1/lib:", "/tmp/.mount_1"), None); }
}
#[test] fn packages() { assert!(shut_in(Some("flatpak")) && shut_in(Some("snap"))); for p in [None, Some("deb"), Some("appimage"), Some("")] { assert!(!shut_in(p)); } }
