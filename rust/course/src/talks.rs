//! Conversations at stops (content/talks-*.txt), Ekimae Radio (radio.txt), the newspaper (news-*.txt) and news in brief
//! (briefs-*.txt). docs/CONTENT.md explains the formats. From server/talks.js, news.js and briefs.js.
use crate::{LEVELS, data::DATA, js::{Bag, Json, Map, Res, by_name, cut, full, inherited, names, number, one_line, read, show, trim}, text::{Linker, Word, bare, has_japanese}};
use std::{collections::{HashMap, HashSet}, path::Path};
const FACES: [&str; 8] = ["mike", "shiba", "rabbit", "bear", "tanuki", "penguin", "redpanda", "speaker"]; const YOU: &str = "ミケ";

/// Where a mistake is.
struct Spot<'a> { file: &'a str, line: usize }
impl Spot<'_> {
    fn bad<T>(&self, why: impl AsRef<str>) -> Res<T> { Err(format!("{}, line {}: {}", self.file, self.line, why.as_ref())) }
    fn ja(&self, s: &str, what: &str) -> Res<()> { if !has_japanese(s) { return self.bad(format!("{what} needs Japanese")); } if bare(s) { return self.bad(format!("every kanji needs its reading in [ ], in \"{s}\"")); } Ok(()) }
    /// "Japanese | English".
    fn pair(&self, s: &str, what: &str) -> Res<Map> { let p = cut(s); let Some(en) = full(&p, 1).filter(|_| p.len() == 2) else { return self.bad(format!("{what} needs Japanese | English")) }; self.ja(p[0], what)?; Ok(Map::default().with("jp", p[0]).with("en", en)) }
    /// A question, its right answer and the wrong ones.
    fn ask(&self, s: &str, q: Map) -> Res<Map> {
        let p = cut(s); if p.len() < 4 || p[1..].iter().any(|x| x.is_empty()) { return self.bad("a question needs one right answer and at least two wrong ones"); }
        for s in &p { if has_japanese(s) { self.ja(s, "a question")?; } } if p[1..].iter().collect::<HashSet<_>>().len() < p.len() - 1 { return self.bad("two answers are the same"); }
        Ok(q.with("q", p[0]).with("right", p[1]).with("wrong", p[2..].to_vec()))
    }
}
/// The lines that say something, with their numbers.
fn lines(text: &str) -> impl Iterator<Item = (usize, &str)> { text.split('\n').enumerate().map(|(n, l)| (n + 1, trim(l))).filter(|(_, l)| !l.is_empty() && !l.starts_with("//")) }
fn split_mark(l: &str) -> (char, &str) { let c = l.chars().next().unwrap_or(' '); (c, trim(&l[c.len_utf8().min(l.len())..])) }

fn people(text: &str) -> Res<Bag<Map>> {
    let mut out = Bag::default();
    for (line, l) in lines(text) {
        let (at, p) = (Spot { file: "talk-people.txt", line }, cut(l)); let (name, Some(en), Some(face)) = (p[0], full(&p, 1), full(&p, 3)) else { return at.bad("a person needs name | English | voice | face") }; let voice = p[2]; if name.is_empty() { return at.bad("a person needs name | English | voice | face"); }
        if !DATA.cast.contains(voice) && !inherited(voice) { return at.bad(format!("there is no voice \"{voice}\"")); } if !FACES.contains(&face) { return at.bad(format!("there is no face \"{face}\"")); } if out.has(name) || inherited(name) { return at.bad(format!("{name} is here twice")); }
        out.set(name, Map::default().with("en", en).with("voice", voice).with("face", face));
    }
    Ok(out)
}
fn explained(text: &str, file: &str, out: &mut Bag<String>) -> Res<()> {
    for (line, l) in lines(text) { let p = cut(l); let Some(en) = full(&p, 1).filter(|_| !p[0].is_empty()) else { return Spot { file, line }.bad("a word needs word | meaning") }; if p[0] != "__proto__" { out.set(p[0], en.to_string()); } } Ok(())
}

