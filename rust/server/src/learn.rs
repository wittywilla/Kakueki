//! Stories, scenes, the shop, practice tests, "I already know this" and the export. Each of these follows a route in server/index.js.
use crate::{DAY, Fail, Server, User, accounts::random, course::Content, db, now, study::cell, text};
use rusqlite::{Connection, params};
use serde_json::{Map, Value, json};

/// A number the way JavaScript's `| 0` has it, for the sizes that matter here.
fn int(v: &Value) -> i64 { v.as_f64().filter(|n| n.abs() < 2_147_483_648.0).map_or(0, |n| n as i64) }
fn round(n: f64) -> i64 { (n + 0.5).floor() as i64 }
/// Now, as 2027-01-31T09:30:00.000Z.
pub(crate) fn iso(ms: i64) -> String {
    let (day, t) = (ms.div_euclid(DAY), ms.rem_euclid(DAY)); let z = day + 719468; let (era, doe) = (z.div_euclid(146097), z.rem_euclid(146097)); let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365; let doy = doe - (365 * yoe + yoe / 4 - yoe / 100); let mp = (5 * doy + 2) / 153;
    let (d, m) = (doy - (153 * mp + 2) / 5 + 1, if mp < 10 { mp + 3 } else { mp - 9 }); format!("{:04}-{m:02}-{d:02}T{:02}:{:02}:{:02}.{:03}Z", yoe + era * 400 + i64::from(m <= 2), t / 3_600_000, t / 60_000 % 60, t / 1000 % 60, t % 1000)
}

/// Pass marks follow the published JLPT rules: an overall mark out of 180 plus a minimum in each scored section.
fn pass_mark(level: &str) -> (i64, bool) { match level { "N5" => (80, true), "N4" => (90, true), "N3" => (95, false), "N2" => (90, false), _ => (100, false) } }
pub fn grade(level: &str, questions: &[&Value], answers: &Value) -> Value {
    let (mut sections, mut detail, mut right): (Map<String, Value>, Vec<Value>, i64) = (Map::new(), vec![], 0);
    for q in questions {
        let given = q["id"].as_str().and_then(|id| answers[id].as_f64()).filter(|n| n.fract() == 0.0); let ok = given.is_some() && given == q["answer"].as_f64();
        let s = sections.entry(text(q, "section")).or_insert_with(|| json!({ "right": 0, "count": 0 })); s["count"] = (int(&s["count"]) + 1).into(); if ok { s["right"] = (int(&s["right"]) + 1).into(); right += 1; }
        let mut d = json!({ "id": q["id"], "given": given.map(|n| n as i64), "answer": q["answer"], "ok": ok }); if let Some(e) = q.get("explain") { d["explain"] = e.clone(); } detail.push(d);
    }
    // Real scores are scaled statistically; a straight percentage is only a rough stand-in.
    let n = |k: &str| sections.get(k).map(|s| (int(&s["right"]) as f64, int(&s["count"]) as f64)); let mut estimate = Value::Null;
    if let (Some(l), Some(r), Some(a), true) = (n("language"), n("reading"), n("listening"), questions.len() >= 20) {
        let (need, combined) = pass_mark(level); let part = |name: &str, (right, count): (f64, f64), max: i64, min: i64| (json!({ "name": name, "score": round(max as f64 * (right / count)), "max": max, "min": min }), round(max as f64 * (right / count)), min);
        let parts = if combined { let (right, count) = (l.0 + r.0, l.1 + r.1); let score = round(120.0 * right / count); vec![(json!({ "name": "Language and reading", "score": score, "max": 120, "min": 38 }), score, 38), part("Listening", a, 60, 19)] } else { vec![part("Language", l, 60, 19), part("Reading", r, 60, 19), part("Listening", a, 60, 19)] };
        let score: i64 = parts.iter().map(|p| p.1).sum(); estimate = json!({ "parts": parts.iter().map(|p| &p.0).collect::<Vec<_>>(), "score": score, "need": need, "pass": score >= need && parts.iter().all(|p| p.1 >= p.2) });
    }
    json!({ "sections": sections, "right": right, "count": detail.len(), "detail": detail, "estimate": estimate })
}

