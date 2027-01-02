//! What the apps talk to. One question in, one answer out, and the same on every kind of device: iPhone, Android and desktop. The app keeps the key
//! (in the Keychain or Android's Keystore) and hands it over each time. Nothing here opens a door on the device that another app could try.
//!
//! A question is a line of JSON with `do`, and a body for `ask`. An answer is a line of JSON, and after it the body.
use crate::{Net, away::{self, Away, State}, hex, random};
use anyhow::{Context, Result, bail};
use hyper::body::Bytes;
use iroh::SecretKey;
use serde::Deserialize;
use serde_json::{Value, json};
use std::{path::PathBuf, sync::{LazyLock, Mutex}, time::Duration};
use tokio::runtime::Runtime;

static RUN: LazyLock<Runtime> = LazyLock::new(|| tokio::runtime::Builder::new_multi_thread().worker_threads(2).enable_all().build().expect("no threads left"));
static NOW: Mutex<Option<Away>> = Mutex::new(None);

#[derive(Deserialize, Default)]
#[serde(default)]
struct Ask { #[serde(rename = "do")] what: String, dir: PathBuf, key: String, server: Option<away::Server>, only_here: bool, far: bool, method: String, path: String, cookie: Option<String>, url: String, wait: u64 }

fn key(hex: &str) -> Result<SecretKey> { let b: Option<Vec<u8>> = (hex.len() == 64).then(|| (0..32).map(|i| u8::from_str_radix(hex.get(i * 2..i * 2 + 2)?, 16).ok()).collect()).flatten(); Ok(SecretKey::from_bytes(&b.and_then(|b| b.try_into().ok()).context("the key is damaged")?)) }
fn now() -> Option<Away> { NOW.lock().unwrap_or_else(|e| e.into_inner()).clone() }
fn swap(new: Option<Away>) -> Option<Away> { std::mem::replace(&mut *NOW.lock().unwrap_or_else(|e| e.into_inner()), new) }

/// Waits for the answer, so never call it from the thread that draws the screen.
pub fn talk(head: &[u8], body: Vec<u8>) -> Vec<u8> {
    let (mut v, rest) = match serde_json::from_slice::<Ask>(head).map_err(anyhow::Error::from).and_then(|a| RUN.block_on(answer(a, body))) { Ok(x) => x, Err(e) => (json!({ "error": e.to_string() }), Bytes::new()) };
    if !v.is_object() { v = json!({}); } let mut out = v.to_string().into_bytes(); out.push(b'\n'); out.extend_from_slice(&rest); out
}

async fn answer(a: Ask, body: Vec<u8>) -> Result<(Value, Bytes)> {
    let plain = |v: Value| Ok((v, Bytes::new()));
    match a.what.as_str() {
        "key" => plain(json!({ "key": hex(&random::<32>()) })),
        "id" => plain(json!({ "id": key(&a.key)?.public().to_string() })),
        // The server has just said yes to this device.
        "remember" => { let s = a.server.context("which server?")?; if let Some(old) = swap(None) { old.close().await; } std::fs::create_dir_all(&a.dir)?; away::remember(&a.dir, s)?; plain(json!({ "ok": true })) }
        "forget" => { if let Some(old) = swap(None) { old.close().await; } match std::fs::remove_file(a.dir.join("server.json")) { Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(e.into()), _ => {} } plain(json!({ "ok": true })) }
        "open" => {
            if let Some(w) = now() { w.wake().await; return plain(json!({ "on": true })); }
            let known = away::known(&a.dir); if known.as_ref().is_none_or(|k| k.gone) { return plain(json!({ "on": false })); }
            let w = Away::open(&a.dir, key(&a.key)?, None, Net { only_here: a.only_here, far: a.far, ..Net::default() }, false).await?; if let Some(other) = swap(Some(w)) { other.close().await; } plain(json!({ "on": true }))
        }
        "close" => { if let Some(w) = swap(None) { let _ = tokio::time::timeout(Duration::from_secs(3), w.close()).await; } plain(json!({ "ok": true })) }
        "state" => { let k = away::known(&a.dir); let s = now().map(|w| (*w.state().borrow(), w.at_home())); plain(json!({ "server": k.as_ref().map(|k| k.id.to_string()), "url": k.as_ref().map(|k| k.url.clone()), "ever": k.as_ref().is_some_and(|k| k.ever), "state": match (k, s) { (None, _) => "off", (Some(k), _) if k.gone => "removed", (_, Some((State::Removed, _))) => "removed", (_, Some((State::Direct | State::Meet, Some(true)))) => "home", (_, Some((State::Direct | State::Meet, _))) => "away", _ => "looking" } })) }
        "ask" => {
            if !matches!(a.method.as_str(), "GET" | "POST") || !a.path.starts_with("/api/") { bail!("not that"); }
            // `away`: it was never sent, so the app may try the ordinary way. `timeout`: it may have arrived.
            let Some(w) = now().filter(|w| w.is_for(&a.url)) else { return plain(json!({ "failed": "away" })) };
            let Ok(line) = w.line().await else { return plain(json!({ "failed": "away" })) };
            let wait = Duration::from_millis(if a.wait == 0 { 120_000 } else { a.wait });
            match tokio::time::timeout(wait, away::ask(&line, &a.method, &a.path, a.cookie.as_deref(), body)).await { Ok(Ok(r)) => Ok((json!({ "status": r.status, "cookie": r.cookie, "location": r.location }), r.body)), Ok(Err(e)) if e.to_string() == away::TOO_BIG => plain(json!({ "failed": "other" })), _ => plain(json!({ "failed": "timeout" })) }
        }
        _ => bail!("no such question"),
    }
}

/// For iPhone and iPad. `out` is set to how long the answer is. Give the answer back with `kakueki_remote_free`.
///
/// # Safety
/// `head` and `body` must each point to as many bytes as said, or be null with a length of 0. `out` must be writable.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn kakueki_remote(head: *const u8, head_len: usize, body: *const u8, body_len: usize, out: *mut usize) -> *mut u8 {
    let read = |p: *const u8, n: usize| if p.is_null() || n == 0 { vec![] } else { unsafe { std::slice::from_raw_parts(p, n) }.to_vec() }; let (head, body) = (read(head, head_len), read(body, body_len));
    let said = safely(head, body).into_boxed_slice(); unsafe { *out = said.len() }; Box::into_raw(said) as *mut u8
}
/// # Safety
/// Only for an answer from `kakueki_remote`, with its length, and only once.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn kakueki_remote_free(answer: *mut u8, len: usize) { if !answer.is_null() { drop(unsafe { Box::from_raw(std::ptr::slice_from_raw_parts_mut(answer, len)) }); } }

/// A mistake in here must never take the app down with it.
fn safely(head: Vec<u8>, body: Vec<u8>) -> Vec<u8> { std::panic::catch_unwind(move || talk(&head, body)).unwrap_or_else(|_| b"{\"error\":\"something broke\"}\n".to_vec()) }

/// For Android: `Remote.tell(head, body)`.
#[cfg(target_os = "android")]
#[unsafe(no_mangle)]
pub extern "system" fn Java_app_kakueki_client_Remote_tell<'a>(env: jni::JNIEnv<'a>, _: jni::objects::JClass<'a>, head: jni::objects::JByteArray<'a>, body: jni::objects::JByteArray<'a>) -> jni::sys::jbyteArray {
    let (Ok(head), Ok(body)) = (env.convert_byte_array(&head), env.convert_byte_array(&body)) else { return std::ptr::null_mut() };
    env.byte_array_from_slice(&safely(head, body)).map_or(std::ptr::null_mut(), |a| a.into_raw())
}
