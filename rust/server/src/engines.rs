//! Voice programs an owner can run beside Kakueki. The VOICEVOX engine says anything that isn't recorded, and whisper.cpp's whisper-server listens.
//! Both answer only on this computer. Follows server/engines.js and the parts of server/voice.js that aren't the recorded voice.
use crate::{AnyError, Ask, Fail, Request, Response, Server, accounts::digest, beat};
use serde_json::{Value, json};
use std::{collections::HashMap, env, ffi::{OsStr, OsString}, fs, path::{Path, PathBuf}, process::{Child, Command, Stdio}, sync::{Arc, Mutex, MutexGuard, mpsc}, thread, time::{Duration, Instant}};

/// Answers a request that belongs here, or gives None. Everything here needs `Speech`, so it's empty until the server holds one.
pub(crate) fn route(_s: &Server, _a: &Ask) -> Result<Option<Response>, Fail> { Ok(None) }

// ---- Speaking and listening
// These voices ask for permission first when a company is involved, for commercial use, or for games. Kakueki leaves them out so nobody has to ask.
// Terms: https://github.com/VOICEVOX/voicevox_vvm/blob/main/TERMS.txt (checked December 2026)
const NEEDS_PERMISSION: [&str; 7] = [
    "4f51116a-d9ee-4516-925d-21f183e2afad", // 青山龍星
    "9f3ee141-26ad-437e-97bd-d22298d02ad2", // もち子さん
    "0f56c2f2-644c-49c9-8989-94e11f7129d0", // 後鬼
    "044830d2-f23b-44d6-ac0d-b5d733caa900", // No.7
    "0ebe2c7d-96f3-4f0e-a2e3-ae13fe27c403", // Voidoll
    "0156da66-4300-474a-a398-49eb2e8dd853", // ぞん子
    "462cd6b4-c088-42b0-b357-3816e24f112e", // ユーレイちゃん
];
const RECORDED: f64 = 0.0; // the recorded voice's id. The engine's own ids are left as they are.
/// Who speaks in which of the engine's voices, as in client/cast.js. A test checks that they match.
const CAST: [(&str, i64); 7] = [("n", 2), ("B", 11), ("T", 8), ("U", 52), ("C", 53), ("G", 109), ("P", 16)];
const MOST_SOUND: u64 = 200_000_000; const MOST_SPOKEN: usize = 3_000_000;

/// The recorded voice, as far as speaking needs it. `read` takes a line, its melody and who says it.
pub struct Recorded<'a> { pub ready: bool, pub credits: &'a str, pub read: &'a Read<'a> }
pub type Read<'a> = dyn Fn(&str, &str, &str) -> Option<Vec<u8>> + 'a;
type Made = Arc<Mutex<Option<Option<Vec<u8>>>>>;
/// The voice programs, as one server uses them. An empty address means there isn't one.
pub struct Speech { tts: String, stt: String, cache: PathBuf, web: ureq::Agent, known: Mutex<(Option<Vec<Value>>, Option<Instant>)>, busy: Mutex<HashMap<String, Made>> }

fn hold<T>(m: &Mutex<T>) -> MutexGuard<'_, T> { m.lock().unwrap_or_else(|e| e.into_inner()) }
/// rustls would rather have aws-lc-rs, which also guards against future quantum computers. Nothing secret goes through here, and ring is far easier to build on Windows.
#[allow(deprecated)] pub(crate) fn tls() -> ureq::tls::TlsConfigBuilder { ureq::tls::TlsConfig::builder().unversioned_rustls_crypto_provider(Arc::new(rustls::crypto::ring::default_provider())) }
/// A plain web client: no proxy, because everything it talks to is at home, and nothing kept open, because a program may have stopped since.
pub(crate) fn web() -> ureq::config::ConfigBuilder<ureq::typestate::AgentScope> {
    ureq::Agent::config_builder().http_status_as_error(false).proxy(None).max_idle_connections(0).user_agent("kakueki").tls_config(tls().build())
}

