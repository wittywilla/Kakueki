//! Words, kanji, grammar, phrases, example sentences, stories and melodies. docs/CONTENT.md explains the formats. From server/content.js.
use crate::{js::{Bag, Json, Map, Res, by_unit, cut, inherited, number, one_line, read, trim, undefined}, text::{has_kanji, is_kanji, segments}};
use std::path::Path;

/// The course folder and the names of the files in it.
pub struct Folder<'a> { pub dir: &'a Path, pub names: Vec<String> }
/// The number in names like vocab-n4-2.txt, or None if the name doesn't fit.
pub fn part(name: &str, base: &str, end: &str) -> Option<f64> { let n = name.strip_prefix(base)?.strip_suffix(end)?; if n.is_empty() { return Some(0.0); } let n = n.strip_prefix('-')?; (!n.is_empty() && n.bytes().all(|b| b.is_ascii_digit())).then(|| number(n)) }
pub fn in_order(mut l: Vec<(f64, &String)>) -> Vec<&String> { l.sort_by(|a, b| a.0.total_cmp(&b.0)); l.into_iter().map(|(_, f)| f).collect() }
impl Folder<'_> {
    pub fn read(&self, f: &str) -> Res<String> { read(&self.dir.join(f)) }
    fn lines(&self, f: &str) -> Res<Vec<String>> { Ok(self.read(f)?.split('\n').filter(|l| !trim(l).is_empty()).map(String::from).collect()) }
    /// vocab-n4.txt, vocab-n4-2.txt and so on are read in order, so levels can grow without touching older files.
    fn all(&self, base: &str) -> Res<Vec<String>> { let mut out = vec![]; for f in in_order(self.names.iter().filter_map(|f| Some((part(f, base, ".txt")?, f))).collect()) { out.extend(self.lines(f)?); } Ok(out) }
}
pub struct Group { pub name: String, pub jp: Option<String>, pub romaji: Option<String>, pub items: Vec<Map> }
fn or_undefined(s: Option<&str>) -> &str { s.unwrap_or("undefined") }
fn commas(s: Option<&str>) -> Json { s.filter(|s| !s.is_empty()).map_or(Json::List(vec![]), |s| s.split(',').collect::<Vec<_>>().into()) }

pub fn vocab(d: &Folder, level: &str) -> Res<Vec<Group>> {
    let mut out: Vec<Group> = vec![];
    for l in d.all(&format!("vocab-{}", level.to_lowercase()))? {
        if let Some(h) = l.strip_prefix('#') { let p: Vec<_> = trim(h).split('|').collect(); let at = |n: usize| p.get(n).map(|s| s.to_string()); out.push(Group { name: p[0].into(), jp: at(1), romaji: at(2), items: vec![] }); continue; }
        let p: Vec<_> = l.split('|').collect(); let at = |n: usize| p.get(n).copied();
        out.last_mut().ok_or_else(|| undefined("items"))?.items.push(Map::default().with("id", format!("v:{}:{}", p[0], or_undefined(at(1)))).with("kind", "vocab").with("level", level).with("word", p[0]).maybe("kana", at(1)).maybe("pos", at(2)).maybe("en", at(3)));
    }
    Ok(out)
}
pub fn kanji(d: &Folder) -> Res<Vec<Map>> {
    let (mut level, mut out) = (None, Bag::default());
    for l in d.all("kanji")? {
        if let Some(h) = l.strip_prefix('#') { level = Some(trim(h).to_string()); continue; } let p: Vec<_> = l.split('|').collect(); let at = |n: usize| p.get(n).copied(); if out.has(p[0]) { continue; }
        out.set(p[0], Map::default().with("id", format!("k:{}", p[0])).with("kind", "kanji").maybe("level", level.as_deref()).with("char", p[0]).with("on", commas(at(1))).with("kun", commas(at(2))).maybe("en", at(3)).with("strokes", at(4).map_or(f64::NAN, number)));
    }
    Ok(out.list.into_iter().map(|(_, k)| k).collect())
}
pub fn grammar(d: &Folder) -> Res<Vec<Map>> {
    let (mut level, mut all) = (None, Vec::<Map>::new());
    for l in d.all("grammar")? {
        if let Some(h) = l.strip_prefix("# ") { level = Some(trim(h).to_string()); }
        else if let Some(h) = l.strip_prefix("@ ") { let p: Vec<_> = h.split('|').collect(); all.push(Map::default().with("id", format!("g:{}:{}", or_undefined(level.as_deref()), p[0])).with("kind", "grammar").maybe("level", level.as_deref()).with("title", p[0]).maybe("en", p.get(1).copied()).with("body", "").with("examples", Json::List(vec![]))); }
        else if let Some(e) = l.strip_prefix("- ") { let g = all.last_mut().ok_or_else(|| undefined("examples"))?; let p: Vec<_> = e.split('|').collect(); let wrong = p.get(2).ok_or_else(|| undefined("split"))?; g.list("examples").push(Map::default().with("jp", p[0]).maybe("en", p.get(1).copied()).with("wrong", wrong.split(',').collect::<Vec<_>>()).into()); }
        else if let Some(Json::Str(b)) = all.last_mut().ok_or_else(|| undefined("body"))?.get_mut("body") { if !b.is_empty() { b.push(' '); } b.push_str(&l); }
    }
    let mut seen = std::collections::HashSet::new(); all.retain(|g| seen.insert(g.say("id"))); Ok(all)
}
pub fn phrases(d: &Folder, file: &str, level: &str) -> Res<Vec<Group>> {
    let mut out: Vec<Group> = vec![];
    for l in d.lines(file)? {
        if let Some(h) = l.strip_prefix("# ") { if let [name, jp, romaji] = h.split('|').collect::<Vec<_>>()[..] { out.push(Group { name: name.into(), jp: Some(jp.into()), romaji: Some(romaji.into()), items: vec![] }); } continue; }
        let p: Vec<_> = l.split('|').collect(); let mut i = Map::default().with("id", format!("p:{level}:{}", p[0])).with("kind", "phrase").with("level", level).with("phrase", p[0]); for (n, k) in ["kana", "plain", "en", "register", "note"].into_iter().enumerate() { i = i.maybe(k, p.get(n + 1).copied()); }
        out.last_mut().ok_or_else(|| undefined("items"))?.items.push(i);
    }
    Ok(out)
}
pub fn pitch(d: &Folder) -> Res<Json> {
    Ok(d.lines("pitch.txt")?.iter().filter(|l| !l.starts_with('#')).map(|l| { let p: Vec<_> = l.split('|').collect(); let at = |n: usize| p.get(n).copied(); Map::default().with("word", p[0]).maybe("kana", at(1)).with("accent", at(2).map_or(f64::NAN, number)).maybe("en", at(3)) }).collect::<Vec<_>>().into())
}

