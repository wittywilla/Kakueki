//! Numbers here came from the Node server's own code, so the two can't drift apart unnoticed. rust/test/compare.test.js checks whole answers.
use kakueki_server::{accounts::{hash_key, hex, key_matches}, fsrs::{Card, review}, voice::{Voice, key}};

#[test]
fn voice_keys() {
    for (text, who, want) in [("はい", "n", "e8f0691ec9906cde"), ("はい", "B", "53c67fad0d1c0c98"), (" ｱ　{x}😀", "G", "62dac4cfdbb5f901")] { assert_eq!(hex(&key(text, who)), want); }
}
#[test]
fn memory() {
    let (mut c, mut t): (Option<Card>, f64) = (None, 1e12); let days = [(3, 0.0), (3, 2.0), (2, 9.0), (1, 20.0), (4, 0.5), (4, 30.0)];
    let want = [(3.173, 5.282434422319005, 1000086400000.0), (8.384375357393525, 5.272967931287446, 1000897210031.0), (13.012044240523199, 6.0270563403407795, 1002074640622.0), (2.607278990732336, 7.297586215315591, 1002679000000.0), (2.9983708393421864, 6.842355502954714, 1002980659241.0), (93.11443142920929, 6.315689877954796, 1013358686875.0)];
    for ((g, d), (s, dd, due)) in days.into_iter().zip(want) { t += d * 864e5; let n = review(c, g, t, 0.9); assert!((n.s - s).abs() < 1e-9 * s && (n.d - dd).abs() < 1e-9 && (n.due - due).abs() <= 1.0, "{n:?}"); c = Some(n); }
    let c = c.unwrap(); assert_eq!((c.reps, c.lapses, c.rating), (6, 1, 4));
}
#[test]
fn passwords() { let k = "ab".repeat(32); let h = hash_key(&k); assert!(key_matches(&k, Some(&h))); assert!(!key_matches(&"cd".repeat(32), Some(&h)) && !key_matches(&k, None) && !key_matches("", Some(&h)) && !key_matches(&k, Some("")) && !key_matches(&k, Some("zz"))); }
#[test]
fn a_damaged_voice_file_is_refused() {
    let dir = std::env::temp_dir().join(format!("kk-voice-{}", std::process::id())); std::fs::create_dir_all(&dir).unwrap(); let file = dir.join("kakueki-voice-0123abcd.bin");
    let mut b = b"KKVOICE1".to_vec(); b.extend(12u32.to_le_bytes()); b.extend(key("はい", "n")); b.extend(3u32.to_le_bytes()); b.extend(b"abc"); let cast = ["B".to_string()];
    std::fs::write(&file, &b).unwrap(); let v = Voice::find(std::slice::from_ref(&dir), "other").unwrap(); assert_eq!(v.clips(), 1); assert_eq!(v.read("は い", "", "B", &cast).unwrap(), b"abc"); assert!(v.read("いいえ", "", "n", &cast).is_none());
    for bad in [&b[..b.len() - 1], &b[..9], b"", b"KKVOICE2aaaa"] { std::fs::write(&file, bad).unwrap(); assert!(Voice::open(&file).is_none()); } std::fs::remove_dir_all(dir).unwrap();
}
