//! Progress: answers, settings, writing and points. Each of these follows a route in server/index.js.
use crate::{DAY, Fail, Server, User, course::{LEVELS, Seen}, db, fsrs::{self, Card}, now, text};
use rusqlite::{Connection, params, types::Value as Cell};
use serde_json::{Map, Value, json};

/// A number as JavaScript has it. Whole ones are stored as whole numbers.
fn cell(n: f64) -> Cell { if n.fract() == 0.0 && n.abs() < 9e15 { Cell::Integer(n as i64) } else { Cell::Real(n) } }

const SETTINGS: [(&str, char); 17] = [("furigana", 's'), ("course", 'n'), ("courseAsked", 'n'), ("follow", 's'), ("typing", 's'), ("speaking", 's'), ("theme", 's'), ("romaji", 'b'), ("goal", 'n'), ("retention", 'n'), ("vox", 'n'), ("level", 's'), ("line", 's'), ("voice", 's'), ("rate", 'n'), ("kanjiKana", 'b'), ("tour", 'b')];

/// Midnight UTC on a day written as 2027-01-31, or None if there's no such day.
fn midnight(day: &str) -> Option<i64> {
    let b = day.as_bytes(); if b.len() != 10 || b[4] != b'-' || b[7] != b'-' || !b.iter().enumerate().all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit()) { return None; }
    let (y, m, d): (i64, i64, i64) = (day[..4].parse().ok()?, day[5..7].parse().ok()?, day[8..].parse().ok()?); let leap = y % 4 == 0 && (y % 100 != 0 || y % 400 == 0);
    if !(1..=12).contains(&m) || d < 1 || d > [31, if leap { 29 } else { 28 }, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m as usize - 1] { return None; }
    let (y, m) = if m <= 2 { (y - 1, m + 9) } else { (y, m - 3) }; Some((365 * y + y / 4 - y / 100 + y / 400 + (153 * m + 2) / 5 + d - 1 - 719468) * DAY)
}
/// The day, if it's today somewhere on Earth.
fn good_day(body: &Value) -> Option<(String, i64)> { let d = text(body, "day"); let at = midnight(&d)?; (((at + DAY / 2 - now()).abs() as f64) < 1.6 * DAY as f64).then_some((d, at)) }

impl Server {
    /// Does everything or nothing.
    fn tx<T>(&self, db: &Connection, f: impl FnOnce() -> Result<T, Fail>) -> Result<T, Fail> { db.execute_batch("BEGIN IMMEDIATE")?; let r = f(); db.execute_batch(if r.is_ok() { "COMMIT" } else { "ROLLBACK" })?; r }

    /// Points come from work done, right or wrong, so they are worked out from history and can never be lost.
    fn wallet(&self, db: &Connection, u: i64) -> Result<Value, Fail> {
        let e = &self.content.rules.earn; let n = |t: &str| db::count(db, &format!("SELECT count(*) FROM {t} WHERE user=?"), [u]);
        let mut points = n("reviews")? * e.answer + n("journeys")? * e.journey + n("exams")? * e.exam; let (mut owned, mut goals, mut taps) = (vec![], vec![], vec![]);
        for r in db::all(db, "SELECT key, amount FROM wallet WHERE user=? ORDER BY key", [u])? {
            points += r["amount"].as_i64().unwrap_or(0); let Some((kind, rest)) = r["key"].as_str().and_then(|k| k.split_once(':')) else { continue };
            match kind { "buy" | "gift" => owned.push(rest.split(':').next().unwrap_or("").to_string()), "goal" => goals.push(rest.to_string()), "tap" => taps.push(rest.to_string()), _ => {} }
        }
        Ok(json!({ "points": points, "owned": owned, "goals": goals, "taps": taps }))
    }
    fn credit(&self, db: &Connection, u: i64, key: &str, amount: i64) -> rusqlite::Result<usize> { db.execute("INSERT OR IGNORE INTO wallet VALUES(?,?,?,?)", params![u, key, amount, now()]) }
    /// Studying counts as tapping in. A streak counts days studied, and a gap only pauses it.
    fn studied(&self, db: &Connection, u: i64, day: &str) -> Result<(), Fail> {
        self.credit(db, u, &format!("tap:{day}"), self.content.rules.earn.tap)?; let days = db::count(db, "SELECT count(*) FROM wallet WHERE user=? AND key LIKE 'tap:%'", [u])?;
        for m in self.content.rules.milestones.iter().filter(|m| days >= m.days) { self.credit(db, u, &format!("streak:{}", m.days), m.points)?; if let Some(g) = &m.gift { self.credit(db, u, &format!("gift:{g}"), 0)?; } } Ok(())
    }
    fn progress(&self, db: &Connection, u: i64, at: i64) -> Result<Value, Fail> {
        let mut q = db.prepare_cached("SELECT item, skill, s, last, rating FROM cards WHERE user=?")?;
        let cards = q.query_map([u], |r| Ok(Seen { item: r.get(0)?, produce: r.get::<_, String>(1)? != "recognise", s: r.get(2)?, last: r.get(3)?, rating: r.get(4)? }))?.collect::<Result<Vec<_>, _>>()?; Ok(self.content.progress(&cards, at as f64))
    }

