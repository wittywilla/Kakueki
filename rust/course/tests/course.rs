//! What needs no Node: the shipped course is sound, the editor's questions get answers, and no file can make it panic.
//! rust/test/course.test.js compares everything with Node.
use std::{env, fs, path::{Path, PathBuf}, process};
fn content() -> PathBuf { Path::new(&std::env::var_os("CARGO_MANIFEST_DIR").unwrap()).join("../../content") }
struct Temp(PathBuf);
impl Temp { fn new(name: &str) -> Temp { let d = env::temp_dir().join(format!("kakueki-{name}-{}", process::id())); let _ = fs::remove_dir_all(&d); fs::create_dir_all(d.join("exams")).unwrap(); Temp(d) } fn put(&self, f: &str, t: impl AsRef<[u8]>) { fs::write(self.0.join(f), t).unwrap(); } }
impl Drop for Temp { fn drop(&mut self) { let _ = fs::remove_dir_all(&self.0); } }
/// The smallest folder that loads.
fn tiny(name: &str) -> Temp {
    let t = Temp::new(name); for (f, s) in [("vocab-n5.txt", "# Food|食べ物|tabemono\n食べる|たべる|v1|eat\n水|みず|n|water\n"), ("ekimae.txt", "# At the station|駅|eki\n右側通行|みぎがわつうこう|右を歩いてください|Keep right|sign|\n"), ("tokyo.txt", ""), ("visiting.txt", ""), ("living.txt", ""), ("pitch.txt", "雨|あめ|1|rain\n"), ("situations.json", "[]"), ("talk-people.txt", "ミケ | Mike | B | mike\n"), ("course.lock.txt", "v:食べる:たべる\t1\tN5/Food\nv:水:みず\t1\tN5/Food\n")] { t.put(f, s); } t
}

#[test] fn the_shipped_course_is_sound_and_nobody_loses_progress() {
    let c = kakueki_course::open(&content(), None).unwrap(); let gone: Vec<_> = c.changes().lost.iter().map(|l| l.id.clone()).collect(); assert!(gone.is_empty(), "{} lost: {:?}", gone.len(), &gone[..gone.len().min(40)]); assert!(c.json.starts_with("{\"items\":[") && c.rules().contains(&c.etag.replace('"', "\\\"")));
    let report = kakueki_course::check(&content(), None); assert!(report.sound() && report.course.is_some_and(|d| d.etag == c.etag));
}
#[test] fn an_edit_is_checked_and_compared() {
    let t = tiny("edit"); let before = kakueki_course::open(&t.0, None).map_err(|e| panic!("{e}")).unwrap();
    t.put("vocab-n5.txt", "# Food|食べ物|tabemono\n食べる|たべる|v1|eat\nお水|みず|n|water\n"); let r = kakueki_course::check(&t.0, None); assert!(r.sound());
    let lost = &r.changes.lost; assert_eq!((lost.len(), lost[0].id.as_str(), lost[0].guess.as_deref()), (1, "v:水:みず", Some("v:お水:みず"))); assert_eq!(&r.course.unwrap().changes_from(&before).lost, lost);
    t.put("moves.txt", "v:水:みず -> v:お水:みず\n"); let c = kakueki_course::open(&t.0, None).map_err(|e| panic!("{e}")).unwrap(); assert!(c.changes().lost.is_empty()); assert_eq!(c.moves().collect::<Vec<_>>(), [("v:水:みず", "v:お水:みず")]);
    t.put("vocab-n5.txt", "# Food|食べ物|tabemono\nお水|みず\n"); assert_eq!(kakueki_course::open(&t.0, None).err().unwrap(), "N5 お水: needs word|kana|pos|meaning."); assert!(!kakueki_course::check(&t.0, None).sound());
}
#[test] fn nothing_makes_it_panic() {
    let mut s = 7u64; let mut rnd = |n: usize| { s ^= s << 13; s ^= s >> 7; s ^= s << 17; (s % n.max(1) as u64) as usize };
    let names: Vec<String> = fs::read_dir(content()).unwrap().map(|f| f.unwrap().file_name().into_string().unwrap()).filter(|f| f != "exams").chain(["exams/n5.json".into()]).collect(); let texts: Vec<Vec<u8>> = names.iter().map(|f| fs::read(content().join(f)).unwrap()).collect();
    const BITS: [&str; 26] = ["|", "[", "]", "{", "}", "@ ", "# ", "- ", "? ", "* ", "=", "=:", "> ", ": ", "-> ", " -> ", "+ ", "! ", "%%", "\r", "\u{feff}", "\u{3000}", "𠮷", "食", "\0", "\\"]; let mut read = 0;
    for round in 0..1500 {
        let t = tiny("panic"); let n = rnd(names.len()); let lines: Vec<&[u8]> = texts[n].split(|b| *b == b'\n').collect(); let from = if rnd(3) == 0 { rnd(lines.len()) } else { 0 }; let mut b = lines[from..lines.len().min(from + 5 + rnd(40))].join(&b'\n');
        for _ in 0..rnd(5) { let at = rnd(b.len() + 1); match rnd(4) { 0 => b.truncate(at), 1 => { if at < b.len() { b[at] = rnd(256) as u8; } } _ => { b.splice(at..at, BITS[rnd(BITS.len())].bytes()); } } }
        t.put(&names[n], &b); let r = kakueki_course::check(&t.0, None); if let Some(c) = r.course { read += 1; c.rules(); } else { assert!(!r.errors[0].is_empty(), "round {round}"); }
    }
    assert!(read > 200, "only {read} could be read");
    let t = tiny("deep"); for deep in ["[".repeat(1_000_000), "{\"a\":".repeat(1_000_000), "[".repeat(499) + &"]".repeat(499)] { t.put("situations.json", deep); kakueki_course::check(&t.0, None); } kakueki_course::check(Path::new(""), None); kakueki_course::check(Path::new("/no/such/folder"), Some(Path::new("\0")));
}