/// Example sentences and a note for one word, and where they are.
pub struct Extra { pub examples: Vec<Json>, pub note: String, head: String, file: String, line: usize }
pub fn examples(d: &Folder) -> Res<Bag<Extra>> {
    let fits = |f: &str| f.strip_prefix("examples-n").is_some_and(|r| r.starts_with(|c| matches!(c, '1'..='5')) && part(&r[1..], "", ".txt").is_some()); let mut files: Vec<_> = d.names.iter().filter(|f| fits(f)).collect(); files.sort_by(|a, b| by_unit(a, b)); let mut out: Bag<Extra> = Bag::default();
    for f in files { for (id, e) in read_examples(&d.read(f)?, f)?.list { if let Some(was) = out.get(&id) { return Err(format!("{f} line {}: {} already has examples in {}", e.line, &id[2..], was.file)); } out.set(id, e); } } Ok(out)
}
fn read_examples(text: &str, file: &str) -> Res<Bag<Extra>> {
    let mut out: Bag<Extra> = Bag::default(); let empty = |e: &Extra| e.examples.is_empty() && e.note.is_empty();
    for (n, raw) in text.split('\n').enumerate() {
        let l = trim(raw); let fail = |why: String| Err(format!("{file} line {}: {why}", n + 1)); if l.is_empty() || l.starts_with('#') { continue; }
        if let Some(h) = l.strip_prefix("@ ") {
            let p = cut(h); if p.len() != 2 || p[0].is_empty() || p[1].is_empty() { return fail("a word should read \"@ word|kana\"".into()); }
            if let Some((_, e)) = out.list.last() && empty(e) { return fail(format!("{} above has no example and no note", e.head)); }
            let (id, head) = (format!("v:{}:{}", p[0], p[1]), p.join("|")); if out.has(&id) { return fail(format!("{head} appears twice")); } out.set(id, Extra { examples: vec![], note: String::new(), head, file: file.into(), line: n + 1 }); continue;
        }
        let Some((_, e)) = out.list.last_mut() else { return fail("start with a word, \"@ word|kana\"".into()) };
        if let Some(x) = l.strip_prefix("- ") {
            let p = cut(x); if p.len() != 2 || p[0].is_empty() || p[1].is_empty() { return fail("an example should read \"- sentence|English\"".into()); }
            if !p[0].split_once('{').and_then(|(a, b)| Some((a, b.split_once('}')?))).is_some_and(|(a, (b, c))| !b.is_empty() && ![a, b, c].iter().any(|s| s.contains(['{', '}']))) { return fail("put {…} around the word being taught, once".into()); }
            if let Some((t, _)) = segments(&p[0].replace(['{', '}'], "")).into_iter().find(|(t, r)| r.is_none() && has_kanji(t)) { let k: String = t.chars().skip_while(|c| !is_kanji(*c)).take_while(|c| is_kanji(*c)).collect(); return fail(format!("\"{k}\" has a kanji with no reading. Write it as 漢字[かんじ]")); }
            e.examples.push(Map::default().with("jp", p[0]).with("en", p[1]).into());
        } else if let Some(x) = l.strip_prefix("! ") { if !e.note.is_empty() { return fail(format!("{} has two notes", e.head)); } e.note = trim(x).into(); }
        else { return fail("a line should start with \"@ \", \"- \" or \"! \"".into()); }
    }
    if let Some((_, e)) = out.list.last() && empty(e) { return Err(format!("{file} line {}: {} has no example and no note", e.line, e.head)); } Ok(out)
}

