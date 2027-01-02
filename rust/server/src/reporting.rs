//! What a problem report is: what's kept of one, which words it can't have, which ones belong together, and how it looks on GitHub.
//! Follows client/reporting.js, and server/REPORTING.md describes it. Nothing here touches the database or the network.
use percent_encoding::{AsciiSet, NON_ALPHANUMERIC, utf8_percent_encode};
use regex::Regex;
use serde_json::{Map, Value, json};
use std::{borrow::Cow, collections::HashMap, sync::LazyLock};

/// Its id, what people see, and its follow-ups.
pub struct Kind { pub id: &'static str, pub says: &'static str, pub more: &'static [(&'static str, &'static str)] }
const fn kind(id: &'static str, says: &'static str, more: &'static [(&'static str, &'static str)]) -> Kind { Kind { id, says, more } }
pub static KINDS: [Kind; 10] = [
    kind("wrong", "The Japanese or an answer is wrong", &[("mine", "My answer should be right"), ("marked", "The answer marked right is wrong"), ("two", "More than one answer fits"), ("japanese", "The Japanese is wrong or unnatural"), ("reading", "A reading is wrong")]),
    kind("confusing", "This is confusing", &[("todo", "I can't tell what to do"), ("why", "The explanation doesn't help"), ("hard", "It's too hard for this level")]),
    kind("broken", "Something's broken", &[("stuck", "I'm stuck and can't go on"), ("nothing", "A button does nothing"), ("odd", "It looks wrong on my screen"), ("lost", "My progress wasn't saved"), ("slow", "It's slow")]),
    kind("sound", "Sound or voice", &[("none", "There's no sound"), ("said", "It's said wrong"), ("other", "The voice says something else"), ("level", "Too loud or too quiet")]),
    kind("picture", "A picture looks wrong", &[("match", "It doesn't match the words"), ("cut", "Part of it is missing"), ("life", "It isn't like real life")]),
    kind("access", "Hard to read or use", &[("see", "Too small or too faint"), ("reader", "My screen reader misses it"), ("keys", "It doesn't work with a keyboard"), ("moves", "Too much movement"), ("time", "There isn't enough time")]),
    kind("english", "The English is wrong", &[("means", "The translation is wrong"), ("odd", "It sounds unnatural"), ("typo", "A spelling mistake")]),
    kind("offensive", "Offensive or disrespectful", &[]),
    kind("idea", "I have an idea", &[]),
    kind("other", "Something else", &[]),
];
const PLACE: [(&str, &str); 17] = [("area", "Area"), ("title", "Name"), ("level", "Level"), ("stop", "Stop"), ("id", "Id"), ("item", "Word or item"), ("type", "Kind of question"), ("step", "Number"), ("of", "Out of"), ("scene", "Scene"), ("seed", "Draw"), ("page", "Page"), ("card", "Open card"), ("score", "Score"), ("given", "Your answer"), ("want", "Answer marked right"), ("screen", "Words on screen")];
const TECHS: [(&str, &str); 15] = [("version", "Kakueki"), ("edition", "Edition"), ("system", "System"), ("browser", "Browser"), ("screen", "Screen"), ("theme", "Theme"), ("language", "Language"), ("english", "English"), ("motion", "Movement"), ("text", "Text size"), ("sound", "Sound"), ("help", "Reading help"), ("online", "Internet"), ("server", "Server"), ("errors", "Recent errors")];
const AREAS: [(&str, &str); 31] = [("map", "Map"), ("lesson", "Lesson"), ("game", "Game"), ("stop-game", "Game at a stop"), ("stop", "Stop"), ("test", "Test"), ("script-test", "Kana test"), ("placement", "Placement quiz"), ("story", "Story"), ("quest", "Side quest"), ("manga", "Manga"), ("anime", "Anime"), ("talk", "Conversation"), ("radio", "Radio"), ("news", "News"), ("writing", "Writing"), ("express", "Express"), ("words", "Words"), ("library", "Read"), ("games", "Games"), ("tests", "Tests"), ("progress", "Progress"), ("settings", "Settings"), ("owner", "Server pages"), ("card", "IC card"), ("tour", "Tutorial"), ("welcome", "Welcome"), ("parents", "Parental controls"), ("server", "Connecting to a server"), ("reports", "Your reports"), ("start", "Signing in")];
pub const REPO: &str = "https://github.com/wittywilla/Kakueki";
/// Signed out, GitHub answers with an error from about 6,500.
const LINK: usize = 6000;

pub fn kind_of(id: &str) -> &'static Kind { let id = match id { "problem" => "broken", "lesson" => "wrong", x => x }; KINDS.iter().find(|k| k.id == id).unwrap_or(&KINDS[9]) }
/// About the app working, so an owner can let these go on by themselves.
pub fn is_tech(kind: &str) -> bool { matches!(kind, "broken" | "sound" | "picture" | "access") }
fn named(list: &[(&'static str, &'static str)], id: &str) -> Option<&'static str> { list.iter().find(|x| x.0 == id).map(|x| x.1) }
pub fn area_name(a: &str) -> String {
    if let Some(n) = named(&AREAS, a) { return n.into(); }
    if a.is_empty() { return "Kakueki".into(); }
    let t = a.replace('-', " "); let mut c = t.chars(); match c.next() { Some(x) if x.len_utf16() == 1 => x.to_uppercase().chain(c).collect(), _ => t }
}

// ---- Patterns, meaning what they mean in JavaScript
const SPACE: &str = r"\t-\r \x{a0}\x{1680}\x{2000}-\x{200a}\x{2028}\x{2029}\x{202f}\x{205f}\x{3000}\x{feff}";
fn space(c: char) -> bool { matches!(c, '\t'..='\r' | ' ' | '\u{a0}' | '\u{1680}' | '\u{2000}'..='\u{200a}' | '\u{2028}' | '\u{2029}' | '\u{202f}' | '\u{205f}' | '\u{3000}' | '\u{feff}') }
/// Patterns are shared with other languages, where \d, \w and \b only know ASCII. \s and \w may only stand inside [ ].
fn pattern(p: &str) -> Result<Regex, regex::Error> {
    let (mut out, mut set, mut c) = (String::new(), false, p.chars());
    while let Some(x) = c.next() { match x { '\\' => match c.next() { Some('d') => out += if set { "0-9" } else { "[0-9]" }, Some('w') => out += "A-Za-z0-9_", Some('s') => out += SPACE, Some('b') => out += r"(?-u:\b)", y => { out.push(x); out.extend(y); } }, _ => { set = match x { '[' => true, ']' => false, _ => set }; out.push(x); } } } Regex::new(&out)
}
fn re(p: &str) -> Regex { pattern(p).expect("a pattern in this file") }

// ---- Text that came from someone else
/// A value as JavaScript would write it.
pub fn js(v: &Value) -> String {
    match v {
        Value::Null => String::new(), Value::String(s) => s.clone(), Value::Bool(b) => b.to_string(), Value::Object(_) => "[object Object]".into(), Value::Array(l) => l.iter().map(js).collect::<Vec<_>>().join(","),
        Value::Number(n) => match n.as_f64() { Some(0.0) | None => "0".into(), Some(f) if (1e-6..1e21).contains(&f.abs()) => f.to_string(), Some(f) => { let t = format!("{f:e}"); if f.abs() >= 1.0 { t.replace('e', "e+") } else { t } } },
    }
}
/// The start of a text. Lengths count characters here.
fn cut(t: &str, most: usize) -> String { t.chars().take(most).collect() }
/// Characters that can't be seen, or that turn text around. They're listed, because what counts as one changes from year to year.
fn unseen(c: char) -> bool { matches!(c, '\0'..='\t' | '\u{b}'..='\u{1f}' | '\u{7f}'..='\u{9f}' | '\u{ad}' | '\u{61c}' | '\u{180e}' | '\u{200b}'..='\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2060}'..='\u{206f}' | '\u{e000}'..='\u{f8ff}' | '\u{feff}' | '\u{fff9}'..='\u{fffb}' | '\u{e0000}'..='\u{e0fff}') }
/// They're taken out of a text, and in one line they become a space, like a new line does.
pub fn tidy(t: &str, most: usize, lines: bool) -> String {
    let t = t.replace("\r\n", "\n").replace('\r', "\n"); let t: String = if lines { t.chars().filter(|c| !unseen(*c)).collect() } else { t.chars().map(|c| if unseen(c) || matches!(c, '\n' | '\u{2028}' | '\u{2029}') { ' ' } else { c }).collect() }; cut(t.trim_matches(space), most)
}
const LETTERS: &str = r"a-z\u{C0}-\u{2AF}\u{370}-\u{1FFF}\u{3040}-\u{30FF}\u{3400}-\u{9FFF}\u{AC00}-\u{D7AF}";
static HIDE: LazyLock<Vec<(Regex, &str)>> = LazyLock::new(|| [
    (r"[LETTERS\d._%+-]{1,64}@[LETTERS\d-]+(?:\.[LETTERS\d-]+)+", "[email]"), (r#"\b(?:https?|wss?|file|blob|capacitor|kakueki-app):/*[^\s/"')]+"#, "[address]"), (r"\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b", "[address]"),
    (r"(^|[^\w:])(?:[\da-f]{1,4}:){3,7}[\da-f]{0,4}($|[^\w:])", "${1}[address]${2}"), (r"\b[\w-]+(?:\.[\w-]+)*\.(?:local|lan|home|internal|ts\.net)\b(?::\d+)?", "[address]"),
    (r#"((?:/Users|/home|[A-Z]:\\Users)[\\/])[^\\/\s:"']+"#, "${1}[name]"), (r"\b[\da-f]{24,}\b", "[secret]"), (r"\b(?:gh[a-z]_|github_pat_|sk-|eyJ)[\w.-]{16,}", "[secret]"),
    (r#"\b(token|password|key|secret|cookie|code)(["']?[\s]*[:=][\s]*["']?)[^\s"',;&]+"#, "${1}${2}[secret]"),
].map(|(p, with)| (re(&format!("(?i){}", p.replace("LETTERS", LETTERS))), with)).into());
/// Takes out what could say who or where someone is: addresses, folders, sign-ins, and any name given. For text the app wrote, such as an error.
pub fn hide(t: &str, name: &str) -> String {
    let (mut t, name) = (t.to_string(), name.trim_matches(space)); if name.encode_utf16().count() > 1 && let Ok(r) = Regex::new(&format!("(?i){}", regex::escape(name))) { t = r.replace_all(&t, "[hidden]").into_owned(); }
    for (r, with) in &*HIDE { if let Cow::Owned(new) = r.replace_all(&t, *with) { t = new; } } t
}

pub struct Report { pub id: Option<String>, pub made: Value, pub kind: &'static str, pub detail: Option<&'static str>, pub text: String, pub quotes: Vec<String>, pub place: Map<String, Value>, pub tech: Map<String, Value>, pub picture: Option<String>, /** Sent with parental controls on at the device, so it never goes on by itself. */ pub owner_only: bool }
/// With the first bytes of a real JPEG or PNG.
static PICTURE: LazyLock<Regex> = LazyLock::new(|| re("^data:image/(?:jpeg;base64,/9j/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$"));
impl Report {
    /// Only the shape described here gets through, whatever was sent.
    pub fn from(r: &Value) -> Option<Report> {
        if !r.is_object() { return None; } let kind = kind_of(r["kind"].as_str().unwrap_or(""));
        let pick = |keys: &[(&str, &str)], from: &Value, place: bool| { let mut out = Map::new(); for (k, _) in keys {
            let v = &from[*k]; let screen = place && *k == "screen";
            let v = match v { Value::Array(l) if *k == "errors" => l[l.len().saturating_sub(12)..].iter().map(|x| tidy(&hide(&tidy(&js(x), 1000, false), ""), 300, false)).filter(|x| !x.is_empty()).collect::<Vec<_>>().into(), _ if *k == "errors" => Value::Null, Value::String(_) | Value::Number(_) | Value::Bool(_) => tidy(&js(v), if screen { 600 } else { 120 }, screen).into(), _ => Value::Null };
            if v.as_str().is_some_and(|s| !s.is_empty()) || v.as_array().is_some_and(|l| !l.is_empty()) { out.insert((*k).into(), v); } } out };
        let id = r["id"].as_str().filter(|s| (8..=64).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-'));
        Some(Report { id: id.map(String::from), made: if r["made"].is_number() { r["made"].clone() } else { Value::Null }, kind: kind.id, detail: r["detail"].as_str().and_then(|d| kind.more.iter().find(|x| x.0 == d)).map(|x| x.0), text: tidy(&js(&r["text"]), 2000, true),
            quotes: r["quotes"].as_array().into_iter().flatten().filter_map(|q| q.as_str()).take(8).map(|q| tidy(q, 80, false)).filter(|q| !q.is_empty()).collect(), place: pick(&PLACE, &r["place"], true), tech: pick(&TECHS, &r["tech"], false), picture: r["picture"].as_str().filter(|p| p.len() <= 400_000 && PICTURE.is_match(p)).map(String::from), owner_only: r["ownerOnly"] == true })
    }
    /// Without its picture, which never goes further than the owner.
    pub fn json(&self) -> Value { let mut o = json!({ "v": 1, "id": self.id, "made": self.made, "kind": self.kind, "detail": self.detail, "text": self.text, "quotes": self.quotes, "place": self.place, "tech": self.tech }); if self.owner_only { o["ownerOnly"] = true.into(); } o }
    pub fn at(&self, k: &str) -> &str { self.place.get(k).and_then(|v| v.as_str()).unwrap_or("") }
    /// One tap is enough for anything that has an exact place, but an idea without words says nothing.
    pub fn needs_words(&self) -> bool { self.text.is_empty() && matches!(self.kind, "idea" | "other") }
    /// The same thing, reported twice, has the same key.
    pub fn group(&self) -> String {
        let spot = if self.at("id").is_empty() && self.at("item").is_empty() { [if self.at("title").is_empty() { self.at("page") } else { self.at("title") }, self.at("type")] } else { [self.at("id"), self.at("item")] };
        [self.kind, self.at("area"), self.at("level"), spot[0], spot[1], self.at("card")].map(|x| tidy(x, 60, false).to_ascii_lowercase().replace('|', "/")).join("|").trim_end_matches('|').into()
    }
    /// N5 · Food · question 12
    fn spot(&self) -> String {
        let (a, title) = (area_name(self.at("area")), self.at("title")); let name = if title.to_lowercase() == a.to_lowercase() { "" } else { title };
        let asks = matches!(self.at("area"), "lesson" | "game" | "stop-game" | "test" | "script-test" | "placement" | "express"); let step = self.at("step");
        let level = if self.at("level") == "KANA" { "Kana" } else { self.at("level") };
        [if name.strip_prefix(level).is_some_and(|r| r.starts_with(' ')) { "" } else { level }, [name, self.at("stop"), &a].into_iter().find(|x| !x.is_empty()).unwrap_or(""), &if step.is_empty() { self.at("scene").into() } else { format!("{} {step}", if asks { "question" } else { "part" }) }, self.at("card")].into_iter().filter(|x| !x.is_empty()).collect::<Vec<_>>().join(" · ")
    }
    fn says(&self) -> &'static str { let k = kind_of(self.kind); self.detail.and_then(|d| named(k.more, d)).unwrap_or(match k.id { "wrong" => "Something is wrong here", "offensive" => "This is offensive or disrespectful", "idea" => "An idea", "other" => "A report", _ => k.says }) }
    pub fn title(&self) -> String {
        let t = if self.detail == Some("mine") { "Another answer should be right".into() } else { let t = self.says(); let t = t.strip_prefix("I'm stuck").map_or(t.to_string(), |r| format!("Stuck{r}")); t.strip_prefix("I can't").map_or(t.clone(), |r| format!("Can't{r}")).replacen(" my screen", " the screen", 1) };
        cut(&format!("[{}] {}", flat(&self.spot()), flat(&t)), 180)
    }
    fn facts(&self, o: &Map<String, Value>, names: &[(&str, &str)], tech: bool) -> String {
        names.iter().filter(|(k, _)| *k != "errors" && (tech || *k != "screen")).filter_map(|(k, n)| { let v = o.get(*k)?.as_str()?; Some(format!("{n}: {}", if *k == "area" { area_name(v) } else { v.into() })) }).collect::<Vec<_>>().join("\n")
    }
    /// `without` is what to leave out when there isn't room. The text a person wrote always stays.
    pub fn markdown(&self, w: &Words, count: usize, without: &[&str], note: &str) -> String {
        let c = |t: &str| block(&w.cover(t)); let has = |k: &str| !without.contains(&k); let errors: Vec<_> = self.tech.get("errors").and_then(|e| e.as_array()).into_iter().flatten().filter_map(|e| e.as_str()).collect(); let mut l = vec![format!("**{}** in {}", self.says(), flat(&area_name(self.at("area"))))];
        if count > 1 { l.push(format!("Reported {count} times.")); } l.push(if self.text.is_empty() { "_No message was written._".into() } else { c(&self.text) }); l.push(format!("### Where\n{}", c(&self.facts(&self.place, &PLACE, false))));
        if has("screen") && !self.at("screen").is_empty() { l.push(format!("### Words on screen\n{}", c(self.at("screen")))); }
        if has("tech") && !self.tech.is_empty() { l.push(format!("### Device\n{}", c(&self.facts(&self.tech, &TECHS, true)))); }
        if has("errors") && !errors.is_empty() { l.push(format!("### Recent errors\n{}", c(&errors.join("\n")))); }
        if !note.is_empty() { l.push(note.into()); } l.push("_Sent from Kakueki. Names and addresses are left out._".into()); l.join("\n\n")
    }
    /// A GitHub page with everything filled in: its address, the whole text, and whether that has to be pasted. If it's too long, details go first.
    pub fn link(&self, w: &Words, count: usize) -> (String, String, bool) {
        const KEEP: AsciiSet = NON_ALPHANUMERIC.remove(b'-').remove(b'_').remove(b'.').remove(b'!').remove(b'~').remove(b'*').remove(b'\'').remove(b'(').remove(b')'); let e = |t: &str| utf8_percent_encode(t, &KEEP).to_string();
        let make = |body: &str| format!("{REPO}/issues/new?title={}&body={}", e(&self.title()), e(body)); let full = self.markdown(w, count, &[], "");
        for without in [&[][..], &["screen"], &["screen", "errors"], &["screen", "errors", "tech"]] { let url = make(&self.markdown(w, count, without, if without.is_empty() { "" } else { "_Some details were left out to fit. Paste here to add them._" })); if url.len() <= LINK { return (url, full, !without.is_empty()); } }
        (make("Press paste here. Your report was too long for the address, so Kakueki copied it for you."), full, true)
    }
}
/// In a title, @ can't call anyone and # can't point at another issue.
fn flat(t: &str) -> String { static NUMBER: LazyLock<Regex> = LazyLock::new(|| re("#([0-9])")); NUMBER.replace_all(&tidy(t, 200, false).replace('@', "＠"), "＃$1").replace(['<', '>', '`'], "") }
/// Everything from a person or a page goes in a code block, where nothing is a link, a picture, a mention or a command. The fence is always longer than any inside it.
pub fn block(t: &str) -> String {
    const WIDTH: usize = 92; let mut lines = vec![];
    for l in t.split('\n') { let mut l: Vec<char> = l.chars().collect(); while l.len() > WIDTH { let n = l[..WIDTH].iter().rposition(|c| *c == ' ').filter(|n| *n >= WIDTH / 2).unwrap_or(WIDTH); let rest = l.split_off(n); lines.push(l.iter().collect::<String>()); l = rest.into_iter().skip_while(|c| space(*c)).collect(); } lines.push(l.into_iter().collect()); }
    let t = lines.join("\n"); let (mut most, mut run) = (0, 0); for c in t.chars() { run = if c == '`' { run + 1 } else { 0 }; most = most.max(run); } let fence = "`".repeat(3.max(most + 1)); format!("{fence}text\n{t}\n{fence}")
}

// ---- The language rules
/// Widths and capitals don't matter. Each byte remembers where its character was, so the right words can be pointed at. Only A to Z change size.
fn level(t: &str, wide: &HashMap<String, String>) -> (String, Vec<usize>) {
    let (mut s, mut at, mut c) = (String::new(), vec![], t.char_indices().peekable());
    while let Some((i, x)) = c.next() {
        let two = c.peek().and_then(|(_, y)| wide.get(&format!("{x}{y}"))); if two.is_some() { c.next(); }
        match two.or_else(|| wide.get(x.encode_utf8(&mut [0; 4]) as &str)) { Some(k) => s += &k.to_ascii_lowercase(), None => s.push(match x { '\u{ff01}'..='\u{ff5e}' => char::from_u32(x as u32 - 0xfee0).unwrap_or(x), '\u{a0}' | '\u{1680}' | '\u{2000}'..='\u{200a}' | '\u{202f}' | '\u{205f}' | '\u{3000}' => ' ', x => x }.to_ascii_lowercase()) }
        at.resize(s.len(), i);
    } at.push(t.len()); (s, at)
}
fn squeeze(w: &str) -> String { let mut out = String::new(); for c in w.chars() { if !out.ends_with(c) { out.push(c); } } out }
fn stretched(w: &str) -> bool { w.as_bytes().windows(3).any(|x| x[0] == x[1] && x[1] == x[2]) }
fn unleet(w: &str) -> String { w.chars().map(|c| match c { '1' | '!' => 'i', '3' => 'e', '0' => 'o', '@' | '4' => 'a', '$' | '5' => 's', '7' => 't', c => c }).collect() }
const ENDS: [&str; 6] = ["", "s", "ed", "er", "ers", "ing"];
/// Three groups: what comes before, the words, and what comes after. None looks ahead or behind, because other languages can't.
struct Pattern { why: String, re: Regex, rule: String, /** What has to be there for it to be worth trying. */ word: String }
pub struct Found { pub why: String, pub from: usize, pub to: usize }
pub fn is_private(why: &str) -> bool { matches!(why, "email" | "phone" | "address") }
/// client/kind-words.json, ready to use.
pub struct Words { en: HashMap<String, String>, stars: Vec<(String, String)>, long: HashMap<String, String>, patterns: Vec<Pattern>, wide: HashMap<String, String> }
/// A phone number has 9 to 15 digits, and starts with + or 0 or is written as in North America. Each part of a network address is under 256.
fn fits(rule: &str, t: &str) -> bool {
    static US: LazyLock<Regex> = LazyLock::new(|| re(r"^\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}$"));
    match rule { "phone" => (9..=15).contains(&t.bytes().filter(u8::is_ascii_digit).count()) && (t.starts_with(['+', '0']) || t.starts_with("(0") || US.is_match(t)), "ip" => t.split('.').all(|x| x.parse::<u16>().is_ok_and(|n| n < 256)), _ => true }
}
impl Words {
    pub fn read(v: &Value) -> Result<Words, crate::AnyError> {
        let lists = |k: &str| v[k].as_object().ok_or(format!("kind-words.json has no {k}")).map(|o| o.iter().map(|(why, l)| (why.clone(), l.as_array().cloned().unwrap_or_default())).collect::<Vec<_>>()); let list = |l: &Value| l.as_array().into_iter().flatten().filter_map(|x| x.as_str()).collect::<Vec<_>>().join("|");
        let (mut en, mut order, mut stars, mut patterns) = (HashMap::new(), vec![], vec![], vec![]);
        let mut add = |why: &str, p: &str, rule: &str, word: &str| pattern(p).map(|re| patterns.push(Pattern { why: why.into(), re, rule: rule.into(), word: word.into() }));
        // Only swearing takes every ending: "spiced" is about food.
        for (why, l) in lists("en")? { for w in l.iter().filter_map(|w| w.as_str()) { for e in &ENDS[..if why == "swear" { 6 } else { 2 }] { let w = format!("{w}{e}"); if !en.contains_key(&w) { en.insert(w.clone(), why.clone()); order.push((w, why.clone())); } } stars.push((w.to_string(), why.clone())); } }
        for p in v["private"].as_array().ok_or("kind-words.json has no private")? { let s = |i: usize| p[i].as_str().unwrap_or(""); add(s(0), s(1), s(2), "")?; }
        let beside = |t: &str| t.split(' ').map(|p| v["sets"][p].as_str().unwrap_or(p)).collect::<String>();
        for (why, l) in lists("ja")? { for w in l { let s = |i: usize| w[i].as_str().unwrap_or(""); add(&why, &format!("{}((?:{})+){}", if s(1).is_empty() { "()".into() } else { format!("(^|[^{}])", beside(s(1))) }, s(0), if s(2).is_empty() { "()".into() } else { format!("($|[^{}])", beside(s(2))) }), "", s(0))?; } }
        for (why, l) in lists("jaAlone")? { add(&why, &format!(r"((?:^|[\n。!?])[\s]*)((?:{})+[ーっッ]*)([\s。!]*(?:$|[\n。!?]))", list(&l.into())), "", "")?; }
        for (why, l) in lists("enPhrases")? { for parts in l { let p: Vec<_> = parts.as_array().into_iter().flatten().map(|p| format!("(?:{})", list(p))).collect(); add(&why, &format!("(^|[^a-z'])({})($|[^a-z'])", p.join(" +")), "", "")?; } }
        let wide = v["wide"].as_object().ok_or("kind-words.json has no wide")?.iter().map(|(k, x)| (k.clone(), js(x))).collect();
        Ok(Words { long: order.into_iter().filter(|(w, _)| w.len() > 3).map(|(w, why)| (squeeze(&w), why)).collect(), en, stars, patterns, wide })
    }
    /// What in a text goes against the rules, in order. Nothing on screen, and nothing marked as a quote, counts: it's what the report is about.
    pub fn check(&self, text: &str, quotes: &[String], screen: &str) -> Vec<Found> {
        static WORD: LazyLock<Regex> = LazyLock::new(|| re(r"[a-z@$*!0-9]*[a-z@$*][a-z@$*!0-9]*")); let (s, at) = level(text, &self.wide); let mut found: Vec<(&str, usize, usize)> = vec![];
        let mut put = |why, a: usize, b: usize| { let t = &s[a..b]; let a = a + t.len() - t.trim_start_matches(space).len(); let b = a + s[a..b].trim_end_matches(space).len(); if b > a && !found.iter().any(|f| a < f.2 && b > f.1) { found.push((why, a, b)); } };
        // After a match, looking goes on from the end of its words, not from the end of what came after them.
        for p in &self.patterns { if !s.contains(&p.word) { continue; } let mut from = 0; while let Some(c) = p.re.captures_at(&s, from) { let Some(m) = c.get(2).filter(|m| !m.is_empty()) else { break }; if fits(&p.rule, m.as_str()) { put(&p.why, m.start(), m.end()); } from = m.end(); } }
        for m in WORD.find_iter(&s) {
            let (a, raw) = (m.start(), m.as_str().trim_end_matches('!')); if raw.len() < 3 { continue; } let (w, x) = (unleet(raw), raw.as_bytes());
            let star = || (raw.contains('*') && x.iter().all(|c| matches!(c, b'a'..=b'z' | b'*')) && x[0] != b'*' && x[x.len() - 1] != b'*').then(|| self.stars.iter().find(|(s, _)| s.len() == x.len() && s.len() > 3 && x.iter().zip(s.bytes()).all(|(c, s)| *c == b'*' || *c == s))).flatten().map(|x| &x.1);
            let long = || if stretched(&w) { ENDS.iter().find_map(|e| self.long.get(&squeeze(w.strip_suffix(e).filter(|x| !x.is_empty()).or(w.ends_with(e).then_some(&w))?))) } else { None };
            if let Some(why) = self.en.get(&w).or_else(star).or_else(long) && !(w == "jap" && s[a + 3..].starts_with('.')) { put(why, a, a + raw.len()); }
        }
        let fine: Vec<String> = quotes.iter().map(String::as_str).chain([screen]).map(|x| level(x, &self.wide).0).filter(|x| !x.is_empty()).collect(); found.sort_by_key(|f| f.1);
        found.into_iter().map(|(why, a, b)| Found { why: why.into(), from: at[a], to: at[b] }).filter(|f| { let t = level(&text[f.from..f.to], &self.wide).0; if is_private(&f.why) { screen.is_empty() || !fine.last().is_some_and(|q| q.contains(&t)) } else { !fine.iter().any(|q| q.contains(&t)) } }).collect()
    }
    /// For anywhere public: what the rules would stop is covered, quote or not.
    pub fn cover(&self, t: &str) -> String {
        let (mut out, mut from) = (String::new(), 0); for f in self.check(t, &[], "") { out += &t[from..f.from]; if is_private(&f.why) { out += &format!("[{}]", f.why); } else { out.extend(t[f.from..f.to].chars().next()); out += "●●●"; } from = f.to; } out + &t[from..]
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{env, fs, path::PathBuf};
    /// test/reporting.json has the answers every server has to give. REPORT_EXAMPLES can name more, from rust/test/reports.test.js.
    #[test] fn the_same_as_everywhere_else() {
        let root = PathBuf::from(env::var_os("CARGO_MANIFEST_DIR").unwrap()).join("../.."); let Ok(words) = fs::read(root.join("client/kind-words.json")) else { return eprintln!("skipped: no client/kind-words.json") };
        let w = Words::read(&serde_json::from_slice(&words).unwrap()).unwrap(); let mut n = 0;
        for f in [Some(root.join("test/reporting.json")), env::var_os("REPORT_EXAMPLES").map(PathBuf::from)].into_iter().flatten() {
            let all: Value = serde_json::from_slice(&fs::read(&f).unwrap()).unwrap();
            for x in all["reports"].as_array().unwrap() {
                let (r, sent) = (Report::from(&x["sent"]).unwrap(), &x["sent"]); assert_eq!(r.json(), x["kept"], "{sent}"); assert_eq!(r.group(), x["group"], "{sent}"); assert_eq!(r.title(), x["title"], "{sent}"); assert_eq!(r.markdown(&w, 1, &[], ""), x["markdown"], "{sent}");
                if let Some(l) = x.get("link") { let (url, full, paste) = r.link(&w, 3); assert_eq!(json!({ "url": url, "full": full, "paste": paste }), *l, "{sent}"); } n += 1;
            }
            for x in all["hidden"].as_array().into_iter().flatten() { assert_eq!(hide(x["text"].as_str().unwrap(), x["names"][0].as_str().unwrap_or("")), x["hidden"], "{x}"); n += 1; }
            for x in all["words"].as_array().unwrap() {
                let t = x["text"].as_str().unwrap(); let quotes: Vec<String> = x["quotes"].as_array().into_iter().flatten().map(js).collect();
                let got: Vec<_> = w.check(t, &quotes, x["screen"].as_str().unwrap_or("")).iter().map(|f| json!({ "why": f.why, "text": t[f.from..f.to] })).collect(); assert_eq!(json!(got), x["found"], "{t:?}");
                if let Some(c) = x.get("covered") { assert_eq!(w.cover(t), *c, "{t:?}"); }
                if let Some(h) = x.get("hidden") { assert_eq!(hide(t, "Ada"), *h, "{t:?}"); } n += 1;
            }
        } assert!(n > 20); println!("{n} examples");
    }
    #[test] fn values_look_like_javascripts() { for (v, t) in [(json!(12), "12"), (json!(12.0), "12"), (json!(1.5), "1.5"), (json!(-0.0), "0"), (json!(1e21), "1e+21"), (json!(1.5e-7), "1.5e-7"), (json!(true), "true"), (json!([1, null, "a"]), "1,,a"), (json!({}), "[object Object]")] { assert_eq!(js(&v), t); } }
}
