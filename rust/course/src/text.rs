//! The course's way of writing Japanese, 食[た]べました=食べる, and finding the dictionary form of a word. From client/text.js and server/talks.js.
use crate::{data::DATA, js::{Bag, Res, inherited, is_space, trim, undefined}};
use std::{cell::RefCell, collections::{HashMap, HashSet}, sync::LazyLock};

pub fn is_kanji(c: char) -> bool { matches!(c, '\u{3400}'..='\u{9fff}') }
pub fn has_japanese(s: &str) -> bool { s.contains(|c| matches!(c, '\u{3040}'..='\u{30ff}') || is_kanji(c)) }
pub fn has_kanji(s: &str) -> bool { s.contains(is_kanji) }
/// Text in parts: each has its letters and, for kanji that have one, their reading.
pub fn segments(s: &str) -> Vec<(&str, Option<&str>)> {
    let (mut out, mut last, mut at, mut run) = (vec![], 0, 0, None);
    while let Some(c) = s[at..].chars().next() {
        let n = at; at += c.len_utf8(); if is_kanji(c) || matches!(c, '々' | '〆' | 'ヶ') { run.get_or_insert(n); continue; }
        if let Some(from) = run.take() && c == '[' && let Some(len) = s[at..].find(']').filter(|l| *l > 0) { if from > last { out.push((&s[last..from], None)); } out.push((&s[from..n], Some(&s[at..at + len]))); at += len + 1; last = at; }
    }
    if last < s.len() { out.push((&s[last..], None)); } out
}
/// The words of a line as they're written, without =dictionary form or =:meaning.
pub fn words(s: &str) -> Vec<&str> {
    let (s, mut out, mut at) = (trim(s), vec![], 0); let b = s.as_bytes();
    while let Some(c) = s[at..].chars().next() {
        if is_space(c) { at += c.len_utf8(); continue; }
        let end = s[at..].find(is_space).map_or(s.len(), |n| at + n); let mut from = at + c.len_utf8(); let mut hit = None;
        while let Some(n) = s[from..end].find("=:") {
            // The meaning goes on until Japanese starts again, so it can have spaces in it.
            let k = from + n; let mut j = k + 2; while j < b.len() { if b[j] == b' ' && b.get(j + 1).is_some_and(|x| !(0x20..0x7f).contains(x)) { break; } if !(0x20..0x7f).contains(&b[j]) { break; } j += 1; }
            if j == b.len() || b[j] == b' ' { hit = Some((k, j)); break; } from = k + 1;
        }
        if let Some((k, j)) = hit { out.push(&s[at..k]); at = j; } else { let w = &s[at..end]; out.push(if w == "=" { w } else { w.split('=').next().unwrap_or(w) }); at = end; }
    }
    out
}
/// Kanji without a reading, or a stray bracket, in the file's own writing.
pub fn bare(s: &str) -> bool { let odd = |c| matches!(c, '々' | '〆' | 'ヶ' | '[' | ']') || DATA.han.iter().any(|&(a, b)| (a..=b).contains(&(c as u32))); words(s).iter().any(|w| segments(w).iter().any(|(t, r)| r.is_none() && t.contains(odd))) }

