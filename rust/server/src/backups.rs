//! Copies of the database: accounts and everyone's progress. Follows server/backups.js, and each can restore the other's.
//!
//! A restore is done here without stopping. The copy is checked and made ready in a folder of its own, then renamed to `restore-next.db`.
//! That one rename is the decision: before it nothing has changed, and after it the restore is finished now or at the next start, whatever happens.
use crate::{AnyError, Fail, Server, db, log, now};
use rusqlite::{Connection, ErrorCode};
use serde_json::{Value, json};
use std::{collections::HashSet, fs::{self, File}, io, path::{Path, PathBuf}, sync::{Condvar, Mutex, MutexGuard}, thread::sleep, time::{Duration, UNIX_EPOCH}};

const DAY: i64 = 86_400_000;
const NEXT: &str = "restore-next.db";
const TRY: &str = "restore-try";
const MAIN: &str = "kakueki.db";

pub(crate) fn oops(e: impl std::fmt::Display) -> Fail { log::error(e); Fail::new(500, "Something went wrong on the server. Its log will have the details.") }
/// Lets a test stop the program dead between two steps. It isn't in a release.
fn step(_name: &str) { #[cfg(debug_assertions)] if std::env::var("KAKUEKI_STOP_AT").is_ok_and(|s| s == _name) { eprintln!("Stopped at {_name}"); std::process::abort(); } }

// ---- Files
/// Waits until a file is really on the disk.
fn settle(p: &Path) -> io::Result<()> { File::options().read(true).write(true).open(p)?.sync_all() }
/// The same for the names in a folder. Windows does this by itself, and some network drives can't.
fn settle_names(_dir: &Path) { #[cfg(unix)] if let Ok(d) = File::open(_dir) { let _ = d.sync_all(); } }
/// Windows can hold a file for a moment after it's closed, so these get a few tries.
fn patiently(mut f: impl FnMut() -> io::Result<()>) -> io::Result<()> { for _ in 0..10 { match f() { Err(e) if e.kind() != io::ErrorKind::NotFound => sleep(Duration::from_millis(100)), done => return done } } f() }
fn gone(p: &Path) -> io::Result<()> { patiently(|| fs::remove_file(p)).or_else(|e| if e.kind() == io::ErrorKind::NotFound { Ok(()) } else { Err(e) }) }
fn beside(data: &Path, tail: &str) -> PathBuf { data.join(format!("{MAIN}{tail}")) }
fn folder(data: &Path) -> PathBuf { data.join("backups") }

/// Only a plain name can be asked for, so nothing outside the folder can be reached.
fn good(name: &str) -> bool { name.strip_suffix(".db").is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')) }
pub(crate) fn path(data: &Path, name: &str) -> Option<PathBuf> { let p = folder(data).join(name); (good(name) && fs::symlink_metadata(&p).is_ok_and(|m| m.is_file())).then_some(p) }

/// Each one's name, size and time, newest first.
pub(crate) fn list(data: &Path) -> Vec<(String, u64, i64)> {
    let mut all: Vec<_> = fs::read_dir(folder(data)).into_iter().flatten().flatten().filter_map(|e| {
        let (name, m) = (e.file_name().into_string().ok()?, e.metadata().ok()?); if !good(&name) || !m.is_file() { return None; }
        let ts = m.modified().ok()?.duration_since(UNIX_EPOCH).ok()?; Some((name, m.len(), ((ts.as_nanos() + 500_000) / 1_000_000) as i64))
    }).collect(); all.sort_by(|a, b| b.2.cmp(&a.2).then_with(|| b.0.cmp(&a.0))); all
}
pub(crate) fn listed(data: &Path) -> Value { list(data).into_iter().map(|(name, bytes, ts)| json!({ "name": name, "bytes": bytes, "ts": ts })).collect() }

/// Makes one. It only gets its real name once all of it is on the disk.
pub(crate) fn make(db: &Connection, data: &Path, kind: &str) -> Result<String, Fail> {
    let dir = folder(data); fs::create_dir_all(&dir).map_err(oops)?; let luck: String = crate::accounts::random::<3>().iter().map(|b| char::from(b"0123456789abcdefghijklmnopqrstuvwxyz"[usize::from(b % 36)])).collect();
    let name = format!("{kind}-{}-{luck}.db", crate::learn::iso(now())[..19].replace(['T', ':'], "-")); let (new, done) = (dir.join(format!("{name}.new")), dir.join(&name));
    let made = (|| { db.execute("VACUUM INTO ?", [new.to_str().ok_or("This folder's name can't be used.")?])?; step("backup-written"); settle(&new)?; patiently(|| fs::rename(&new, &done))?; settle_names(&dir); Ok::<_, AnyError>(()) })();
    if let Err(e) = made { let _ = fs::remove_file(&new); return Err(oops(format!("The backup couldn't be made: {e}"))); } Ok(name)
}
/// At most one a day, keeping the last seven.
fn daily(db: &Connection, data: &Path) -> Result<(), Fail> {
    let auto: Vec<_> = list(data).into_iter().filter(|b| b.0.starts_with("auto-")).collect(); if auto.first().is_some_and(|b| (now() - b.2).abs() < DAY) { return Ok(()); }
    make(db, data, "auto")?; for b in auto.iter().skip(6) { gone(&folder(data).join(&b.0)).map_err(oops)?; } Ok(())
}

// ---- Restoring
/// Is every page of this file as it should be, and does it have accounts in it?
pub(crate) fn sound(c: &Connection) -> rusqlite::Result<bool> {
    let n = |sql: &str| db::count(c, sql, []);
    Ok(c.query_row("PRAGMA integrity_check", [], |r| r.get::<_, String>(0))? == "ok" && n("SELECT count(*) FROM sqlite_master WHERE type IN ('trigger','view')")? == 0 && n("SELECT count(*) FROM users")? > 0)
}
fn columns(c: &Connection) -> rusqlite::Result<HashSet<String>> { c.prepare("SELECT m.name||'.'||p.name||' '||upper(p.type)||' '||p.pk FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type='table'")?.query_map([], |r| r.get(0))?.collect() }
/// Copies a backup and brings it up to date. An error means it's damaged, or isn't Kakueki's.
fn ready(from: &Path, dir: &Path, want: &HashSet<String>) -> Result<Result<Connection, AnyError>, AnyError> {
    if dir.exists() { fs::remove_dir_all(dir)?; } fs::create_dir(dir)?; let copy = dir.join(MAIN); io::copy(&mut File::open(from)?, &mut File::create(&copy)?)?; step("copied");
    Ok((|| {
        { let c = Connection::open(&copy)?; if !sound(&c)? { return Err("it isn't whole, or has no accounts in it".into()); } }
        let c = db::open(dir)?; if !want.is_subset(&columns(&c)?) { return Err("its tables aren't Kakueki's".into()); }
        c.execute("UPDATE users SET reset=NULL, reset_until=NULL", [])?; Ok(c) // a one-time code that's been used since mustn't work again
    })())
}
/// Puts `restore-next.db` in place. It can be stopped anywhere and done again. The old side files go first, because they'd damage the new database.
fn finish(data: &Path) -> io::Result<()> {
    for tail in ["-wal", "-shm", "-journal"] { gone(&beside(data, tail))?; step(tail); } settle_names(data);
    patiently(|| fs::rename(data.join(NEXT), data.join(MAIN)))?; step("swapped"); settle_names(data); Ok(())
}
/// A copy that was being made when everything stopped, or a file SQLite had next to it.
fn unfinished(n: &str) -> bool { ["", "-journal", "-wal", "-shm"].iter().any(|t| n.strip_suffix(t).and_then(|n| n.strip_suffix(".new")).is_some_and(good)) }
/// Before anything opens the database: clears up after a stop, and finishes a restore that was already decided, by this server or by Node's.
pub(crate) fn begin(data: &Path) -> Result<(), AnyError> {
    let _ = fs::remove_dir_all(data.join(TRY)); for f in fs::read_dir(folder(data)).into_iter().flatten().flatten().filter(|f| f.file_name().to_str().is_some_and(unfinished)) { let _ = fs::remove_file(f.path()); }
    let next = data.join(NEXT); if !next.exists() { return Ok(()); } let ok = match Connection::open(&next).and_then(|c| sound(&c)) { Ok(ok) => ok, Err(e) if matches!(e.sqlite_error_code(), None | Some(ErrorCode::NotADatabase | ErrorCode::DatabaseCorrupt | ErrorCode::Unknown)) => false, Err(e) => return Err(e.into()) };
    for tail in ["-wal", "-shm", "-journal"] { gone(&data.join(format!("{NEXT}{tail}")))?; }
    if ok { finish(data)?; log::info("The backup is restored."); return Ok(()); }
    // Node copies straight to this name, so it can be half a file if the power went.
    if !data.join(MAIN).exists() { return Err(format!("A restore was interrupted and {NEXT} is damaged. Copy the newest file from the backups folder to {MAIN}, delete {NEXT}, then start again.").into()); }
    gone(&next)?; log::error("A restore was interrupted before it was ready, so nothing was changed."); Ok(())
}

/// Lets everyone in until a restore needs to be alone. A request that began with the old database never goes on with the new one.
#[derive(Default)] pub(crate) struct Gate { inside: Mutex<(usize, bool)>, moved: Condvar, one: Mutex<()> }
pub(crate) struct Inside<'a>(&'a Gate);
struct Alone<'a>(&'a Gate);
impl Gate {
    fn lock(&self) -> MutexGuard<'_, (usize, bool)> { self.inside.lock().unwrap_or_else(|e| e.into_inner()) }
    pub fn enter(&self) -> Inside<'_> { self.moved.wait_while(self.lock(), |g| g.1).unwrap_or_else(|e| e.into_inner()).0 += 1; Inside(self) }
    /// Waits for everyone else inside to finish. None if they take too long.
    fn alone(&self, most: Duration) -> Option<Alone<'_>> { let mut g = self.lock(); g.1 = true; let me = Alone(self); let (g, late) = self.moved.wait_timeout_while(g, most, |g| g.0 > 1).unwrap_or_else(|e| e.into_inner()); drop(g); (!late.timed_out()).then_some(me) }
}
impl Drop for Inside<'_> { fn drop(&mut self) { self.0.lock().0 -= 1; self.0.moved.notify_all(); } }
impl Drop for Alone<'_> { fn drop(&mut self) { self.0.lock().1 = false; self.0.moved.notify_all(); } }

impl Server {
    pub(crate) fn daily_backup(&self) -> Result<(), Fail> { daily(&self.db(), &self.conf.data) }
    /// Everything or nothing. Called from inside a request.
    pub(crate) fn restore(&self, name: &str) -> Result<(), Fail> {
        let Ok(_one) = self.admin.gate.one.try_lock() else { return Err(Fail::new(409, "Kakueki is already restoring a backup.")) };
        let dir = self.conf.data.join(TRY); let r = self.restore_from(name, &dir); let _ = fs::remove_dir_all(dir); r
    }
    fn restore_from(&self, name: &str, dir: &Path) -> Result<(), Fail> {
        let data = &self.conf.data; let bad = || Fail::new(400, "That backup is missing or damaged, so nothing was changed."); let from = path(data, name).ok_or_else(bad)?;
        let want = columns(&self.db())?; let new = ready(&from, dir, &want).map_err(oops)?.map_err(|e| { log::warn(format!("{name} can't be restored: {e}.")); bad() })?; step("checked");
        let Some(_alone) = self.admin.gate.alone(Duration::from_secs(30)) else { return Err(Fail::new(503, "Kakueki is too busy to restore right now. Nothing was changed. Try again in a minute.")) }; let mut db = self.db();
        // Only devices that are signed in now stay signed in. One that was signed out since the backup doesn't get back in.
        let now_in: HashSet<String> = tokens(&db)?; let old = tokens(&new)?; for t in old.difference(&now_in) { new.execute("DELETE FROM sessions WHERE token=?", [t])?; }
        new.query_row("PRAGMA journal_mode=DELETE", [], |_| Ok(()))?; new.close().map_err(|(_, e)| oops(e))?; let copy = dir.join(MAIN); settle(&copy).map_err(oops)?; step("ready");
        make(&db, data, "before-restore")?; step("kept"); let none = Connection::open_in_memory()?;
        patiently(|| fs::rename(&copy, data.join(NEXT))).map_err(oops)?; settle_names(data); step("decided");
        if let Err(e) = db.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |_| Ok(())) { log::warn(e); } *db = none; step("closed"); // what's saved is now all in the one file, in case the swap can't be made
        let done = finish(data); if done.is_err() { let _ = gone(&data.join(NEXT)); } *db = db::open(data).map_err(oops)?; done.map_err(oops)?; log::info("The backup is restored."); Ok(())
    }
}
fn tokens(c: &Connection) -> rusqlite::Result<HashSet<String>> { c.prepare("SELECT token FROM sessions")?.query_map([], |r| r.get(0))?.collect() }

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn names_stay_in_the_folder() { for n in ["auto-2027-01-01-10-00-00-abc.db", "a_B-9.db"] { assert!(good(n)); } for n in ["", ".db", "../kakueki.db", "a/b.db", r"a\b.db", "a.db.new", "a.b.db", "a.db\n", "é.db", "C:a.db", "a.db\0", "a.DB"] { assert!(!good(n), "{n:?}"); } }
    #[test] fn unfinished_copies_go_at_the_start() {
        let dir = std::env::temp_dir().join(format!("kk-unfinished-{}", std::process::id())); let b = folder(&dir); fs::create_dir_all(&b).unwrap(); let keep = ["a.db", "a.db-journal", "my.new", "notes.new-journal"];
        for n in keep.into_iter().chain(["b.db.new", "b.db.new-journal", "c.db.new-journal", "c.db.new-wal", "c.db.new-shm"]) { fs::write(b.join(n), "x").unwrap(); } begin(&dir).unwrap();
        let mut left: Vec<_> = fs::read_dir(&b).unwrap().map(|f| f.unwrap().file_name().into_string().unwrap()).collect(); left.sort(); assert_eq!(left, keep); fs::remove_dir_all(dir).unwrap();
    }
    #[test] fn daily_ones_stop_at_seven() {
        let dir = std::env::temp_dir().join(format!("kk-daily-{}", std::process::id())); let c = db::open(&dir).unwrap(); let autos = || list(&dir).into_iter().filter(|b| b.0.starts_with("auto-")).count();
        daily(&c, &dir).unwrap(); daily(&c, &dir).unwrap(); assert_eq!(autos(), 1, "once a day"); let first = list(&dir)[0].0.clone(); make(&c, &dir, "manual").unwrap();
        for n in 1..=9 { for b in list(&dir) { let p = folder(&dir).join(&b.0); let f = File::options().write(true).open(&p).unwrap(); f.set_modified(f.metadata().unwrap().modified().unwrap() - Duration::from_secs(90_000)).unwrap(); } daily(&c, &dir).unwrap(); assert_eq!(autos(), (n + 1).min(7)); }
        assert!(path(&dir, &first).is_none(), "the oldest goes"); assert_eq!(list(&dir).len(), 8, "others are left alone"); drop(c); fs::remove_dir_all(dir).unwrap();
    }
    #[test] fn a_restore_waits_until_it_is_alone() {
        let g = Gate::default(); let me = g.enter(); let other = g.enter(); assert!(g.alone(Duration::from_millis(30)).is_none()); drop(g.enter()); drop(other);
        let alone = g.alone(Duration::from_secs(5)).unwrap(); std::thread::scope(|s| { let t = s.spawn(|| drop(g.enter())); sleep(Duration::from_millis(50)); assert!(!t.is_finished(), "others wait outside"); drop(alone); }); drop(me); assert_eq!(*g.lock(), (0, false));
    }
}
