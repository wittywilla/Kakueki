//! What Kakueki's page may know and ask about this computer: notifications, the microphone, the home network, and lesson reminders. Both desktop apps use it.
//!
//! The page might be anyone's (Kakueki Lite opens other people's servers), so it can't call the app at all. Its script leaves a question and goes to
//! `kakueki-ask:`, which the app refuses to open. The app then reads the questions from the main frame, along with the address they came from.
//! A page in a frame can ring too, but nobody reads its questions.
mod remind;
#[cfg_attr(feature = "pretend", path = "pretend.rs")] pub mod system;

pub use remind::Reminders;
use serde_json::{Value, json};
use std::{sync::{Arc, Mutex, mpsc}, thread, time::{Duration, Instant}};
use tauri::{Url, WebviewWindow};

/// Goes in the window with `initialization_script`, which runs it in the main frame only.
pub const SCRIPT: &str = include_str!("device.js");
/// The scheme of the address that means "I have a question". Refuse it in `on_navigation`, and call `Device::rung`.
pub const RING: &str = "kakueki-ask";
const MOST: usize = 20_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum State { Granted, Ask, Denied, /** There's no way to tell. */ Unknown, /** Nothing here needs it. */ Unneeded, /** This computer or this page can't have it. */ Unavailable }
impl State { pub fn name(self) -> &'static str { match self { Self::Granted => "granted", Self::Ask => "ask", Self::Denied => "denied", Self::Unknown => "unknown", Self::Unneeded => "unneeded", Self::Unavailable => "unavailable" } } }
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Permission { Notifications, Microphone, LocalNetwork, Camera }
impl Permission { fn of(s: &str) -> Option<Self> { Some(match s { "notifications" => Self::Notifications, "microphone" => Self::Microphone, "localNetwork" => Self::LocalNetwork, "camera" => Self::Camera, _ => return None }) } }

/// What the two apps do differently. Nothing here is called on the main thread.
pub trait Host: Send + Sync + 'static {
    /// The app's id and name, for the system's notifications.
    fn id(&self) -> String;
    fn name(&self) -> &'static str;
    /// What its packages on Linux call the menu entry, without .desktop. The notification gets its icon from there.
    fn menu_entry(&self) -> String { self.id() }
    /// If this is a page that may ask.
    fn ours(&self, page: &Url) -> bool;
    /// The reminders, kept with the app's other settings.
    fn reminders(&self) -> Value;
    fn keep_reminders(&self, r: Value);
    /// The last day the person studied, as the page said it. It has no reminder.
    fn studied(&self) -> Value;
    fn keep_studied(&self, day: Value);
    /// If the person is already looking at the window, so needs no reminder.
    fn in_front(&self) -> bool;
    /// Shows the window, when a reminder is pressed.
    fn show(&self);
    fn microphone(&self) -> State { system::microphone() }
    /// Asks if anyone can still be asked, even after a no, and gives the state as it is now.
    fn ask_microphone(&self) -> State { match system::microphone() { State::Ask => system::ask_microphone(), now => now } }
    fn local_network(&self) -> State { State::Unneeded }
    fn ask_local_network(&self) -> State { self.local_network() }
    /// For a permission that the app keeps itself. Nothing means the system's own settings are the place.
    fn open_settings(&self, _: Permission) -> Option<bool> { None }
}

pub struct Device { bell: mpsc::SyncSender<WebviewWindow> }
struct Desk { host: Arc<dyn Host>, asking: Mutex<()>, opened: Mutex<Vec<Instant>> }