    pub(crate) fn state(&self, user: &User) -> Result<Value, Fail> {
        let (db, t, u) = (self.db(), now(), user.id); let list = |sql: &str| db::all(&db, sql, [u]);
        // Turns rows into an object, each under its own id.
        let keyed = |rows: Vec<Map<String, Value>>, k: &str| -> Map<String, Value> { rows.into_iter().map(|mut r| (r.shift_remove(k).and_then(|v| v.as_str().map(String::from)).unwrap_or_default(), r.into())).collect() };
        let mut scenes = json!({}); for r in list("SELECT id, ending, times FROM scenes WHERE user=?")? { let (id, end) = (r["id"].as_str().unwrap_or(""), r["ending"].as_str().unwrap_or("")); if scenes[id].is_null() { scenes[id] = json!({}); } scenes[id][end] = r["times"].clone(); }
        let exams: Vec<_> = list("SELECT id, level, ts, seconds, result FROM exams WHERE user=? ORDER BY ts DESC LIMIT 50")?.into_iter().map(|e| {
            let r: Value = e["result"].as_str().and_then(|s| serde_json::from_str(s).ok()).unwrap_or_default(); let missed: Vec<_> = r["detail"].as_array().into_iter().flatten().filter(|d| d["ok"] != true).map(|d| d["id"].clone()).collect();
            json!({ "id": e["id"], "level": e["level"], "ts": e["ts"], "seconds": e["seconds"], "right": r["right"], "count": r["count"], "estimate": r["estimate"], "missed": missed })
        }).collect();
        // Real recall: first answers given at least a day after the previous one.
        let recall = db.query_row("SELECT count(*), ifnull(sum(rating>1), 0) FROM reviews WHERE user=? AND ts>? AND gap>=1", params![u, t - 30 * DAY], |r| Ok(json!({ "n": r.get::<_, i64>(0)?, "ok": r.get::<_, i64>(1)? })))?;
        let mut q = db.prepare_cached("SELECT ts, gap IS NULL AND skill='recognise', rating FROM reviews WHERE user=? AND ts>? ORDER BY ts")?; let reviews = q.query_map(params![u, t - 120 * DAY], |r| Ok(json!([r.get::<_, f64>(0)?, r.get::<_, i64>(1)?, r.get::<_, i64>(2)?])))?.collect::<Result<Vec<_>, _>>()?;
        debug_assert_eq!(LEVELS.len(), self.content.rules.exam_info.as_object().map_or(0, |o| o.len()));
        Ok(json!({
            "now": t, "user": { "name": user.name, "owner": db::count(&db, "SELECT min(id) FROM users", [])? == u, "desktop": self.conf.desktop }, "settings": user.settings,
            "cards": list("SELECT item, skill, s, d, last, due, reps, lapses, rating FROM cards WHERE user=?")?, "progress": self.progress(&db, u, t)?, "wallet": self.wallet(&db, u)?, "recall": recall, "reviews": reviews,
            "journeys": keyed(list("SELECT id, best, total, times FROM journeys WHERE user=?")?, "id"), "scenes": scenes, "courseError": null,
            "writing": keyed(list("SELECT item, stage, clean, tries, ts FROM writing WHERE user=?")?, "item"), "exams": exams, "examInfo": self.content.rules.exam_info,
        }))
    }

    pub(crate) fn settings(&self, user: &User, body: &Value) -> Result<Value, Fail> {
        let mut cur = user.settings.clone(); let fits = |k: &str, v: &Value| SETTINGS.iter().any(|(n, t)| *n == k && match t { 's' => v.as_str().is_some_and(|s| s.encode_utf16().count() < 200), 'n' => v.is_number(), _ => v.is_boolean() });
        for (k, v) in body.as_object().into_iter().flatten() { if fits(k, v) { cur.insert(k.clone(), v.clone()); } }
        let cur = Value::from(cur); self.db().execute("UPDATE users SET settings=? WHERE id=?", params![cur.to_string(), user.id])?; Ok(cur)
    }

