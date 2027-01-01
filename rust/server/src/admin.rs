//! The owner's server page: people, settings, the log, reports and backups. Follows server/admin.js and server/backups.js.
//!
//! Every `/api/admin/` address is checked here first, for the other areas too: they only see one once the owner has been let through.
use crate::{Ask, Body, Fail, Response, Server, User, accounts::{self, code_hash, hex, random}, backups::{self, Gate}, body, db, learn::iso, log::{self, cut, scrub}, now, text};
use rusqlite::params;
use serde_json::{Map, Value, json};
use std::{collections::HashMap, fs, path::PathBuf, sync::{Arc, Mutex, OnceLock}, thread, time::Duration};

const DAY: i64 = 86_400_000;
const MINUTE: i64 = 60_000;
const UNLOCK: i64 = 15 * MINUTE;
const ISSUES: &str = "https://github.com/wittywilla/Kakueki/issues/new";
const CHANNELS: [&str; 5] = ["stable", "beta", "alpha", "nightly", "testing"];
/// These only need the owner to be signed in.
const OPEN: [&str; 12] = ["GET /api/admin", "GET /api/admin/nearby", "GET /api/admin/voice", "GET /api/admin/lesson", "GET /api/admin/reports", "GET /api/admin/issue", "POST /api/admin/get-listening", "POST /api/admin/get-extra", "POST /api/admin/get-voice", "POST /api/admin/report", "POST /api/admin/check-update", "POST /api/admin/unlock"];
/// These need the password from the last 15 minutes too.
const LOCKED: [&str; 8] = ["POST /api/admin/settings", "POST /api/admin/lesson", "POST /api/admin/install-update", "POST /api/admin/go-back", "POST /api/admin/restart", "POST /api/admin/backup", "GET /api/admin/backup", "POST /api/admin/user"];

/// What only the program around this library can know or do.
#[derive(Default)] pub struct Host { /** Anyone may join, whatever the server page says: ALLOW_SIGNUP. */ pub signup: bool, /** Ends the program, for whatever started it to start it again. Without one, the page says to restart by hand. */ pub restart: Option<Arc<dyn Fn() + Send + Sync>> }
pub(crate) struct Admin { started: i64, unlocked: Mutex<HashMap<String, i64>>, host: OnceLock<Host>, saving: Mutex<()>, pub gate: Gate }
impl Default for Admin { fn default() -> Self { Admin { started: now(), unlocked: Default::default(), host: OnceLock::new(), saving: Mutex::new(()), gate: Gate::default() } } }

