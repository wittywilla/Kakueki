//! Problem reports on a server: taking them in, putting the same ones together, answering, and passing them on.
//! Follows server/reports.js. What a report may hold is in reporting.rs, and server/REPORTING.md describes every route.
use crate::{Fail, Response, Server, User, admin::{number, truthy}, db, log::{self, cut, scrub}, now, reporting::{REPO, Report, Words, hide, is_tech, js}};
use rusqlite::{Connection, params};
use serde_json::{Map, Value, json};
use std::{collections::{HashMap, HashSet}, fs, sync::{Arc, Mutex, OnceLock}, time::Duration};
use url::Url;

const DAY: i64 = 86_400_000;
const IN_A_DAY: i64 = 30;
const MOST: i64 = 20_000;
const ALL: &str = "SELECT r.*, u.name FROM reports r LEFT JOIN users u ON u.id=r.user";
type Row = Map<String, Value>;
#[derive(Default)] pub(crate) struct Reports { words: OnceLock<Option<Words>>, relay: OnceLock<Option<Url>>, /** Groups on their way to the relay. */ busy: Mutex<HashSet<String>> }

fn read(v: &Value) -> Value { v.as_str().and_then(|t| serde_json::from_str(t).ok()).unwrap_or(Value::Null) }
/// A row as a report again. Older ones only had a kind, some words and a log.
fn whole(r: &Row) -> Report { Report::from(&json!({ "id": r["uid"], "kind": r["kind"], "detail": r["detail"], "text": r["text"], "quotes": read(&r["quotes"]), "place": read(&r["place"]), "tech": read(&r["tech"]), "made": r["ts"] })).expect("an object") }
fn group_of(r: &Row) -> String { r["grp"].as_str().filter(|g| !g.is_empty()).map_or_else(|| format!("one|{}", r["id"]), String::from) }
fn same(db: &Connection, r: Row) -> Result<Vec<Row>, Fail> { Ok(match r["grp"].as_str().filter(|g| !g.is_empty()) { Some(g) => db::all(db, &format!("{ALL} WHERE r.grp=? ORDER BY r.ts DESC"), [g])?, None => vec![r] }) }
fn find(db: &Connection, id: &Value) -> Result<Row, Fail> { db::one(db, &format!("{ALL} WHERE r.id=?"), [number(id)])?.ok_or_else(|| Fail::new(404, "That report is gone.")) }
/// Someone may have written their own name. It's taken out, unless the owner puts it back.
fn apart(r: &Row) -> String { hide(&js(&r["text"]), r["name"].as_str().unwrap_or("")) }
fn hidden(m: &Map<String, Value>, name: &str) -> String { fn one(v: &Value, name: &str) -> Value { match v { Value::String(s) => hide(s, name).into(), Value::Array(l) => l.iter().map(|v| one(v, name)).collect(), v => v.clone() } } Value::Object(m.iter().map(|(k, v)| (k.clone(), one(v, name))).collect()).to_string() }
/// Parental controls aren't in this server yet, but a database that Node has used can have them, and a child's report never goes further than the owner.
fn has_controls(db: &Connection, user: i64) -> Result<bool, Fail> { Ok(db::count(db, "SELECT count(*) FROM sqlite_master WHERE type='table' AND name='controls'", [])? > 0 && db::count(db, "SELECT count(*) FROM controls WHERE user=?", [user])? > 0) }

impl Server {
    fn words(&self) -> Result<&Words, Fail> {
        self.admin.reports.words.get_or_init(|| { let f = self.conf.client.join("kind-words.json"); fs::read(&f).map_err(Into::into).and_then(|b| Words::read(&serde_json::from_slice(&b)?)).map_err(|e| log::error(format!("The word list for reports can't be read: {e}"))).ok() })
            .as_ref().ok_or_else(|| Fail::new(500, "Something went wrong on the server. Its log will have the details."))
    }
    /// The one place for its address is client/relay.js. Debug builds take another for the tests.
    fn relay(&self) -> Option<&Url> {
        self.admin.reports.relay.get_or_init(|| {
            let set = if cfg!(debug_assertions) { std::env::var("KAKUEKI_RELAY").ok() } else { None }; let u = set.or_else(|| { let t = fs::read_to_string(self.conf.client.join("relay.js")).ok()?; t.lines().find_map(|l| Some(l.strip_prefix("export const RELAY = '")?.split_once('\'')?.0.to_string())) })?;
            Url::parse(&u).ok().filter(|u| u.scheme() == "https" || (u.scheme() == "http" && matches!(u.host_str(), Some("127.0.0.1" | "localhost"))))
        }).as_ref()
    }
    /// The page may only reach the relay, and only if there's one.
    pub(crate) fn beyond(&self) -> String { self.relay().map_or(String::new(), |u| format!("; connect-src 'self' {}", u.origin().ascii_serialization())) }
    fn passes_on(&self) -> bool { self.relay().is_some() && self.choices()["passOn"] == true }

