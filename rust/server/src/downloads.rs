//! Fetching the voice, the listening model and the optional extras, and finding what's already here. Follows server/recordings.js, listening.js and extras.js.
use crate::{Ask, Fail, Response, Server, body, db, fetch::{Trouble, Want, fetch, gather}, voice::{Voice, packs}};
use serde::Deserialize;
use serde_json::{Map, Value, json};
use std::{collections::HashMap, fs, panic::{AssertUnwindSafe, catch_unwind}, path::{Path, PathBuf}, process::{Command, Stdio}, sync::{Arc, Mutex, MutexGuard, RwLock}, thread, time::Duration};

#[derive(Deserialize, Clone)] struct Item { #[serde(default, alias = "file")] name: String, url: String, bytes: u64, sha256: String, /** Roughly how much room it takes once it's open. */ #[serde(default)] unpacked: u64 }
#[derive(Deserialize, Default)] struct Model { version: String, files: Vec<Item> }
/// What this version of Kakueki wants, with each file's size and fingerprint. It's part of the program, so nothing on the disk can change it.
struct Wanted { voice: Option<Item>, listening: Model, /** For this computer only. */ extras: Vec<(String, Item)> }
impl Wanted {
    fn load() -> Wanted {
        let read = |t: &str| serde_json::from_str::<Value>(t).unwrap_or_default();
        let mut all = json!({ "voice": read(include_str!("../../../server/voice-file.json")), "listening": read(include_str!("../../../server/listening.json")), "extras": read(include_str!("../../../server/extras.json")) });
        // The tests have a download site of their own. A release build doesn't look.
        if cfg!(debug_assertions) && let Some(f) = std::env::var_os("KAKUEKI_DOWNLOADS") { all = read(&fs::read_to_string(f).unwrap_or_default()); }
        let system = format!("{}-{}", match std::env::consts::OS { "macos" => "darwin", "windows" => "win32", o => o }, match std::env::consts::ARCH { "aarch64" => "arm64", "x86_64" => "x64", a => a });
        Wanted { voice: Item::deserialize(&all["voice"]).ok(), listening: Model::deserialize(&all["listening"]).unwrap_or_default(), extras: all["extras"].as_object().unwrap_or(&Map::new()).iter().filter_map(|(k, v)| Some((k.clone(), Item::deserialize(v.get(&system)?).ok()?))).collect() }
    }
}

#[derive(Default, Clone)] struct Job { busy: bool, done: u64, error: Option<String>, /** It arrived since Kakueki started. */ fresh: bool, unpacking: bool }
/// What the person reads, and what the log says.
struct Sorry(String, String);
const DAMAGED: &str = "The download is damaged. Try again."; const FULL: &str = "There isn't enough free space on the server."; const STOPPED: &str = "The download stopped. Try again."; const SHUT: &str = "The download couldn't be unpacked. Try again."; const GITHUB: &str = "Couldn't reach GitHub. Check the internet connection, then try again.";
fn sorry(e: Trouble, unreachable: &str, refused: impl Fn(u16) -> String) -> Sorry {
    let say = match e { Trouble::Unreachable(_) => unreachable.into(), Trouble::Refused(n) => refused(n), Trouble::Damaged => DAMAGED.into(), Trouble::Full => FULL.into(), Trouble::Stopped(_) => STOPPED.into() }; Sorry(say, e.to_string())
}
impl From<std::io::Error> for Sorry { fn from(e: std::io::Error) -> Self { sorry(e.into(), STOPPED, |_| STOPPED.into()) } }
fn plain(say: &str) -> Sorry { Sorry(say.into(), say.into()) }

/// Where to look for each kind. The first folder is where downloads are kept.
pub(crate) struct Downloads { want: Wanted, voices: Vec<PathBuf>, models: Vec<PathBuf>, engines: PathBuf, voice: RwLock<Option<Arc<Voice>>>, jobs: Mutex<HashMap<String, Job>> }
impl Downloads {
    pub fn open(data: &Path, more: &[PathBuf]) -> Arc<Downloads> {
        let with = |own: &str, rest: Vec<PathBuf>| [data.join(own)].into_iter().chain(rest).collect();
        let d = Downloads { want: Wanted::load(), voices: with("recordings", more.to_vec()), models: with("listening", more.iter().map(|d| d.join("listening")).collect()), engines: data.join("engines"), voice: RwLock::default(), jobs: Mutex::default() }; d.look(); Arc::new(d)
    }
    fn jobs(&self) -> MutexGuard<'_, HashMap<String, Job>> { self.jobs.lock().unwrap_or_else(|e| e.into_inner()) }
    fn job(&self, k: &str) -> Job { self.jobs().get(k).cloned().unwrap_or_default() }
    fn note(&self, k: &str, f: impl FnOnce(&mut Job)) { f(self.jobs().entry(k.into()).or_default()); }
    /// Starts one on a thread of its own, unless the same one is already going.
    fn start(self: &Arc<Self>, k: &str, work: impl FnOnce(&Downloads) -> Result<(), Sorry> + Send + 'static) {
        { let mut all = self.jobs(); let j = all.entry(k.into()).or_default(); if j.busy { return; } *j = Job { busy: true, fresh: j.fresh, ..Job::default() }; }
        let (me, key) = (self.clone(), k.to_string());
        let end = move |me: &Downloads, r: Result<(), Sorry>| { let error = r.err().map(|Sorry(say, why)| { eprintln!("The {key} download failed: {why}"); say }); me.note(&key, |j| { j.busy = false; j.unpacking = false; j.error = error; }); };
        let late = end.clone(); if let Err(e) = thread::Builder::new().name("download".into()).spawn(move || { let r = catch_unwind(AssertUnwindSafe(|| work(&me))).unwrap_or_else(|_| Err(plain(STOPPED))); end(&me, r); }) { late(self, Err(e.into())); }
    }