/// Answers a request that belongs here, or gives None.
pub(crate) fn route(s: &Server, a: &Ask) -> Result<Option<Response>, Fail> {
    let key = a.key.as_str(); if key == "POST /api/report" { return s.add_report(a.user, &body(a.r)?).map(answer); }
    let locked = LOCKED.contains(&key); if !locked && !OPEN.contains(&key) { return Ok(None); }
    if !s.is_owner(a.user)? { return Err(Fail::new(403, "Only the server's owner can do that.")); }
    if locked && !s.unlocked(a.token) { return Err(Fail::new(423, "Enter your password to make changes.")); }
    let q = |k: &str| form_urlencoded::parse(a.query.as_bytes()).find(|(n, _)| n == k).map(|(_, v)| v.into_owned()).unwrap_or_default();
    Ok(answer(match key {
        "GET /api/admin" => s.overview(a)?,
        "GET /api/admin/reports" => { let rows = db::all(&s.db(), "SELECT r.id, r.ts, r.kind, r.text, r.logs, r.status, u.name FROM reports r LEFT JOIN users u ON u.id=r.user ORDER BY r.status DESC, r.ts DESC LIMIT 200", [])?; json!({ "reports": rows }) }
        "GET /api/admin/issue" => s.issue(&q("id").into())?,
        "POST /api/admin/report" => {
            let b = body(a.r)?; let id = s.report(&b["id"])?["id"].as_i64(); let db = s.db();
            if truthy(&b["remove"]) { db.execute("DELETE FROM reports WHERE id=?", [id])?; } else { db.execute("UPDATE reports SET status=? WHERE id=?", params![if truthy(&b["done"]) { "done" } else { "open" }, id])?; } done()
        }
        "POST /api/admin/unlock" => {
            let b = body(a.r)?; accounts::need(&b, &["key"])?; s.confirm(a.user, &b)?;
            let t = now(); let mut all = s.admin.unlocked.lock().unwrap(); all.retain(|_, until| *until > t); all.insert(a.token.into(), t + UNLOCK); done()
        }
        "POST /api/admin/settings" => { s.choose(&body(a.r)?)?; done() }
        "POST /api/admin/restart" => { body(a.r)?; s.restart()?; done() }
        "POST /api/admin/backup" => {
            let b = body(a.r)?; let name = text(&b, "name");
            match b["do"].as_str() {
                Some("make") => json!({ "name": backups::make(&s.db(), &s.conf.data, "manual")? }),
                Some("remove") => { fs::remove_file(backups::path(&s.conf.data, &name).ok_or_else(no_backup)?).map_err(backups::oops)?; done() }
                Some("people") => s.people_in(&name)?,
                Some("bring-back") => s.bring_back(&name, &b["id"])?,
                _ => { s.restore(&name)?; s.admin.unlocked.lock().unwrap().clear(); done() }
            }
        }
        "GET /api/admin/backup" => {
            let name = q("name"); let p = backups::path(&s.conf.data, &name).ok_or_else(no_backup)?; let bytes = fs::metadata(&p).map_err(|_| no_backup())?.len();
            return Ok(Some(Response { status: 200, headers: vec![("content-type", "application/octet-stream".into()), ("content-length", bytes.to_string()), ("content-disposition", format!("attachment; filename=\"kakueki-{name}\""))], body: Body::File(p) }));
        }
        "POST /api/admin/user" => {
            let b = body(a.r)?; let id = s.person(&b["id"])?; if b["do"] != "remove" { return Ok(answer(json!({ "code": s.give_reset(id)? }))); }
            let db = s.db(); backups::make(&db, &s.conf.data, "before-removal")?; db.execute("DELETE FROM users WHERE id=?", [id])?; done()
        }
        _ => return Ok(None), // it's allowed, and another area answers it
    }))
}
fn answer(v: Value) -> Option<Response> { Some(Response::json(200, &v)) }
fn done() -> Value { json!({ "ok": true }) }
pub(crate) fn no_backup() -> Fail { Fail::new(404, "That backup is gone.") }
fn truthy(v: &Value) -> bool { match v { Value::Null => false, Value::Bool(b) => *b, Value::Number(n) => n.as_f64() != Some(0.0), Value::String(s) => !s.is_empty(), _ => true } }
/// An account's or a report's number, or 0, which nothing has.
pub(crate) fn number(v: &Value) -> i64 { v.as_f64().or_else(|| v.as_str()?.trim().parse().ok()).filter(|n| n.fract() == 0.0).map_or(0, |n| n as i64) }
/// The computer, in the words Node uses.
fn system() -> String { use std::env::consts::{ARCH, OS}; format!("{} {}", match OS { "macos" => "darwin", "windows" => "win32", o => o }, match ARCH { "aarch64" => "arm64", "x86_64" => "x64", "x86" => "ia32", a => a }) }

/// 20 letters and digits that are hard to mix up: about 99 random bits.
pub fn make_code() -> String {
    const LETTERS: &[u8; 31] = b"ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let mut s = Vec::new(); while s.len() < 20 { s.extend(random::<32>().into_iter().filter(|b| *b < 248).map(|b| LETTERS[usize::from(b % 31)])); }
    s[..20].chunks(5).map(|c| String::from_utf8_lossy(c)).collect::<Vec<_>>().join("-")
}
/// What someone's device sends in place of a code they've typed.
pub fn key_of_code(code: &str) -> String { let plain: String = code.chars().filter(|c| c.is_ascii_uppercase() || c.is_ascii_digit()).collect(); let mut k = [0; 32]; pbkdf2::pbkdf2_hmac::<sha2::Sha256>(plain.as_bytes(), b"kakueki reset code", 1000, &mut k); hex(&k) }

impl Server {
    /// Tells the server about the program it's in. Once, before the first request.
    pub fn hosted_by(&self, h: Host) { let _ = self.admin.host.set(h); }
    /// Makes the daily backup, now and every hour it's due, until the server is gone.
    pub fn look_after(self: &Arc<Self>) {
        let me = Arc::downgrade(self); thread::spawn(move || while let Some(s) = me.upgrade() { if let Err(e) = s.tick() { log::error(format!("The daily backup failed: {}", e.say)); } drop(s); thread::sleep(Duration::from_secs(3600)); });
    }
    fn tick(&self) -> Result<(), Fail> { if self.choices()["autoBackup"] == true && self.users()? > 0 { self.daily_backup()?; } Ok(()) }

