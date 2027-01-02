//! Lesson reminders. They come while the app is running: nothing is left behind in the system to start it.
use crate::{Host, system};
use serde_json::{Value, json};
use std::{sync::Arc, thread, time::Duration};

/// `minute` is counted from midnight, and `days` has a place for each day from Sunday.
#[derive(Clone, Copy, Debug, PartialEq, Eq)] pub struct Reminders { pub on: bool, pub minute: u16, pub days: [bool; 7] }
impl Reminders {
    /// From { on, time: "HH:MM", days: [0 to 6, where 0 is Sunday] }. The time and days can be left out to turn them off.
    pub fn of(v: &Value) -> Result<Self, &'static str> {
        let on = v["on"].as_bool().ok_or("\"on\" has to be true or false.")?; let gone = |k: &str| !on && v[k].is_null();
        let minute = if gone("time") { 0 } else { v["time"].as_str().and_then(minute).ok_or("\"time\" has to be like 18:30.")? };
        let mut days = [false; 7]; if !gone("days") { for d in v["days"].as_array().filter(|d| d.len() <= 7).ok_or("\"days\" has to be a list.")? { *d.as_u64().and_then(|d| days.get_mut(d as usize)).ok_or("Each day has to be a number from 0 to 6.")? = true; } }
        Ok(Self { on: on && days.contains(&true), minute, days })
    }
    pub fn json(&self) -> Value { json!({ "on": self.on, "time": format!("{:02}:{:02}", self.minute / 60, self.minute % 60), "days": (0..7).filter(|d| self.days[*d]).collect::<Vec<_>>() }) }
    /// Which day's it is, if a reminder fell after `last` and up to `now`. Both are minutes of local time, counted from a Thursday's midnight. A computer that was asleep gets it up to two hours late.
    fn due(&self, last: i64, now: i64) -> Option<i64> { [0, 1].into_iter().find_map(|ago| { let day = now.div_euclid(DAY) - ago; let at = day * DAY + i64::from(self.minute); (self.on && self.days[weekday(day)] && last < at && at <= now && now - at <= 120).then_some(day) }) }
}
const DAY: i64 = 24 * 60;
fn weekday(day: i64) -> usize { (day + 4).rem_euclid(7) as usize }
/// The day in "2027-01-01", if there is such a day.
fn date(s: &str) -> Option<i64> {
    let b = s.as_bytes(); if b.len() != 10 || !b.iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() }) { return None; } let (y, m, d): (i64, i64, i64) = (s[..4].parse().ok()?, s[5..7].parse().ok()?, s[8..].parse().ok()?);
    let first = |y, m| minutes(y, m, 1, 0, 0) / DAY; if y < 1970 || !(1..=12).contains(&m) { return None; } let next = if m == 12 { first(y + 1, 1) } else { first(y, m + 1) }; let day = first(y, m) + d - 1; (d >= 1 && day < next).then_some(day)
}
/// What to keep when the page says the person has studied. It can only be about now, and an older day doesn't replace a newer one.
pub(crate) fn studied(said: &Value, kept: &Value) -> Result<String, &'static str> { pick(said, kept, system::local_minute().div_euclid(DAY)) }
fn pick(said: &Value, kept: &Value, today: i64) -> Result<String, &'static str> {
    let near = |s: &str| date(s).filter(|d| (d - today).abs() <= 1); let s = said.as_str().filter(|s| near(s).is_some()).ok_or("The day has to be today, like 2027-01-01.")?; Ok(kept.as_str().filter(|k| near(k).is_some() && *k > s).unwrap_or(s).into())
}
/// What each day's reminder says, from Sunday. The same on every app, and never the page's own words. They're put in XML on Windows, so no <, > or &.
const WORDS: [(&str, &str); 7] = [
    ("Mike saved you a seat", "It's by the window. There's some Japanese ready when you are."), ("A very short train is waiting", "A few minutes of Japanese, if you fancy it."), ("Mike has been practising his にゃあ", "Yours might be better. Shall we do a little Japanese?"), ("Tea, then Japanese?", "Or Japanese, then tea. Mike isn't fussy."),
    ("Your stop is coming up", "There's a little Japanese ready for you."), ("Mike found a good word", "He'd like to show you."), ("No rush today", "The train's here if you'd like a little Japanese."),
];
fn minute(s: &str) -> Option<u16> { let b = s.as_bytes(); if b.len() != 5 || b[2] != b':' || ![0, 1, 3, 4].iter().all(|i| b[*i].is_ascii_digit()) { return None; } let (h, m): (u16, u16) = (s[..2].parse().ok()?, s[3..].parse().ok()?); (h < 24 && m < 60).then_some(h * 60 + m) }
/// Minutes of local time since 1 January 1970.
pub(crate) fn minutes(year: i64, month: i64, day: i64, hour: i64, minute: i64) -> i64 {
    let (y, m) = if month > 2 { (year, month - 3) } else { (year - 1, month + 9) }; let (era, yoe) = (y.div_euclid(400), y.rem_euclid(400)); (era * 146_097 + yoe * 365 + yoe / 4 - yoe / 100 + (153 * m + 2) / 5 + day - 1 - 719_468) * DAY + hour * 60 + minute
}
/// What was looked at last. When clocks go back an hour it stays, so nothing comes twice. After a bigger step back, it starts again.
fn step(last: i64, now: i64) -> i64 { if now < last - 90 { now } else { last.max(now) } }

