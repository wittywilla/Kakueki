//! One person's account or progress, brought back from a backup. Nobody else's is touched, and nothing restarts. Follows server/bringback.js.
use crate::{Fail, Server, admin::{no_backup, number}, backups, db, log::{self, cut}};
use rusqlite::{Connection, OpenFlags, Statement, params, params_from_iter, types::Value as Cell};
use serde_json::{Value, json};
use std::path::Path;

/// Never taken from a backup: who's signed in, and reports, which are the owner's to keep or delete.
const SKIP: [&str; 3] = ["sessions", "reports", "erasures"];
/// For someone who's still here, what was agreed since stays as it is.
const STAY: [&str; 2] = ["controls", "joins"];

struct Column { name: String, kind: String, key: bool }
fn quoted(n: &str) -> String { format!("\"{}\"", n.replace('"', "\"\"")) }
fn columns(c: &Connection, t: &str) -> rusqlite::Result<Vec<Column>> { c.prepare("SELECT name, type, pk>0 FROM pragma_table_info(?)")?.query_map([t], |r| Ok(Column { name: r.get(0)?, kind: r.get(1)?, key: r.get(2)? }))?.collect() }
/// Every table with a "user" column belongs to people, so a table added later comes along by itself.
fn tables(c: &Connection) -> rusqlite::Result<Vec<String>> {
    let all: Vec<String> = c.prepare("SELECT name FROM sqlite_master WHERE type='table'")?.query_map([], |r| r.get(0))?.collect::<Result<_, _>>()?;
    let mut own = vec![]; for t in all { if !SKIP.contains(&t.as_str()) && columns(c, &t)?.iter().any(|c| c.name == "user") { own.push(t); } } Ok(own)
}
fn open(p: &Path) -> Result<Connection, Fail> {
    let c = Connection::open_with_flags(p, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX); c.and_then(|c| backups::sound(&c).map(|ok| ok.then_some(c))).ok().flatten().ok_or_else(|| Fail::new(400, "That backup is damaged, so nothing was changed."))
}
/// Their name here now, if they still have an account. An id can be used again after someone leaves, so the account must have been made at the same moment too.
fn here(db: &Connection, id: i64, created: i64) -> rusqlite::Result<Option<String>> { Ok(db::one(db, "SELECT name FROM users WHERE id=? AND created=?", [id, created])?.and_then(|u| u["name"].as_str().map(String::from))) }
/// The name, or the first of "name 2", "name 3" that nobody has. Sign-in reads 40 characters, so a long one is shortened to fit.
fn free(db: &Connection, name: &str) -> rusqlite::Result<String> {
    let mut n = name.to_string(); let mut i = 2; while db::count(db, "SELECT count(*) FROM users WHERE name=?", [&n])? > 0 { let tail = format!(" {i}"); n = format!("{}{tail}", cut(name, 40 - tail.len()).trim_end()); i += 1; } Ok(n)
}
/// Copies rows by the names of their columns, so a backup from an older version works. `swap` gives a column another value.
fn copy(db: &Connection, t: &str, rows: &mut Statement, which: i64, leave: &[String], swap: &[(&str, Cell)]) -> rusqlite::Result<i64> {
    let theirs: Vec<String> = rows.column_names().map(String::from).collect(); let keys: Vec<String> = columns(db, t)?.into_iter().map(|c| c.name).filter(|c| !leave.contains(c) && theirs.contains(c)).collect();
    let mut put = db.prepare(&format!("INSERT INTO {}({}) VALUES({})", quoted(t), keys.iter().map(|k| quoted(k)).collect::<Vec<_>>().join(","), vec!["?"; keys.len()].join(",")))?; let mut all = rows.query([which])?;
    while let Some(r) = all.next()? { let cells = keys.iter().map(|k| swap.iter().find(|s| s.0 == k).map_or_else(|| r.get(k.as_str()), |s| Ok(s.1.clone()))).collect::<rusqlite::Result<Vec<Cell>>>()?; put.execute(params_from_iter(cells))?; } Ok(db.last_insert_rowid())
}

impl Server {
    /// name: what they'd be called here. It only differs from "was" if they've changed it, or somebody else has taken it since.
    pub(crate) fn people_in(&self, name: &str) -> Result<Value, Fail> {
        let old = open(&backups::path(&self.conf.data, name).ok_or_else(no_backup)?)?; let rows = db::all(&old, "SELECT id, name, created, (SELECT max(ts) FROM reviews WHERE user=u.id) last FROM users u ORDER BY u.name COLLATE NOCASE", [])?; let db = self.db(); let mut people = vec![];
        for u in rows { let was = u["name"].as_str().unwrap_or(""); let now = here(&db, u["id"].as_i64().unwrap_or(0), u["created"].as_i64().unwrap_or(0))?; let still = now.is_some(); people.push(json!({ "id": u["id"], "was": was, "name": match now { Some(n) => n, None => free(&db, was)? }, "last": u["last"], "here": still })); } Ok(json!({ "people": people }))
    }
    pub(crate) fn bring_back(&self, name: &str, who: &Value) -> Result<Value, Fail> {
        let old = open(&backups::path(&self.conf.data, name).ok_or_else(no_backup)?)?; let id = number(who); let u = db::one(&old, "SELECT name, created, settings FROM users WHERE id=?", [id])?.ok_or_else(|| Fail::new(404, "They aren't in that backup."))?;
        let db = self.db(); let done = backups::make(&db, &self.conf.data, "before-return").and_then(|_| self.tx(&db, || {
            let now = here(&db, id, u["created"].as_i64().unwrap_or(0))?; let back = now.is_none(); let theirs = tables(&old)?; let ours = tables(&db)?;
            let (me, called) = if let Some(n) = now {
                db.execute("UPDATE users SET settings=? WHERE id=?", params![u["settings"].as_str(), id])?; for t in ours.iter().filter(|t| !STAY.contains(&t.as_str())) { db.execute(&format!("DELETE FROM {} WHERE user=?", quoted(t)), [id])?; } (id, n)
            } else {
                // The owner is whoever has the lowest id, so nobody may come back below them.
                let n = free(&db, u["name"].as_str().unwrap_or(""))?; let same = id > db::count(&db, "SELECT min(id) FROM users", [])? && db::count(&db, "SELECT count(*) FROM users WHERE id=?", [id])? == 0;
                (copy(&db, "users", &mut old.prepare("SELECT * FROM users WHERE id=?")?, id, &if same { vec![] } else { vec!["id".into()] }, &[("name", Cell::Text(n.clone())), ("reset", Cell::Null), ("reset_until", Cell::Null)])?, n)
            };
            for t in ours.iter().filter(|t| theirs.contains(t) && (back || !STAY.contains(&t.as_str()))) {
                let keys: Vec<Column> = columns(&db, t)?.into_iter().filter(|c| c.key).collect(); let own = match &keys[..] { [k] if k.kind == "INTEGER" && k.name != "user" => vec![k.name.clone()], _ => vec![] }; // a row number of its own is given out afresh
                copy(&db, t, &mut old.prepare(&format!("SELECT * FROM {} WHERE user=?", quoted(t)))?, id, &own, &[("user", Cell::Integer(me))])?;
            }
            Ok(json!({ "id": me, "name": called, "back": back }))
        }));
        done.map_err(|e| { log::error(format!("Bringing someone back from a backup failed: {}", e.say)); Fail::new(400, "They couldn't be brought back from that backup, so nothing was changed. The log has the details.") })
    }
}
