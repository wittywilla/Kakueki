//! Reads the lesson files in `content/`, checks them, and makes the course the app shows: the same JSON as Node's server/content.js, byte
//! for byte. docs/CONTENT.md explains the files. Nothing here writes to the disk, and no file can make it panic.
//!
//! ```no_run
//! # use std::path::Path;
//! // The course to show, or a few words on why it can't be used. The data folder may hold imported word lists.
//! let course = kakueki_course::open(Path::new("content"), Some(Path::new("data")))?;
//! let (json, etag, rules) = (&course.json, &course.etag, course.rules());
//! // For the lesson editor: every mistake, and any progress that would be lost.
//! let report = kakueki_course::check(Path::new("a-copy-with-edits"), None);
//! if report.sound() && report.changes.lost.is_empty() { /* safe to save */ }
//! # Ok::<(), String>(())
//! ```
mod data;
mod js;
mod places;
mod talks;
mod text;
mod upkeep;
mod words;

pub use upkeep::{Changes, Lost};
use data::DATA;
use js::{Bag, Json, Map, Res, names, read};
use sha1::{Digest, Sha1};
use std::{collections::{BTreeMap, HashSet}, path::Path};
use words::{Folder, Group, Stories};

pub const LEVELS: [&str; 5] = ["N5", "N4", "N3", "N2", "N1"];
struct Station { id: String, line: String, name: String, jp: Option<String>, romaji: Option<String>, items: Vec<String>, lessons: Vec<Vec<String>> }

/// A course that could be read. It may still have `problems`.
pub struct Course {
    /// What the app downloads.
    pub json: String,
    /// Changes whenever `json` does. It has its quotation marks.
    pub etag: String,
    items: Vec<Map>, places: Vec<Map>, stations: Vec<Station>, stories: Stories, spoken: Vec<String>, exams: Map, moves: Bag<String>, lock: Bag<f64>,
}
/// What `check` found.
pub struct Report {
    /// Every mistake, in words for the owner. If a file couldn't be read at all, there's only one.
    pub errors: Vec<String>,
    /// What changed since the last release, as listed in the folder's own course.lock.txt.
    pub changes: Changes,
    /// The course, if it could be read.
    pub course: Option<Course>,
}
impl Report { pub fn sound(&self) -> bool { self.errors.is_empty() } }

/// Reads and checks a course folder. Use it only if this is Ok; otherwise keep the last good course and show the message.
pub fn open(dir: &Path, data: Option<&Path>) -> Result<Course, String> {
    let c = Course::read(dir, data)?; let bad = c.problems(); if bad.is_empty() { return Ok(c); }
    Err(bad[..bad.len().min(3)].join(". ") + &if bad.len() > 3 { format!(". And {} more.", bad.len() - 3) } else { ".".into() })
}
/// Checks a course folder and lists everything wrong with it.
pub fn check(dir: &Path, data: Option<&Path>) -> Report {
    match Course::read(dir, data) { Ok(c) => Report { errors: c.problems(), changes: c.changes(), course: Some(c) }, Err(e) => Report { errors: vec![e], changes: Changes::default(), course: None } }
}

/// Splits a list into parts whose sizes differ by at most one.
fn spread<T: Clone>(l: &[T], n: usize) -> Vec<Vec<T>> { (0..n).map(|i| l[i * l.len() / n..(i + 1) * l.len() / n].to_vec()).collect() }
/// About seven to a lesson, and never none.
fn sevens(n: usize) -> usize { ((2 * n + 7) / 14).max(1) }
fn ids(l: &[Map]) -> Vec<String> { l.iter().map(|i| i.say("id")).collect() }