    pub(crate) fn reviews(&self, user: &User, body: &Value) -> Result<Value, Fail> {
        let mut list: Vec<&Value> = body["reviews"].as_array().filter(|l| l.len() <= 2000).ok_or_else(|| Fail::new(400, "Expected a list of reviews."))?.iter().collect();
        let ts = |r: &Value| r["ts"].as_f64(); list.sort_by(|a, b| ts(a).partial_cmp(&ts(b)).unwrap_or(std::cmp::Ordering::Equal));
        let want = user.settings.get("retention").and_then(Value::as_f64).filter(|r| *r != 0.0).unwrap_or(0.9).clamp(0.75, 0.97); let (at, u, db) = (now(), user.id, self.db()); let mut out: Map<String, Value> = Map::new();
        self.tx(&db, || {
            for r in list {
                let (Some(id), Some(item), Some(skill), Some(rating)) = (r["id"].as_str(), r["item"].as_str(), r["skill"].as_str(), r["rating"].as_f64()) else { continue };
                let item = self.content.rules.moves.get(item).map_or(item, |s| s); // answered offline before a rename
                if !self.content.ids.contains(item) || !matches!(skill, "recognise" | "produce") || ![1.0, 2.0, 3.0, 4.0].contains(&rating) || id.encode_utf16().count() > 64 { continue; }
                if db::count(&db, "SELECT count(*) FROM reviews WHERE user=? AND id=?", params![u, id])? > 0 { continue; } // already saved: an offline answer sent again
                let card = db.prepare_cached("SELECT s, d, last, due, reps, lapses, rating FROM cards WHERE user=? AND item=? AND skill=?")?.query_map(params![u, item, skill], |r| Ok(Card { s: r.get(0)?, d: r.get(1)?, last: r.get(2)?, due: r.get(3)?, reps: r.get(4)?, lapses: r.get(5)?, rating: r.get(6)? }))?.next().transpose()?;
                let t = ts(r).unwrap_or(at as f64).min(at as f64).max(card.map_or(f64::MIN, |c| c.last)); let n = fsrs::review(card, rating as i64, t, want);
                let source: String = text(r, "source").chars().take(20).collect();
                db.execute("INSERT INTO reviews VALUES(?,?,?,?,?,?,?,?)", params![id, u, item, skill, n.rating, cell(t), card.map(|c| (t - c.last) / DAY as f64), source])?;
                db.execute("INSERT INTO cards VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET s=excluded.s,d=excluded.d,last=excluded.last,due=excluded.due,reps=excluded.reps,lapses=excluded.lapses,rating=excluded.rating", params![u, item, skill, n.s, n.d, cell(n.last), cell(n.due), n.reps, n.lapses, n.rating])?;
                out.insert(format!("{item}{skill}"), json!({ "item": item, "skill": skill, "s": n.s, "d": n.d, "last": n.last, "due": n.due, "reps": n.reps, "lapses": n.lapses, "rating": n.rating }));
            } Ok(())
        })?;
        // Studying counts as tapping in, and meeting the daily goal pays a bonus.
        if let (Some((day, start)), Some(zone), false) = (good_day(body), body["zone"].as_f64().filter(|z| z.abs() <= 900.0), out.is_empty()) {
            let from = start as f64 + zone * 60000.0; let rules = &self.content.rules;
            self.tx(&db, || { self.studied(&db, u, &day)?; if db::count(&db, "SELECT count(*) FROM reviews WHERE user=? AND ts>=? AND ts<?", params![u, from, from + DAY as f64])? >= rules.goal { self.credit(&db, u, &format!("goal:{day}"), rules.goal_points)?; } Ok(()) })?;
        }
        Ok(json!({ "cards": out.into_iter().map(|(_, v)| v).collect::<Vec<_>>(), "wallet": self.wallet(&db, u)?, "progress": self.progress(&db, u, at)? }))
    }

    pub(crate) fn tap(&self, user: &User, body: &Value) -> Result<Value, Fail> {
        let (day, _) = good_day(body).ok_or_else(|| Fail::new(400, "That is not today."))?; let db = self.db(); self.tx(&db, || self.studied(&db, user.id, &day))?; self.wallet(&db, user.id)
    }

    /// Each row is the learner's current state for one character, so the newest one wins.
    pub(crate) fn writing(&self, user: &User, body: &Value) -> Result<Value, Fail> {
        let (db, at, none) = (self.db(), now() as f64, vec![]); let rows = body["rows"].as_array().unwrap_or(&none); let whole = |v: &Value, max: f64| v.as_f64().filter(|n| n.fract() == 0.0 && (0.0..=max).contains(n));
        self.tx(&db, || {
            for r in rows.iter().take(5000) {
                let (Some(item), Some(stage), Some(clean), Some(tries), Some(ts)) = (r["item"].as_str(), whole(&r["stage"], 3.0), whole(&r["clean"], 99.0), whole(&r["tries"], 1e6), r["ts"].as_f64()) else { continue };
                if !self.content.writable.contains(item) { continue; }
                db.execute("INSERT INTO writing VALUES(?,?,?,?,?,?) ON CONFLICT DO UPDATE SET stage=excluded.stage, clean=excluded.clean, tries=excluded.tries, ts=excluded.ts WHERE excluded.ts>=writing.ts", params![user.id, item, stage as i64, clean as i64, tries as i64, at.min(fsrs::round(ts)) as i64])?;
            }
            if !rows.is_empty() && let Some((day, _)) = good_day(body) { self.studied(&db, user.id, &day)?; } Ok(())
        })?;
        Ok(json!({ "wallet": self.wallet(&db, user.id)? }))
    }
}

#[cfg(test)]
mod tests {
    use super::midnight;
    #[test] fn days() { assert_eq!(midnight("1970-01-01"), Some(0)); assert_eq!(midnight("2027-01-01"), Some(1_798_761_600_000)); assert_eq!(midnight("2024-02-29"), Some(1_709_164_800_000)); for bad in ["2027-02-29", "2027-13-01", "2027-1-01", "", "２０２７-01"] { assert_eq!(midnight(bad), None); } }
}
