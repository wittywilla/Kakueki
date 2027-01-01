//! Brings progress over from the Electron app. The old folder is only ever read: everything is copied to a folder of its own first, and checked there.
use crate::rules::looks_like_kakueki;
use kakueki_server::AnyError;
use rusqlite::Connection;
use serde_json::{Value, json};
use std::{fs, io, path::Path, time::{Duration, SystemTime}};

#[derive(Debug, PartialEq)] pub enum Carried { /** There's nothing to bring, or there's progress here already. */ Nothing, /** How many accounts came over. */ Yes(i64), /** The old app is open. */ Open }
const DB: &str = "kakueki.db";

/// Where the Electron app kept everything: "Kakueki" in Application Support, %APPDATA% or ~/.config. A Flatpak is given that one folder to read, and has a different ~/.config of its own.
#[cfg(not(feature = "drive"))] pub fn old_home() -> Option<std::path::PathBuf> {
    let dir = if std::env::var("KAKUEKI_PACKAGE").is_ok_and(|p| p == "flatpak") { std::env::var_os("HOST_XDG_CONFIG_HOME").map(Into::into).or_else(|| Some(dirs::home_dir()?.join(".config"))) } else { dirs::config_dir() };
    dir.map(|d| d.join("Kakueki"))
}

/// Brings everything in `old` to `new`, if `new` has no progress yet. `notes` are this app's own, and gain the old app's server and window.
pub fn carry(old: &Path, new: &Path, notes: &mut Value) -> Result<Carried, AnyError> {
    let (from, to) = (old.join("data"), new.join("data")); if to.join(DB).exists() || notes.get("carried").is_some() { return Ok(Carried::Nothing); }
    let was: Value = fs::read(old.join("desktop.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or(Value::Null);
    let bring = |notes: &mut Value| for k in ["server", "window"] { if notes.get(k).is_none() && let Some(v) = was.get(k) { notes[k] = v.clone(); } };
    if !from.join(DB).exists() { bring(notes); return Ok(Carried::Nothing); }
    if is_open(&was) { return Ok(Carried::Open); }
    let stage = new.join("data-coming"); if stage.exists() { fs::remove_dir_all(&stage)?; } // left by a copy that was cut short
    let done = (|| -> Result<i64, AnyError> {
        let before = stamp(&from); copy(&from, &stage)?; if stamp(&from) != before { return Err("Something changed the old app's files while they were being copied.".into()); }
        let db = Connection::open(stage.join(DB))?; let health: String = db.query_row("PRAGMA quick_check", [], |r| r.get(0))?; if health != "ok" { return Err(format!("The old app's progress file is damaged: {health}").into()); }
        let n = db.query_row("SELECT count(*) FROM users", [], |r| r.get(0))?; db.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |_| Ok(()))?; db.close().map_err(|(_, e)| e)?; Ok(n)
    })();
    let n = match done { Ok(n) => n, Err(e) => { let _ = fs::remove_dir_all(&stage); return Err(e); } };
    // Without a database in it, a data folder here holds nothing but empty folders or downloads, and it's put aside, not deleted.
    if to.exists() { fs::rename(&to, crate::rules::free_name(new, Path::new("data-before")))?; }
    fs::rename(&stage, &to)?; bring(notes); notes["carried"] = json!(true); Ok(Carried::Yes(n))
}

/// A portable copy's folder is used where it is, by both apps. The first time, a copy of the progress is put with the other backups.
pub fn keep_copy(home: &Path, notes: &mut Value) -> Result<(), AnyError> {
    let data = home.join("data"); if notes.get("carried").is_some() { return Ok(()); }
    if data.join(DB).exists() { let to = data.join("backups"); fs::create_dir_all(&to)?; let f = to.join("before-the-new-app.db"); if !f.exists() { Connection::open(data.join(DB))?.execute("VACUUM INTO ?", [f.to_string_lossy()])?; } }
    notes["carried"] = json!(true); Ok(())
}

/// The old app answers on its own port while it's open.
fn is_open(was: &Value) -> bool {
    let Some(port) = was["port"].as_u64().filter(|p| (1024..65536).contains(p)) else { return false };
    let Ok(mut r) = ureq::Agent::config_builder().timeout_global(Some(Duration::from_secs(3))).max_redirects(0).build().new_agent().get(format!("http://127.0.0.1:{port}/api/status")).call() else { return false };
    r.body_mut().read_to_string().ok().and_then(|t| serde_json::from_str(&t).ok()).is_some_and(|s| looks_like_kakueki(&s))
}
fn stamp(data: &Path) -> Vec<Option<(u64, SystemTime)>> { ["", "-wal"].iter().map(|e| fs::metadata(data.join(format!("{DB}{e}"))).ok().and_then(|m| Some((m.len(), m.modified().ok()?)))).collect() }
/// Files and folders only. A shortcut to somewhere else isn't followed.
fn copy(from: &Path, to: &Path) -> io::Result<()> {
    fs::create_dir_all(to)?;
    for e in fs::read_dir(from)? { let e = e?; let (kind, name) = (e.file_type()?, e.file_name()); if kind.is_dir() { copy(&e.path(), &to.join(name))?; } else if kind.is_file() && name != "kakueki.db-shm" { fs::copy(e.path(), to.join(name))?; } }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{collections::BTreeMap, io::{Read, Write}, net::TcpListener, path::PathBuf};
    struct Dir(PathBuf);
    impl Dir { fn new(n: &str) -> Dir { let d = std::env::temp_dir().join(format!("kk-carry-{n}-{}", std::process::id())); let _ = fs::remove_dir_all(&d); fs::create_dir_all(&d).unwrap(); Dir(d) } }
    impl Drop for Dir { fn drop(&mut self) { let _ = fs::remove_dir_all(&self.0); } }
    /// Every file with its bytes, to show that nothing changed.
    fn all(d: &Path) -> BTreeMap<PathBuf, Vec<u8>> { let mut m = BTreeMap::new(); for e in fs::read_dir(d).unwrap() { let p = e.unwrap().path(); if p.is_dir() { m.extend(all(&p)); } else { let b = fs::read(&p).unwrap(); m.insert(p, b); } } m }
    /// An old folder as it is after a crash: the newest answers are still in the -wal file.
    fn old(d: &Path) -> PathBuf {
        let o = d.join("Kakueki"); fs::create_dir_all(o.join("data/recordings")).unwrap(); fs::write(o.join("data/recordings/v.bin"), "voice").unwrap(); fs::write(o.join("Cookies"), "chromium").unwrap(); fs::write(o.join("desktop.json"), r#"{"port":1,"server":"https://kk.example","window":{"width":900}}"#).unwrap();
        let live = d.join("live"); fs::create_dir_all(&live).unwrap(); let db = Connection::open(live.join(DB)).unwrap(); db.execute_batch("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0; CREATE TABLE users(name); INSERT INTO users VALUES('a'),('b')").unwrap();
        for e in ["", "-wal"] { fs::copy(live.join(format!("{DB}{e}")), o.join(format!("data/{DB}{e}"))).unwrap(); } assert!(fs::metadata(o.join("data/kakueki.db-wal")).unwrap().len() > 0); o
    }
    #[test] fn brings_everything_once_and_leaves_the_old_folder_alone() {
        let d = Dir::new("ok"); let (o, n) = (old(&d.0), d.0.join("new")); fs::create_dir_all(n.join("data")).unwrap(); fs::create_dir_all(n.join("data-coming/half")).unwrap(); let before = all(&o); let mut notes = json!({ "port": 25000 });
        assert_eq!(carry(&o, &n, &mut notes).unwrap(), Carried::Yes(2)); assert!(all(&o) == before, "the old folder changed"); assert_eq!(fs::read(n.join("data/recordings/v.bin")).unwrap(), b"voice"); assert!(!n.join("data-coming").exists());
        assert_eq!(notes, json!({ "port": 25000, "server": "https://kk.example", "window": { "width": 900 }, "carried": true })); assert_eq!(Connection::open(n.join("data").join(DB)).unwrap().query_row("SELECT count(*) FROM users", [], |r| r.get::<_, i64>(0)).unwrap(), 2);
        assert_eq!(carry(&o, &n, &mut json!({})).unwrap(), Carried::Nothing, "progress here is never replaced"); fs::remove_file(n.join("data").join(DB)).unwrap(); assert_eq!(carry(&o, &n, &mut notes).unwrap(), Carried::Nothing, "it happens once");
    }
    #[test] fn a_damaged_or_missing_file_changes_nothing() {
        let d = Dir::new("bad"); let (o, n) = (old(&d.0), d.0.join("new")); fs::remove_file(o.join("data/kakueki.db-wal")).unwrap(); fs::write(o.join("data").join(DB), vec![7; 9000]).unwrap(); let mut notes = json!({}); assert!(carry(&o, &n, &mut notes).is_err()); assert_eq!(notes, json!({})); assert!(!n.join("data").exists() && !n.join("data-coming").exists());
        fs::remove_file(o.join("data").join(DB)).unwrap(); assert_eq!(carry(&o, &n, &mut notes).unwrap(), Carried::Nothing); assert_eq!(notes["server"], "https://kk.example"); assert_eq!(carry(&d.0.join("none"), &n, &mut json!({})).unwrap(), Carried::Nothing);
    }
    #[test] fn waits_for_the_old_app_to_close() {
        let d = Dir::new("open"); let o = old(&d.0); let l = TcpListener::bind("127.0.0.1:0").unwrap(); fs::write(o.join("desktop.json"), json!({ "port": l.local_addr().unwrap().port() }).to_string()).unwrap();
        let t = std::thread::spawn(move || { let (mut s, _) = l.accept().unwrap(); let _ = s.read(&mut [0; 2000]); let b = r#"{"user":null,"needsSetup":false,"signup":true}"#; write!(s, "HTTP/1.1 200 OK\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{b}", b.len()).unwrap(); });
        assert_eq!(carry(&o, &d.0.join("new"), &mut json!({})).unwrap(), Carried::Open); t.join().unwrap(); assert!(!d.0.join("new/data").exists());
    }
    #[test] fn a_portable_folder_gets_a_copy_first() {
        let d = Dir::new("usb"); let (o, mut notes) = (old(&d.0), json!({})); keep_copy(&o, &mut notes).unwrap(); let f = o.join("data/backups/before-the-new-app.db"); assert_eq!(Connection::open(&f).unwrap().query_row("SELECT count(*) FROM users", [], |r| r.get::<_, i64>(0)).unwrap(), 2); assert_eq!(notes["carried"], true);
    }
}
