//! What a server's page may know and ask about this computer, and Lite's own questions. rust/device does the rest.
use crate::{App, ID, check, desk::{Kind, ask}, server::{Server, is_home, is_this_computer}, show};
use kakueki_device::{Host, Permission, State, system};
use serde_json::Value;
use std::{sync::{atomic::Ordering::SeqCst, mpsc}, thread, time::{Duration, Instant}};
use tauri::{AppHandle, Manager, Url};

pub struct Lite(pub AppHandle);
impl Lite { fn me(&self) -> tauri::State<'_, App> { self.0.state() } }
impl Host for Lite {
    fn id(&self) -> String { ID.into() }
    fn name(&self) -> &'static str { "Kakueki Lite" }
    /// A Flatpak's menu entry has to start with the package's own id, and a Snap renames it.
    fn menu_entry(&self) -> String { menu_entry(std::env::var("KAKUEKI_PACKAGE").ok().as_deref()).into() }
    /// Only the server that's open, and not the demo, which is for looking around.
    fn ours(&self, page: &Url) -> bool { self.me().open().is_some_and(|s| !s.is_demo() && s.owns(page)) }
    fn reminders(&self) -> Value { self.me().note("reminders") }
    fn keep_reminders(&self, r: Value) { let me = self.me(); if me.note("reminders") != r { me.remember("reminders", if r["on"] == true { r } else { Value::Null }); } }
    fn studied(&self) -> Value { self.me().note("studied") }
    fn keep_studied(&self, day: Value) { let me = self.me(); if me.note("studied") != day { me.remember("studied", day); } }
    fn in_front(&self) -> bool { #[cfg(feature = "drive")] return system::in_front(); #[cfg(not(feature = "drive"))] self.0.get_webview_window(crate::MAIN).is_some_and(|w| w.is_focused().unwrap_or(false)) }
    fn show(&self) { let a = self.0.clone(); let _ = self.0.run_on_main_thread(move || show(&a)); }
    /// The system has to allow the app, and the person has to allow the server.
    fn microphone(&self) -> State {
        let me = self.me(); let Some(s) = me.open() else { return State::Unavailable }; if !(s.url.scheme() == "https" || is_this_computer(&s.url)) { return State::Unavailable; } // web engines refuse it there
        match system::microphone() { now @ (State::Ask | State::Granted) => if knows(&me, &s) { now } else if me.no_mic.load(SeqCst) { State::Denied } else { State::Ask }, no => no }
    }
    /// "Fix permissions" in Settings comes here too, so a no can be changed. A server only gets to ask again a few times.
    fn ask_microphone(&self) -> State {
        let me = self.me(); if matches!(system::microphone(), State::Denied | State::Unavailable) { return self.microphone(); }
        if me.no_mic.load(SeqCst) && me.again.fetch_add(1, SeqCst) < AGAIN { me.no_mic.store(false, SeqCst); }
        if self.on_main(listen) && system::microphone() == State::Ask { system::ask_microphone(); } self.microphone()
    }
    /// Only a Mac has a switch for this, and it won't say which way it's set. If the server answers, it's on.
    fn local_network(&self) -> State {
        let Some(s) = self.me().open().filter(|s| cfg!(target_os = "macos") && is_home(&s.url) && !is_this_computer(&s.url)) else { return State::Unneeded };
        self.look(s, Duration::from_secs(2))
    }
    /// Looks again, because the switch may have been changed since.
    fn ask_local_network(&self) -> State { if self.local_network() == State::Unneeded { return State::Unneeded; } let Some(s) = self.me().open() else { return State::Unneeded }; self.me().reached.store(false, SeqCst); self.look(s, Duration::from_secs(10)) }
    fn open_settings(&self, p: Permission) -> Option<bool> {
        // When the answer was Lite's own, the system's settings have nothing to change, so Lite asks again.
        if p == Permission::Microphone && self.microphone() == State::Denied && matches!(system::microphone(), State::Ask | State::Granted) { self.ask_microphone(); return Some(true); } None
    }
}
impl Lite {
    /// If the server answers in time, this Mac lets the app reach it.
    fn look(&self, s: Server, wait: Duration) -> State {
        if !self.me().reached.load(SeqCst) { let (tx, rx) = mpsc::channel(); let a = self.0.clone(); thread::spawn(move || { let ok = check::trouble(&check::check(&s)).is_none(); if ok && a.state::<App>().open().as_ref() == Some(&s) { a.state::<App>().reached.store(true, SeqCst); } let _ = tx.send(()); }); let _ = rx.recv_timeout(wait); }
        if self.me().reached.load(SeqCst) { State::Granted } else { State::Unknown }
    }
    fn on_main(&self, f: fn(&AppHandle) -> bool) -> bool { let (tx, rx) = mpsc::channel(); let a = self.0.clone(); let _ = self.0.run_on_main_thread(move || { let _ = tx.send(f(&a)); }); rx.recv().unwrap_or(false) }
}
/// How often, each time the app is open, a server may ask about the microphone after a no.
const AGAIN: u32 = 5;

fn menu_entry(package: Option<&str>) -> &'static str { if package == Some("snap") { "kakueki-lite_kakueki-lite" } else { "app.kakueki.Lite" } }
fn knows(me: &App, s: &Server) -> bool { me.note("mic") == s.url.as_str() }
/// If the server may use the microphone. Asks once, and remembers a yes until the server changes. Call it on the main thread.
pub fn listen(app: &AppHandle) -> bool {
    let me = app.state::<App>(); let Some(s) = me.open() else { return false }; if knows(&me, &s) { return true; }
    if me.no_mic.load(SeqCst) { return false; }
    let yes = ask(Kind::Info, &format!("Can {} use your microphone?", s.name()), "Say this listens while you speak, so Kakueki can tell you how clear you were. Your voice is graded on this computer. If this server has speech recognition, it may listen too.\n\nOnly allow it if you trust this server.", &["Allow", "Don't allow"]) == 0;
    if yes { me.remember("mic", s.url.as_str().into()); } else { me.no_mic.store(true, SeqCst); } yes
}
/// The connect screen's check. The first time, macOS asks if the app may use the home network, and turns it away until that's answered. So it's tried again for a while.
pub fn first_check(app: &AppHandle, s: &Server) -> Value {
    let me = app.state::<App>(); let home = is_home(&s.url) && !is_this_computer(&s.url); let end = Instant::now() + Duration::from_secs(20);
    loop { let r = check::check(s); if home && check::trouble(&r).is_none() { me.remember("home", true.into()); }
        if r["failed"] != "network" || me.note("home") == true || Instant::now() > end { return r; } thread::sleep(Duration::from_secs(1)); }
}

#[cfg(test)]
mod tests { #[test] fn menu_entries() { for (p, e) in [(Some("snap"), "kakueki-lite_kakueki-lite"), (Some("flatpak"), "app.kakueki.Lite"), (Some("deb"), "app.kakueki.Lite"), (None, "app.kakueki.Lite")] { assert_eq!(super::menu_entry(p), e); } } }