/// Conversations, or radio episodes, which have no part for the learner.
fn talks(text: &str, file: &str, radio: bool, people: &Bag<Map>) -> Res<Vec<Map>> {
    let (mut out, mut ids, mut at, mut said) = (Vec::<Map>::new(), HashSet::new(), Spot { file, line: 0 }, None::<bool>); // said: whether the last line is the learner's
    let close = |t: Option<&Map>, at: &Spot| -> Res<()> {
        let Some(t) = t else { return Ok(()) }; let id = t.say("id"); if t.items("lines").is_empty() { return at.bad(format!("{id} has no lines")); } if t.items("ask").is_empty() { return at.bad(format!("{id} needs a question")); }
        if !radio && !t.items("lines").iter().any(|l| l.map().is_some_and(|l| l.text("who") == Some(YOU))) { return at.bad(format!("{id} has no part for the learner. Their lines start with {YOU}>")); } Ok(())
    };
    for (n, raw) in text.split('\n').enumerate() {
        let l = trim(raw); at.line = n + 1; if l.is_empty() || l.starts_with("//") { continue; } let (mark, rest) = split_mark(l);
        if mark == '@' {
            close(out.last(), &at)?; let (p, want) = (cut(rest), if radio { 5 } else { 6 });
            if p.len() != want || p.iter().any(|x| x.is_empty()) { return at.bad(format!("a header needs {want} parts: {}", if radio { "id | level | title | English title | kind of item" } else { "id | line/stop | title | English title | goal | picture" })); }
            if !ids.insert(p[0].to_string()) { return at.bad(format!("{} is used twice", p[0])); } at.ja(p[2], "the title")?; let level = p[1].split('/').next().unwrap_or(""); if !LEVELS.contains(&level) { return at.bad(format!("there is no level \"{level}\"")); }
            let t = Map::default().with("id", p[0]).with("level", level); let t = if radio { t.with("title", p[2]).with("en", p[3]).with("about", p[4]) } else { t.with("stop", p[1]).with("title", p[2]).with("en", p[3]).with("goal", p[4]).with("scene", p[5]) };
            let t = t.with("lines", Json::List(vec![])).with("ask", Json::List(vec![])); out.push(if radio { t } else { t.with("also", Json::List(vec![])) }); said = None; continue;
        }
        let Some(t) = out.last_mut() else { return at.bad("this comes before the first @ header") };
        match mark {
            '&' => {
                let p = cut(rest); if !people.has(p[0]) && !inherited(p[0]) { return at.bad(format!("{} is not in talk-people.txt", p[0])); } let Some(en) = full(&p, 1) else { return at.bad("a role needs name | English") };
                if t.get("roles").is_none() { t.set("roles", Map::default()); } if p[0] != "__proto__" && let Some(Json::Map(r)) = t.get_mut("roles") { r.set(p[0].to_string(), en); }
            }
            '?' => { let q = at.ask(rest, Map::default())?; t.list("ask").push(q.into()); }
            '=' => { let p = cut(rest); let Some(en) = full(&p, 2).filter(|_| !radio) else { return at.bad("another way to say it needs who it is for | Japanese | English") }; at.ja(p[1], "another way to say it")?; t.list("also").push(Map::default().with("to", p[0]).with("jp", p[1]).with("en", en).into()); }
            '~' => t.set("note", rest),
            '-' | '+' | '!' => {
                if said != Some(true) || radio { return at.bad(format!("\"{mark}\" belongs under one of the learner's lines ({YOU}>)")); } let p = cut(rest); at.ja(p[0], &format!("\"{mark}\""))?; let Some(Json::Map(line)) = t.list("lines").last_mut() else { continue };
                match mark {
                    '-' => { let (Some(en), Some(why)) = (full(&p, 1), full(&p, 2)) else { return at.bad("a wrong answer needs Japanese | English | why not") }; line.list("wrong").push(Map::default().with("jp", p[0]).with("en", en).with("why", why).into()); }
                    '+' => line.list("or").push(p[0].into()),
                    _ => { let Some(tip) = full(&p, 1) else { return at.bad("a key phrase needs Japanese | tip") }; line.list("key").push(Map::default().with("jp", p[0]).with("tip", tip).into()); }
                }
            }
            _ => {
                let Some((who, line)) = l.split_once('>').filter(|(w, r)| !w.is_empty() && !w.contains('|') && one_line(r)) else { return at.bad(format!("this line isn't in the format: {l}")) }; let (who, p) = (trim(who), cut(line));
                if !people.has(who) && !inherited(who) { return at.bad(format!("{who} is not in talk-people.txt")); } let Some(en) = full(&p, 1).filter(|_| p.len() == 2) else { return at.bad("a line needs name> Japanese | English") };
                at.ja(p[0], "a line")?; said = Some(who == YOU); t.list("lines").push(Map::default().with("who", who).with("jp", p[0]).with("en", en).into());
            }
        }
    }
    close(out.last(), &at)?; Ok(out)
}