impl Speech {
    pub fn new(tts: &str, stt: &str, data: &Path) -> Speech {
        let tidy = |u: &str| u.strip_suffix('/').unwrap_or(u).to_string();
        Speech { tts: tidy(tts), stt: tidy(stt), cache: data.join("voice"), web: web().build().new_agent(), known: Default::default(), busy: Default::default() }
    }
    /// Which of the two are set up, for the server page. They may not be running.
    pub fn set_up(&self) -> Value { json!({ "speak": !self.tts.is_empty(), "listen": !self.stt.is_empty() }) }
    /// Any answer at all means the recogniser is running.
    pub fn hears(&self) -> bool { !self.stt.is_empty() && self.web.get(&self.stt).config().timeout_global(Some(Duration::from_millis(1500))).build().call().is_ok() }

    fn get(&self, url: &str, ms: u64) -> Result<Value, AnyError> { Ok(serde_json::from_slice(&sound(self.web.get(url).config().timeout_global(Some(Duration::from_millis(ms))).build().call()?)?)?) }
    fn post(&self, url: &str, kind: &str, body: Option<&[u8]>) -> Result<Vec<u8>, AnyError> {
        let r = self.web.post(url).config().timeout_global(Some(Duration::from_secs(60))).build(); sound(match body { Some(b) => r.header("content-type", kind).send(b)?, None => r.send_empty()? })
    }
    /// The engine's voices, without the ones that need permission. Asks again soon while the engine starts.
    pub fn engine_voices(&self) -> Vec<Value> {
        if self.tts.is_empty() { return vec![]; }
        { let mut k = hold(&self.known); if let (Some(v), Some(t)) = &*k && t.elapsed() < Duration::from_secs(if v.is_empty() { 3 } else { 30 }) { return v.clone(); } k.1 = Some(Instant::now()); }
        let one = |s: &Value| {
            let (name, styles) = (s["name"].as_str()?, s["styles"].as_array()?); let style = styles.iter().find(|x| x["name"] == "ノーマル").or(styles.first())?;
            Some(json!({ "name": name, "credit": format!("VOICEVOX:{}", if name == "里石ユカ" { "里石ユカ（つぼみ）" } else { name }), "id": style["id"] })) // credited differently from the name the engine gives
        };
        let all = self.get(&format!("{}/speakers", self.tts), 5000).ok().and_then(|v| v.as_array()?.iter().filter(|s| !s["speaker_uuid"].as_str().is_some_and(|u| NEEDS_PERMISSION.contains(&u))).map(one).collect::<Option<Vec<_>>>()).unwrap_or_default();
        hold(&self.known).0 = Some(all.clone()); all
    }
    /// Every voice there is, the recorded one first.
    pub fn voices(&self, rec: &Recorded) -> Vec<Value> {
        let own = rec.ready.then(|| json!({ "id": 0, "name": "Kakueki's own voice", "credit": rec.credits, "recorded": true })); own.into_iter().chain(self.engine_voices()).collect()
    }