impl Course {
    /// Reads a folder without looking for mistakes, except those that leave nothing to show.
    pub fn read(dir: &Path, data: Option<&Path>) -> Result<Course, String> {
        let moves = upkeep::read_moves(dir)?; let d = Folder { dir, names: names(dir)? }; let (mut items, mut stations, mut complete) = (Vec::<Map>::new(), Vec::<Station>::new(), Map::default());
        let stop = |line: &str, n: usize, g: (&str, Option<String>, Option<String>), items: Vec<String>, lessons: Option<Vec<Vec<String>>>| Station { id: format!("{line}-{:02}", n + 1), line: line.into(), name: g.0.into(), jp: g.1, romaji: g.2, lessons: lessons.unwrap_or_else(|| spread(&items, sevens(items.len()))), items };
        let kana: Vec<Map> = DATA.all.items("kana").iter().filter_map(|k| k.map().cloned()).collect();
        for (script, title) in [("hiragana", "Hiragana"), ("katakana", "Katakana")] {
            for row in DATA.all.items("rows").iter().map(Json::say) { let ks: Vec<_> = kana.iter().filter(|k| k.text("script") == Some(script) && k.text("row") == Some(&row)).cloned().collect(); stations.push(stop("KANA", stations.len(), (&format!("{title}: {row} row"), ks.first().map(|k| k.say("char")), Some(row.clone())), ids(&ks), None)); }
        }
        items.extend(kana);

        let (all_kanji, all_grammar) = (words::kanji(&d)?, words::grammar(&d)?); let mut imported = None;
        if let Some(f) = data.map(|d| d.join("imported.json")).filter(|f| f.exists()) { let Json::Map(f) = Json::parse(&read(&f)?)? else { return Err("imported.json should hold lists of words and kanji".into()) }; if let Some(Json::Map(c)) = f.get("complete") { complete = c.clone(); } imported = Some(f); }
        let own = |k: &'static str| match &imported { None => Ok(&[][..]), Some(f) => match f.get(k) { Some(Json::List(l)) => Ok(&l[..]), None => Err(js::undefined("filter")), _ => Err(format!("imported.{k}.filter is not a function")) } };
        let mut seen: HashSet<String> = HashSet::new(); let mut seen_kanji: HashSet<String> = all_kanji.iter().map(|k| k.say("char")).collect(); let mut by_level: Vec<Vec<Group>> = vec![]; for l in LEVELS { by_level.push(words::vocab(&d, l)?); }
        for g in by_level.iter_mut().flatten() { g.items.retain(|v| seen.insert(v.say("id"))); }
        for (level, mut groups) in LEVELS.into_iter().zip(by_level) {
            let add = |base: Map, v: &Map| { let mut m = base; for (k, x) in &v.0 { m.set(k.clone(), x.clone()); } m }; let mut extras = vec![];
            for v in own("vocab")?.iter().filter_map(Json::map).filter(|v| v.text("level") == Some(level)) { let id = format!("v:{}:{}", v.say("word"), v.say("kana")); if seen.insert(id.clone()) { extras.push(add(Map::default().with("id", id).with("kind", "vocab").with("pos", "other").with("imported", Json::Bool(true)), v)); } }
            for k in own("kanji")?.iter().filter_map(Json::map).filter(|k| k.text("level") == Some(level)) { let c = k.say("char"); if seen_kanji.insert(c.clone()) { extras.push(add(Map::default().with("id", format!("k:{c}")).with("kind", "kanji").with("imported", Json::Bool(true)), k)); } }
            let at = |l: &[Map]| l.iter().filter(|k| k.text("level") == Some(level)).cloned().collect::<Vec<_>>(); let (ks, gs) = (at(&all_kanji), at(&all_grammar));
            // Each kanji goes to a stop with a word that uses it, and the rest wherever there are fewest.
            let (mut pools, mut late) = (vec![vec![]; groups.len()], vec![]);
            for k in &ks { let (c, id) = (k.say("char"), k.say("id")); match (0..groups.len()).find(|&n| pools[n].len() < 7 && groups[n].items.iter().any(|v| v.text("word").is_some_and(|w| w.contains(&c)))) { Some(n) => pools[n].push(id), None => late.push(id) } }
            for id in late { pools.iter_mut().min_by_key(|p| p.len()).ok_or("Reduce of empty array with no initial value")?.push(id); }
            let (points, count) = (spread(&ids(&gs), groups.len()), groups.len());
            for (i, (g, (pool, points))) in groups.iter_mut().zip(pools.iter().zip(&points)).enumerate() {
                // Spread kanji and grammar between the words so each lesson is mixed.
                let words = ids(&g.items); let n = sevens(words.len() + pool.len() + points.len()); let parts = [spread(&words, n), spread(pool, n), spread(points, n)]; let lessons: Vec<Vec<String>> = (0..n).map(|k| parts.iter().flat_map(|p| p[k].clone()).collect()).collect();
                stations.push(stop(level, i, (&g.name, g.jp.take(), g.romaji.take()), lessons.concat(), Some(lessons))); items.append(&mut g.items);
            }
            items.extend(ks); items.extend(gs);
            for (i, part) in extras.chunks(21).enumerate() { stations.push(stop(level, count + i, (&format!("More {level}, part {}", i + 1), Some(format!("{level} つづき {}", i + 1)), Some("tsuzuki".into())), ids(part), None)); } items.extend(extras);
        }
        // An entry for a word that isn't in the course is left unused, so renaming or removing a word never stops the course loading.
        let extra = words::examples(&d)?; for i in items.iter_mut().filter(|i| i.text("kind") == Some("vocab")) { if let Some(e) = extra.get(&i.say("id")) { if !e.examples.is_empty() { i.set("examples", e.examples.clone()); } if !e.note.is_empty() { i.set("note", e.note.as_str()); } } }
        for (file, line) in [("ekimae.txt", "EK"), ("tokyo.txt", "TK"), ("visiting.txt", "VI"), ("living.txt", "LV")] { for (n, g) in words::phrases(&d, file, line)?.into_iter().enumerate() { stations.push(stop(line, n, (&g.name, g.jp, g.romaji), ids(&g.items), None)); items.extend(g.items); } }

        let mut stories = Stories::default(); let mut files: Vec<_> = d.names.iter().filter(|f| f.len() >= 12 && f.starts_with("journeys") && f.ends_with(".txt") && js::one_line(f)).collect(); files.sort_by(|a, b| js::by_unit(a, b)); for f in files { words::stories(&d.read(f)?, &mut stories)?; }
        let pitch = words::pitch(&d)?; let situations = Json::parse(&d.read("situations.json")?)?; let exams = exams(dir)?; let places = places::load(&d)?;
        // Learners on an older version are not sent back to finished stops for these. Anything not released yet counts as the next version.
        let release = upkeep::release(dir)?; let own: HashSet<String> = items.iter().filter(|i| i.on("imported")).map(|i| i.say("id")).collect();
        let next = match &release.version { Some(Json::Num(n)) => Json::Num(n + 1.0), Some(Json::Str(s)) => Json::Str(format!("{s}1")), Some(Json::Null) => Json::Num(1.0), Some(Json::Bool(b)) => Json::Num(if *b { 2.0 } else { 1.0 }), _ => Json::Num(f64::NAN) };
        let mut since = upkeep::arrivals(&stations, &release, &moves, &next); since.list.retain(|(id, v)| js::number(&v.say()) > 1.0 && !own.contains(id)); let (spoken, spoken_ids) = talks::load(dir, &items)?;
        let mut about = Map::default(); if let Some(v) = release.version { about.set("version", v); } let about = about.with("versions", release.versions).with("since", since);

        let mut json = String::with_capacity(8 << 20); let mut part = |k: &str, write: &dyn Fn(&mut String)| { json.push(if json.is_empty() { '{' } else { ',' }); json.push_str(&format!("\"{k}\":")); write(&mut json); };
        let list = |l: &[Map], out: &mut String| { out.push('['); for (n, i) in l.iter().enumerate() { if n > 0 { out.push(','); } i.write(out); } out.push(']'); };
        part("items", &|o| list(&items, o)); part("stations", &|o| list(&stations.iter().map(Station::map).collect::<Vec<_>>(), o)); part("places", &|o| list(&places, o)); part("spoken", &|o| spoken.write(o)); part("journeys", &|o| list(&stories.maps(), o)); part("pitch", &|o| pitch.write(o)); part("situations", &|o| situations.write(o));
        part("reference", &|o| DATA.part("reference").write(o)); part("complete", &|o| complete.write(o)); part("course", &|o| about.write(o)); json.push('}');
        let etag = format!("\"{}\"", Sha1::digest(json.as_bytes()).iter().map(|b| format!("{b:02x}")).collect::<String>());
        Ok(Course { json, etag, items, places, stations, stories, spoken: spoken_ids, exams, moves, lock: release.lock })
    }
    /// Mistakes that would break the app, in words for the owner.
    pub fn problems(&self) -> Vec<String> { upkeep::problems(self) }
    /// What's new and what's lost since the last release. Anything in moves.txt isn't lost.
    pub fn changes(&self) -> Changes { upkeep::compare(&self.ids(), self.lock.keys(), &self.moves) }
    /// The same, against another course.
    pub fn changes_from(&self, old: &Course) -> Changes { let then = old.ids(); let mut once = HashSet::new(); upkeep::compare(&self.ids(), then.iter().map(String::as_str).filter(|id| once.insert(*id)), &self.moves) }
    /// Everything progress can be attached to: items and places, then j: for stories, and s: for quests, manga, anime and everything spoken.
    pub fn ids(&self) -> Vec<String> { let s = |id: &String| format!("s:{id}"); self.items.iter().chain(&self.places).map(|i| i.say("id")).chain(self.stories.list.iter().map(|j| format!("j:{}", j.id()))).chain(DATA.quests.iter().chain(&DATA.manga).chain(&DATA.anime).map(|(id, _)| s(id))).chain(self.spoken.iter().chain(&DATA.station).map(s)).collect() }
    /// Renamed items, old id to new. "-" means it was retired on purpose.
    pub fn moves(&self) -> impl Iterator<Item = (&str, &str)> { self.moves.list.iter().map(|(a, b)| (a.as_str(), b.as_str())) }
    /// What the server needs and the app never downloads whole, such as the answers to practice tests. It's the JSON that rust/tools/course.mjs calls rules.json.
    pub fn rules(&self) -> String {
        let of = |k| DATA.part(k); let mut info = Map::default();
        for l in LEVELS {
            let mut papers = BTreeMap::<u32, Map>::new(); for q in self.exams.items(l).iter().filter_map(Json::map) { let Some(Json::Num(n)) = q.get("paper") else { continue }; let p = papers.entry(*n as u32).or_default(); let k = q.say("section"); let n = if let Some(Json::Num(n)) = p.get(&k) { *n } else { 0.0 }; p.set(k, n + 1.0); }
            let mut m = Map::default(); for (n, p) in papers { m.set(n.to_string(), p); } info.set(l, m);
        }
        let mut ends = Bag::default(); let done = || Json::List(vec!["done".into()]); for (id, e) in DATA.anime.iter().chain(&DATA.manga).cloned().chain(self.spoken.iter().chain(&DATA.station).map(|id| (id.clone(), done()))).chain(DATA.quests.iter().cloned()) { ends.set(id, e); }
        let mut moves = Bag::default(); for (a, b) in &self.moves.list { moves.set(a.as_str(), b.clone()); } let mut m = Map::default().with("version", of("version")).with("etag", self.etag.as_str()).with("moves", moves).with("examInfo", info).with("exams", self.exams.clone()).with("endings", ends);
        for k in ["shop", "earn", "milestones", "goal", "goalPoints", "cast", "credits", "listening", "voice"] { m = m.with(k, of(k)); } let mut out = String::new(); m.write(&mut out); out
    }
}
impl Station { fn map(&self) -> Map { Map::default().with("id", self.id.as_str()).with("line", self.line.as_str()).with("name", self.name.as_str()).maybe("jp", self.jp.as_deref()).maybe("romaji", self.romaji.as_deref()).with("items", self.items.clone()).with("lessons", self.lessons.clone()) } }
impl Stories { fn maps(&self) -> Vec<Map> { self.list.iter().map(|j| { let mut scenes = Bag::default(); for (k, n) in &j.scenes.list { scenes.set(k.as_str(), Map::default().with("steps", self.scenes[*n].clone())); } j.head.clone().with("scenes", scenes).with("order", j.order.clone()) }).collect() } }