    pub(crate) fn add_report(&self, u: &User, b: &Value) -> Result<Response, Fail> {
        let r = Report::from(b).ok_or_else(|| Fail::new(400, "That report couldn't be read."))?; let old = b.get("v").is_none(); // from before reports said where they're about
        if old && r.text.encode_utf16().count() < 5 { return Err(Fail::new(400, "Tell us a little about what happened.")); }
        if r.needs_words() { return Err(Fail::new(400, "Write a few words first, so there's something to go on.")); }
        let (words, on) = (self.words()?, self.passes_on()); let db = self.db(); let ok = |id: &Value| Ok(Response::json(200, &json!({ "ok": true, "id": id })));
        if let Some(again) = db::one(&db, "SELECT id FROM reports WHERE user=? AND uid=?", params![u.id, r.id])? { return ok(&again["id"]); } // it arrived before, and the answer got lost
        if truthy(&b["picture"]) && r.picture.is_none() { return Err(Fail::new(413, "That picture is too big, or isn't a JPEG or PNG.")); }
        let bad: Vec<_> = words.check(&r.text, &r.quotes, r.at("screen")).into_iter().map(|f| json!({ "why": f.why, "text": r.text[f.from..f.to] })).collect();
        if !bad.is_empty() { return Ok(Response::json(422, &json!({ "error": "Something in it is against the rules. Change it, then send it again.", "found": bad }))); }
        if db::count(&db, "SELECT count(*) FROM reports WHERE user=? AND ts>?", [u.id, now() - DAY])? >= IN_A_DAY { return Err(Fail::new(429, "That's a lot of reports for one day. Try again tomorrow.")); }
        if db::count(&db, "SELECT count(*) FROM reports", [])? >= MOST { return Err(Fail::new(507, "This server has no room for more reports. Its owner can clear some.")); }
        let pass = !old && !r.owner_only && on && is_tech(r.kind) && !has_controls(&db, u.id)?; let logs = old.then(|| scrub(&cut(&if truthy(&b["logs"]) { js(&b["logs"]) } else { String::new() }, 8000)));
        db.execute("INSERT INTO reports(user,ts,kind,text,logs,status,uid,detail,place,tech,quotes,picture,grp,pass) VALUES(?,?,?,?,?,'open',?,?,?,?,?,?,?,?)", params![u.id, now(), r.kind, r.text, logs, r.id, r.detail, hidden(&r.place, &u.name), hidden(&r.tech, &u.name), json!(r.quotes).to_string(), r.picture, (!old).then(|| r.group()), pass.then_some(1)])?;
        let id = db.last_insert_rowid(); drop(db); if pass && let Some(t) = self.admin.passing.get() { let _ = t.send(id); } ok(&id.into())
    }
    /// What the person who sent them may know.
    pub(crate) fn my_reports(&self, u: &User) -> Result<Value, Fail> {
        let l: Vec<_> = db::all(&self.db(), "SELECT uid, status, seen, reply, issue FROM reports WHERE user=? AND uid IS NOT NULL ORDER BY ts DESC LIMIT 200", [u.id])?.into_iter().map(|r| json!({ "id": r["uid"], "status": r["status"], "read": truthy(&r["seen"]), "reply": r["reply"].as_str().unwrap_or(""), "issue": r["issue"] })).collect();
        Ok(json!({ "passOn": self.passes_on(), "reports": l }))
    }
    pub(crate) fn report(&self, id: &Value) -> Result<Row, Fail> { find(&self.db(), id) }