    /// The recordings answer first, unless another voice was chosen. A line that isn't recorded, such as one from a changed lesson, goes to the engine if there is one.
    fn speak(&self, text: &str, kana: &str, role: &str, mut voice: f64, mut speed: f64, rec: &Recorded) -> Result<(&'static str, Vec<u8>), Fail> {
        let silent = |s| Fail::new(s, "The voice engine isn't responding."); let recorded = || (rec.read)(text, kana, role).map(|b| ("audio/mpeg", b));
        if voice == RECORDED && let Some(r) = recorded() { return Ok(r); }
        let voices = self.engine_voices();
        let Some(first) = voices.first() else { return recorded().ok_or_else(|| if rec.ready { Fail::new(404, "There's no recording of this yet.") } else { silent(503) }) };
        if voice == RECORDED { voice = CAST.iter().find(|c| c.0 == role).unwrap_or(&CAST[0]).1 as f64; speed = 1.0; } // the app sets the recorded voice's speed as it plays
        let id = voices.iter().find(|v| v["id"].as_f64() == Some(voice)).unwrap_or(first)["id"].clone();
        self.synth(text, kana, &id, speed).map(|b| ("audio/wav", b)).ok_or_else(|| silent(502))
    }
    /// From the cache, which Node and Rust share, or made now. Two people asking for the same line wait for the same answer.
    fn synth(&self, text: &str, kana: &str, id: &Value, speed: f64) -> Option<Vec<u8>> {
        let mut what = vec![json!(text), json!(kana), id.clone(), if speed == 1.0 { json!(1) } else { json!(speed) }]; if text.encode_utf16().count() < 3 || beat::spelled(text) != text { what.push("beat".into()); }
        let key = digest(&Value::Array(what).to_string()); let file = self.cache.join(format!("{key}.wav")); if let Ok(b) = fs::read(&file) { return Some(b); }
        let made = hold(&self.busy).entry(key.clone()).or_default().clone(); let mut made = hold(&made); if let Some(r) = &*made { return r.clone(); }
        let r = self.make(text, kana, &id.to_string(), speed).inspect_err(|e| eprintln!("The voice engine couldn't say a line: {e}")).ok();
        if let Some(b) = &r { let part = file.with_extension("wav.part"); let _ = fs::create_dir_all(&self.cache).and_then(|()| fs::write(&part, b)).and_then(|()| fs::rename(&part, &file)).inspect_err(|e| eprintln!("A spoken line couldn't be kept: {e}")); }
        *made = Some(r.clone()); hold(&self.busy).remove(&key); r
    }
    /// kana uses the engine's accent notation (ハ'シ), so the pitch exercises play exactly the melody being taught.
    fn make(&self, text: &str, kana: &str, id: &str, speed: f64) -> Result<Vec<u8>, AnyError> {
        let ask = |path: &str, query: &[(&str, &str)], body: Option<&Value>| self.post(&format!("{}{path}?{}", self.tts, form_urlencoded::Serializer::new(String::new()).extend_pairs(query).finish()), "application/json", body.map(Value::to_string).as_deref().map(str::as_bytes));
        let mut q = beat::plan(&ask, id, text)?; if !q.is_object() { return Err("no plan".into()); }
        if !kana.is_empty() { q["accent_phrases"] = serde_json::from_slice(&ask("/accent_phrases", &[("speaker", id), ("is_kana", "true"), ("text", kana)], None)?)?; }
        q["speedScale"] = json!(speed); let alone = if kana.is_empty() { beat::one_beat(&ask, id, text, &q)? } else { None };
        let wav = match alone { Some(w) => w, None => ask("/synthesis", &[("speaker", id)], Some(&q))? }; if wav.is_empty() { Err("it sent no sound".into()) } else { Ok(wav) }
    }

    /// Recordings are passed to the local recogniser and never written to disk here.
    fn listen(&self, wav: &[u8]) -> Result<String, Fail> {
        let no = |s| Fail::new(s, "Speech recognition isn't responding."); if self.stt.is_empty() { return Err(no(503)); }
        let edge = format!("----kakueki{}", crate::accounts::hex(&crate::accounts::random::<12>())); let mut b = format!("--{edge}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"speech.wav\"\r\nContent-Type: audio/wav\r\n\r\n").into_bytes(); b.extend(wav);
        for (k, v) in [("language", "ja"), ("response_format", "json"), ("temperature", "0")] { b.extend(format!("\r\n--{edge}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}").bytes()); } b.extend(format!("\r\n--{edge}--\r\n").bytes());
        let heard = self.post(&format!("{}/inference", self.stt), &format!("multipart/form-data; boundary={edge}"), Some(&b)).and_then(|b| Ok(serde_json::from_slice::<Value>(&b)?)).inspect_err(|e| eprintln!("Speech recognition failed: {e}")).map_err(|_| no(502))?;
        Ok(crate::text(&heard, "text").trim_matches(|c: char| c.is_whitespace() || c == '\u{feff}').into())
    }

