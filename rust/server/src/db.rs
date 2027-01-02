//! The same database as server/db.js, so either server can open the other's.
use rusqlite::{Connection, Params, types::ValueRef};
use serde_json::{Map, Value, json};
use std::path::Path;

const TABLES: &str = "
    PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE NOT NULL, pass TEXT NOT NULL, settings TEXT NOT NULL DEFAULT '{}', created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cards(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, item TEXT NOT NULL, skill TEXT NOT NULL, s REAL, d REAL, last INTEGER, due INTEGER, reps INTEGER, lapses INTEGER, rating INTEGER, PRIMARY KEY(user, item, skill)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS reviews(id TEXT NOT NULL, user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, item TEXT NOT NULL, skill TEXT NOT NULL, rating INTEGER NOT NULL, ts INTEGER NOT NULL, gap REAL, source TEXT, PRIMARY KEY(user, id)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS reviews_ts ON reviews(user, ts);
    CREATE TABLE IF NOT EXISTS journeys(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, best INTEGER, total INTEGER, times INTEGER, last INTEGER, PRIMARY KEY(user, id)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS writing(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, item TEXT NOT NULL, stage INTEGER NOT NULL, clean INTEGER NOT NULL, tries INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(user, item)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS scenes(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, ending TEXT NOT NULL, times INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY(user, id, ending)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS wallet(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, key TEXT NOT NULL, amount INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(user, key)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS exams(id INTEGER PRIMARY KEY, user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, level TEXT, ts INTEGER, seconds INTEGER, result TEXT);
    CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, user INTEGER REFERENCES users ON DELETE CASCADE, ts INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, logs TEXT, status TEXT NOT NULL);
  ";

pub fn open(dir: &Path) -> Result<Connection, Box<dyn std::error::Error + Send + Sync>> {
    std::fs::create_dir_all(dir)?;
    let db = Connection::open(dir.join("kakueki.db"))?;
    db.execute_batch(TABLES)?;
    // Added after the first test builds. Copies of older databases gain them here.
    for (t, all) in [("users", &["salt TEXT", "recovery TEXT", "reset TEXT", "reset_until INTEGER"][..]), ("reports", &["uid TEXT", "detail TEXT", "place TEXT", "tech TEXT", "quotes TEXT", "picture TEXT", "grp TEXT", "reply TEXT", "seen INTEGER", "issue TEXT", "pass INTEGER"])] { for c in all {
        if db.query_row("SELECT count(*) FROM pragma_table_info(?) WHERE name=?", [Some(t), c.split(' ').next()], |r| r.get::<_, i64>(0))? == 0 { db.execute_batch(&format!("ALTER TABLE {t} ADD COLUMN {c}"))?; }
    } }
    db.execute_batch("CREATE UNIQUE INDEX IF NOT EXISTS reports_uid ON reports(user, uid) WHERE uid IS NOT NULL; CREATE INDEX IF NOT EXISTS reports_grp ON reports(grp)")?;
    db.execute_batch("CREATE TABLE IF NOT EXISTS secrets(name TEXT PRIMARY KEY, value TEXT NOT NULL)")?;
    Ok(db)
}

/// Every row as JSON, with the columns' own names, as node:sqlite gives them.
pub fn all(db: &Connection, sql: &str, with: impl Params) -> rusqlite::Result<Vec<Map<String, Value>>> {
    let mut q = db.prepare_cached(sql)?;
    let names: Vec<String> = q.column_names().map(String::from).collect();
    q.query_map(with, |r| names.iter().enumerate().map(|(i, n)| Ok((n.clone(), match r.get_ref(i)? {
        ValueRef::Null | ValueRef::Blob(_) => Value::Null, ValueRef::Integer(v) => json!(v), ValueRef::Real(v) => json!(v), ValueRef::Text(t) => json!(String::from_utf8_lossy(t)),
    }))).collect())?.collect()
}
pub fn one(db: &Connection, sql: &str, with: impl Params) -> rusqlite::Result<Option<Map<String, Value>>> { Ok(all(db, sql, with)?.into_iter().next()) }
pub fn count(db: &Connection, sql: &str, with: impl Params) -> rusqlite::Result<i64> { db.prepare_cached(sql)?.query_row(with, |r| r.get(0)) }
