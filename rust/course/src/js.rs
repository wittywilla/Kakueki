//! The JavaScript habits that the course's exact bytes depend on: what counts as a space, how numbers are written, the order
//! of an object's keys, and the words Node uses when a file can't be read.
use std::{borrow::Cow, cmp::Ordering, collections::HashMap, fs, io, path::Path};

pub type Res<T> = Result<T, String>;

pub fn is_space(c: char) -> bool { matches!(c, '\t'..='\r' | ' ' | '\u{a0}' | '\u{1680}' | '\u{2000}'..='\u{200a}' | '\u{2028}' | '\u{2029}' | '\u{202f}' | '\u{205f}' | '\u{3000}' | '\u{feff}') }
pub fn trim(s: &str) -> &str { s.trim_matches(is_space) }
/// "a | b" as its trimmed parts.
pub fn cut(s: &str) -> Vec<&str> { s.split('|').map(trim).collect() }
/// Whether `.` in a pattern would match all of it.
pub fn one_line(s: &str) -> bool { !s.contains(['\n', '\r', '\u{2028}', '\u{2029}']) }
/// A part that's there and not empty.
pub fn full<'a>(p: &[&'a str], n: usize) -> Option<&'a str> { p.get(n).copied().filter(|s| !s.is_empty()) }
pub fn undefined(what: &str) -> String { format!("Cannot read properties of undefined (reading '{what}')") }
/// Names every JavaScript object answers to, so Node takes them as already there.
pub fn inherited(k: &str) -> bool { matches!(k, "constructor" | "toString" | "toLocaleString" | "valueOf" | "hasOwnProperty" | "isPrototypeOf" | "propertyIsEnumerable" | "__proto__" | "__defineGetter__" | "__defineSetter__" | "__lookupGetter__" | "__lookupSetter__") }

/// Number("…").
pub fn number(s: &str) -> f64 {
    let s = trim(s); if s.is_empty() { return 0.0; }
    for (mark, base) in [("0x", 16), ("0o", 8), ("0b", 2)] { if s.len() > 2 && s.get(..2).is_some_and(|m| m.eq_ignore_ascii_case(mark)) { return s[2..].chars().try_fold(0.0, |n, c| Some(n * f64::from(base) + f64::from(c.to_digit(base)?))).unwrap_or(f64::NAN); } }
    let bare = s.strip_prefix(['+', '-']).unwrap_or(s); if bare == "Infinity" { return if s.starts_with('-') { f64::NEG_INFINITY } else { f64::INFINITY }; }
    if !bare.starts_with(|c: char| c.is_ascii_digit() || c == '.') || !s.bytes().all(|b| b.is_ascii_digit() || matches!(b, b'.' | b'e' | b'E' | b'+' | b'-')) { return f64::NAN; } s.parse().unwrap_or(f64::NAN)
}
/// String(number).
pub fn show(n: f64) -> String {
    if n.is_nan() { return "NaN".into(); } if n.is_infinite() { return if n > 0.0 { "Infinity" } else { "-Infinity" }.into(); } if n == 0.0 { return "0".into(); }
    let e = format!("{:e}", n.abs()); let (digits, power) = e.split_once('e').unwrap_or((&e, "0")); let (digits, at) = (digits.replace('.', ""), power.parse::<i32>().unwrap_or(0) + 1); let len = digits.len() as i32;
    let s = if len <= at && at <= 21 { digits + &"0".repeat((at - len) as usize) } else if 0 < at && at <= 21 { format!("{}.{}", &digits[..at as usize], &digits[at as usize..]) } else if -6 < at && at <= 0 { format!("0.{}{digits}", "0".repeat(-at as usize)) }
        else { let (a, b) = digits.split_at(1); format!("{a}{}{b}e{}{}", if b.is_empty() { "" } else { "." }, if at > 0 { '+' } else { '-' }, (at - 1).abs()) };
    if n < 0.0 { format!("-{s}") } else { s }
}