    /// `GET /api/voices`, `GET /api/tts` and `POST /api/listen`, for someone signed in. None for anything else.
    pub fn answer(&self, r: &Request, path: &str, query: &str, rec: &Recorded) -> Option<Result<Response, Fail>> {
        Some(match (r.method.as_str(), path) {
            ("GET", "/api/voices") => Ok(Response::json(200, &json!({ "voices": self.voices(rec), "listen": !self.stt.is_empty() }))),
            ("GET", "/api/tts") => self.say(query, &r.range, rec),
            ("POST", "/api/listen") => {
                if !r.kind.starts_with("audio/wav") { Err(Fail::new(415, "Send a WAV recording.")) } else if r.body.len() > MOST_SPOKEN { Err(Fail::new(413, "That recording is too long.")) }
                else { self.listen(&r.body).map(|heard| Response::json(200, &json!({ "heard": heard }))) }
            }
            _ => return None,
        })
    }
    fn say(&self, query: &str, range: &str, rec: &Recorded) -> Result<Response, Fail> {
        let q = |k: &str| form_urlencoded::parse(query.as_bytes()).find(|(n, _)| n == k).map(|(_, v)| v.into_owned()).unwrap_or_default(); let (text, kana, speed) = (q("text"), q("kana"), number(&q("speed")));
        let wide = |s: &str| s.encode_utf16().count(); if text.is_empty() || wide(&text) > 400 || wide(&kana) > 60 || !kana.chars().all(|c| matches!(c, 'ァ'..='ヶ' | 'ー' | '\'' | '/' | '、')) { return Err(Fail::new(400, "Nothing to read out.")); }
        let speed = if speed.is_nan() || speed == 0.0 { 1.0 } else { (speed.clamp(0.5, 1.6) * 100.0).round() / 100.0 }; let (kind, b) = self.speak(&text, &kana, &q("role"), number(&q("voice")), speed, rec)?;
        let mut a = crate::part(b, range); if a.status == 416 { return Ok(a); } for h in &mut a.headers { if h.0 == "content-type" { h.1 = kind.into(); } } Ok(a.with("cache-control", "private, max-age=2592000"))
    }
}
/// A whole answer, if it was a good one.
fn sound(mut r: ureq::http::Response<ureq::Body>) -> Result<Vec<u8>, AnyError> { if r.status().is_success() { Ok(r.body_mut().with_config().limit(MOST_SOUND).read_to_vec()?) } else { Err(format!("it answered {}", r.status().as_u16()).into()) } }
/// What JavaScript's + makes of a word from an address.
fn number(s: &str) -> f64 {
    let s = s.trim_matches(|c: char| c.is_whitespace() || c == '\u{feff}'); if s.is_empty() { return 0.0; }
    for (start, base) in [("0x", 16), ("0o", 8), ("0b", 2)] { if s.get(..2).is_some_and(|p| p.eq_ignore_ascii_case(start)) { return if s[2..].starts_with('+') { f64::NAN } else { u64::from_str_radix(&s[2..], base).map_or(f64::NAN, |n| n as f64) }; } }
    if matches!(s, "Infinity" | "+Infinity" | "-Infinity") || s.bytes().all(|b| matches!(b, b'0'..=b'9' | b'.' | b'e' | b'E' | b'+' | b'-')) { s.parse().unwrap_or(f64::NAN) } else { f64::NAN }
}

// ---- Finding the programs
#[derive(Clone, Debug, PartialEq)] pub struct Program { pub cmd: PathBuf, pub args: Vec<OsString>, pub url: String, pub check: &'static str, pub name: &'static str }
/// `held` names the ones macOS would stop.
#[derive(Debug, Default)] pub struct Found { pub tts: Option<Program>, pub stt: Option<Program>, pub held: Vec<&'static str> }

#[cfg(unix)] fn c_path(f: &Path) -> Option<std::ffi::CString> { use std::os::unix::ffi::OsStrExt; std::ffi::CString::new(f.as_os_str().as_bytes()).ok() }
#[cfg(unix)] fn runs(f: &Path) -> bool { f.is_file() && c_path(f).is_some_and(|p| unsafe { libc::access(p.as_ptr(), libc::X_OK) } == 0) }
#[cfg(not(unix))] fn runs(f: &Path) -> bool { f.is_file() }
/// A Mac marks what a browser downloads, and stops every program and library in a marked folder one by one. Starting one would only set off a row of warnings, so those wait for the owner. Kakueki never takes the mark off.
#[cfg(target_os = "macos")]
pub fn is_held(f: &Path) -> bool {
    let (Some(p), mut b) = (c_path(f), [0u8; 256]) else { return true }; let n = unsafe { libc::getxattr(p.as_ptr(), c"com.apple.quarantine".as_ptr(), b.as_mut_ptr().cast(), b.len(), 0, 0) };
    if n < 0 { return std::io::Error::last_os_error().raw_os_error() != Some(libc::ENOATTR); } // no mark at all, unless it couldn't be read
    let flags: String = b[..n as usize].iter().map(|b| *b as char).take_while(char::is_ascii_hexdigit).collect(); u32::from_str_radix(&flags, 16).unwrap_or(0) & 0x40 == 0 // 0x40: the owner has already said yes
}
#[cfg(not(target_os = "macos"))] pub fn is_held(_: &Path) -> bool { false }

