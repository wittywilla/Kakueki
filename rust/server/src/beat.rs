//! One beat said alone, such as か, 木 or 目, comes out of VOICEVOX as mostly breath. It says the same beat clearly at the start of a longer
//! sound, so Kakueki has it say か'ても and keeps the か. The cut falls in the silence before the t, so nothing of the て is heard. Follows server/beat.js.
use crate::AnyError;
use serde_json::{Value, json};

const VOWEL: f64 = 0.2; const FADE: f64 = 0.035; const TAIL: f64 = 0.1;
/// Talks to the engine: a path, its query and what to send.
pub(crate) type Talk<'a> = &'a dyn Fn(&str, &[(&str, &str)], Option<&Value>) -> Result<Vec<u8>, AnyError>;

fn moras(q: &Value) -> Result<Vec<&Value>, AnyError> { let mut all = vec![]; for p in q["accent_phrases"].as_array().ok_or("no phrases")? { all.extend(p["moras"].as_array().ok_or("no beats")?); } Ok(all) }
fn alone(t: &str) -> bool {
    let mut c = t.chars(); c.next().is_some_and(|a| matches!(a, 'ァ'..='ヴ')) && c.next().is_none_or(|b| "ャュョァィゥェォ".contains(b)) && c.next().is_none()
}
/// Says a line that's a single beat, or gives None when it isn't one. q is the engine's own plan for the line.
/// A single katakana is said as written, so ハ is "ha" and ヘ is "he". The engine reads は and へ as the particles "wa" and "e".
pub(crate) fn one_beat(ask: Talk, speaker: &str, text: &str, q: &Value) -> Result<Option<Vec<u8>>, AnyError> {
    let all = moras(q)?; let beat = if alone(text) { text } else if let [m] = all[..] { m["text"].as_str().unwrap_or("") } else { "" };
    if beat.is_empty() || "ンッー".contains(beat) { return Ok(None); }
    let mut phrases: Value = serde_json::from_slice(&ask("/accent_phrases", &[("speaker", speaker), ("is_kana", "true"), ("text", &format!("{beat}'テモ"))], None)?)?;
    let m = phrases.pointer_mut("/0/moras/0").and_then(Value::as_object_mut).ok_or("no beat")?; m.insert("vowel_length".into(), json!(VOWEL)); let consonant = m.get("consonant_length").and_then(Value::as_f64).unwrap_or(0.0);
    let mut q = q.clone(); q["accent_phrases"] = phrases; let wav = ask("/synthesis", &[("speaker", speaker)], Some(&q))?;
    let (before, speed) = (q["prePhonemeLength"].as_f64().ok_or("no lead-in")?, q["speedScale"].as_f64().filter(|s| *s != 0.0).unwrap_or(1.0)); Ok(Some(keep(&wav, (before + consonant + VOWEL) / speed)?))
}

// The engine takes a は or へ in plain kana for the particle too often: はち comes out as "wachi". One that starts a word, or is doubled, is never the particle,
// so those are asked for in katakana. The plan is swapped only when the engine really had it wrong, because katakana can change the melody.
fn kata(c: char) -> char { if matches!(c, 'ぁ'..='ゖ') { char::from_u32(c as u32 + 96).unwrap_or(c) } else { c } }
fn count(q: &Value) -> Result<usize, AnyError> { Ok(moras(q)?.iter().filter(|m| m["text"].as_str().is_some_and(|t| "ハヘ".contains(t))).count()) }
pub fn spelled(text: &str) -> String {
    if text == "はなは" { return "ハナハ".into(); }
    let mut c: Vec<char> = text.chars().collect(); let hira = |c: Option<&char>| c.is_some_and(|c| matches!(c, 'ぁ'..='ん'));
    let mut i = 0; while i < c.len() { let n = c[i..].iter().take_while(|c| **c == 'は').count(); if n > 1 { c[i..i + n].fill('ハ'); } i += n.max(1); }
    // Starts a word: at the very start, or after something that isn't Japanese.
    for i in 0..c.len() {
        if i > 0 && matches!(c[i - 1], 'ぁ'..='ん' | 'ァ'..='ヶ' | 'ー' | '一'..='龠' | '々') || !hira(c.get(i + 1)) { continue; }
        let n = match c[i] { 'は' => 1, 'へ' => if hira(c.get(i + 2)) { 3 } else { 2 }, _ => continue }; for x in &mut c[i..i + n] { *x = kata(*x); }
    }
    c.into_iter().collect::<String>().replace("こうへい", "コウヘイ")
}
pub(crate) fn plan(ask: Talk, speaker: &str, text: &str) -> Result<Value, AnyError> {
    let get = |t: &str| Ok::<Value, AnyError>(serde_json::from_slice(&ask("/audio_query", &[("speaker", speaker), ("text", t)], None)?)?); let (q, t) = (get(text)?, spelled(text)); if t == text { return Ok(q); }
    let mut better = get(&t)?;
    if text.starts_with('へ') && let Some(m) = better.pointer_mut("/accent_phrases/0/moras/0").filter(|m| m["text"] == "エ") { // it won't take へ here however it's spelled
        m["text"] = "ヘ".into(); m["consonant"] = "h".into(); m["consonant_length"] = json!(0.06); better["accent_phrases"] = serde_json::from_slice(&ask("/mora_data", &[("speaker", speaker)], Some(&better["accent_phrases"]))?)?;
    }
    Ok(if count(&better)? <= count(&q)? { q } else { better })
}

/// The first part of a 16-bit mono WAV, faded out, with a little silence after it.
pub fn keep(wav: &[u8], seconds: f64) -> Result<Vec<u8>, AnyError> {
    let rate = wav.get(24..28).and_then(|b| b.try_into().ok()).map(u32::from_le_bytes).filter(|r| (1..=384_000).contains(r)).ok_or("not a sound")?; let rate = f64::from(rate);
    let at = wav.windows(4).skip(12).position(|w| w == b"data").map(|i| i + 20).filter(|at| *at <= wav.len()).ok_or("no sound in it")?;
    let n = ((seconds * rate).round().max(0.0) as usize).min((wav.len() - at) / 2); let (fade, tail) = (n.min((FADE * rate).round() as usize), (TAIL * rate).round() as usize);
    let mut out = wav[..at].to_vec(); let size = (n + tail) * 2;
    for (i, s) in wav[at..].as_chunks::<2>().0.iter().take(n).enumerate() {
        let v = f64::from(i16::from_le_bytes([s[0], s[1]])) * ((n - i) as f64 / fade as f64).min(1.0); // rounded as JavaScript does, with halves going up
        out.extend(((v.floor() + f64::from(u8::from(v - v.floor() >= 0.5))) as i16).to_le_bytes());
    }
    out.resize(at + size, 0); out[4..8].copy_from_slice(&((at - 8 + size) as u32).to_le_bytes()); out[at - 4..at].copy_from_slice(&(size as u32).to_le_bytes()); Ok(out)
}