fn news(text: &str, file: &str, people: &Bag<Map>) -> Res<Vec<Map>> {
    let (mut out, mut ids, mut at, mut fresh) = (Vec::<Map>::new(), HashSet::new(), Spot { file, line: 0 }, true);
    let close = |t: Option<&Map>, at: &Spot| -> Res<()> {
        let Some(t) = t else { return Ok(()) }; let (id, part) = (t.say("id"), |k, l| t.get(k).and_then(Json::map).map(|m| m.items(l).len())); let lines = t.items("lines").len();
        if lines == 0 { return at.bad(format!("{id} has no text")); } if t.items("ask").is_empty() { return at.bad(format!("{id} needs a question")); } if part("talk", "say").unwrap_or(0) < 2 { return at.bad(format!("{id} needs a topic to talk about (*) with at least two sample answers (+)")); }
        for a in t.items("ask").iter().filter_map(Json::map) { let n = if let Some(Json::Num(n)) = a.get("at") { *n } else { -1.0 }; if n < 0.0 || n >= lines as f64 { return at.bad(format!("{id}: there is no sentence {} to answer \"{}\"", show(n + 1.0), a.say("q"))); } }
        if part("chart", "rows").is_some_and(|n| n < 2) { return at.bad(format!("{id}: a chart needs at least two rows")); } Ok(())
    };
    for (n, raw) in text.split('\n').enumerate() {
        let l = trim(raw); at.line = n + 1; if l.is_empty() { fresh = true; continue; } if l.starts_with("//") { continue; } let (mark, rest) = split_mark(l);
        if mark == '@' {
            close(out.last(), &at)?; let p = cut(rest); if p.len() != 8 || p.iter().any(|x| x.is_empty()) { return at.bad("a header needs 8 parts: id | level | topic | section | headline | English headline | picture | writer"); }
            if !ids.insert(p[0].to_string()) { return at.bad(format!("{} is used twice", p[0])); } if !LEVELS.contains(&p[1]) { return at.bad(format!("there is no level \"{}\"", p[1])); } if !DATA.topics.contains(p[2]) { return at.bad(format!("there is no topic \"{}\"", p[2])); }
            if !people.has(p[7]) && !inherited(p[7]) { return at.bad(format!("{} is not in talk-people.txt", p[7])); } at.ja(p[4], "the headline")?; let none = || Json::List(vec![]);
            out.push(Map::default().with("id", p[0]).with("level", p[1]).with("topic", p[2]).with("section", p[3]).with("title", p[4]).with("en", p[5]).with("scene", p[6]).with("by", p[7]).with("lines", none()).with("heads", none()).with("ask", none())); fresh = true; continue;
        }
        let Some(t) = out.last_mut() else { return at.bad("this comes before the first @ header") }; let count = t.items("lines").len();
        match mark {
            '%' if l.starts_with("%%") => { let p = cut(&l[2..]); let Some(en) = full(&p, 1) else { return at.bad("a chart needs a title | English | unit") }; at.ja(p[0], "a chart title")?; t.set("chart", Map::default().with("jp", p[0]).with("en", en).with("unit", full(&p, 2).unwrap_or("")).with("at", count).with("rows", Json::List(vec![]))); }
            '%' => {
                let p = cut(rest); let n = full(&p, 2).map_or(f64::NAN, number); let (Some(en), Some(Json::Map(chart)), true) = (full(&p, 1), t.get_mut("chart"), n >= 0.0) else { return at.bad("a chart row needs a label | English | number, under a %% title") };
                at.ja(p[0], "a chart label")?; chart.list("rows").push(Map::default().with("jp", p[0]).with("en", en).with("n", n).into());
            }
            '#' => { let mut h = Map::default().with("at", count); h.0.extend(at.pair(rest, "a subheading")?.0); t.list("heads").push(h.into()); fresh = true; }
            '?' => {
                let end = rest.find(|c: char| !c.is_ascii_digit()).unwrap_or(rest.len()); let (n, q) = rest.split_at(end); let more = trim(q); if n.is_empty() || more.len() == q.len() || !one_line(more) { return at.bad("a question starts with the number of the sentence that answers it, such as ?3"); }
                let q = at.ask(more, Map::default().with("at", number(n) - 1.0))?; t.list("ask").push(q.into());
            }
            '*' => { let talk = at.pair(rest, "a topic")?.with("say", Json::List(vec![])); t.set("talk", talk); }
            '+' => { let Some(Json::Map(talk)) = t.get_mut("talk") else { return at.bad("a sample answer comes after its topic (*)") }; talk.list("say").push(at.pair(rest, "a sample answer")?.into()); }
            '~' => t.set("note", rest),
            _ => { let mut line = Map::default().with("who", t.say("by")); line.0.extend(at.pair(l, "a sentence")?.0); if fresh { line.set("p", 1.0); } t.list("lines").push(line.into()); fresh = false; }
        }
    }
    close(out.last(), &at)?; Ok(out)
}

