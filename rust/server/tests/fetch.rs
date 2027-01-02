//! The downloader by itself. rust/test/downloads.test.js tries it through the whole server.
#![cfg_attr(not(debug_assertions), allow(unused))] // a release build can't reach the test site, so some of these aren't in it
use kakueki_server::fetch::{Trouble, Want, allowed, fetch, read};
use std::{cell::Cell, fs, io::{ErrorKind, Read, Write}, net::TcpListener, path::PathBuf, thread, time::{Duration, Instant}};

const SUM: &str = "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"; // hello
/// A site that says each of these to one visitor, then stays on the line for a while.
fn site(says: Vec<&'static str>, stay: u64) -> String {
    let l = TcpListener::bind("127.0.0.1:0").unwrap(); let at = format!("http://{}/f", l.local_addr().unwrap());
    thread::spawn(move || for say in says { let (mut s, _) = l.accept().unwrap(); let _ = s.read(&mut [0; 2048]); let _ = s.write_all(say.as_bytes()); thread::sleep(Duration::from_millis(stay)); }); at
}
fn folder(name: &str) -> PathBuf { let d = std::env::temp_dir().join(format!("kk-fetch-{name}-{}", std::process::id())); let _ = fs::remove_dir_all(&d); d }

#[test]
fn only_https_is_allowed() {
    for (u, yes) in [("https://github.com/x", true), ("http://github.com/x", false), ("http://localhost/x", false), ("http://127.0.0.1.example.com/x", false), ("ftp://github.com/x", false), ("file:///etc/hosts", false), ("http://127.0.0.1:5/x", cfg!(debug_assertions))] { assert_eq!(allowed(&u.parse().unwrap()), yes, "{u}"); }
}
#[test]
fn a_full_disk_has_its_own_name() { assert!(matches!(Trouble::from(std::io::Error::from(ErrorKind::StorageFull)), Trouble::Full)); assert!(matches!(Trouble::from(std::io::Error::from(ErrorKind::PermissionDenied)), Trouble::Stopped(_))); }
#[cfg(debug_assertions)] #[test]
fn a_site_that_goes_quiet_is_given_up_on_and_carried_on_later() {
    let dir = folder("quiet"); let (part, to) = (dir.join("f.part"), dir.join("f")); let at = site(vec!["HTTP/1.1 200 OK\r\ncontent-length: 5\r\n\r\nhel", "HTTP/1.1 206 Partial Content\r\ncontent-length: 2\r\ncontent-range: bytes 3-4/5\r\n\r\nlo"], 900);
    let mut w = Want::new(&at, 5, SUM); w.quiet = Duration::from_millis(200); let (seen, began) = (Cell::new(0), Instant::now());
    assert!(matches!(fetch(&w, &part, &to, &|n| seen.set(n)), Err(Trouble::Stopped(_)))); assert!(began.elapsed() < Duration::from_millis(800)); assert_eq!((seen.get(), to.exists(), fs::read(&part).unwrap()), (3, false, b"hel".to_vec()));
    w.quiet = Duration::from_secs(5); fetch(&w, &part, &to, &|n| seen.set(n)).unwrap(); assert_eq!((seen.get(), part.exists(), fs::read(&to).unwrap()), (5, false, b"hello".to_vec())); fs::remove_dir_all(dir).unwrap();
}
#[cfg(debug_assertions)] #[test]
fn two_downloads_never_share_a_file() {
    let dir = folder("two"); fs::create_dir_all(&dir).unwrap(); let (part, to) = (dir.join("f.part"), dir.join("f")); fs::write(&part, "he").unwrap(); let held = fs::File::open(&part).unwrap(); held.lock().unwrap();
    assert!(matches!(fetch(&Want::new("http://127.0.0.1:9/f", 5, SUM), &part, &to, &|_| ()), Err(Trouble::Stopped(_)))); assert_eq!(fs::metadata(&part).unwrap().len(), 2); drop(held); fs::remove_dir_all(dir).unwrap();
}
#[cfg(debug_assertions)] #[test]
fn short_answers_have_a_limit() {
    let at = site(vec!["HTTP/1.1 404 Not Found\r\ncontent-length: 2\r\n\r\n{}", "HTTP/1.1 200 OK\r\n\r\n0123456789"], 0); let s = Duration::from_secs(5);
    assert_eq!(read(&at, "*/*", 9, s).unwrap(), (404, b"{}".to_vec())); assert!(matches!(read(&at, "*/*", 9, s), Err(Trouble::Damaged)));
}
/// Run by hand, because it needs the internet: cargo test --test fetch -- --ignored
#[test] #[ignore]
fn real_sites_and_bad_certificates() {
    let s = Duration::from_secs(30); let (n, b) = read("https://api.github.com/repos/wittywilla/Kakueki", "application/vnd.github+json", 1_000_000, s).unwrap(); assert!(n == 200 && b.starts_with(b"{"), "{n}");
    for bad in ["expired", "wrong.host", "self-signed", "untrusted-root"] { let e = read(&format!("https://{bad}.badssl.com/"), "*/*", 1_000_000, s).unwrap_err(); println!("{bad}: {e}"); assert!(matches!(&e, Trouble::Unreachable(why) if why.contains("certificate")), "{bad}: {e}"); }
}