/// The practice tests by level, with their answers. Each question is told which paper it's from.
fn exams(dir: &Path) -> Res<Map> {
    let dir = dir.join("exams"); let mut out = Map::default();
    for l in LEVELS {
        // The folder is looked at again for each level, as in Node, so the first thing wrong is the same one.
        let all = names(&dir)?; let low: Vec<(String, &String)> = all.iter().map(|f| (f.to_ascii_lowercase(), f)).collect(); let files = words::in_order(low.iter().filter_map(|(s, f)| Some((words::part(s, &l.to_lowercase(), ".json")?, *f))).collect()); if files.is_empty() { continue; } let mut qs = vec![];
        for (n, f) in files.into_iter().enumerate() {
            let v = Json::parse(&read(&dir.join(f))?)?; if v == Json::Null { return Err("Cannot read properties of null (reading 'questions')".into()); }
            let list = match v.map().and_then(|v| v.get("questions")) { Some(Json::List(l)) => l, None => return Err(js::undefined("map")), Some(Json::Null) => return Err("Cannot read properties of null (reading 'map')".into()), _ => return Err("JSON.parse(...).questions.map is not a function".into()) };
            for q in list { let mut q = q.map().cloned().unwrap_or_default(); q.set("paper", n + 1); qs.push(q); }
        }
        out.set(l, qs);
    }
    Ok(out)
}