    fn is_owner(&self, u: &User) -> Result<bool, Fail> { Ok(db::count(&self.db(), "SELECT ifnull(min(id),0) FROM users", [])? == u.id) }
    fn unlocked(&self, token: &str) -> bool { self.admin.unlocked.lock().unwrap().get(token).is_some_and(|until| (1..=UNLOCK).contains(&(until - now()))) }
    fn always_open(&self) -> bool { self.admin.host.get().is_some_and(|h| h.signup) }
    pub(crate) fn can_join(&self) -> bool { self.always_open() || self.choices()["signup"] == true }

    // ---- What the owner has chosen, in the same server.json as Node
    fn choices_file(&self) -> PathBuf { self.conf.data.join("server.json") }
    pub(crate) fn choices(&self) -> Value {
        let mut c = json!({ "channel": "alpha", "signup": false, "autoBackup": true, "home": false }); let saved: Option<Map<String, Value>> = fs::read(self.choices_file()).ok().and_then(|b| serde_json::from_slice(&b).ok());
        for (k, v) in saved.into_iter().flatten() { c[k] = v; } c
    }
    fn choose(&self, b: &Value) -> Result<(), Fail> {
        let _one = self.admin.saving.lock().unwrap(); let mut c = self.choices(); if b["channel"].as_str().is_some_and(|x| CHANNELS.contains(&x)) { c["channel"] = b["channel"].clone(); }
        for k in ["signup", "autoBackup", "home"] { if b[k].is_boolean() { c[k] = b[k].clone(); } } let (file, new) = (self.choices_file(), self.conf.data.join("server.json.new"));
        fs::write(&new, format!("{c:#}")).and_then(|()| fs::File::options().write(true).open(&new)?.sync_all()).and_then(|()| fs::rename(&new, file)).map_err(backups::oops)
    }