    /// One entry for each place and kind, with how many people said so. Newest first.
    pub(crate) fn report_groups(&self) -> Result<Value, Fail> {
        let (mut all, mut at): (Vec<Vec<Row>>, HashMap<String, usize>) = Default::default();
        for r in db::all(&self.db(), "SELECT r.id, r.user, r.ts, r.kind, r.text, r.logs, r.status, r.uid, r.detail, r.place, r.tech, r.quotes, r.picture IS NOT NULL picture, r.grp, r.reply, r.seen, r.issue, r.pass, u.name FROM reports r LEFT JOIN users u ON u.id=r.user ORDER BY r.ts DESC LIMIT 1000", [])? { let n = *at.entry(group_of(&r)).or_insert(all.len()); if n == all.len() { all.push(vec![]); } all[n].push(r); }
        let one = |r: &Row| { let w = whole(r); json!({ "id": r["id"], "ts": r["ts"], "name": r["name"], "text": r["text"], "logs": r["logs"], "tech": w.tech, "place": w.place, "picture": truthy(&r["picture"]), "reply": r["reply"], "seen": truthy(&r["seen"]), "status": r["status"], "detail": w.detail, "issue": r["issue"] }) };
        let groups: Vec<_> = all.iter().map(|l| {
            let (r, w, open) = (&l[0], whole(&l[0]), |r: &&Row| r["status"] == "open");
            json!({ "id": r["id"], "ts": r["ts"], "kind": w.kind, "title": r["place"].is_string().then(|| w.title()), "count": l.len(), "people": l.iter().map(|r| r["user"].to_string()).collect::<HashSet<_>>().len(), "fresh": l.iter().filter(open).filter(|r| !truthy(&r["seen"])).count(),
                "status": if l.iter().any(|r| open(&r)) { "open" } else { "done" }, "issue": l.iter().map(|r| &r["issue"]).find(|i| truthy(i)), "waiting": l.iter().any(|r| truthy(&r["pass"])), "reports": l.iter().take(50).map(one).collect::<Vec<_>>() })
        }).collect();
        Ok(json!({ "reports": groups, "relay": self.relay().is_some(), "passOn": self.choices()["passOn"] == true }))
    }
    /// GitHub's own page, filled in, for when there's no relay.
    pub(crate) fn report_page(&self, id: &Value, words: Option<&str>) -> Result<Value, Fail> {
        let w = self.words()?; let (mut r, count) = { let db = self.db(); let row = find(&db, id)?; let text = words.map_or_else(|| apart(&row), String::from); (Report { text, ..whole(&row) }, same(&db, row)?.len()) };
        let (url, full, paste) = r.link(w, count); let body = r.markdown(w, count, &[], ""); r.text = w.cover(&r.text); Ok(json!({ "url": url, "full": full, "paste": paste, "title": r.title(), "text": r.text, "body": body, "page": format!("{REPO}/issues/new"), "relay": self.relay().is_some() }))
    }
    pub(crate) fn change_report(&self, b: &Value) -> Result<(), Fail> {
        let db = self.db(); let r = find(&db, &b["id"])?; let all = if truthy(&b["all"]) { same(&db, r)? } else { vec![r] }; let t = now();
        self.tx(&db, || {
            for id in all.iter().map(|r| r["id"].as_i64()) {
                if truthy(&b["remove"]) { db.execute("DELETE FROM reports WHERE id=?", [id])?; }
                if truthy(&b["read"]) { db.execute("UPDATE reports SET seen=coalesce(seen,?) WHERE id=?", params![t, id])?; }
                if let Some(say) = b["reply"].as_str() { db.execute("UPDATE reports SET reply=?, seen=coalesce(seen,?) WHERE id=?", params![Some(cut(say.trim(), 1000)).filter(|s| !s.is_empty()), t, id])?; }
                if let Some(done) = b["done"].as_bool() { db.execute("UPDATE reports SET status=?, seen=coalesce(seen,?) WHERE id=?", params![if done { "done" } else { "open" }, t, id])?; }
            } Ok(())
        })
    }