    // ---- The voice
    /// The voice in use. Hold on to one copy for a whole answer, because a download can change it at any time.
    pub fn voice(&self) -> Option<Arc<Voice>> { self.voice.read().unwrap_or_else(|e| e.into_inner()).clone() }
    fn look(&self) { let v = Voice::find(&self.voices, self.want.voice.as_ref().map_or("", |f| &f.name)).map(Arc::new); *self.voice.write().unwrap_or_else(|e| e.into_inner()) = v; }
    /// A line's clip. If a new voice took over in the middle of this, it asks that one.
    pub fn clip(&self, text: &str, kana: &str, who: &str, cast: &[String]) -> Option<Vec<u8>> {
        let v = self.voice()?; v.read(text, kana, who, cast).or_else(|| self.voice().filter(|n| !Arc::ptr_eq(n, &v))?.read(text, kana, who, cast))
    }
    fn get_voice(self: &Arc<Self>) -> bool {
        let Some(f) = self.want.voice.clone() else { return false };
        self.start("voice", move |d| {
            let dir = &d.voices[0]; let refused = |n| if n == 404 { "The voice isn't on GitHub yet. Try again later.".into() } else { format!("GitHub answered {n}. Try again later.") };
            fetch(&Want::new(&f.url, f.bytes, &f.sha256), &dir.join("voice.part"), &dir.join(&f.name), &|n| d.note("voice", |j| j.done = n)).map_err(|e| sorry(e, GITHUB, refused))?;
            d.look(); for old in packs(dir) { if !old.ends_with(&f.name) { let _ = fs::remove_file(old); } } println!("The voice is ready."); Ok(())
        }); true
    }
    fn voice_status(&self) -> Value {
        let (v, j, f) = (self.voice(), self.job("voice"), self.want.voice.as_ref());
        json!({ "ready": v.is_some(), "current": v.as_ref().is_some_and(|v| f.is_none_or(|f| v.path().ends_with(&f.name))), "clips": v.map_or(0, |v| v.clips()), "bytes": f.map_or(0, |f| f.bytes), "available": f.is_some(), "busy": j.busy, "done": j.done, "error": j.error })
    }

    // ---- The listening model
    fn model(&self, f: &Item) -> Option<PathBuf> { self.models.iter().map(|d| d.join(&f.name)).find(|p| fs::metadata(p).is_ok_and(|m| m.len() == f.bytes)) }
    /// One of its files, if it's here, and its size.
    pub fn listening(&self, name: &str) -> Option<(PathBuf, u64)> { let f = self.want.listening.files.iter().find(|f| f.name == name)?; Some((self.model(f)?, f.bytes)) }
    fn get_listening(self: &Arc<Self>) -> bool {
        if self.want.listening.files.is_empty() { return false; }
        self.start("listening", |d| {
            let (dir, mut sum) = (&d.models[0], 0);
            for f in &d.want.listening.files {
                if d.model(f).is_none() {
                    fetch(&Want::new(&f.url, f.bytes, &f.sha256), &dir.join(format!("{}.part", f.name)), &dir.join(&f.name), &|n| d.note("listening", |j| j.done = sum + n))
                        .map_err(|e| sorry(e, "Couldn't reach the download. Check the server's internet connection, then try again.", |n| format!("The download site answered {n}. Try again later.")))?;
                }
                sum += f.bytes; d.note("listening", |j| j.done = sum);
            }
            println!("Sound-by-sound listening is ready."); Ok(())
        }); true
    }
    pub fn listening_status(&self) -> Value {
        let (l, j) = (&self.want.listening, self.job("listening")); let files: Vec<_> = l.files.iter().map(|f| json!({ "name": f.name, "bytes": f.bytes, "sha256": f.sha256 })).collect();
        json!({ "ready": !files.is_empty() && l.files.iter().all(|f| self.model(f).is_some()), "available": !files.is_empty(), "busy": j.busy, "bytes": l.files.iter().map(|f| f.bytes).sum::<u64>(), "version": l.version, "files": files, "done": j.done, "error": j.error })
    }

