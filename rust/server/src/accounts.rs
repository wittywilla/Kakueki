//! Sign-in, compatible with server/accounts.js. A password never reaches the server: devices send a key worked out from it,
//! and only a salted, memory-hard hash of that key is kept.
use crate::{Fail, now, text};
use hmac::{Hmac, KeyInit, Mac};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{collections::HashMap, sync::Mutex};

pub fn hex(b: &[u8]) -> String { b.iter().map(|x| format!("{x:02x}")).collect() }
fn unhex(s: &str) -> Vec<u8> { (0..s.len() / 2).filter_map(|i| u8::from_str_radix(s.get(i * 2..i * 2 + 2)?, 16).ok()).collect() }
pub fn digest(s: &str) -> String { hex(&Sha256::digest(s)) }
pub fn random<const N: usize>() -> [u8; N] { let mut b = [0; N]; getrandom::fill(&mut b).expect("this computer gives no random numbers"); b }
fn is_hex(s: &str, len: usize) -> bool { s.len() == len && s.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f')) }
/// Takes the same time whether or not they match.
pub fn same(a: &[u8], b: &[u8]) -> bool { a.len() == b.len() && std::hint::black_box(a.iter().zip(b).fold(0, |n, (x, y)| n | (x ^ y))) == 0 }

fn stretch(key: &str, salt: &[u8]) -> [u8; 32] {
    let mut out = [0; 32]; scrypt::scrypt(key.as_bytes(), salt, &scrypt::Params::new(15, 8, 3).unwrap(), &mut out).unwrap(); out // N 32768, r 8, p 3
}
pub fn hash_key(key: &str) -> String { let salt = random::<16>(); format!("{}:{}", hex(&salt), hex(&stretch(key, &salt))) }
pub fn key_matches(key: &str, stored: Option<&str>) -> bool {
    let none = format!("{}:{}", "0".repeat(32), "0".repeat(64)); let (salt, want) = stored.unwrap_or(&none).split_once(':').unwrap_or(("", ""));
    let good = is_hex(key, 64); let got = stretch(if good { key } else { "" }, &unhex(salt)); same(&got, &unhex(want)) && stored.is_some() && good
}
pub fn code_hash(key: &str) -> String { digest(&format!("code:{key}")) }
/// A made-up name gets a steady, believable answer, so this can't be used to find out who has an account.
pub fn made_up_salt(secret: &str, name: &str) -> String { let mut m = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).unwrap(); m.update(name.to_lowercase().as_bytes()); hex(&m.finalize().into_bytes())[..32].into() }

pub fn need(body: &Value, keys: &[&str]) -> Result<(), Fail> {
    if body.get("password").is_some() { return Err(Fail::new(400, "This app is out of date. Reload it, then try again.")); }
    if keys.iter().all(|k| is_hex(&text(body, k), if *k == "salt" { 32 } else { 64 })) { Ok(()) } else { Err(Fail::new(400, "Something was missing from that. Reload the page, then try again.")) }
}

/// Counts wrong tries by address and by account, so guessing is slow from one place or from many.
#[derive(Default)]
pub struct Tries(Mutex<HashMap<String, (u32, i64)>>);
const MINUTE: i64 = 60000;
/// What is counted, how many wrong tries are allowed, and for how long.
pub type Limit = (String, u32, i64);
impl Tries {
    pub fn sign_in(ip: &str, name: &str) -> Vec<Limit> { vec![(format!("ip:{ip}"), 10, MINUTE), (format!("name:{}", name.to_lowercase()), 20, 15 * MINUTE)] }
    /// For someone signed in who has to give their password again.
    pub fn confirm(user: i64) -> Vec<Limit> { vec![(format!("confirm:{user}"), 8, MINUTE)] }
    /// Counts this try as wrong until `clear` says otherwise.
    pub fn start(&self, limits: &[Limit]) -> Result<(), Fail> {
        let (mut wrong, t) = (self.0.lock().unwrap(), now());
        if wrong.len() > 5000 { wrong.retain(|_, w| t - w.1 <= 15 * MINUTE); }
        if limits.iter().any(|(k, max, span)| wrong.get(k).is_some_and(|w| w.0 >= *max && t - w.1 < *span)) { return Err(Fail::new(429, "Too many tries. Wait a few minutes, then try again.")); }
        for (k, _, span) in limits { let w = wrong.entry(k.clone()).or_insert((0, t)); if t - w.1 >= *span { *w = (0, t); } w.0 += 1; } Ok(())
    }
    pub fn clear(&self, limits: &[Limit]) { let mut wrong = self.0.lock().unwrap(); for (k, ..) in limits { wrong.remove(k); } }
}