/// Every stop has an id that stays the same as long as its name does.
fn brief_id(level: &str, stop: &str) -> String {
    let mut s = format!("b-{level}-{stop}").to_lowercase(); for (a, b) in [("colors with", "colours with"), ("取り・引き", "tori-hiki"), ("見・打ち", "mi-uchi"), ("込む", "komu"), ("再・未・不・非・無", "not"), ("的・性・化", "teki")] { s = s.replacen(a, b, 1); }
    let mut out = String::new(); for c in s.chars() { if matches!(c, 'a'..='z' | '0'..='9') { out.push(c); } else if !out.ends_with('-') { out.push('-'); } } if out.ends_with('-') { out.pop(); } out
}
fn briefs(text: &str, file: &str, level: &str) -> Res<Vec<Map>> {
    let (mut out, mut stops) = (Vec::<Map>::new(), HashSet::new());
    for (line, l) in lines(text) {
        let at = Spot { file, line };
        if let Some(stop) = l.strip_prefix('@').map(trim) {
            if stop.is_empty() { return at.bad("@ needs the name of a stop"); } if !stops.insert(stop) { return at.bad(format!("{stop} is here twice")); }
            out.push(Map::default().with("id", brief_id(level, stop)).with("level", level).with("stop", format!("{level}/{stop}")).with("en", stop).with("lines", Json::List(vec![]))); continue;
        }
        let Some(t) = out.last_mut() else { return at.bad("this comes before the first @ stop") }; t.list("lines").push(at.pair(l, "an item")?.into());
    }
    Ok(out)
}