/// A word of the course, as far as finding it goes. No kana means the line was cut short.
pub struct Word { pub kana: Option<String>, pub pos: String }
type Words = HashMap<String, Vec<Word>>;
/// A word and its first sound, and what was found for them.
type Found = HashMap<(String, Option<u16>), Option<String>>;
const I: &str = "いきぎしちにびみり"; const U: &str = "うくぐすつぬぶむる"; const A: &str = "わかがさたなばまら"; const E: &str = "えけげせてねべめれ"; const O: &str = "おこごそとのぼもろ";
/// Each ending says what should be left without it: a masu stem (i), a te form (t), a negative stem (a) or an adjective (j). v is a whole verb.
static ENDS: LazyLock<Vec<(&str, &str, char)>> = LazyLock::new(|| {
    let set = |l: &'static str, to: &'static str, k: char| l.split(' ').map(move |x| (x, to, k));
    set("ました ませんでした ません ましょう ましょうか ます まして ませんか たい たくない たかった たくて ながら なさい やすい やすく にくい そう つつ がち すぎる すぎて すぎた すぎます すぎました", "", 'i')
        .chain([("た", "て", 't'), ("だ", "で", 't'), ("たら", "て", 't'), ("だら", "で", 't'), ("たり", "て", 't'), ("だり", "で", 't'), ("ちゃう", "て", 't'), ("ちゃった", "て", 't'), ("じゃった", "で", 't'), ("てる", "て", 't'), ("でる", "で", 't'), ("てた", "て", 't')])
        .chain(set("ない なかった なくて ないで なければ なきゃ なく ず ずに", "", 'a')).chain(set("くない くなかった くなくて くて かった く ければ さ すぎる すぎて そう そうに み", "い", 'j')).collect()
});
/// Short kana words look like too many others to guess at, so these are spelt out.
static ODD: LazyLock<HashMap<&str, &str>> = LazyLock::new(|| [
    ("する", "した したい したら したり して しない しないで しなく しなければ しなきゃ します しました しません しまして しましょう しよう しろ すれば される された させて しちゃった してる しすぎた"), ("くる", "きた きたら きて きました きます きません きまして こない こよう"), ("いる", "いた いたら いて いない いなかった いなく いなくて いました います いません いまして いよう いれば"),
    ("ある", "あれば"), ("いい", "よかった よくて よくない よければ よさそう よくなる よく"), ("ない", "なかった なくて なければ"), ("やる", "やっちゃった"), ("しまう", "しまった しまって しまいました しまい"), ("つく", "ついて ついた"), ("かける", "かけて かけた かけます"), ("かえる", "かえたい"), ("行く", "行って 行った いって いった 行かせて"),
    ("分かれる", "分かれて"), ("みる", "みたら みて みます みました みません みましょう みれば"),
].into_iter().flat_map(|(w, l)| l.split(' ').map(move |x| (x, w))).collect());
static SAME: LazyLock<HashSet<&str>> = LazyLock::new(|| "は が を に で へ と も の や か ね よ な から まで より です でした ます だ さ わ し って たら なら".split(' ').collect());

