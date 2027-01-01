//! The course, as made by tools/course.mjs, and the progress sums from server/progress.js.
use crate::fsrs::{DAY, recall};
use flate2::read::GzDecoder;
use serde::{Deserialize, de::IgnoredAny};
use serde_json::{Map, Value, json};
use std::{collections::{HashMap, HashSet}, fs::{self, File}, io::Read, path::Path};

pub const LEVELS: [&str; 5] = ["N5", "N4", "N3", "N2", "N1"];
#[derive(Deserialize)] pub struct Item { pub id: String, pub kind: String, #[serde(default)] pub level: String, #[serde(default)] pub script: String, #[serde(default)] pub char: String }
#[derive(Deserialize)] struct Course { items: Vec<Item>, reference: HashMap<String, HashMap<String, f64>>, complete: HashMap<String, HashMap<String, Value>>, course: Release, journeys: Vec<Story>, #[serde(default)] stations: Vec<IgnoredAny> }
#[derive(Deserialize)] struct Story { id: String }
/// Something in the shop. `days` ones are earned, not bought.
#[derive(Deserialize)] pub struct Thing { pub id: String, #[serde(rename = "type")] pub kind: String, pub price: Option<i64>, pub days: Option<i64> }
#[derive(Deserialize)] struct Release { version: i64, #[serde(default)] versions: Vec<Value> }
#[derive(Deserialize)] pub struct Milestone { pub days: i64, pub points: i64, pub gift: Option<String> }
#[derive(Deserialize)] pub struct Earn { pub answer: i64, pub tap: i64, pub journey: i64, pub exam: i64, pub ending: i64 }
#[derive(Deserialize)] pub struct Part { pub name: String, pub bytes: u64, pub sha256: String }
#[derive(Deserialize)] pub struct Listening { pub version: String, pub files: Vec<Part> }
#[derive(Deserialize)] pub struct VoiceFile { pub file: String }
#[derive(Deserialize)] #[serde(rename_all = "camelCase")]
pub struct Rules { pub version: String, pub etag: String, pub moves: HashMap<String, String>, pub exam_info: Value, pub earn: Earn, pub milestones: Vec<Milestone>, pub goal: i64, pub goal_points: i64, pub cast: Vec<String>, pub credits: String, pub listening: Listening, pub voice: VoiceFile, pub shop: Vec<Thing>, /** With their answers, so they never leave the server whole. */ pub exams: HashMap<String, Vec<Value>>, /** The endings each scene can have. */ pub endings: HashMap<String, Vec<String>> }

pub struct Content { pub gz: Vec<u8>, pub items: Vec<Item>, pub ids: HashSet<String>, pub writable: HashSet<String>, pub journeys: HashSet<String>, pub version: i64, /** For the owner: the newest release, and how much is in it. */ pub about: Value, pub rules: Rules, reference: HashMap<String, HashMap<String, f64>>, complete: HashMap<String, HashMap<String, Value>>, groups: HashMap<String, Vec<usize>>, strokes: Option<Value> }

/// One remembered answer: how strong it is, when it was last seen, and how it went.
pub struct Seen { pub item: String, pub produce: bool, pub s: f64, pub last: f64, pub rating: i64 }

impl Content {
    pub fn load(dir: &Path, strokes: &Path) -> Result<Content, Box<dyn std::error::Error + Send + Sync>> {
        let gz = fs::read(dir.join("course.json.gz"))?; let mut raw = Vec::new(); GzDecoder::new(&gz[..]).read_to_end(&mut raw)?;
        let c: Course = serde_json::from_slice(&raw)?; let rules = serde_json::from_reader(File::open(dir.join("rules.json"))?)?;
        let mut groups: HashMap<String, Vec<usize>> = HashMap::new();
        for (n, i) in c.items.iter().enumerate() { groups.entry(if i.kind == "kana" { i.script.clone() } else { format!("{}/{}", i.level, i.kind) }).or_default().push(n); }
        let strokes = fs::read(strokes).ok().and_then(|b| serde_json::from_slice(&b).ok());
        let mut about = c.course.versions.last().cloned().unwrap_or_else(|| json!({})); for (k, v) in [("error", Value::Null), ("items", c.items.len().into()), ("stops", c.stations.len().into()), ("stories", c.journeys.len().into())] { about[k] = v; }
        Ok(Content { gz, about, writable: c.items.iter().filter(|i| matches!(i.kind.as_str(), "kana" | "kanji")).map(|i| i.id.clone()).collect(), ids: c.items.iter().map(|i| i.id.clone()).collect(), journeys: c.journeys.into_iter().map(|j| j.id).collect(), items: c.items, version: c.course.version, rules, reference: c.reference, complete: c.complete, groups, strokes })
    }
    /// The strokes for one set of characters, or None if the stroke data isn't here.
    pub fn strokes(&self, set: &str) -> Option<Value> {
        let all = self.strokes.as_ref()?; let mut out = Map::new();
        for i in &self.items { let of = match i.kind.as_str() { "kana" => &i.script, "kanji" => &i.level, _ => continue }; if of == set && let Some(s) = all["strokes"].get(&i.char) { out.insert(i.char.clone(), s.clone()); } }
        Some(json!({ "credit": all["credit"], "strokes": out }))
    }
    /// learned: answered at least once. retained: the number expected to be remembered now.
    pub fn progress(&self, cards: &[Seen], now: f64) -> Value {
        let (mut rec, mut prod) = (HashMap::new(), HashMap::new()); for c in cards { if c.produce { &mut prod } else { &mut rec }.insert(c.item.as_str(), c); }
        let tally = |key: &str| {
            let list = self.groups.get(key).map_or(&[][..], |v| v); let (mut learned, mut retained, mut strong, mut produce) = (0, 0.0, 0, 0.0);
            for &n in list {
                let id = self.items[n].id.as_str(); let Some(c) = rec.get(id) else { continue }; learned += 1;
                if c.rating > 1 { retained += recall(c.s, (now - c.last) / DAY); if c.s >= 21.0 { strong += 1; } }
                if let Some(p) = prod.get(id) && p.rating > 1 { produce += recall(p.s, (now - p.last) / DAY); }
            }
            (learned, retained, strong, produce, list.len())
        };
        let show = |t: (i32, f64, i32, f64, usize), total: f64| json!({ "learned": t.0, "retained": t.1, "strong": t.2, "produce": t.3, "bundled": t.4, "total": total });
        let (mut levels, mut other) = (Map::new(), Map::new());
        for l in LEVELS {
            let (mut parts, mut learned, mut retained) = (Map::new(), 0.0, 0.0);
            for (kind, weight) in [("vocab", 0.4), ("kanji", 0.25), ("grammar", 0.35)] {
                let t = tally(&format!("{l}/{kind}")); let whole = self.complete.get(l).and_then(|c| c.get(kind)).is_some_and(|v| v.as_bool() != Some(false) && !v.is_null());
                let total = if whole { t.4 as f64 } else { (t.4 as f64).max(self.reference[kind][l]) };
                learned += weight * f64::from(t.0) / total; retained += weight * t.1 / total; parts.insert(kind.into(), show(t, total));
            }
            parts.insert("learned".into(), json!(learned)); parts.insert("retained".into(), json!(retained)); levels.insert(l.into(), parts.into());
        }
        for (k, key) in [("hiragana", "hiragana"), ("katakana", "katakana"), ("ekimae", "EK/phrase"), ("tokyo", "TK/phrase")] { let t = tally(key); other.insert(k.into(), show(t, t.4 as f64)); }
        json!({ "levels": levels, "other": other })
    }
}
