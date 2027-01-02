//! Keeps the course safe to change: renamed items (moves.txt), releases (course.json and course.lock.txt), and the mistakes that
//! would break the app. From server/course.js.
use crate::{Course, Station, js::{Bag, Json, Map, Res, number, read, trim, undefined}};
use std::{collections::{HashMap, HashSet}, path::Path};

/// content/moves.txt: "old id -> new id" carries progress over, "old id -> -" retires something on purpose.
pub fn moves(text: &str) -> Res<Bag<String>> {
    let mut m = Bag::default();
    for l in text.split('\n').map(trim).filter(|l| !l.is_empty() && !l.starts_with("//")) {
        let p: Vec<_> = l.split(" -> ").collect(); if p.len() != 2 || p[0].is_empty() || p[1].is_empty() { return Err(format!("moves.txt: \"{l}\" should read \"old id -> new id\"")); } if m.has(p[0]) { return Err(format!("moves.txt: {} is moved twice", p[0])); } m.set(trim(p[0]), trim(p[1]).to_string());
    }
    let mut out = Bag::default(); for (a, _) in &m.list { let (mut b, mut n) = (a, 0); while let Some(to) = m.get(b) { b = to; n += 1; if n > m.len() { return Err(format!("moves.txt: {a} goes round in a circle")); } } out.set(a.as_str(), b.clone()); } Ok(out)
}
pub fn read_moves(dir: &Path) -> Res<Bag<String>> { let f = dir.join("moves.txt"); if f.exists() { moves(&read(&f)?) } else { Ok(Bag::default()) } }

