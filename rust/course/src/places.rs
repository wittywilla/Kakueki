//! Places in Japan for the geography games (places.txt), and their melodies (places-pitch.txt). From server/places.js.
use crate::{js::{Bag, Json, Map, Res, cut, number, trim}, text::{has_kanji, segments}, words::Folder};
use std::collections::HashSet;

const TYPES: [&str; 13] = ["region", "pref", "city", "sea", "strait", "bay", "river", "lake", "mountain", "plain", "island", "peninsula", "climate"];
const FLAGS: [&str; 4] = ["capital", "quiet", "range", "big"];
fn an_id(s: &str) -> bool { s.starts_with(|c: char| c.is_ascii_lowercase()) && s.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') }

pub fn parse(text: &str) -> Res<Vec<Map>> {
    let (mut places, mut ids): (Vec<Map>, HashSet<String>) = (vec![], HashSet::new());
    for (n, l) in text.split('\n').map(trim).enumerate() {
        let bad = |why: &str| -> Res<Vec<Map>> { Err(format!("places.txt line {}: {why}", n + 1)) };
        if l.is_empty() || l.starts_with("//") || l.starts_with('#') { continue; }
        if let Some(rest) = l.strip_prefix("@ ") {
            let f = cut(rest); if !(7..=8).contains(&f.len()) || f[6].is_empty() { return bad("a place should read \"@ id | type | name | reading | English | where | longitude,latitude | extra\""); }
            let (id, kind, kana) = (f[0], f[1], f[3]); if !an_id(id) { return bad(&format!("\"{id}\" isn't an id")); } if !ids.insert(id.into()) { return bad(&format!("{id} appears twice")); } if !TYPES.contains(&kind) { return bad(&format!("there's no type \"{kind}\"")); }
            if kana.is_empty() || !kana.chars().all(|c| matches!(c, 'ぁ'..='ゖ' | 'ー')) { return bad("the reading has to be in hiragana"); }
            let at: Vec<f64> = f[6].split(',').map(number).collect(); let inside = |n: Option<&f64>, a: f64, b: f64| n.is_some_and(|&n| n > a && n < b); if !inside(at.first(), 122.0, 154.0) || !inside(at.get(1), 20.0, 46.0) { return bad("that isn't in Japan"); }
            let prefs: Vec<f64> = if f[5] == "all" { vec![] } else { f[5].split(',').map(number).collect() }; if prefs.iter().any(|n| n.fract() != 0.0 || !(1.0..=47.0).contains(n)) { return bad("a prefecture is a number from 1 to 47"); }
            let list = |l: &[f64]| Json::List(l.iter().map(|&n| Json::Num(n)).collect());
            let mut p = Map::default().with("id", format!("pl:{id}")).with("kind", "place").with("level", "GEO").with("type", kind).with("word", f[2]).with("kana", kana).with("en", f[4]).with("in", list(&prefs)).with("at", list(&at[..2])).with("clues", Json::List(vec![]));
            for x in f.get(7).unwrap_or(&"").split(' ').filter(|x| !x.is_empty()) {
                let mut kv = x.split('='); let (k, v) = (kv.next().unwrap_or(""), kv.next().filter(|v| !v.is_empty()));
                match v { Some(v) => p.set(k.to_string(), if k == "capital" { format!("pl:{v}") } else { v.into() }), None if FLAGS.contains(&k) => p.set(k.to_string(), Json::Bool(true)), None => return bad(&format!("\"{x}\" means nothing here")) }
            }
            places.push(p); continue;
        }
        let Some(p) = places.last_mut() else { return bad("start with a place, \"@ …\"") };
        if let Some(rest) = l.strip_prefix("- ") {
            let c = cut(rest); if c.len() != 4 || c.iter().any(|x| x.is_empty()) { return bad("a clue should read \"- easy Japanese | Japanese | English | source\""); }
            for ja in &c[..2] { if let Some((t, _)) = segments(ja).into_iter().find(|(t, r)| r.is_none_or(str::is_empty) && has_kanji(t)) { return bad(&format!("\"{}\" has a kanji with no reading", trim(t))); } }
            p.list("clues").push(Json::List(c[..3].iter().map(|&s| s.into()).collect()));
        } else if let Some(note) = l.strip_prefix("~ ") { if p.on("note") { let w = p.say("word"); return bad(&format!("{w} has two notes")); } p.set("note", trim(note)); } else { return bad("a line should start with \"@ \", \"- \" or \"~ \""); }
    }
    for p in &places { if p.text("capital").is_some_and(|c| !ids.contains(&c[3..])) { return Err(format!("places.txt: {} has a capital that isn't there", p.say("word"))); } }
    Ok(places)
}
/// A copy of the course from before the geography games has neither file, and that's fine.
pub fn load(d: &Folder) -> Res<Vec<Map>> {
    let there = |f: &str| d.dir.join(f).exists(); if !there("places.txt") { return Ok(vec![]); } let mut places = parse(&d.read("places.txt")?)?; if !there("places-pitch.txt") { return Ok(places); }
    let text = d.read("places-pitch.txt")?; let mut pitch = Bag::default(); for l in text.split('\n').filter(|l| !l.is_empty() && !l.starts_with('#')) { let f: Vec<_> = l.split('|').collect(); let Some(a) = f.get(2) else { return Err("places-pitch.txt: a line should read \"name|reading|accent|source\"".into()) }; pitch.set(f[0], number(a.split(',').next().unwrap_or(""))); }
    for p in &mut places { if let Some(&a) = pitch.get(&p.say("word")) { p.set("accent", a); } } Ok(places)
}