    // ---- The extras: more voices, and speech recognition
    fn get_extra(self: &Arc<Self>, part: &str) -> bool {
        let Some((p, f)) = self.want.extras.iter().find(|(p, _)| p == part).cloned() else { return false }; if self.engines.join(&p).exists() { return true; }
        self.start(part, move |d| {
            let (dir, file, new) = (&d.engines, d.engines.join(format!("{p}.part")), d.engines.join(format!("{p}.new")));
            fs::create_dir_all(dir)?; let _ = fs::remove_dir_all(&new); let have = fs::metadata(&file).map_or(0, |m| m.len());
            if free(dir).is_some_and(|n| n + have < f.bytes + f.unpacked) { let _ = fs::remove_file(&file); return Err(plain(FULL)); }
            let want = Want { within: Duration::from_secs(4 * 3600), ..Want::new(&f.url, f.bytes, &f.sha256) };
            gather(&want, &file, &|n| d.note(&p, |j| j.done = n)).map_err(|e| sorry(e, GITHUB, |n| format!("GitHub answered {n}. Try again later.")))?;
            d.note(&p, |j| j.unpacking = true); let out = unpack(&file, &new).and_then(|_| Ok(fs::rename(&new, dir.join(&p))?)); let _ = fs::remove_file(&file); let _ = fs::remove_dir_all(&new); out?;
            d.note(&p, |j| j.fresh = true); let (are, them) = if p == "voices" { ("extra voices are", "them") } else { ("speech recognition is", "it") }; println!("The {are} downloaded. Restart Kakueki to use {them}."); Ok(())
        }); true
    }
    fn extras_status(&self) -> Value { self.want.extras.iter().map(|(p, f)| { let j = self.job(p); json!({ "part": p, "ready": self.engines.join(p).exists(), "busy": j.busy, "bytes": f.bytes, "done": j.done, "error": j.error, "fresh": j.fresh, "unpacking": j.unpacking }) }).collect() }
}

/// On a Mac, a browser marks everything it downloads, and macOS then stops each program inside one at a time. A file Kakueki fetches isn't marked, so nothing
/// has to be unmarked. By now every byte has been checked. macOS comes with a tar that opens both .7z and .zip.
fn unpack(file: &Path, dir: &Path) -> Result<(), Sorry> {
    fs::create_dir(dir)?; let done = Command::new("/usr/bin/tar").arg("-xf").arg(file).arg("-C").arg(dir).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).status()?;
    if done.success() && fs::read_dir(dir)?.next().is_some() { Ok(()) } else { Err(plain(SHUT)) }
}
#[cfg(unix)] fn free(dir: &Path) -> Option<u64> { rustix::fs::statvfs(dir).ok().map(|s| s.f_bavail * s.f_frsize) }
/// Windows has no extras to fetch.
#[cfg(not(unix))] fn free(_: &Path) -> Option<u64> { None }

/// Answers a request that belongs here, or gives None. Only the owner may ask, but without their password again.
pub(crate) fn route(s: &Server, a: &Ask) -> Result<Option<Response>, Fail> {
    if !matches!(a.key.as_str(), "GET /api/admin/voice" | "POST /api/admin/get-voice" | "POST /api/admin/get-listening" | "POST /api/admin/get-extra") { return Ok(None); }
    if db::count(&s.db(), "SELECT min(id) FROM users", [])? != a.user.id { return Err(Fail::new(403, "Only the server's owner can do that.")); }
    let d = &s.downloads; let b = if a.r.method == "POST" { body(a.r)? } else { Value::Null }; let or = |yes: bool, no: &str| if yes { Ok(()) } else { Err(Fail::new(400, no)) };
    Ok(Some(Response::json(200, &match a.key.as_str() {
        "POST /api/admin/get-voice" => { or(d.get_voice(), "This version doesn't have a voice to download.")?; d.voice_status() }
        "POST /api/admin/get-listening" => { or(d.get_listening(), "This version doesn't have that download.")?; d.listening_status() }
        "POST /api/admin/get-extra" => { or(d.get_extra(b["part"].as_str().unwrap_or("")), "That download isn't available for this computer.")?; json!({ "extras": d.extras_status() }) }
        // engines.rs will know about the voice programs. Until then there are none.
        _ => json!({ "voices": 0, "recorded": d.voice_status(), "extras": d.extras_status(), "held": [], "speech": false, "setUp": { "speak": false, "listen": false } }),
    })))
}
