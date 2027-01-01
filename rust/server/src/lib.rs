//! Kakueki's server as a library, in Rust. This is the part a desktop app needs for a first launch, an account and a lesson.
//! `Server::answer` takes a request and gives a response. It knows nothing about sockets or windows, so an app, a server
//! program or a phone can share it. `http::serve` puts it on a local port.
pub mod accounts;
pub mod admin;
mod backups;
pub mod course;
pub mod db;
mod downloads;
mod engines;
pub mod fsrs;
pub mod http;
mod learn;
pub mod log;
mod study;
pub mod voice;

use accounts::{digest, hex, random};
use course::Content;
use rusqlite::{Connection, params};
use serde_json::{Map, Value, json};
use std::{fs, path::{Path, PathBuf}, sync::{Arc, Mutex, MutexGuard, RwLock}, time::{SystemTime, UNIX_EPOCH}};

pub type AnyError = Box<dyn std::error::Error + Send + Sync>;
/// 'wasm-unsafe-eval' lets the speech model run. It doesn't allow any other kind of eval.
pub const CSP: &str = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
/// On every answer. The last two let the speech model use several processor cores.
pub const ALWAYS: [(&str, &str); 4] = [("x-content-type-options", "nosniff"), ("referrer-policy", "no-referrer"), ("cross-origin-opener-policy", "same-origin"), ("cross-origin-embedder-policy", "require-corp")];
const DAY: i64 = 86_400_000;

pub(crate) fn now() -> i64 { SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64) }
/// A field of a request as text, or nothing.
pub(crate) fn text(v: &Value, k: &str) -> String { match &v[k] { Value::String(s) => s.clone(), Value::Null | Value::Bool(false) => String::new(), v => v.to_string() } }

/// A refusal, with words for the person.
#[derive(Debug)] pub struct Fail { pub status: u16, pub say: String }
impl Fail { pub fn new(status: u16, say: impl Into<String>) -> Self { Fail { status, say: say.into() } } }
impl From<rusqlite::Error> for Fail { fn from(e: rusqlite::Error) -> Self { log::error(e); Fail::new(500, "Something went wrong on the server. Its log will have the details.") } }