/// A list of names and values that remembers the order, like a JavaScript Map.
pub struct Bag<V> { at: HashMap<String, usize>, pub list: Vec<(String, V)> }
impl<V> Default for Bag<V> { fn default() -> Self { Bag { at: HashMap::new(), list: Vec::new() } } }
impl<V> Bag<V> {
    pub fn get(&self, k: &str) -> Option<&V> { self.at.get(k).map(|&n| &self.list[n].1) }
    pub fn has(&self, k: &str) -> bool { self.at.contains_key(k) }
    pub fn len(&self) -> usize { self.list.len() }
    pub fn is_empty(&self) -> bool { self.list.is_empty() }
    /// A name that's already there keeps its place.
    pub fn set(&mut self, k: impl Into<String>, v: V) { let k = k.into(); if let Some(&n) = self.at.get(&k) { self.list[n].1 = v; } else { self.at.insert(k.clone(), self.list.len()); self.list.push((k, v)); } }
    pub fn keys(&self) -> impl Iterator<Item = &str> { self.list.iter().map(|(k, _)| k.as_str()) }
}
/// An object lists names that are whole numbers first, smallest first, and then the rest in the order they came.
pub fn key_order<K: AsRef<str>, V>(list: &mut [(K, V)]) {
    let whole = |k: &str| k.parse::<u32>().ok().filter(|n| *n < u32::MAX && n.to_string() == k);
    if list.iter().any(|(k, _)| whole(k.as_ref()).is_some()) { list.sort_by_key(|(k, _)| whole(k.as_ref()).map_or((1, 0), |n| (0, n))); }
}

/// The order JavaScript sorts text in when it isn't told how.
pub fn by_unit(a: &str, b: &str) -> Ordering { a.encode_utf16().cmp(b.encode_utf16()) }
/// The order of localeCompare for file names: signs, digits, letters whatever their case, then everything else. Names outside ASCII go by character number.
pub fn by_name(a: &str, b: &str) -> Ordering {
    const SIGNS: &str = " _-,;:!?.'\"()[]{}@*/\\&#%`^+<=>|~$"; let rank = |c: char| SIGNS.find(c).map_or_else(|| c.to_ascii_lowercase() as u32 + 100, |n| n as u32);
    a.chars().map(rank).cmp(b.chars().map(rank)).then_with(|| a.chars().map(|c| c.is_ascii_uppercase()).cmp(b.chars().map(|c| c.is_ascii_uppercase())))
}

fn node(e: &io::Error, path: &Path, doing: &str) -> String {
    match e.kind() { io::ErrorKind::NotFound => format!("ENOENT: no such file or directory, {doing} '{}'", path.display()), io::ErrorKind::NotADirectory => format!("ENOTDIR: not a directory, {doing} '{}'", path.display()), io::ErrorKind::PermissionDenied => format!("EACCES: permission denied, {doing} '{}'", path.display()), _ => e.to_string() }
}
pub fn read(path: &Path) -> Res<String> {
    if path.is_dir() { return Err("EISDIR: illegal operation on a directory, read".into()); }
    let b = fs::read(path).map_err(|e| node(&e, path, "open"))?; Ok(String::from_utf8(b).unwrap_or_else(|e| String::from_utf8_lossy(e.as_bytes()).into_owned()))
}
/// The names in a folder, in the order Node gives them.
pub fn names(dir: &Path) -> Res<Vec<String>> {
    let all = fs::read_dir(dir).and_then(|d| d.map(|f| f.map(|f| f.file_name().to_string_lossy().into_owned())).collect::<io::Result<Vec<_>>>()); let mut all = all.map_err(|e| node(&e, dir, "scandir"))?; all.sort(); Ok(all)
}

