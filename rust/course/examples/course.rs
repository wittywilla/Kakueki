//! For trying the course by hand, and for rust/test/course.test.js.
//!   course <folder>...            one line of JSON for each folder: its mistakes, what changed, the etag and the time it took
//!   course --write <folder> <to>  writes course.json and rules.json
//! DATA_DIR can name a folder with an imported.json.
use std::{env, fs, path::{Path, PathBuf}, time::Instant};
fn quote(s: &str) -> String { let mut o = String::from("\""); for c in s.chars() { match c { '"' | '\\' => { o.push('\\'); o.push(c); } c if (c as u32) < 32 => o.push_str(&format!("\\u{:04x}", c as u32)), c => o.push(c) } } o + "\"" }
fn list<'a>(l: impl Iterator<Item = &'a String>) -> String { format!("[{}]", l.map(|s| quote(s)).collect::<Vec<_>>().join(",")) }
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = env::args().skip(1).collect(); let data = env::var_os("DATA_DIR").map(PathBuf::from);
    if let [flag, from, to] = &args[..] && flag == "--write" { let c = kakueki_course::open(Path::new(from), data.as_deref())?; fs::create_dir_all(to)?; fs::write(Path::new(to).join("course.json"), &c.json)?; fs::write(Path::new(to).join("rules.json"), c.rules())?; return Ok(()); }
    for dir in &args {
        let t = Instant::now(); let r = kakueki_course::check(Path::new(dir), data.as_deref()); let ms = t.elapsed().as_secs_f64() * 1000.0; let guesses: Vec<String> = r.changes.lost.iter().map(|l| l.guess.clone().unwrap_or_default()).collect();
        println!("{{\"errors\":{},\"lost\":{},\"guess\":{},\"added\":{},\"etag\":{},\"ms\":{ms:.1}}}", list(r.errors.iter()), list(r.changes.lost.iter().map(|l| &l.id)), list(guesses.iter()), list(r.changes.added.iter()), r.course.map_or("null".into(), |c| quote(&c.etag)));
    }
    Ok(())
}