fn exam<'a>(c: &'a Content, level: &str) -> Result<&'a Vec<Value>, Fail> { c.rules.exams.get(level).ok_or_else(|| Fail::new(404, "No questions for that level yet.")) }

impl Server {
    pub(crate) fn scenes_of(&self, db: &Connection, u: i64) -> Result<Value, Fail> {
        let mut o = Map::new(); for r in db::all(db, "SELECT id, ending, times FROM scenes WHERE user=?", [u])? { o.entry(r["id"].as_str().unwrap_or("").to_string()).or_insert_with(|| json!({}))[r["ending"].as_str().unwrap_or("")] = r["times"].clone(); } Ok(o.into())
    }

    /// "I already know this": starts with a month-long memory that the first review will confirm or correct.
    pub(crate) fn known(&self, user: &User, body: &Value) -> Result<Value, Fail> {
        // Large batches are spread over more weeks, so placing someone at N3 doesn't bury them in reviews.
        let (none, c) = (vec![], self.content()); let (items, at, db) = (body["items"].as_array().unwrap_or(&none), now() as f64, self.db()); let of = body["of"].as_f64().filter(|n| *n != 0.0).unwrap_or(items.len() as f64); let days = (of / 20.0).clamp(17.0, 120.0); let mut n = 0;
        self.tx(&db, || {
            for id in items.iter().take(5000).filter_map(Value::as_str).filter(|i| c.ids.contains(*i)) {
                let luck = f64::from(u32::from_le_bytes(random())) / 4_294_967_296.0; let due = (at + (3.0 + luck * days) * DAY as f64).round();
                n += db.execute("INSERT OR IGNORE INTO cards VALUES(?,?,'recognise',20,5,?,?,1,0,3)", params![user.id, id, cell(at), cell(due)])?;
            } Ok(())
        })?;
        Ok(json!({ "added": n }))
    }

    pub(crate) fn journey(&self, user: &User, body: &Value) -> Result<Value, Fail> {
        let id = body["id"].as_str().filter(|i| self.content().journeys.contains(*i)).ok_or_else(|| Fail::new(404, "No such story."))?; let (best, total) = (int(&body["score"]).clamp(0, 99), int(&body["total"]).clamp(0, 99));
        // The best score is the best share of its own total, because a story can gain questions.
        self.db().execute("INSERT INTO journeys VALUES(?,?,?,?,1,?) ON CONFLICT DO UPDATE SET total=CASE WHEN excluded.best*max(journeys.total,1)>=journeys.best*max(excluded.total,1) THEN excluded.total ELSE journeys.total END, best=CASE WHEN excluded.best*max(journeys.total,1)>=journeys.best*max(excluded.total,1) THEN excluded.best ELSE journeys.best END, times=times+1, last=excluded.last", params![user.id, id, best, total, now()])?;
        Ok(json!({ "ok": true }))
    }

    pub(crate) fn scene(&self, user: &User, body: &Value) -> Result<Value, Fail> {
        let (id, end) = (text(body, "id"), text(body, "ending")); if !self.content().rules.endings.get(&id).is_some_and(|e| e.contains(&end)) { return Err(Fail::new(404, "No such ending.")); } let db = self.db();
        self.tx(&db, || {
            db.execute("INSERT INTO scenes VALUES(?,?,?,1,?) ON CONFLICT DO UPDATE SET times=times+1, last=excluded.last", params![user.id, id, end, now()])?;
            self.credit(&db, user.id, &format!("scene:{id}:{end}"), self.content().rules.earn.ending)?; if let Some((day, _)) = crate::study::good_day(body) { self.studied(&db, user.id, &day)?; } Ok(())
        })?;
        Ok(json!({ "scenes": self.scenes_of(&db, user.id)?, "wallet": self.wallet(&db, user.id)? }))
    }