fn swap(of: &str, c: Option<char>) -> Option<char> { let n = of.chars().position(|x| Some(x) == c)?; U.chars().nth(n) }
/// What a word could have been one step earlier.
fn bases(w: &str, kind: char) -> Vec<(String, char)> {
    let (mut out, mut ends) = (vec![], w.chars().rev()); let (last, before) = (ends.next(), ends.next()); let stem = &w[..w.len() - last.map_or(0, char::len_utf8)]; let stem2 = &stem[..stem.len() - before.map_or(0, char::len_utf8)];
    let mut put = |s: &str, add: &str, k| out.push((format!("{s}{add}"), k)); let mut buf = [0; 4]; let mut turn = |of: &str, c| swap(of, c).map(|c| c.encode_utf8(&mut buf).to_string());
    match kind {
        'v' => {
            put(w, "", 'v'); for &(end, to, k) in ENDS.iter() { if k != 'j' && let Some(s) = w.strip_suffix(end).filter(|s| !s.is_empty()) { put(s, to, k); } }
            if matches!(last, Some('て' | 'で')) { put(w, "", 't'); } put(w, "", 'i');
            if last == Some('る') && let Some(u) = turn(E, before) { put(stem2, &u, 'v'); } // 書ける
            if let Some(s) = w.strip_suffix("られる") { put(s, "る", 'v'); } if last == Some('る') && matches!(before, Some('れ' | 'せ')) { put(stem2, "", 'a'); if let Some(s) = w.strip_suffix("させる") { put(s, "る", 'v'); } }
            if last == Some('う') && let Some(u) = turn(O, before) { put(stem2, &u, 'v'); } if let Some(s) = w.strip_suffix("よう") { put(s, "る", 'v'); }
            if last == Some('ば') && let Some(u) = turn(E, before) { put(stem2, &u, 'v'); } if let Some(s) = w.strip_suffix("れば") { put(s, "る", 'v'); }
            if let Some(u) = turn(E, last) { put(stem, &u, 'v'); } if last == Some('ろ') { put(stem, "る", 'v'); }
        }
        'i' => { put(w, "る", 'v'); if let Some(u) = turn(I, last) { put(stem, &u, 'v'); } if last == Some('し') { put(stem, "する", 'v'); } if last == Some('い') { put(stem, "る", 'v'); } }
        'a' => { put(w, "る", 'v'); if let Some(u) = turn(A, last) { put(stem, &u, 'v'); } if last == Some('し') { put(stem, "する", 'v'); } }
        _ => { put(stem, "る", 'v'); for (end, to) in [("って", "うつるく"), ("んで", "むぶぬ"), ("いて", "く"), ("いで", "ぐ"), ("して", "す")] { if let Some(s) = w.strip_suffix(end) { for u in to.split("").filter(|u| !u.is_empty()) { put(s, u, 'v'); } } } if let Some(s) = w.strip_suffix("して") { put(s, "する", 'v'); } }
    }
    out
}
/// Adds =dictionary form to every word that needs it.
pub struct Linker { vocab: Words, extra: HashSet<String>, done: RefCell<Found> }
impl Linker {
    /// `extra` are the words explained in talk-words.txt and its like.
    pub fn new(vocab: Words, extra: &Bag<String>) -> Self { Linker { vocab, extra: extra.keys().map(String::from).collect(), done: Default::default() } }
    fn known(&self, w: &str) -> bool { self.vocab.contains_key(w) }
    fn is(&self, w: &str, f: impl Fn(&str) -> bool) -> bool { self.vocab.get(w).is_some_and(|l| l.iter().any(|v| f(&v.pos))) }
    /// Whether the course has the word, and it starts with the same sound.
    fn fits(&self, w: &str, first: Option<u16>) -> Res<bool> { for v in self.vocab.get(w).map_or(&[][..], |l| l) { let k = v.kana.as_deref().ok_or_else(|| undefined("0"))?; if k.encode_utf16().next() == first || w == k { return Ok(true); } } Ok(false) }
    fn dictionary(&self, s: &str, first: Option<u16>) -> Res<Option<String>> {
        let yes = |w: &str| Ok(Some(w.to_string())); let have = |w: &str| Ok(self.known(w).then(|| w.to_string()));
        if s.strip_prefix('来').and_then(|r| r.chars().next()).is_some_and(|c| !"年週月日".contains(c)) { return have("来る"); } if let Some(w) = ODD.get(s) { return have(w); }
        if let Some(w) = s.strip_suffix("する") && self.fits(w, first)? { return yes(w); }
        // The shortest way back to a word in the course wins.
        let (mut edge, mut seen) = (vec![(s.to_string(), 'v')], HashSet::new());
        for n in 0..6 {
            let mut next = vec![];
            for (w, k) in edge {
                if !seen.insert(format!("{w}{k}")) { continue; }
                if n > 0 && k == 'v' { if self.is(&w, |p| p.starts_with('v')) && self.fits(&w, first)? { return yes(&w); } if let Some(x) = w.strip_suffix("する") && self.fits(x, first)? { return yes(x); } }
                next.extend(bases(&w, k));
            }
            if next.is_empty() { break; } edge = next;
        }
        for &(end, to, k) in ENDS.iter() { if k == 'j' && let Some(w) = s.strip_suffix(end) { let w = format!("{w}{to}"); if self.is(&w, |p| p == "adj-i") && self.fits(&w, first)? { return yes(&w); } } }
        Ok(None)
    }
    pub fn link(&self, s: &str) -> Res<String> {
        let mut out = String::with_capacity(s.len() * 2); let mut gap = false;
        for w in trim(s).split(is_space).filter(|w| !w.is_empty()) {
            if gap { out.push(' '); } gap = true; out.push_str(w); if w.contains('=') || SAME.contains(w) { continue; }
            let segs = segments(w); let plain: String = segs.iter().map(|s| s.0).collect();
            // Nothing made of signs alone can have an ending, so letters and numbers in Rust's wider sense are close enough to Node's.
            if !plain.contains(char::is_alphanumeric) || self.extra.contains(&plain) || inherited(&plain) || self.known(&plain) { continue; }
            let first = segs.iter().flat_map(|(t, r)| r.unwrap_or(t).encode_utf16()).next(); let key = (plain, first);
            let found = self.done.borrow().get(&key).cloned(); let found = match found { Some(f) => f, None => { let f = self.dictionary(&key.0, first)?; self.done.borrow_mut().insert(key.clone(), f.clone()); f } };
            if let Some(d) = found && d != key.0 && !d.is_empty() { out.push('='); out.push_str(&d); }
        }
        Ok(out)
    }
}