/// Where everything is.
pub struct Config { pub client: PathBuf, pub course: PathBuf, pub strokes: PathBuf, pub data: PathBuf, /** More places to look for the voice and the listening model. */ pub voice: Vec<PathBuf>, pub desktop: bool, /** Lets the page share memory between threads. Only a measurement turns it off. */ pub isolated: bool }
#[derive(Default)] pub struct Request { pub method: String, /** With its query, as it was sent. */ pub target: String, pub kind: String, pub cookie: String, pub range: String, pub if_none_match: String, pub body: Vec<u8>, pub from: String, /** Part of the cookie's name, because browsers share cookies between ports. */ pub port: u16 }
pub enum Body { Bytes(Vec<u8>), File(PathBuf) }
pub struct Response { pub status: u16, pub headers: Vec<(&'static str, String)>, pub body: Body }
impl Response {
    fn new(status: u16, kind: &str, body: Vec<u8>) -> Self { Response { status, headers: vec![("content-type", kind.into())], body: Body::Bytes(body) } }
    fn json(status: u16, v: &Value) -> Self { Self::new(status, "application/json", v.to_string().into()) }
    fn with(mut self, k: &'static str, v: impl Into<String>) -> Self { self.headers.push((k, v.into())); self }
}

pub struct Server { conf: Config, content: RwLock<Arc<Content>>, voice: Option<voice::Voice>, db: Mutex<Connection>, tries: accounts::Tries, admin: admin::Admin, pub(crate) stopped: tokio::sync::Notify }
#[derive(Clone)] pub(crate) struct User { id: i64, name: String, settings: Map<String, Value> }
/// A request that nothing in `route` knows. Each area (admin, downloads, engines) looks at it in turn.
#[allow(dead_code)] // until the areas are filled in
pub(crate) struct Ask<'a> { pub r: &'a Request, /** Like "GET /api/status". */ pub key: String, pub query: &'a str, /** Whoever is signed in. */ pub user: &'a User, /** Their session, for things that need the password again. */ pub token: &'a str }

impl Server {
    pub fn open(conf: Config) -> Result<Server, AnyError> {
        let content = Content::load(&conf.course, &conf.strokes)?; backups::begin(&conf.data)?; let db = db::open(&conf.data)?; salts(&db)?; // now, so every backup has it
        let dirs: Vec<_> = [conf.data.join("recordings")].into_iter().chain(conf.voice.iter().cloned()).collect(); let voice = voice::Voice::find(&dirs, &content.rules.voice.file);
        Ok(Server { conf, content: RwLock::new(Arc::new(content)), voice, db: Mutex::new(db), tries: Default::default(), admin: Default::default(), stopped: Default::default() })
    }
    /// Ends `http::serve`, after the answers being made now. Whoever started it decides whether to open the server again.
    pub fn stop(&self) { self.stopped.notify_one(); }
    pub fn voice_clips(&self) -> usize { self.voice.as_ref().map_or(0, |v| v.clips()) }
    pub fn items(&self) -> usize { self.content().items.len() }
    /// The course as it is now. Hold on to one copy for a whole answer, because `teach` can change it at any time.
    pub(crate) fn content(&self) -> Arc<Content> { self.content.read().unwrap_or_else(|e| e.into_inner()).clone() }
    /// Puts a new course in place without stopping. Answers already being made keep the old one.
    pub fn teach(&self, c: Content) { *self.content.write().unwrap_or_else(|e| e.into_inner()) = Arc::new(c); }
    fn db(&self) -> MutexGuard<'_, Connection> { self.db.lock().unwrap_or_else(|e| e.into_inner()) }

    /// Never fails: a mistake becomes an answer with an explanation.
    pub fn answer(&self, r: &Request) -> Response {
        let (path, query) = r.target.split_once('?').unwrap_or((&r.target, ""));
        // Dots are worked out the way a browser does, before anything looks at the path.
        let path = match url::Url::parse("http://x").unwrap().join(&format!("http://x{path}")) { Ok(u) => u.path().to_string(), Err(_) => "/".into() };
        let out = if path.starts_with("/api/") { self.api(r, &path, query) } else { self.page(r, &path) };
        let mut out = out.unwrap_or_else(|(e, signed)| { let a = Response::json(e.status, &json!({ "error": e.say })); if signed { a.with("cache-control", "no-store") } else { a } });
        for (k, v) in ALWAYS.into_iter().take(if self.conf.isolated { 4 } else { 2 }) { out.headers.push((k, v.into())); } out
    }

    fn api(&self, r: &Request, path: &str, query: &str) -> Result<Response, (Fail, bool)> {
        let _in = self.admin.gate.enter(); let token = self.token(r); let user = match &token { Some(t) => self.user(t).map_err(|e| (e, false))?, None => None };
        let open = matches!((r.method.as_str(), path), ("GET", "/api/status") | ("POST", "/api/signup" | "/api/salt" | "/api/recover" | "/api/login" | "/api/logout"));
        if user.is_none() && !open { return Err((Fail::new(401, "Please sign in first."), false)); }
        self.route(r, path, query, token, user).map(|a| if a.headers.iter().any(|h| h.0 == "cache-control") { a } else { a.with("cache-control", "no-store") }).map_err(|e| (e, true))
    }

    fn route(&self, r: &Request, path: &str, query: &str, token: Option<String>, user: Option<User>) -> Result<Response, Fail> {
        let c = self.content(); let q = |k: &str| form_urlencoded::parse(query.as_bytes()).find(|(n, _)| n == k).map(|(_, v)| v.into_owned()).unwrap_or_default();
        let who = || user.as_ref().ok_or_else(|| Fail::new(401, "Please sign in first."));
        let ok = |v: Value| Ok(Response::json(200, &v));
        match (r.method.as_str(), path) {
            ("GET", "/api/status") => {
                let mut o = json!({ "user": user.as_ref().map(|u| json!({ "name": u.name })), "needsSetup": self.users()? == 0, "signup": self.can_join() });
                if self.conf.desktop { o["desktop"] = true.into(); }
                if user.is_some() { o["version"] = c.rules.version.clone().into(); } ok(o)
            }
            ("POST", "/api/signup") => { let id = self.sign_up(&body(r)?)?; self.sign_in(id, r.port) }
            ("POST", "/api/salt") => {
                let b = body(r)?; let name = name_of(&b); let db = self.db(); let secret = salts(&db)?; let u = db::one(&db, "SELECT salt FROM users WHERE name=?", [&name])?;
                ok(json!({ "salt": u.and_then(|u| u["salt"].as_str().map(String::from)).unwrap_or_else(|| accounts::made_up_salt(&secret, &name)) }))
            }
            ("POST", "/api/login") => {
                let b = body(r)?; accounts::need(&b, &["key"])?; let name = name_of(&b); let limits = accounts::Tries::sign_in(&r.from, &name); self.tries.start(&limits)?;
                let u = db::one(&self.db(), "SELECT id, pass FROM users WHERE name=?", [&name])?;
                if !accounts::key_matches(&text(&b, "key"), u.as_ref().and_then(|u| u["pass"].as_str())) { return Err(Fail::new(401, "That name and password don't match.")); }
                self.tries.clear(&limits); self.sign_in(u.and_then(|u| u["id"].as_i64()).unwrap_or(0), r.port)
            }
            ("POST", "/api/recover") => { let id = self.recover(&body(r)?, &r.from)?; self.sign_in(id, r.port) }
            ("POST", "/api/password") => {
                let (b, u) = (body(r)?, who()?); accounts::need(&b, &["key", "salt", "next"])?; self.confirm(u, &b)?; let pass = accounts::hash_key(&text(&b, "next")); let db = self.db();
                self.tx(&db, || { db.execute("UPDATE users SET pass=?, salt=?, reset=NULL, reset_until=NULL WHERE id=?", params![pass, text(&b, "salt"), u.id])?; db.execute("DELETE FROM sessions WHERE user=? AND token<>?", params![u.id, token])?; Ok(()) })?; ok(json!({ "ok": true }))
            }
            ("POST", "/api/recovery-code") => {
                let (b, u) = (body(r)?, who()?); accounts::need(&b, &["key", "recovery"])?; self.confirm(u, &b)?;
                self.db().execute("UPDATE users SET recovery=? WHERE id=?", params![accounts::code_hash(&text(&b, "recovery")), u.id])?; ok(json!({ "ok": true }))
            }
            ("POST", "/api/logout") => {
                body(r)?; if let Some(t) = token { self.db().execute("DELETE FROM sessions WHERE token=?", [t])?; }
                Ok(Response::json(200, &json!({ "ok": true })).with("set-cookie", cookie(r.port, "", 0)))
            }
            ("GET", "/api/content") => {
                let same = r.if_none_match == c.rules.etag; let a = if same { Response { status: 304, headers: vec![], body: Body::Bytes(vec![]) } } else { Response::new(200, "application/json", c.gz.clone()).with("content-encoding", "gzip") };
                Ok(a.with("etag", c.rules.etag.clone()).with("cache-control", "private, no-cache"))
            }
            ("GET", "/api/state") => ok(self.state(who()?)?),
            ("POST", "/api/settings") => ok(self.settings(who()?, &body(r)?)?),
            ("POST", "/api/reviews") => ok(self.reviews(who()?, &body(r)?)?),
            ("POST", "/api/writing") => ok(self.writing(who()?, &body(r)?)?),
            ("POST", "/api/tap") => ok(self.tap(who()?, &body(r)?)?),
            ("POST", "/api/known") => ok(self.known(who()?, &body(r)?)?),
            ("POST", "/api/journeys") => ok(self.journey(who()?, &body(r)?)?),
            ("POST", "/api/scenes") => ok(self.scene(who()?, &body(r)?)?),
            ("POST", "/api/buy") => ok(self.buy(who()?, &body(r)?)?),
            ("GET", "/api/exam") => ok(self.questions(&q("level"))?),
            ("POST", "/api/exam") => ok(self.mark(who()?, &body(r)?)?),
            ("GET", "/api/export") => Ok(Response::json(200, &self.export(who()?)?).with("content-disposition", "attachment; filename=\"kakueki-export.json\"")),
            ("GET", "/api/voices") => ok(json!({ "voices": if self.voice.is_some() { json!([{ "id": 0, "name": "Kakueki's own voice", "credit": c.rules.credits, "recorded": true }]) } else { json!([]) }, "listen": false })),
            ("GET", "/api/tts") => self.say(&q("text"), &q("kana"), &q("role"), &r.range),
            ("GET", "/api/listening") => {
                let l = &c.rules.listening; let files: Vec<_> = l.files.iter().map(|f| json!({ "name": f.name, "bytes": f.bytes, "sha256": f.sha256 })).collect();
                ok(json!({ "ready": l.files.iter().all(|f| self.listening(&f.name).is_some()), "available": true, "busy": false, "bytes": l.files.iter().map(|f| f.bytes).sum::<u64>(), "version": l.version, "files": files, "done": 0, "error": null }))
            }
            ("GET", p) if p.starts_with("/api/listening/") => {
                let (f, bytes) = self.listening(&p[15..]).ok_or_else(|| Fail::new(404, "That isn't on this server yet."))?;
                Ok(Response { status: 200, headers: vec![("content-type", "application/octet-stream".into()), ("content-length", bytes.to_string()), ("cache-control", "private, no-store".into())], body: Body::File(f) })
            }
            _ => {
                let a = Ask { r, key: format!("{} {path}", r.method), query, user: who()?, token: token.as_deref().unwrap_or("") };
                for area in [admin::route, downloads::route, engines::route] { if let Some(done) = area(self, &a)? { return Ok(done); } } Err(Fail::new(404, "Not found."))
            }
        }
    }

    // ---- Accounts
    fn users(&self) -> Result<i64, Fail> { Ok(db::count(&self.db(), "SELECT count(*) FROM users", [])?) }
    fn token(&self, r: &Request) -> Option<String> {
        let name = format!("kakueki_{}=", r.port); let t = r.cookie.split(';').find_map(|c| c.trim_start().strip_prefix(&name))?;
        let t = t.get(..64)?; t.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f')).then(|| digest(t))
    }
    fn user(&self, token: &str) -> Result<Option<User>, Fail> {
        let u = db::one(&self.db(), "SELECT u.id, u.name, u.settings FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>?", params![token, now()])?;
        Ok(u.map(|u| User { id: u["id"].as_i64().unwrap_or(0), name: text(&u.clone().into(), "name"), settings: u["settings"].as_str().and_then(|s| serde_json::from_str(s).ok()).unwrap_or_default() }))
    }
    fn sign_in(&self, user: i64, port: u16) -> Result<Response, Fail> {
        let (token, db) = (hex(&random::<32>()), self.db()); db.execute("DELETE FROM sessions WHERE expires < ?", [now()])?;
        db.execute("INSERT INTO sessions VALUES(?,?,?)", params![digest(&token), user, now() + 90 * DAY])?; Ok(Response::json(200, &json!({ "ok": true })).with("set-cookie", cookie(port, &token, 90 * 86400)))
    }
    fn sign_up(&self, b: &Value) -> Result<i64, Fail> {
        let closed = || Ok::<_, Fail>(self.users()? > 0 && !self.can_join()); let taken = |db: &Connection, n: &str| db::count(db, "SELECT count(*) FROM users WHERE name=?", [n]).map(|n| n > 0);
        if closed()? { return Err(Fail::new(403, "This server isn't taking new accounts. Its owner can allow them on the server page.")); }
        let name = text(b, "name").trim().to_string(); if name.is_empty() || name.encode_utf16().count() > 40 { return Err(Fail::new(400, "Pick a name that's 40 characters or shorter.")); }
        let used = || Fail::new(409, "Someone's already using that name."); if taken(&self.db(), &name)? { return Err(used()); }
        accounts::need(b, &["salt", "key", "recovery"])?; let pass = accounts::hash_key(&text(b, "key")); // slow on purpose, so the database isn't held meanwhile
        if closed()? { return Err(Fail::new(403, "This server already has an account.")); } let db = self.db(); if taken(&db, &name)? { return Err(used()); }
        db.execute("INSERT INTO users(name,pass,salt,recovery,created,settings) VALUES(?,?,?,?,?,?)", params![name, pass, text(b, "salt"), accounts::code_hash(&text(b, "recovery")), now(), json!({ "course": self.content().version }).to_string()])?;
        Ok(db.last_insert_rowid())
    }

    /// Asks for the password again before something important.
    fn confirm(&self, u: &User, b: &Value) -> Result<(), Fail> {
        let limits = accounts::Tries::confirm(u.id); self.tries.start(&limits)?; let row = db::one(&self.db(), "SELECT pass FROM users WHERE id=?", [u.id])?;
        if !accounts::key_matches(&text(b, "key"), row.as_ref().and_then(|u| u["pass"].as_str())) { return Err(Fail::new(403, "That isn't your password.")); } self.tries.clear(&limits); Ok(())
    }
    /// Works with someone's own recovery code or a one-time code from the owner. Either way they choose the new password on their own device.
    fn recover(&self, b: &Value, from: &str) -> Result<i64, Fail> {
        accounts::need(b, &["code", "salt", "key", "recovery"])?; let name = name_of(b); let limits = accounts::Tries::sign_in(from, &name); self.tries.start(&limits)?; let h = accounts::code_hash(&text(b, "code"));
        let u = db::one(&self.db(), "SELECT id, recovery, reset, reset_until FROM users WHERE name=?", [&name])?; let fits = |v: &Value| v.as_str().is_some_and(|s| accounts::same(s.as_bytes(), h.as_bytes()));
        let u = u.filter(|u| fits(&u["recovery"]) || (u["reset_until"].as_i64().is_some_and(|t| t > now()) && fits(&u["reset"]))).and_then(|u| u["id"].as_i64()).ok_or_else(|| Fail::new(401, "That name and code don't match, or the code has run out."))?;
        let pass = accounts::hash_key(&text(b, "key")); let db = self.db();
        self.tx(&db, || {
            if db.execute("UPDATE users SET pass=?, salt=?, recovery=?, reset=NULL, reset_until=NULL WHERE id=? AND (recovery=? OR reset=?)", params![pass, text(b, "salt"), accounts::code_hash(&text(b, "recovery")), u, h, h])? == 0 { return Err(Fail::new(401, "That code has already been used.")); }
            db.execute("DELETE FROM sessions WHERE user=?", [u])?; Ok(())
        })?; self.tries.clear(&limits); Ok(u)
    }

    // ---- Sound
    fn say(&self, line: &str, kana: &str, role: &str, range: &str) -> Result<Response, Fail> {
        let wide = |s: &str| s.encode_utf16().count(); let notation = |c: char| matches!(c, 'ァ'..='ヶ' | 'ー' | '\'' | '/' | '、');
        if line.is_empty() || wide(line) > 400 || wide(kana) > 60 || !kana.chars().all(notation) { return Err(Fail::new(400, "Nothing to read out.")); }
        let v = self.voice.as_ref().ok_or_else(|| Fail::new(503, "The voice engine isn't responding."))?;
        let clip = v.read(line, kana, role, &self.content().rules.cast).ok_or_else(|| Fail::new(404, "There's no recording of this yet."))?;
        let a = part(clip, range); Ok(if a.status == 416 { a } else { a.with("cache-control", "private, max-age=2592000") })
    }
    fn listening(&self, name: &str) -> Option<(PathBuf, u64)> {
        let c = self.content(); let f = c.rules.listening.files.iter().find(|f| f.name == name)?;
        [self.conf.data.join("listening")].into_iter().chain(self.conf.voice.iter().map(|d| d.join("listening"))).map(|d| d.join(&f.name)).find(|p| fs::metadata(p).is_ok_and(|m| m.len() == f.bytes)).map(|p| (p, f.bytes))
    }

    // ---- The page's own files
    fn page(&self, r: &Request, path: &str) -> Result<Response, (Fail, bool)> {
        let no = |s, t: &str| (Fail::new(s, t), false); if r.method != "GET" && r.method != "HEAD" { return Err(no(405, "Not allowed.")); }
        if let Some(set) = path.strip_prefix("/strokes/").and_then(|p| p.strip_suffix(".json")).filter(|s| matches!(*s, "hiragana" | "katakana") || course::LEVELS.contains(s)) {
            return Ok(Response::json(200, &self.content().strokes(set).ok_or_else(|| no(404, "The stroke data isn't installed yet."))?).with("cache-control", "no-cache"));
        }
        if path.split('%').skip(1).any(|p| !p.as_bytes().get(..2).is_some_and(|h| h.iter().all(u8::is_ascii_hexdigit))) { return Err(no(400, "URI malformed")); }
        let path = percent_encoding::percent_decode_str(path).decode_utf8().map_err(|_| no(400, "URI malformed"))?;
        // Each part must be a plain name, so nothing outside the folder can be asked for on any system.
        let mut file = self.conf.client.clone(); let mut last = "";
        for p in path.split('/').filter(|p| !p.is_empty() && *p != ".") { if p == ".." || p.contains(['\\', ':', '\0']) { return Err(no(404, "Not found.")); } file.push(p); last = p; }
        if Path::new(last).extension().is_none() { file = self.conf.client.join("index.html"); }
        let data = fs::read(&file).map_err(|_| no(404, "Not found."))?;
        let kind = match file.extension().and_then(|e| e.to_str()).unwrap_or("") { "html" => "text/html; charset=utf-8", "js" => "text/javascript; charset=utf-8", "css" => "text/css; charset=utf-8", "svg" => "image/svg+xml", "png" => "image/png", "woff2" => "font/woff2", "txt" => "text/plain; charset=utf-8", "mp3" => "audio/mpeg", "webmanifest" => "application/manifest+json", _ => "application/octet-stream" };
        Ok(Response::new(200, kind, if r.method == "HEAD" { vec![] } else { data }).with("cache-control", "no-cache").with("content-security-policy", CSP))
    }
}

/// What made-up salts come from. It's in the database, so restoring a backup brings back its own.
fn salts(db: &Connection) -> rusqlite::Result<String> {
    if let Some(s) = db::one(db, "SELECT value FROM secrets WHERE name='salts'", [])?.and_then(|r| r["value"].as_str().map(String::from)) { return Ok(s); }
    let v = hex(&random::<32>()); db.execute("INSERT INTO secrets VALUES('salts',?)", [&v])?; Ok(v)
}
fn name_of(b: &Value) -> String { text(b, "name").trim().chars().take(40).collect() }
fn cookie(port: u16, v: &str, age: i64) -> String { format!("kakueki_{port}={v}; HttpOnly; SameSite=Lax; Path=/; Max-Age={age}") }
fn body(r: &Request) -> Result<Value, Fail> {
    if !r.kind.starts_with("application/json") { return Err(Fail::new(415, "Send JSON.")); }
    if r.body.len() > 2_000_000 { return Err(Fail::new(413, "Too much data.")); }
    let v = if r.body.is_empty() { json!({}) } else { serde_json::from_slice(&r.body).unwrap_or(Value::Null) }; if v.is_object() || v.is_array() { Ok(v) } else { Err(Fail::new(400, "That was not valid JSON.")) }
}
/// Safari only plays sound from servers that can send part of a file.
fn part(clip: Vec<u8>, range: &str) -> Response {
    let n = clip.len() as u64; let num = |s: &str| (s.is_empty() || s.bytes().all(|b| b.is_ascii_digit())).then(|| s.parse::<u64>().ok());
    let want = range.strip_prefix("bytes=").and_then(|r| r.split_once('-')).and_then(|(a, b)| Some((num(a)?, num(b)?))).filter(|w| *w != (None, None));
    let Some((a, b)) = want else { return Response::new(200, "audio/mpeg", clip).with("accept-ranges", "bytes").with("content-length", n.to_string()) };
    let (from, to) = match (a, b) { (Some(a), Some(b)) => (a, b.min(n - 1)), (Some(a), None) => (a, n - 1), (None, b) => (n.saturating_sub(b.unwrap_or(0)), n - 1) };
    if from > to { return Response { status: 416, headers: vec![("content-range", format!("bytes */{n}"))], body: Body::Bytes(vec![]) }; }
    Response::new(206, "audio/mpeg", clip[from as usize..=to as usize].to_vec()).with("accept-ranges", "bytes").with("content-length", (to - from + 1).to_string()).with("content-range", format!("bytes {from}-{to}/{n}"))
}