    // ---- Pages
    fn overview(&self, a: &Ask) -> Result<Value, Fail> {
        let c = self.content(); let (can_restart, choice, db) = (self.can_restart(), self.choices(), self.db());
        let mut users = db::all(&db, "SELECT u.id, u.name, u.created, (SELECT max(ts) FROM reviews WHERE user=u.id) last FROM users u ORDER BY u.id", [])?; for (i, u) in users.iter_mut().enumerate() { u.insert("owner".into(), (i == 0).into()); }
        let reports = db::count(&db, "SELECT count(*) FROM reports WHERE status='open'", [])?; drop(db);
        let log: Vec<_> = log::recent(150).into_iter().map(|l| json!({ "ts": l.ts, "level": l.level, "text": l.text })).collect();
        let mut o = json!({
            "look": if a.user.settings.get("serverLook").is_some_and(|v| v == "plain") { "plain" } else { "kawaii" }, "unlocked": self.unlocked(a.token), "version": c.rules.version, "started": self.admin.started, "node": null, "system": system(), "free": fs4::available_space(&self.conf.data).ok(), "canRestart": can_restart,
            "channel": choice["channel"], "signup": choice["signup"] == true || self.always_open(), "envSignup": self.always_open(), "autoBackup": choice["autoBackup"], "home": choice["home"],
            "course": c.about, "backups": backups::listed(&self.conf.data), "log": log, "voices": null, "reports": reports, "users": users,
        });
        for (k, v) in self.to_come(a) { o[k] = v; } Ok(o)
    }
    /// Slots for the stages that aren't here yet. Each one replaces its own line.
    fn to_come(&self, a: &Ask) -> [(&'static str, Value); 7] {
        let blocked = if self.conf.desktop { "To update the desktop app, download the new version and put it in place of this one. Your progress stays where it is." } else { "This copy wasn't started with the start file, so it can't replace itself. The install guide has the steps for Docker and systemd." };
        [
            ("net", json!({ "docker": false, "port": a.r.port, "name": null, "home": [], "away": [] })), ("secure", false.into()), // finding Kakueki at home
            ("lessons", json!([])), // the lesson editor
            ("commit", Value::Null), ("channels", json!(CHANNELS)), ("updateBlocked", blocked.into()), ("canGoBack", false.into()), // updates
        ]
    }
    /// Nothing is sent from here. The owner gets the text to edit, and GitHub's own page to post it from.
    fn issue(&self, id: &Value) -> Result<Value, Fail> {
        let r = self.report(id)?; let ts = r["ts"].as_i64().unwrap_or(0); let near: Vec<_> = log::recent(usize::MAX).into_iter().filter(|l| l.level != "info" && (l.ts - ts).abs() < 30 * MINUTE).map(|l| format!("{} {}", &iso(l.ts)[11..19], l.text)).collect();
        let words = scrub(r["text"].as_str().unwrap_or("")); Ok(json!({ "url": ISSUES, "title": cut(words.split('\n').next().unwrap_or(""), 80), "text": words, "logs": scrub(r["logs"].as_str().unwrap_or("")), "server": near[near.len().saturating_sub(30)..].join("\n"), "version": format!("Kakueki {}, {}, Rust server", self.content().rules.version, system()) }))
    }

    // ---- People and reports
    fn person(&self, id: &Value) -> Result<i64, Fail> {
        let db = self.db(); let id = db::one(&db, "SELECT id FROM users WHERE id=?", [number(id)])?.and_then(|u| u["id"].as_i64()).ok_or_else(|| Fail::new(404, "No such account."))?;
        if db::count(&db, "SELECT min(id) FROM users", [])? == id { return Err(Fail::new(400, "The owner's account can't be changed here.")); } Ok(id)
    }
    /// The owner gets a one-time code to pass on, never a password. Whoever has it picks a new one on their own device.
    pub fn give_reset(&self, user: i64) -> Result<String, Fail> { let code = make_code(); self.db().execute("UPDATE users SET reset=?, reset_until=? WHERE id=?", params![code_hash(&key_of_code(&code)), now() + DAY, user])?; Ok(code) }
    fn report(&self, id: &Value) -> Result<Map<String, Value>, Fail> { db::one(&self.db(), "SELECT id, ts, text, logs FROM reports WHERE id=?", [number(id)])?.ok_or_else(|| Fail::new(404, "That report is gone.")) }
    fn add_report(&self, u: &User, b: &Value) -> Result<Value, Fail> {
        let words = cut(text(b, "text").trim(), 4000); let logs = cut(&text(b, "logs"), 8000); let kind = b["kind"].as_str().filter(|k| ["problem", "lesson", "idea"].contains(k)).unwrap_or("problem"); if words.encode_utf16().count() < 5 { return Err(Fail::new(400, "Tell us a little about what happened.")); }
        let db = self.db(); if db::count(&db, "SELECT count(*) FROM reports WHERE user=? AND ts>?", [u.id, now() - DAY])? >= 20 { return Err(Fail::new(429, "That's a lot of reports for one day. Try again tomorrow.")); }
        db.execute("INSERT INTO reports(user,ts,kind,text,logs,status) VALUES(?,?,?,?,?,'open')", params![u.id, now(), kind, words, scrub(&logs)])?; Ok(done())
    }

    // ---- Restarting
    fn can_restart(&self) -> bool { self.admin.host.get().is_some_and(|h| h.restart.is_some()) }
    /// Gives this answer time to leave first. Nothing is half saved if other requests are cut off.
    fn restart(&self) -> Result<(), Fail> {
        let f = self.admin.host.get().and_then(|h| h.restart.clone()).ok_or_else(|| Fail::new(400, "Kakueki can't restart itself here. Stop it and start it again."))?;
        thread::spawn(move || { thread::sleep(Duration::from_millis(400)); f(); }); Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    /// The key was worked out by keyOfCode in server/accounts.js.
    #[test] fn codes() {
        for _ in 0..50 { let c = make_code(); assert!(c.len() == 23 && c.split('-').all(|p| p.len() == 5 && p.bytes().all(|b| b"ABCDEFGHJKMNPQRSTUVWXYZ23456789".contains(&b))), "{c}"); } assert_ne!(make_code(), make_code());
        assert_eq!(key_of_code("ABCDE-FGHJK-MNPQR-STUVW"), "6ce03f7122296ea27b32bb5d5807790472425f67d7a4f4fdb44996206afe3d6b"); assert_eq!(key_of_code("ABCDE-FGHJK-MNPQR-STUVW"), key_of_code("ABCDEFGHJKMNPQRSTUVW"));
    }
    #[test] fn numbers() { for (v, n) in [(json!(3), 3), (json!("3"), 3), (json!(" 3 "), 3), (json!(3.5), 0), (json!(null), 0), (json!("x"), 0), (json!([3]), 0)] { assert_eq!(number(&v), n, "{v}"); } }
}