/// A branching story. Its scenes are numbers in a shared list, because a line can still add to a scene after the story has moved on.
pub struct Story { pub head: Map, pub next: Option<String>, pub scenes: Bag<usize>, pub order: Vec<String> }
#[derive(Default)] pub struct Stories { pub list: Vec<Story>, pub scenes: Vec<Vec<Map>> }
impl Story {
    pub fn id(&self) -> &str { self.head.text("id").unwrap_or("") }
    pub fn has(&self, scene: &str) -> bool { self.scenes.has(scene) || inherited(scene) }
}
pub fn stories(text: &str, out: &mut Stories) -> Res<()> {
    let (first, mut scene, mut last) = (out.list.len(), None::<usize>, None::<usize>);
    for raw in text.split('\n') {
        let l = trim(raw); if l.is_empty() || l.starts_with("//") { continue; } let fail = || Err(format!("Bad journey line: {l}"));
        if let Some(h) = l.strip_prefix("@ ") {
            let p = cut(h); let at = |n: usize| p.get(n).copied(); let mut head = Map::default(); for (n, k) in ["id", "kind", "title", "kana", "en"].into_iter().enumerate() { head = head.maybe(k, at(n)); }
            let next = at(7).filter(|s| !s.is_empty()); let head = head.with("level", at(5).map_or(f64::NAN, number)).maybe("place", at(6)).with("next", next.map_or(Json::Null, Json::from)); out.list.push(Story { head, next: next.map(String::from), scenes: Bag::default(), order: vec![] }); last = None; continue;
        }
        if let Some(name) = l.strip_prefix(':').map(trim) {
            if let Some(n) = last && !out.scenes[n].iter().any(|s| s.on("go") || s.on("choices")) { out.scenes[n].push(Map::default().with("go", name)); }
            let n = out.scenes.len(); let Some(j) = out.list[first..].last_mut() else { return Err(undefined("scenes")) }; if name != "__proto__" { j.scenes.set(name, n); } j.order.push(name.into()); out.scenes.push(vec![]); (scene, last) = (Some(n), Some(n)); continue;
        }
        let speech = if ["-> ", "? ", "* "].iter().any(|m| l.starts_with(m)) { None } else { let Some((who, rest)) = l.split_once('>').filter(|(w, _)| !w.contains('|')).and_then(|(w, r)| Some((w, r.strip_prefix(' ')?))).filter(|(_, r)| one_line(r)) else { return fail() }; Some((trim(who), rest)) };
        let steps = &mut out.scenes[scene.ok_or_else(|| undefined("steps"))?];
        if let Some((who, rest)) = speech { let p = cut(rest); steps.push(Map::default().with("who", who).with("jp", p[0]).with("en", p.get(1).copied().unwrap_or(""))); }
        else if let Some(go) = l.strip_prefix("-> ") { steps.push(Map::default().with("go", trim(go))); }
        else if let Some(ask) = l.strip_prefix("? ") { steps.push(Map::default().with("ask", ask).with("choices", Json::List(vec![]))); }
        else {
            let p = cut(&l[2..]); let Some(q) = steps.last_mut().filter(|q| q.on("choices")) else { return fail() }; let mut c = Map::default().with("jp", p[0]); for (n, k) in ["en", "go", "grade"].into_iter().enumerate() { c = c.maybe(k, p.get(n + 1).copied()); } q.list("choices").push(c.with("note", p.get(4).copied().unwrap_or("")).into());
        }
    }
    Ok(())
}
