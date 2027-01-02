//! For tests only: a computer that's made up. It asks nobody anything, and keeps a list of what it would have done.
use crate::{Permission, State};
use std::sync::{Mutex, atomic::{AtomicBool, AtomicI64, Ordering::SeqCst}};

static STATES: Mutex<[State; 2]> = Mutex::new([State::Ask, State::Ask]); static YES: Mutex<bool> = Mutex::new(true); static DONE: Mutex<Vec<String>> = Mutex::new(Vec::new()); static CLOCK: AtomicI64 = AtomicI64::new(0); static FRONT: AtomicBool = AtomicBool::new(false);
fn done(s: String) { DONE.lock().unwrap().push(s); }
/// Takes "notifications denied", "microphone ask", "answer no", "front yes" or "clock <minutes of local time since 1970>".
pub fn set(s: &str) {
    let (k, v) = s.split_once(' ').unwrap_or_default(); let to = [State::Granted, State::Ask, State::Denied, State::Unknown, State::Unavailable].into_iter().find(|t| t.name() == v);
    match (k, to) { ("notifications", Some(t)) => STATES.lock().unwrap()[0] = t, ("microphone", Some(t)) => STATES.lock().unwrap()[1] = t, ("answer", _) => *YES.lock().unwrap() = v == "yes", ("front", _) => FRONT.store(v == "yes", SeqCst), ("clock", _) => CLOCK.store(v.parse().unwrap(), SeqCst), _ => panic!("{s}") }
}
pub fn list() -> String { DONE.lock().unwrap().join("\n") }
/// Like a Mac, it shows nothing once somebody has said no.
fn ask(i: usize, name: &str) -> State { if STATES.lock().unwrap()[i] == State::Denied { return State::Denied; } done(format!("asked {name}")); let to = if *YES.lock().unwrap() { State::Granted } else { State::Denied }; STATES.lock().unwrap()[i] = to; to }
pub fn notifications(_: &str) -> State { STATES.lock().unwrap()[0] }
pub fn ask_notifications() -> State { ask(0, "notifications") }
pub fn microphone() -> State { STATES.lock().unwrap()[1] }
pub fn ask_microphone() -> State { ask(1, "microphone") }
pub fn open_settings(p: Permission, _: &str) -> bool { done(format!("settings {p:?}")); true }
pub fn notify(_: &str, name: &str, title: &str, text: &str, _: impl Fn() + Send + Sync + 'static) { done(format!("reminder {name}: {title} / {text}")); }
/// If the window is pretending to be in front. Whoever is using the computer would change the real answer.
pub fn in_front() -> bool { FRONT.load(SeqCst) }
pub fn local_minute() -> i64 { CLOCK.load(SeqCst) }