pub(crate) fn start(host: Arc<dyn Host>) {
    thread::spawn(move || { let mut last = system::local_minute(); loop {
        thread::sleep(if cfg!(feature = "pretend") { Duration::from_millis(100) } else { Duration::from_secs(15) }); let now = system::local_minute(); if now == last { continue; }
        let due = Reminders::of(&host.reminders()).ok().and_then(|r| r.due(last, now)); last = step(last, now);
        if let Some(day) = due && !host.in_front() && host.studied().as_str().and_then(date) != Some(day) { let (h, (title, text)) = (host.clone(), WORDS[weekday(day)]); system::notify(&if cfg!(target_os = "linux") { host.menu_entry() } else { host.id() }, host.name(), title, text, move || h.show()); }
    } });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn values() {
        let r = Reminders::of(&json!({ "on": true, "time": "18:30", "days": [1, 3, 3] })).unwrap(); assert_eq!(r.json(), json!({ "on": true, "time": "18:30", "days": [1, 3] })); assert_eq!(Reminders::of(&r.json()), Ok(r));
        assert!(!Reminders::of(&json!({ "on": false })).unwrap().on); assert!(!Reminders::of(&json!({ "on": true, "time": "07:00", "days": [] })).unwrap().on, "no days means no reminders");
        for bad in [json!(null), json!({}), json!({ "on": 1 }), json!({ "on": true }), json!({ "on": true, "time": "24:00", "days": [1] }), json!({ "on": true, "time": "7:00", "days": [1] }), json!({ "on": true, "time": "+7:00", "days": [1] }), json!({ "on": true, "time": "1é:0", "days": [1] }), json!({ "on": true, "time": "07:00", "days": [7] }), json!({ "on": true, "time": "07:00", "days": [-1] }), json!({ "on": true, "time": "07:00", "days": "1" }), json!({ "on": true, "time": "07:00", "days": [1, 1, 1, 1, 1, 1, 1, 1] }), json!({ "on": false, "time": "x" })] { assert!(Reminders::of(&bad).is_err(), "{bad}"); }
    }
    #[test] fn clock() {
        assert_eq!(minutes(1970, 1, 1, 0, 0), 0); assert_eq!(minutes(2000, 3, 1, 0, 1), 11_017 * DAY + 1); let at = |d, h, m| minutes(2027, 1, d, h, m); // 1 January 2027 is a Friday
        let r = Reminders::of(&json!({ "on": true, "time": "18:30", "days": [5] })).unwrap(); assert_eq!(r.due(at(1, 18, 29), at(1, 18, 30)), Some(20_819)); assert_eq!(r.due(at(1, 18, 30), at(1, 18, 31)), None, "only once"); assert_eq!(r.due(at(2, 18, 29), at(2, 18, 30)), None, "not on Saturday");
        assert_eq!(r.due(at(1, 12, 0), at(1, 20, 0)), Some(20_819), "the computer was asleep"); assert_eq!(r.due(at(1, 12, 0), at(1, 21, 0)), None, "too late to be any use");
        let late = Reminders::of(&json!({ "on": true, "time": "23:50", "days": [5] })).unwrap(); assert_eq!(late.due(at(1, 23, 0), at(2, 0, 10)), Some(20_819), "past midnight"); assert_eq!(Reminders { on: false, ..r }.due(at(1, 18, 29), at(1, 18, 30)), None); assert!(WORDS.iter().all(|(a, b)| !format!("{a}{b}").contains(['<', '>', '&'])));
        assert_eq!(step(100, 40), 100, "clocks went back"); assert_eq!(step(1000, 40), 40, "the clock was wrong"); assert_eq!(step(40, 100), 100);
    }
    /// The clock itself, with a pretend computer. Nothing is shown.
    #[cfg(feature = "pretend")] #[test] fn running() {
        use std::sync::Mutex; struct Pretend(Mutex<Value>);
        impl Host for Pretend {
            fn id(&self) -> String { "test".into() } fn name(&self) -> &'static str { "Test" } fn ours(&self, _: &tauri::Url) -> bool { true } fn reminders(&self) -> Value { json!({ "on": true, "time": "18:30", "days": [5, 6] }) } fn keep_reminders(&self, _: Value) {}
            fn studied(&self) -> Value { self.0.lock().unwrap().clone() } fn keep_studied(&self, day: Value) { *self.0.lock().unwrap() = day; } fn in_front(&self) -> bool { system::in_front() } fn show(&self) {}
        }
        let shown = || system::list().lines().filter(|l| l.starts_with("reminder Test")).count(); let clock = |d, h, m| { system::set(&format!("clock {}", minutes(2027, 1, d, h, m))); thread::sleep(Duration::from_millis(500)); };
        clock(1, 18, 0); let h = Arc::new(Pretend(Mutex::new(Value::Null))); start(h.clone()); clock(1, 18, 29); assert_eq!(shown(), 0); clock(1, 18, 30); assert_eq!(shown(), 1); clock(1, 18, 31); assert_eq!(shown(), 1, "only once");
        h.keep_studied("2027-01-02".into()); clock(2, 18, 30); assert_eq!(shown(), 1, "already studied that day"); clock(3, 18, 30); assert_eq!(shown(), 1, "not on Sunday"); clock(8, 18, 30); assert_eq!(shown(), 2, "a week later");
    }
    #[test] fn days_studied() {
        for (s, d) in [("1970-01-01", Some(0)), ("2027-01-01", Some(20_819)), ("2028-02-29", Some(21_243)), ("2027-02-29", None), ("2027-13-01", None), ("2027-00-10", None), ("2027-01-00", None), ("2027-12-31", Some(21_183)), ("2027-1-1", None), ("2027/01/01", None), ("+027-01-01", None), ("２０", None), ("", None)] { assert_eq!(date(s), d, "{s}"); } assert_eq!(weekday(20_819), 5);
        let pick = |said: &str, kept: Value| pick(&json!(said), &kept, 20_819); assert_eq!(pick("2027-01-01", json!(null)).unwrap(), "2027-01-01"); assert_eq!(pick("2026-12-31", json!("2027-01-01")).unwrap(), "2027-01-01"); assert_eq!(pick("2027-01-01", json!("2030-01-01")).unwrap(), "2027-01-01", "the clock was wrong before"); for far in ["2027-01-03", "2026-12-30", "today"] { assert!(pick(far, json!(null)).is_err()); }
    }
}