    pub(crate) fn buy(&self, user: &User, body: &Value) -> Result<Value, Fail> {
        let (db, c) = (self.db(), self.content()); self.tx(&db, || {
            let want = text(body, "id"); let thing = c.rules.shop.iter().find(|t| t.id == want).ok_or_else(|| Fail::new(404, "That is not in the shop."))?; let w = self.wallet(&db, user.id)?; let owned = w["owned"].as_array().is_some_and(|o| o.iter().any(|i| *i == *thing.id));
            if let (Some(days), false) = (thing.days.filter(|d| *d > 0), owned) { return Err(Fail::new(400, format!("You'll get this after studying for {days} days."))); }
            if let (Some(price), false) = (thing.price.filter(|p| *p > 0), owned) {
                let points = int(&w["points"]); if points < price { return Err(Fail::new(400, format!("You need {} more points.", price - points))); }
                db.execute("INSERT INTO wallet VALUES(?,?,?,?)", params![user.id, format!("buy:{}", thing.id), -price, now()])?;
            }
            let mut set: Value = db::one(&db, "SELECT settings FROM users WHERE id=?", [user.id])?.and_then(|r| serde_json::from_str(r["settings"].as_str()?).ok()).unwrap_or_else(|| json!({})); set[&thing.kind] = thing.id.clone().into();
            db.execute("UPDATE users SET settings=? WHERE id=?", params![set.to_string(), user.id])?; Ok(json!({ "wallet": self.wallet(&db, user.id)?, "settings": set }))
        })
    }

    /// The questions without their answers.
    pub(crate) fn questions(&self, level: &str) -> Result<Value, Fail> {
        let c = self.content(); Ok(json!({ "questions": exam(&c, level)?.iter().map(|q| q.as_object().map(|o| o.iter().filter(|(k, _)| !matches!(k.as_str(), "answer" | "explain")).map(|(k, v)| (k.clone(), v.clone())).collect::<Map<_, _>>())).collect::<Vec<_>>() }))
    }
    pub(crate) fn mark(&self, user: &User, body: &Value) -> Result<Value, Fail> {
        let level = text(body, "level"); let (none, c) = (vec![], self.content()); let ids = body["ids"].as_array().unwrap_or(&none); let picked: Vec<_> = exam(&c, &level)?.iter().filter(|q| ids.contains(&q["id"])).collect();
        if picked.is_empty() { return Err(Fail::new(400, "No questions were submitted.")); } let result = grade(&level, &picked, &body["answers"]);
        let mut kept = result.clone(); for d in kept["detail"].as_array_mut().into_iter().flatten() { d.as_object_mut().map(|d| d.shift_remove("explain")); }
        self.db().execute("INSERT INTO exams(user,level,ts,seconds,result) VALUES(?,?,?,?,?)", params![user.id, level, now(), int(&body["seconds"]), kept.to_string()])?; Ok(result)
    }

    pub(crate) fn export(&self, user: &User) -> Result<Value, Fail> {
        let (db, u) = (self.db(), user.id); let list = |sql: &str| db::all(&db, sql, [u]);
        Ok(json!({ "exported": iso(now()), "settings": user.settings, "cards": list(crate::study::CARDS)?, "reviews": list("SELECT id,item,skill,rating,ts,gap,source FROM reviews WHERE user=?")?, "journeys": list("SELECT id,best,total,times,last FROM journeys WHERE user=?")?,
            "exams": list("SELECT level,ts,seconds,result FROM exams WHERE user=?")?, "scenes": self.scenes_of(&db, u)?, "writing": list("SELECT item,stage,clean,tries,ts FROM writing WHERE user=?")? }))
    }
}

#[cfg(test)]
mod tests { #[test] fn dates() { assert_eq!(super::iso(0), "1970-01-01T00:00:00.000Z"); assert_eq!(super::iso(1_709_164_800_123), "2024-02-29T00:00:00.123Z"); assert_eq!(super::iso(1_798_761_599_999), "2026-12-31T23:59:59.999Z"); } }