    /// To the relay, which makes the GitHub issue. Never a name, never a picture. Rude words stay covered even when they're quotes.
    pub(crate) fn pass_on(&self, id: &Value, words: Option<&str>, all: bool) -> Result<Value, Fail> {
        let to = self.relay().ok_or_else(|| Fail::new(400, "There's no relay, so this opens GitHub instead."))?; let row = self.report(id)?; if truthy(&row["issue"]) { return Ok(json!({ "issue": row["issue"] })); }
        let key = group_of(&row); if !self.admin.reports.busy.lock().unwrap().insert(key.clone()) { return Err(Fail::new(409, "This is already on its way.")); } let out = self.hand_over(to, row, words, all); self.admin.reports.busy.lock().unwrap().remove(&key); out
    }
    fn hand_over(&self, to: &Url, row: Row, words: Option<&str>, all: bool) -> Result<Value, Fail> {
        let w = self.words()?; let mut r = whole(&row); r.text = w.cover(&words.map_or_else(|| apart(&row), String::from)); r.quotes.clear(); let (id, ts) = (row["id"].as_i64(), row["ts"].as_i64()); r.id.get_or_insert_with(|| format!("owner-{}-{:x}", row["id"], ts.unwrap_or(0)));
        let (status, says) = post(to, &r.json()).map_err(|e| { log::warn(format!("The relay for reports can't be reached: {e}")); Fail::new(502, "Kakueki's relay can't be reached right now. Try again later.") })?; let db = self.db();
        // The time too, because a restore may have put another report under this number meanwhile.
        if !(200..300).contains(&status) {
            if matches!(status, 400 | 422) { db.execute("UPDATE reports SET pass=NULL WHERE id=? AND ts=?", params![id, ts])?; }
            return Err(match status { 422 => Fail::new(502, "The relay found something that can't be public. Change the words, then try again."), 429 | 503 => Fail::new(503, "The relay is busy. Try again in a while."), _ => Fail::new(502, "The relay couldn't post it. Try again later.") });
        }
        let issue = says["issue"].as_str().filter(|u| is_issue(u)); for x in if all { same(&db, row)? } else { vec![row] } { db.execute("UPDATE reports SET issue=?, pass=NULL WHERE id=? AND ts=?", params![issue, x["id"].as_i64(), x["ts"].as_i64()])?; } Ok(json!({ "issue": issue }))
    }
    pub(crate) fn retry_reports(&self) {
        if !self.passes_on() { return; } let waiting = db::all(&self.db(), "SELECT id, user FROM reports WHERE pass=1 ORDER BY ts LIMIT 20", []).unwrap_or_default(); for r in waiting {
            let held = { let db = self.db(); let held = has_controls(&db, r["user"].as_i64().unwrap_or(0)).unwrap_or(true); if held { let _ = db.execute("UPDATE reports SET pass=NULL WHERE id=?", [r["id"].as_i64()]); } held }; // controls may have been turned on since
            if !held && self.pass_on(&r["id"], None, false).is_err() { return; } }
    }
}
/// The only address that's ever kept from what the relay says.
fn is_issue(u: &str) -> bool { u.strip_prefix("https://github.com/").is_some_and(|r| { let p: Vec<_> = r.split('/').collect(); let name = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_alphanumeric() || b"_.-".contains(&b)); matches!(p[..], [a, b, "issues", n] if name(a) && name(b) && !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit())) }) }
fn post(to: &Url, what: &Value) -> Result<(u16, Value), ureq::Error> {
    let tls = ureq::tls::TlsConfig::builder().unversioned_rustls_crypto_provider(Arc::new(rustls::crypto::aws_lc_rs::default_provider())).build();
    let web = ureq::Agent::config_builder().http_status_as_error(false).proxy(None).max_redirects(0).max_idle_connections(0).timeout_global(Some(Duration::from_secs(20))).user_agent("Kakueki-server").tls_config(tls).build().new_agent();
    let mut a = web.post(to.as_str()).content_type("application/json").send(what.to_string())?; let t = a.body_mut().with_config().limit(100_000).read_to_string().unwrap_or_default(); Ok((a.status().as_u16(), serde_json::from_str(&t).unwrap_or(Value::Null)))
}
#[cfg(test)]
mod tests {
    #[test] fn issues() { for (u, ok) in [("https://github.com/wittywilla/Kakueki/issues/12", true), ("https://github.com/a/b/issues/", false), ("https://github.com/a/b/issues/1/x", false), ("https://github.com.evil/a/b/issues/1", false), ("https://github.com/a/b/pull/1", false)] { assert_eq!(super::is_issue(u), ok, "{u}"); } }
}