/// course.json lists the releases. course.lock.txt lists every id, the version that put it where it is, and its stop.
pub struct Release { pub versions: Json, pub version: Option<Json>, pub lock: Bag<f64>, pub stops: HashMap<String, String> }
pub fn release(dir: &Path) -> Res<Release> {
    let (a, b) = (dir.join("course.json"), dir.join("course.lock.txt")); let info = if a.exists() { Json::parse(&read(&a)?)? } else { Json::parse(r#"{"versions":[{"version":1,"name":"First course","note":""}]}"#)? };
    let (mut lock, mut stops) = (Bag::default(), HashMap::new()); if b.exists() { for l in read(&b)?.split('\n').filter(|l| !l.is_empty()) { let p: Vec<_> = l.split('\t').collect(); lock.set(p[0], p.get(1).map_or(f64::NAN, |v| number(v))); if let Some(s) = p.get(2).filter(|s| !s.is_empty()) { stops.insert(p[0].to_string(), s.to_string()); } } }
    let null = |k: &str| undefined(k).replacen("undefined", "null", 1); if info == Json::Null { return Err(null("versions")); } let versions = info.map().and_then(|i| i.get("versions")).cloned();
    let version = match &versions { None => return Err(undefined("at")), Some(Json::Null) => return Err(null("at")), Some(Json::List(l)) => match l.last() { None => return Err(undefined("version")), Some(Json::Null) => return Err(null("version")), Some(v) => v.map().and_then(|v| v.get("version")).cloned() }, _ => return Err("versions.at is not a function".into()) };
    Ok(Release { versions: versions.unwrap_or(Json::Null), version, lock, stops })
}
/// The version that put each item at its present stop. Adding one word can push others along the line, so something that has moved in
/// from another stop counts as new there. A stop keeps its identity through a new name: it is where most of its items were before.
pub fn arrivals(stations: &[Station], r: &Release, moves: &Bag<String>, next: &Json) -> Bag<Json> {
    let back: HashMap<&str, &str> = moves.list.iter().filter(|(_, b)| b != "-").map(|(a, b)| (b.as_str(), a.as_str())).collect(); let mut since = Bag::default(); if r.lock.is_empty() { return since; }
    let stop = |id: &str| r.stops.get(id).or_else(|| r.stops.get(*back.get(id)?)); let lock = |id: &str| r.lock.get(id).or_else(|| r.lock.get(back.get(id)?));
    for s in stations {
        let mut from = Bag::<usize>::default(); for k in s.items.iter().filter_map(|id| stop(id)) { let n = from.get(k).copied().unwrap_or(0); from.set(k.as_str(), n + 1); }
        from.list.sort_by_key(|(_, n)| std::cmp::Reverse(*n)); let home = from.list.first().map(|(k, _)| k);
        for id in &s.items { since.set(id.as_str(), match lock(id) { Some(v) if stop(id).is_none_or(|k| Some(k) == home) => Json::Num(*v), _ => next.clone() }); }
    }
    since
}

/// Something learners have progress on that's gone, and where that progress probably belongs now.
#[derive(Clone, Debug, PartialEq)] pub struct Lost { pub id: String, pub guess: Option<String> }
/// What's new, and what's gone. Anything lost would cost learners their progress.
#[derive(Clone, Debug, Default, PartialEq)] pub struct Changes { pub added: Vec<String>, pub lost: Vec<Lost> }
pub fn compare<'a>(now: &[String], then: impl Iterator<Item = &'a str>, moves: &Bag<String>) -> Changes {
    let then: Vec<_> = then.collect(); let (had, have, used): (HashSet<_>, HashSet<_>, HashSet<_>) = (then.iter().copied().collect(), now.iter().map(String::as_str).collect(), moves.list.iter().map(|(_, b)| b.as_str()).collect()); let mut once = HashSet::new();
    let added: Vec<_> = now.iter().filter(|id| once.insert(id.as_str()) && !had.contains(id.as_str()) && !used.contains(id.as_str())).cloned().collect();
    let split = |id: &'a str| { let mut p = id.split(':'); (p.next(), p.next(), p.next()) }; let free: Vec<(_, _, _)> = added.iter().map(|id| { let mut p = id.split(':'); (p.next(), p.next(), p.next()) }).collect();
    let guess = |id: &'a str| { let (k, a, b) = split(id); free.iter().position(|&(k2, a2, b2)| k == k2 && if k == Some("g") { b == b2 } else { a == a2 || (k == Some("v") && b == b2) }).map(|n| added[n].clone()) };
    let lost = then.iter().filter(|id| !have.contains(*id) && !moves.has(id)).map(|id| Lost { id: id.to_string(), guess: guess(id) }).collect(); Changes { added, lost }
}

/// Mistakes that would break the app. A course with any of these is refused, and the last good one stays up.
pub fn problems(c: &Course) -> Vec<String> {
    let (mut out, mut ids, all) = (vec![], HashSet::new(), c.ids().into_iter().collect::<HashSet<_>>()); let empty = Map::default();
    for i in &c.items {
        let id = i.say("id"); let name = ["word", "phrase", "char", "title", "id"].into_iter().find(|k| i.on(k)).map_or(String::new(), |k| i.say(k)); let label = format!("{} {name}", if i.on("level") { i.say("level") } else { String::new() }); let label = trim(&label);
        if !ids.insert(id.clone()) { out.push(format!("{label}: appears twice")); } if id.contains("undefined") { out.push(format!("{id}: a line is missing a \"|\" field")); } let lacks = |l: &[&str]| l.iter().any(|k| !i.on(k)); let some = |k: &str| match i.get(k) { Some(Json::List(l)) => !l.is_empty(), Some(Json::Str(s)) => !s.is_empty(), _ => false };
        match i.text("kind") {
            Some("vocab") if lacks(&["kana", "en"]) || (!i.on("pos") && !i.on("imported")) => out.push(format!("{label}: needs word|kana|pos|meaning")),
            Some("kanji") if lacks(&["en"]) || !i.get("strokes").is_some_and(|n| number(&n.say()) > 0.0) || !(some("on") || some("kun")) => out.push(format!("{label}: needs readings, a meaning and a stroke count")),
            Some("phrase") if lacks(&["kana", "plain", "en"]) => out.push(format!("{label}: needs phrase|kana|plain|meaning|register|note")),
            Some("grammar") => {
                if lacks(&["en", "body"]) { out.push(format!("{label}: needs a meaning and an explanation")); } if i.items("examples").is_empty() { out.push(format!("{label}: needs an example")); }
                for e in i.items("examples").iter().map(|e| e.map().unwrap_or(&empty)) { let jp = e.text("jp").unwrap_or(""); let gap = jp.match_indices('{').any(|(n, _)| jp[n + 1..].find('}').is_some_and(|n| n > 0)); if !gap || !e.on("en") || e.items("wrong").len() != 3 { out.push(format!("{label}: an example needs {{a gap}}, English and three wrong options")); } }
            }
            _ => {}
        }
    }
    let mut placed = HashSet::new(); for id in c.stations.iter().flat_map(|s| &s.items) { if placed.insert(id) && !ids.contains(id) { out.push(format!("{id}: on a stop but not in the course")); } } for s in c.stations.iter().filter(|s| s.items.is_empty()) { out.push(format!("{} {}: has nothing on it", s.line, s.name)); }
    let mut seen = HashSet::new();
    for j in &c.stories.list {
        let id = j.id(); if !seen.insert(id) { out.push(format!("Story {id}: appears twice")); } if j.order.is_empty() { out.push(format!("Story {id}: has no scenes")); }
        let mut scenes: Vec<_> = j.scenes.list.iter().map(|(k, n)| (k, *n)).collect(); crate::js::key_order(&mut scenes);
        for x in scenes.iter().flat_map(|(_, n)| &c.stories.scenes[*n]) {
            if x.on("go") && !j.has(&x.say("go")) { out.push(format!("Story {id}: goes to \"{}\", which does not exist", x.say("go"))); } if x.get("choices").is_none() { continue; } let picks: Vec<_> = x.items("choices").iter().filter_map(Json::map).collect();
            if !picks.iter().any(|k| k.text("grade") == Some("good")) { out.push(format!("Story {id}: a question has no good answer")); } for go in picks.iter().map(|k| k.say("go")).filter(|go| !j.has(go)) { out.push(format!("Story {id}: a choice goes to \"{go}\", which does not exist")); }
        }
    }
    for j in &c.stories.list { if let Some(n) = j.next.as_ref().filter(|n| !seen.contains(n.as_str())) { out.push(format!("Story {}: is followed by \"{n}\", which does not exist", j.id())); } }
    for (a, b) in &c.moves.list { if all.contains(a) { out.push(format!("moves.txt: {a} is still in the course, so it cannot be moved")); } if b != "-" && !all.contains(b) { out.push(format!("moves.txt: {a} moves to {b}, which is not in the course")); } }
    out
}
