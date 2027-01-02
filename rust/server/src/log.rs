//! Keeps the last few hundred log lines for the server page, like server/log.js. Home folders, addresses and long keys are taken out, because lines may be shared in a public issue.
use crate::now;
use regex_lite::{Captures, Regex};
use std::{collections::VecDeque, fmt::Display, io::{Write, stderr, stdout}, net::Ipv6Addr, sync::{LazyLock, Mutex}};

const MAX: usize = 300;
#[derive(Clone)] pub struct Line { pub ts: i64, pub level: &'static str, pub text: String }
static LINES: Mutex<VecDeque<Line>> = Mutex::new(VecDeque::new());

pub fn info(what: impl Display) { let t = what.to_string(); let _ = writeln!(stdout(), "{t}"); keep("info", &t); }
pub fn warn(what: impl Display) { let t = what.to_string(); let _ = writeln!(stderr(), "{t}"); keep("warn", &t); }
pub fn error(what: impl Display) { let t = what.to_string(); let _ = writeln!(stderr(), "{t}"); keep("error", &t); }
fn keep(level: &'static str, t: &str) {
    let clean = scrub(t); let mut all = LINES.lock().unwrap_or_else(|e| e.into_inner());
    all.extend(clean.split('\n').take(12).map(|l| Line { ts: now(), level, text: cut(l, 400) })); let over = all.len().saturating_sub(MAX); all.drain(..over);
}
/// The newest lines, oldest first.
pub fn recent(n: usize) -> Vec<Line> { let all = LINES.lock().unwrap_or_else(|e| e.into_inner()); all.iter().skip(all.len().saturating_sub(n)).cloned().collect() }

/// The start of a text, as long as JavaScript would count it.
pub(crate) fn cut(s: &str, most: usize) -> String { let mut n = 0; s.chars().take_while(|c| { n += c.len_utf16(); n <= most }).collect() }

static HOME: LazyLock<Option<String>> = LazyLock::new(|| std::env::home_dir().and_then(|h| h.to_str().map(String::from)).filter(|h| h.len() > 3));
static FIND: LazyLock<[Regex; 5]> = LazyLock::new(|| [r"(?i)(/Users/|/home/|[A-Z]:\\Users\\)[^/\\\s:]+", r"\b\d{1,3}(\.\d{1,3}){3}\b", r"[\w.+-]+@[\w-]+\.[\w.]+", r"(?i)\b[0-9a-f]{32,}\b", r"(^|[^\w:])([0-9A-Fa-f:]*:[0-9A-Fa-f:]+)\b"].map(|r| Regex::new(r).unwrap()));
pub fn scrub(t: &str) -> String {
    let [homes, v4, email, key, v6] = &*FIND; let s = HOME.as_ref().map_or_else(|| t.to_string(), |h| t.replace(h, "~")); let s = homes.replace_all(&s, "${1}someone");
    let s = v4.replace_all(&s, |m: &Captures| if &m[0] == "127.0.0.1" { m[0].to_string() } else { "[address]".into() }); let s = email.replace_all(&s, "[email]"); let s = key.replace_all(&s, "[key]");
    // Node leaves these in. A time like 12:30:05 isn't one.
    v6.replace_all(&s, |m: &Captures| match m[2].parse::<Ipv6Addr>() { Ok(a) if !a.is_loopback() && !a.is_unspecified() && m[2].bytes().any(|b| b.is_ascii_digit()) => format!("{}[address]", &m[1]), _ => m[0].to_string() }).into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn private_details_are_hidden() {
        for (from, to) in [("/Users/someone-real/x at 127.0.0.1", "/Users/someone/x at 127.0.0.1"), (r"C:\Users\Ann Lee\k.db", r"C:\Users\someone Lee\k.db"), ("/home/ann: no", "/home/someone: no"), ("from 192.168.1.20 me@example.com", "from [address] [email]"), ("127.0.0.10", "[address]"), (&"aB".repeat(16), "[key]"), (&"ab".repeat(15), &"ab".repeat(15)),
            ("[fe80::1c2:3]:4649 2001:db8:0:0:0:0:2:1, ::1", "[[address]]:4649 [address], ::1"), ("at 12:30:05 in std::a1 and serve.rs:10:5", "at 12:30:05 in std::a1 and serve.rs:10:5")] { assert_eq!(scrub(from), to); }
        if let Some(h) = &*HOME { assert_eq!(scrub(&format!("{h}/data")), "~/data"); }
    }
    #[test] fn only_the_newest_lines_are_kept() {
        keep("error", &(0..20).map(|n| n.to_string()).collect::<Vec<_>>().join("\n")); assert_eq!(recent(MAX).len(), 12); keep("error", &"😀".repeat(300)); assert_eq!(recent(1)[0].text, "😀".repeat(200));
        for n in 0..400 { keep("info", &n.to_string()); } let all = recent(1000); assert_eq!(all.len(), MAX); assert_eq!(all[MAX - 1].text, "399"); assert_eq!(recent(2)[0].text, "398");
    }
}