/// Looks in each folder in turn.
pub fn find_all(dirs: &[PathBuf], path: &OsStr) -> Found { find_but(dirs, path, &is_held) }
fn find_but(dirs: &[PathBuf], path: &OsStr, held: &dyn Fn(&Path) -> bool) -> Found {
    let mut out = Found::default();
    for d in dirs { let (tts, stt) = find(d, path); for (have, got) in [(&mut out.tts, tts), (&mut out.stt, stt)] { if let (None, Some(p)) = (&have, got) { if held(&p.cmd) { out.held.push(p.name); } else { *have = Some(p); } } } }
    let have = [&out.tts, &out.stt].map(|p| p.as_ref().map(|p| p.name)); out.held.retain(|n| !have.contains(&Some(n))); out
}
/// The engine's folder goes in voice/ or voice/voicevox/. voice/whisper/*.bin plus whisper.cpp's whisper-server listens.
fn find(dir: &Path, path: &OsStr) -> (Option<Program>, Option<Program>) {
    let exe = |n: &str| format!("{n}{}", env::consts::EXE_SUFFIX); let ls = |d: &Path| { let mut v: Vec<PathBuf> = fs::read_dir(d).into_iter().flatten().flatten().map(|e| e.path()).collect(); v.sort(); v };
    // The speech download holds a whisper-server for every system, each in its own folder.
    let here = match env::consts::OS { "macos" => "mac".into(), "windows" => "windows-x64".into(), os => format!("{os}-{}", match env::consts::ARCH { "x86_64" => "x64", "aarch64" => "arm64", a => a }) };
    let (vv, wh) = (dir.join("voicevox"), [dir.join("whisper"), dir.join("speech/whisper")].into_iter().find(|d| d.exists()).unwrap_or_else(|| dir.join("whisper")));
    let run = [vec![vv.clone()], ls(&vv), ls(&dir.join("voices")), ls(dir)].concat().into_iter().map(|d| d.join(exe("run"))).find(|f| runs(f));
    let model = ls(&wh).into_iter().find(|f| f.extension().is_some_and(|e| e == "bin"));
    let listen = model.and_then(|m| [wh.clone(), wh.join(here)].into_iter().chain(env::split_paths(path)).chain(["/opt/homebrew/bin".into(), "/usr/local/bin".into()]).filter(|d| !d.as_os_str().is_empty()).map(|d| d.join(exe("whisper-server"))).find(|f| runs(f)).map(|f| (f, m)));
    let args = |a: &[&str]| a.iter().map(OsString::from).collect::<Vec<_>>();
    (run.map(|cmd| Program { cmd, args: args(&["--host", "127.0.0.1", "--port", "50021"]), url: "http://127.0.0.1:50021".into(), check: "/version", name: "Natural voice (VOICEVOX)" }),
     listen.map(|(cmd, m)| Program { cmd, args: [vec!["-m".into(), m.into()], args(&["-l", "ja", "--host", "127.0.0.1", "--port", "8090"])].concat(), url: "http://127.0.0.1:8090".into(), check: "/", name: "Speech recognition (whisper.cpp)" }))
}