/// Runs something on every entry of a list.
fn each(m: &mut Map, k: &str, mut f: impl FnMut(&mut Map) -> Res<()>) -> Res<()> { if let Some(Json::List(l)) = m.get_mut(k) { for v in l { if let Json::Map(v) = v { f(v)?; } } } Ok(()) }
/// Everything spoken: its JSON, and the id of each piece in the order progress counts them. Folders without these files simply have none.
pub fn load(dir: &Path, items: &[Map]) -> Res<(Json, Vec<String>)> {
    let file = |f: &str| { let p = dir.join(f); if p.exists() { read(&p) } else { Ok(String::new()) } };
    let people = people(&file("talk-people.txt")?)?; let mut words = Bag::default(); for f in ["talk-words.txt", "news-words.txt", "brief-words.txt"] { explained(&file(f)?, f, &mut words)?; }
    let mut vocab: HashMap<String, Vec<Word>> = HashMap::new();
    for i in items.iter().filter(|i| matches!(i.text("kind"), Some("vocab" | "phrase"))) {
        let (kana, w) = (i.text("kana"), i.text("word").filter(|w| !w.is_empty()).or(i.text("phrase"))); let mut add = |w: &str| vocab.entry(w.into()).or_default().push(Word { kana: kana.map(String::from), pos: i.text("pos").unwrap_or("").into() });
        if let Some(w) = w { add(w); } if let Some(k) = kana && w != Some(k) { add(k); }
    }
    let link = Linker::new(vocab, &words); let all = names(dir)?; let files = |is: &dyn Fn(&str) -> bool| { let mut l: Vec<&String> = all.iter().filter(|f| one_line(f) && is(f)).collect(); l.sort_by(|a, b| by_name(b, a)); l };
    let fix = |m: &mut Map, k: &str| -> Res<()> { if let Some(Json::Str(s)) = m.get_mut(k) { *s = link.link(s)?; } Ok(()) }; let jp = |m: &mut Map| fix(m, "jp");
    // Questions can be in either language, and English ones are left alone.
    let either = |s: &mut Json| -> Res<()> { if let Json::Str(s) = s && has_japanese(s) && !s.as_bytes().windows(2).any(|w| w.iter().all(u8::is_ascii_alphabetic)) { *s = link.link(s)?; } Ok(()) };
    let ask = |a: &mut Map| -> Res<()> { for k in ["q", "right"] { if let Some(s) = a.get_mut(k) { either(s)?; } } for s in a.list("wrong") { either(s)?; } Ok(()) };
    let mut seen = HashSet::new(); let mut once = |t: &Map| { let id = t.say("id"); if seen.insert(id.clone()) { Ok(id) } else { Err(format!("{id} is used twice")) } };

    let mut papers = vec![]; for f in files(&|f| f.starts_with("news-n") && f.len() >= 10 && f.ends_with(".txt")) { papers.extend(news(&file(f)?, f, &people)?); }
    for t in &mut papers {
        fix(t, "title")?; each(t, "lines", jp)?; each(t, "heads", jp)?; each(t, "ask", ask)?; if let Some(Json::Map(m)) = t.get_mut("talk") { jp(m)?; each(m, "say", jp)?; } if let Some(Json::Map(m)) = t.get_mut("chart") { jp(m)?; each(m, "rows", jp)?; }
    }
    let paper_ids = papers.iter().map(&mut once).collect::<Res<Vec<_>>>()?;
    let mut short = vec![]; for f in files(&|f| f.strip_prefix("briefs-n").and_then(|f| f.strip_suffix(".txt")).is_some_and(|n| n.len() == 1 && n.as_bytes()[0].is_ascii_digit())) { short.extend(briefs(&file(f)?, f, &f[7..9].to_uppercase())?); }
    for t in &mut short { each(t, "lines", jp)?; } let short_ids = short.iter().map(&mut once).collect::<Res<Vec<_>>>()?;
    let mut spoken = |prefix: &str, radio| -> Res<(Vec<Map>, Vec<String>)> {
        let mut l = vec![]; for f in files(&|f| f.starts_with(prefix) && f.len() >= prefix.len() + 4 && f.ends_with(".txt")) { l.extend(talks(&file(f)?, f, radio, &people)?); } let mut ids = vec![];
        for t in &mut l { ids.push(once(t)?); each(t, "lines", |l| { jp(l)?; each(l, "wrong", jp) })?; each(t, "ask", ask)?; each(t, "also", jp)?; } Ok((l, ids))
    };
    let (chats, mut ids) = spoken("talks-", false)?; let (radio, radio_ids) = spoken("radio", true)?; for more in [radio_ids, paper_ids, short_ids] { ids.extend(more); }
    Ok((Map::default().with("briefs", short).with("news", papers).with("talks", chats).with("radio", radio).with("people", people).with("words", words).into(), ids))
}