/// Any JSON value. `Map` keeps its order.
#[derive(Clone, Debug, PartialEq)]
pub enum Json { Null, Bool(bool), Num(f64), Str(String), List(Vec<Json>), Map(Map) }
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Map(pub Vec<(Cow<'static, str>, Json)>);
impl From<&str> for Json { fn from(s: &str) -> Self { Json::Str(s.into()) } }
impl From<String> for Json { fn from(s: String) -> Self { Json::Str(s) } }
impl From<f64> for Json { fn from(n: f64) -> Self { Json::Num(n) } }
impl From<usize> for Json { fn from(n: usize) -> Self { Json::Num(n as f64) } }
impl From<Map> for Json { fn from(m: Map) -> Self { Json::Map(m) } }
impl<T: Into<Json>> From<Vec<T>> for Json { fn from(l: Vec<T>) -> Self { Json::List(l.into_iter().map(Into::into).collect()) } }
impl<V: Into<Json>> From<Bag<V>> for Json { fn from(b: Bag<V>) -> Self { let mut l: Vec<_> = b.list.into_iter().map(|(k, v)| (Cow::Owned(k), v.into())).collect(); key_order(&mut l); Json::Map(Map(l)) } }
impl Map {
    pub fn get(&self, k: &str) -> Option<&Json> { self.0.iter().find(|(n, _)| n == k).map(|(_, v)| v) }
    pub fn get_mut(&mut self, k: &str) -> Option<&mut Json> { self.0.iter_mut().find(|(n, _)| n == k).map(|(_, v)| v) }
    pub fn text(&self, k: &str) -> Option<&str> { match self.get(k) { Some(Json::Str(s)) => Some(s), _ => None } }
    pub fn set(&mut self, k: impl Into<Cow<'static, str>>, v: impl Into<Json>) { let (k, v) = (k.into(), v.into()); if let Some(old) = self.get_mut(&k) { *old = v; } else { self.0.push((k, v)); if self.0.last().is_some_and(|(k, _)| k.starts_with(|c: char| c.is_ascii_digit())) { key_order(&mut self.0); } } }
    pub fn with(mut self, k: &'static str, v: impl Into<Json>) -> Self { self.0.push((k.into(), v.into())); self }
    /// Leaves the name out if there's no value, as JSON does with undefined.
    pub fn maybe(self, k: &'static str, v: Option<&str>) -> Self { match v { Some(v) => self.with(k, v), None => self } }
    /// Whether JavaScript would take the value as true.
    pub fn on(&self, k: &str) -> bool { match self.get(k) { None | Some(Json::Null | Json::Bool(false)) => false, Some(Json::Str(s)) => !s.is_empty(), Some(Json::Num(n)) => *n != 0.0 && !n.is_nan(), _ => true } }
    pub fn write(&self, out: &mut String) { out.push('{'); for (n, (k, v)) in self.0.iter().enumerate() { if n > 0 { out.push(','); } quote(k, out); out.push(':'); v.write(out); } out.push('}'); }
    /// The value inside `${…}`.
    pub fn say(&self, k: &str) -> String { self.get(k).map_or("undefined".into(), Json::say) }
    pub fn items(&self, k: &str) -> &[Json] { match self.get(k) { Some(Json::List(l)) => l, _ => &[] } }
    /// A list to add to. It's made if it isn't there.
    pub fn list(&mut self, k: &'static str) -> &mut Vec<Json> {
        let n = self.0.iter().position(|(n, _)| n == k).unwrap_or_else(|| { self.0.push((k.into(), Json::List(vec![]))); self.0.len() - 1 });
        let v = &mut self.0[n].1; if !matches!(v, Json::List(_)) { *v = Json::List(vec![]); } match v { Json::List(l) => l, _ => unreachable!() }
    }
}
impl Json {
    pub fn map(&self) -> Option<&Map> { match self { Json::Map(m) => Some(m), _ => None } }
    pub fn say(&self) -> String { match self { Json::Null => "null".into(), Json::Bool(b) => b.to_string(), Json::Num(n) => show(*n), Json::Str(s) => s.clone(), Json::List(l) => l.iter().map(|v| if *v == Json::Null { String::new() } else { v.say() }).collect::<Vec<_>>().join(","), Json::Map(_) => "[object Object]".into() } }
    pub fn write(&self, out: &mut String) {
        match self {
            Json::Null => out.push_str("null"), Json::Bool(b) => out.push_str(if *b { "true" } else { "false" }), Json::Num(n) => out.push_str(&if n.is_finite() { show(*n) } else { "null".into() }), Json::Str(s) => quote(s, out),
            Json::List(l) => { out.push('['); for (n, v) in l.iter().enumerate() { if n > 0 { out.push(','); } v.write(out); } out.push(']'); }
            Json::Map(m) => m.write(out),
        }
    }
    pub fn parse(text: &str) -> Res<Json> { let t: Vec<u16> = text.encode_utf16().collect(); let mut p = Parser { t: &t, at: 0 }; let v = p.value(0)?; p.space(); if p.at < t.len() { return Err(p.place("Unexpected non-whitespace character after JSON")); } Ok(v) }
}
fn quote(s: &str, out: &mut String) {
    out.push('"'); let mut from = 0;
    for (n, b) in s.bytes().enumerate() {
        if b >= 0x20 && b != b'"' && b != b'\\' { continue; } out.push_str(&s[from..n]); from = n + 1;
        match b { b'"' => out.push_str("\\\""), b'\\' => out.push_str("\\\\"), b'\n' => out.push_str("\\n"), b'\r' => out.push_str("\\r"), b'\t' => out.push_str("\\t"), 8 => out.push_str("\\b"), 12 => out.push_str("\\f"), _ => out.push_str(&format!("\\u{b:04x}")) }
    }
    out.push_str(&s[from..]); out.push('"');
}

/// Reads JSON and explains mistakes in Node's words. Places are counted in UTF-16, as Node counts them.
struct Parser<'a> { t: &'a [u16], at: usize }
impl Parser<'_> {
    fn now(&self) -> Option<u8> { self.t.get(self.at).map(|&c| if c < 128 { c as u8 } else { 255 }) }
    fn space(&mut self) { while matches!(self.now(), Some(b' ' | b'\t' | b'\n' | b'\r')) { self.at += 1; } }
    fn place(&self, why: &str) -> String {
        let (mut line, mut start, mut n) = (1, 0, 0); while n < self.at { let c = self.t[n]; n += 1; if c == 13 && n < self.at && self.t[n] == 10 { n += 1; } if c == 13 || c == 10 { line += 1; start = n; } }
        format!("{why} at position {} (line {line} column {})", self.at, self.at - start + 1)
    }
    fn odd(&self) -> String {
        let (p, n, all) = (self.at, self.t.len(), String::from_utf16_lossy); if p >= n { return "Unexpected end of JSON input".into(); } let whole = all(self.t); let c = all(&self.t[p..=p]);
        if matches!(whole.as_str(), "NaN" | "Infinity" | "undefined" | "[object Object]") { return format!("\"{whole}\" is not valid JSON"); }
        if n < 21 { return format!("Unexpected token '{c}', \"{whole}\" is not valid JSON"); }
        if p < 10 { format!("Unexpected token '{c}', \"{}\"... is not valid JSON", all(&self.t[..p + 10])) } else if p < n - 10 { format!("Unexpected token '{c}', ...\"{}\"... is not valid JSON", all(&self.t[p - 10..p + 10])) } else { format!("Unexpected token '{c}', ...\"{}\" is not valid JSON", all(&self.t[p - 10..])) }
    }
    fn value(&mut self, deep: usize) -> Res<Json> {
        if deep > 500 { return Err("Maximum call stack size exceeded".into()); } self.space();
        match self.now() {
            Some(b'"') => Ok(Json::Str(self.string()?)), Some(b'-' | b'0'..=b'9') => self.number(),
            Some(b't') => self.word("true", Json::Bool(true)), Some(b'f') => self.word("false", Json::Bool(false)), Some(b'n') => self.word("null", Json::Null),
            Some(b'[') => {
                self.at += 1; let mut l = vec![]; self.space(); if self.now() == Some(b']') { self.at += 1; return Ok(Json::List(l)); }
                loop { l.push(self.value(deep + 1)?); self.space(); match self.now() { Some(b',') => self.at += 1, Some(b']') => { self.at += 1; return Ok(Json::List(l)); } _ => return Err(self.place("Expected ',' or ']' after array element in JSON")) } }
            }
            Some(b'{') => {
                self.at += 1; let mut m = Bag::default(); self.space(); if self.now() == Some(b'}') { self.at += 1; return Ok(m.into()); } if self.now() != Some(b'"') { return Err(self.place("Expected property name or '}' in JSON")); }
                loop {
                    self.space(); if self.now() != Some(b'"') { return Err(self.place("Expected double-quoted property name in JSON")); } let k = self.string()?; self.space();
                    if self.now() != Some(b':') { return Err(self.place("Expected ':' after property name in JSON")); } self.at += 1; m.set(k, self.value(deep + 1)?); self.space();
                    match self.now() { Some(b',') => self.at += 1, Some(b'}') => { self.at += 1; return Ok(m.into()); } _ => return Err(self.place("Expected ',' or '}' after property value in JSON")) }
                }
            }
            _ => Err(self.odd()),
        }
    }
    fn word(&mut self, w: &str, v: Json) -> Res<Json> { for b in w.bytes() { if self.now() != Some(b) { return Err(self.odd()); } self.at += 1; } Ok(v) }
    fn digits(&mut self) -> bool { let from = self.at; while matches!(self.now(), Some(b'0'..=b'9')) { self.at += 1; } self.at > from }
    fn number(&mut self) -> Res<Json> {
        let from = self.at; if self.now() == Some(b'-') { self.at += 1; if !matches!(self.now(), Some(b'0'..=b'9')) { return Err(self.place("No number after minus sign in JSON")); } }
        if self.now() == Some(b'0') { self.at += 1; if matches!(self.now(), Some(b'0'..=b'9')) { return Err(self.place("Unexpected number in JSON")); } } else { self.digits(); }
        if self.now() == Some(b'.') { self.at += 1; if !self.digits() { return Err(self.place("Unterminated fractional number in JSON")); } }
        if matches!(self.now(), Some(b'e' | b'E')) { self.at += 1; if matches!(self.now(), Some(b'+' | b'-')) { self.at += 1; } if !self.digits() { return Err(self.place("Exponent part is missing a number in JSON")); } }
        Ok(Json::Num(String::from_utf16_lossy(&self.t[from..self.at]).parse().unwrap_or(f64::NAN)))
    }
    fn string(&mut self) -> Res<String> {
        self.at += 1; let mut out = vec![];
        loop {
            let Some(&c) = self.t.get(self.at) else { return Err(self.place("Unterminated string in JSON")) };
            match c {
                34 => { self.at += 1; return String::from_utf16(&out).map_err(|_| self.place("Half a character in JSON")); }
                0..32 => return Err(self.place("Bad control character in string literal in JSON")),
                92 => {
                    self.at += 1; let Some(e) = self.now() else { return Err(self.odd()) };
                    out.push(match e { b'"' | b'\\' | b'/' => e.into(), b'b' => 8, b'f' => 12, b'n' => 10, b'r' => 13, b't' => 9, b'u' => { let mut n = 0; for _ in 0..4 { self.at += 1; let Some(d) = self.now().and_then(|d| (d as char).to_digit(16)) else { return Err(self.place("Bad Unicode escape in JSON")) }; n = n * 16 + d as u16; } n } _ => return Err(self.place("Bad escaped character in JSON")) });
                }
                _ => out.push(c),
            }
            self.at += 1;
        }
    }
}