/// What a server needs: `speech` to talk to the programs, and `running`, which stops the ones it started when it's dropped.
pub struct Voices { pub speech: Speech, pub running: Running, pub held: Vec<&'static str> }
impl Voices { /** For a server with no voice programs. */ pub fn none(data: &Path) -> Voices { Voices { speech: Speech::new("", "", data), running: Running(vec![]), held: vec![] } } }
/// Finds the programs in the data folder's engines/ and in each voice folder, and starts them. TTS_URL and STT_URL point somewhere else instead, and VOICE_ENGINES=0 leaves the programs alone.
pub fn set_up(data: &Path, voice: &[PathBuf], log: Log) -> Voices {
    let dirs: Vec<PathBuf> = [data.join("engines")].into_iter().chain(voice.iter().cloned()).collect(); let Found { tts, stt, held } = if env::var_os("VOICE_ENGINES").is_some_and(|v| v == "0") { Found::default() } else { find_all(&dirs, &env::var_os("PATH").unwrap_or_default()) };
    if !held.is_empty() { log(&format!("macOS is holding back: {}. Kakueki left it alone, so you don't get a row of warnings. Get it from the server page in Settings instead, and there's nothing to approve.", held.join(", "))); }
    let given = |k, p: Option<Program>| match env::var_os(k) { Some(u) => (u.to_string_lossy().into_owned(), None), None => (p.as_ref().map(|p| p.url.clone()).unwrap_or_default(), p) }; let ((a, tts), (b, stt)) = (given("TTS_URL", tts), given("STT_URL", stt));
    Voices { speech: Speech::new(&a, &b, data), running: start([tts, stt].into_iter().flatten().collect(), log), held }
}

// ---- Starting and stopping them
pub type Log = Arc<dyn Fn(&str) + Send + Sync>;
/// The programs this server started. Dropping it stops them, and only them.
#[must_use = "dropping this stops the programs"] pub struct Running(Vec<(mpsc::Sender<()>, thread::JoinHandle<()>)>);
impl Drop for Running { fn drop(&mut self) { let all: Vec<_> = self.0.drain(..).map(|(tell, done)| { drop(tell); done }).collect(); for t in all { let _ = t.join(); } } }

/// Starts each one on a thread that looks after it until the end. One that's already running is shared, and never stopped.
pub fn start(programs: Vec<Program>, log: Log) -> Running {
    Running(programs.into_iter().filter_map(|p| { let (tell, told) = mpsc::channel(); let log = log.clone(); thread::Builder::new().name("voice program".into()).spawn(move || look_after(&p, &told, &*log)).ok().map(|t| (tell, t)) }).collect())
}
fn look_after(p: &Program, told: &mpsc::Receiver<()>, log: &dyn Fn(&str)) {
    let web = web().build().new_agent(); let up = || web.get(format!("{}{}", p.url, p.check)).config().timeout_global(Some(Duration::from_millis(800))).build().call().is_ok_and(|r| r.status().is_success());
    if up() || !matches!(told.try_recv(), Err(mpsc::TryRecvError::Empty)) { return; }
    let mut kid = match Kid::start(p) { Ok(k) => k, Err(e) => return log(&format!("{} could not start: {e}", p.name)) }; let (began, mut ready) = (Instant::now(), false);
    loop {
        if let Ok(Some(s)) = kid.child.try_wait() { kid.guard.leave(); return log(&format!("{} stopped ({}). Kakueki carries on without it.", p.name, s.code().map_or_else(|| s.to_string(), |c| c.to_string()))); }
        if !ready && began.elapsed() < Duration::from_secs(120) && up() { ready = true; log(&format!("{} is ready.", p.name)); }
        if !matches!(told.recv_timeout(Duration::from_secs(1)), Err(mpsc::RecvTimeoutError::Timeout)) { return kid.stop(); }
    }
}

/// A program, and something from the system that stops it if this server is gone, however that happened.
struct Kid { child: Child, guard: Guard }
impl Kid {
    fn start(p: &Program) -> std::io::Result<Kid> {
        let mut c = Command::new(&p.cmd); c.args(&p.args).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
        // A group of its own, so that anything it starts stops with it, and Ctrl+C here doesn't reach it first.
        #[cfg(unix)] { std::os::unix::process::CommandExt::process_group(&mut c, 0); }
        #[cfg(windows)] { std::os::windows::process::CommandExt::creation_flags(&mut c, windows_sys::Win32::System::Threading::CREATE_NO_WINDOW); }
        let mut guard = Guard::new()?; let mut child = c.spawn()?; if let Err(e) = guard.watch(&child) { let _ = child.kill(); let _ = child.wait(); return Err(e); } Ok(Kid { child, guard })
    }
    /// Asks it to stop, and insists after three seconds.
    fn stop(&mut self) {
        #[cfg(unix)] for signal in [libc::SIGTERM, libc::SIGKILL] {
            unsafe { libc::kill(-(self.child.id() as i32), signal); } // it hasn't been waited for yet, so the number is still its own
            let t = Instant::now(); while t.elapsed() < Duration::from_secs(3) { if let Ok(Some(_)) = self.child.try_wait() { return self.guard.leave(); } thread::sleep(Duration::from_millis(30)); }
        }
        #[cfg(not(unix))] { let _ = self.child.kill(); let _ = self.child.wait(); } self.guard.leave();
    }
}