impl Device {
    /// Starts the reminder clock, and waits for questions.
    pub fn new(host: impl Host) -> Self {
        let host: Arc<dyn Host> = Arc::new(host); remind::start(host.clone());
        // One waiting ring is enough, because whoever answers it reads every question.
        let (bell, rings) = mpsc::sync_channel::<WebviewWindow>(1); let desk = Arc::new(Desk { host, asking: Mutex::new(()), opened: Mutex::default() });
        thread::spawn(move || for w in rings { desk.read(&w); thread::sleep(Duration::from_millis(50)); }); Self { bell }
    }
    /// The page has a question. Never waits, so it can be called from anywhere.
    pub fn rung(&self, w: &WebviewWindow) { let _ = self.bell.try_send(w.clone()); }
}
impl Desk {
    fn read(self: &Arc<Self>, w: &WebviewWindow) {
        let (tx, rx) = mpsc::channel(); let _ = w.eval_with_callback("typeof __kakuekiAsks==='function'?JSON.stringify({at:location.href,asks:__kakuekiAsks()}):''", move |s| { let _ = tx.send(s); });
        let Some((at, asks)) = rx.recv_timeout(Duration::from_secs(3)).ok().and_then(|s| questions(&s)) else { return }; if !self.host.ours(&at) { return; }
        for (id, what, more) in asks {
            let (desk, w, at) = (self.clone(), w.clone(), at.clone());
            let reply = move |r: Result<Value, &str>| if desk.host.ours(&at) { let (ok, v) = match r { Ok(v) => (true, v), Err(e) => (false, e.into()) }; let _ = w.eval(format!("location.origin==={}&&__kakuekiAnswer({id},{ok},{v})", json!(at.origin().ascii_serialization()))); };
            // A question for the person can stay open for minutes, so the others don't wait for it. Only one is open at a time.
            if what == "ask" { let desk = self.clone(); thread::spawn(move || reply(desk.ask(&more))); } else { reply(self.answer(&what, &more)); }
        }
    }
    fn state(&self, p: Permission) -> State { match p { Permission::Notifications => system::notifications(&self.host.id()), Permission::Microphone => self.host.microphone(), Permission::LocalNetwork => self.host.local_network(), Permission::Camera => State::Unneeded } }
    fn answer(&self, what: &str, more: &Value) -> Result<Value, &'static str> {
        match what {
            "permissions" => Ok(json!({ "notifications": self.state(Permission::Notifications).name(), "microphone": self.state(Permission::Microphone).name(), "localNetwork": self.state(Permission::LocalNetwork).name(), "camera": self.state(Permission::Camera).name() })),
            "openSettings" => { let p = named(more)?; Ok((p != Permission::Camera && self.may_open() && self.host.open_settings(p).unwrap_or_else(|| system::open_settings(p, &self.host.id()))).into()) }
            "setReminders" => { let mut r = Reminders::of(more)?; r.on &= system::notifications(&self.host.id()) == State::Granted; self.host.keep_reminders(r.json()); Ok(r.json()) }
            "studied" => { let day = remind::studied(more, &self.host.studied())?; self.host.keep_studied(day.into()); Ok(Value::Null) }
            _ => Err("There's no such question."),
        }
    }
    fn ask(&self, more: &Value) -> Result<Value, &'static str> {
        let p = named(more)?; let now = self.state(p); let Ok(_one) = self.asking.try_lock() else { return Ok(now.name().into()) };
        // A "denied" can be out of date, so the system is always tried. It answers straight away if it won't ask again.
        Ok(match p {
            Permission::Notifications if !matches!(now, State::Granted | State::Unavailable) => { system::ask_notifications(); self.state(p) }
            Permission::Microphone if now != State::Unavailable => self.host.ask_microphone(), Permission::LocalNetwork if now != State::Unneeded => self.host.ask_local_network(), _ => now,
        }.name().into())
    }
    /// Three times a minute at most, so a page can't bury the person in windows.
    fn may_open(&self) -> bool { let mut o = self.opened.lock().unwrap(); o.retain(|t| t.elapsed() < Duration::from_secs(60)); let ok = o.len() < 3; if ok { o.push(Instant::now()); } ok }
}
fn named(v: &Value) -> Result<Permission, &'static str> { v.as_str().and_then(Permission::of).ok_or("There's no permission with that name.") }
/// Where the questions came from, and each one's number, name and details.
type Asked = (Url, Vec<(u32, String, Value)>);
/// What the page left. All of it could be made up, so anything unexpected is dropped. The engine gives text inside JSON text.
fn questions(s: &str) -> Option<Asked> {
    if s.len() > MOST { return None; } let v: Value = serde_json::from_str(serde_json::from_str::<String>(s).ok()?.as_str()).ok()?; let at = Url::parse(v["at"].as_str()?).ok()?;
    Some((at, v["asks"].as_array()?.iter().take(8).filter_map(|a| Some((u32::try_from(a["id"].as_u64()?).ok()?, a["what"].as_str()?.to_string(), a["more"].clone()))).collect()))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn of(v: Value) -> Option<Asked> { questions(&json!(v.to_string()).to_string()) }
    #[test] fn only_proper_questions() {
        let (at, a) = of(json!({ "at": "https://a.example/x#/me", "asks": [{ "id": 1, "what": "ask", "more": "microphone" }, { "id": -1, "what": "ask" }, { "id": "1);alert(1", "what": "ask" }, { "id": 4294967296u64, "what": "ask" }, { "id": 2, "what": 3 }, null] })).unwrap();
        assert_eq!((at.as_str(), a), ("https://a.example/x#/me", vec![(1, "ask".into(), json!("microphone"))]));
        assert_eq!(of(json!({ "at": "https://a.example/", "asks": vec![json!({ "id": 1, "what": "ask" }); 99] })).unwrap().1.len(), 8);
        for bad in [json!(null), json!({}), json!({ "at": "nonsense", "asks": [] }), json!({ "at": "https://a.example/", "asks": {} }), json!({ "at": "https://a.example/", "asks": ["x".repeat(MOST)] })] { assert!(of(bad).is_none()); } for bad in ["", "\"\"", "null", "{}"] { assert!(questions(bad).is_none()); }
    }
    #[test] fn names() { for (n, p) in [("notifications", Some(Permission::Notifications)), ("localNetwork", Some(Permission::LocalNetwork)), ("LocalNetwork", None), ("location", None), ("", None)] { assert_eq!(Permission::of(n), p); } }
}