/// On a Mac and on Linux, a tiny shell script waits on a pipe from this server. The system closes the pipe when the server ends, even if it crashed or was killed, and the script then stops the program.
/// No "--" before the number: dash, which is /bin/sh on Debian and Ubuntu, doesn't take it here.
#[cfg(unix)] struct Guard(Child);
#[cfg(unix)] const WATCH: &str = r#"trap '' INT HUP TERM QUIT; read -r p || exit 0; read -r x && exit 0; kill -TERM "-$p" 2>/dev/null; i=0; while [ $i -lt 3 ] && kill -0 "-$p" 2>/dev/null; do sleep 1; i=$((i+1)); done; kill -KILL "-$p" 2>/dev/null"#;
#[cfg(unix)] impl Guard {
    fn new() -> std::io::Result<Guard> { let mut c = Command::new("/bin/sh"); std::os::unix::process::CommandExt::process_group(&mut c, 0); Ok(Guard(c.args(["-c", WATCH]).stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::null()).spawn()?)) }
    fn watch(&mut self, kid: &Child) -> std::io::Result<()> { self.tell(&kid.id().to_string()) }
    fn tell(&mut self, line: &str) -> std::io::Result<()> { use std::io::Write; self.0.stdin.as_mut().ok_or(std::io::ErrorKind::BrokenPipe)?.write_all(format!("{line}\n").as_bytes()) }
    /// The program has ended, so there's nothing left to watch.
    fn leave(&mut self) { let _ = self.tell("done"); self.0.stdin = None; let _ = self.0.wait(); }
}
#[cfg(unix)] impl Drop for Guard { fn drop(&mut self) { if self.0.stdin.take().is_some() { let _ = self.0.wait(); } } }

/// On Windows, a job object: the system stops everything in it when the last handle to it closes, and a handle closes when the server ends for any reason.
#[cfg(windows)] struct Guard(std::os::windows::io::OwnedHandle);
#[cfg(windows)] impl Guard {
    fn new() -> std::io::Result<Guard> {
        use std::os::windows::io::FromRawHandle; use windows_sys::Win32::System::JobObjects::*;
        unsafe {
            let job = CreateJobObjectW(std::ptr::null(), std::ptr::null()); if job.is_null() { return Err(std::io::Error::last_os_error()); } let guard = Guard(std::os::windows::io::OwnedHandle::from_raw_handle(job));
            let mut how: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed(); how.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            if SetInformationJobObject(job, JobObjectExtendedLimitInformation, (&raw const how).cast(), size_of_val(&how) as u32) == 0 { return Err(std::io::Error::last_os_error()); } Ok(guard)
        }
    }
    fn watch(&mut self, kid: &Child) -> std::io::Result<()> {
        use std::os::windows::io::AsRawHandle; if unsafe { windows_sys::Win32::System::JobObjects::AssignProcessToJobObject(self.0.as_raw_handle(), kid.as_raw_handle()) } == 0 { Err(std::io::Error::last_os_error()) } else { Ok(()) }
    }
    fn leave(&mut self) {}
}
#[cfg(not(any(unix, windows)))] compile_error!("Voice programs need a way to stop with the server on this system.");
