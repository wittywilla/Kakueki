//! The recorded voice, read from the same kakueki-voice-*.bin file as server/recordings.js. Clips stay on disk until they're asked for.
use std::{collections::HashMap, fs::{self, File}, io::{Read, Seek, SeekFrom}, path::{Path, PathBuf}};

pub struct Voice { path: PathBuf, at: HashMap<[u8; 8], (u64, u32)> }

/// The key of a line: a short fingerprint of who speaks and what they say.
pub fn key(text: &str, who: &str) -> [u8; 8] {
    let (mut a, mut b) = (0xdead_beef_u32, 0x41c6_ce57_u32);
    // What JavaScript's \s covers, which isn't quite what Rust calls white space.
    let skip = |c: char| matches!(c, '{' | '}' | '\u{feff}') || (c.is_whitespace() && c != '\u{85}');
    for c in who.chars().chain(['|']).chain(text.chars()).filter(|&c| !skip(c)) { a = (a ^ c as u32).wrapping_mul(2654435761); b = (b ^ c as u32).wrapping_mul(1597334677); }
    a = (a ^ (a >> 16)).wrapping_mul(2246822507) ^ (b ^ (b >> 13)).wrapping_mul(3266489909);
    b = (b ^ (b >> 16)).wrapping_mul(2246822507) ^ (a ^ (a >> 13)).wrapping_mul(3266489909);
    let mut k = [0; 8]; k[..4].copy_from_slice(&b.to_be_bytes()); k[4..].copy_from_slice(&a.to_be_bytes()); k
}

/// The voice files in a folder, by name only.
pub fn packs(dir: &Path) -> Vec<PathBuf> {
    let named = |f: &str| f.strip_prefix("kakueki-voice-").and_then(|f| f.strip_suffix(".bin")).is_some_and(|h| h.len() == 8 && h.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f')));
    fs::read_dir(dir).into_iter().flatten().flatten().filter(|e| named(&e.file_name().to_string_lossy())).map(|e| e.path()).collect()
}

impl Voice {
    /// Looks in each folder for a whole, sound voice file. The one this version wants comes first.
    pub fn find(dirs: &[PathBuf], want: &str) -> Option<Voice> {
        let mut found: Vec<PathBuf> = dirs.iter().flat_map(|d| packs(d)).collect();
        found.sort_by_key(|p| !p.ends_with(want));
        found.iter().find_map(|p| Voice::open(p))
    }
    pub fn open(path: &Path) -> Option<Voice> {
        let mut f = File::open(path).ok()?;
        let total = f.metadata().ok()?.len();
        let mut head = [0; 12]; f.read_exact(&mut head).ok()?;
        let n = u64::from(u32::from_le_bytes(head[8..].try_into().ok()?));
        if &head[..8] != b"KKVOICE1" || n % 12 != 0 || 12 + n > total { return None; }
        let mut index = vec![0; n as usize]; f.read_exact(&mut index).ok()?;
        let (mut at, mut o) = (HashMap::with_capacity(index.len() / 12), 12 + n);
        for c in index.as_chunks::<12>().0 { let len = u32::from_le_bytes(c[8..].try_into().ok()?); at.insert(c[..8].try_into().ok()?, (o, len)); o += u64::from(len); }
        (o == total).then(|| Voice { path: path.into(), at })
    }
    pub fn path(&self) -> &Path { &self.path }
    pub fn clips(&self) -> usize { self.at.len() }
    /// The clip for a line, in this person's voice if there is one. cast: the letters that have a voice of their own.
    pub fn read(&self, text: &str, kana: &str, who: &str, cast: &[String]) -> Option<Vec<u8>> {
        let t = if kana.is_empty() { text.to_string() } else { format!("{text}|{kana}") };
        let own = cast.iter().any(|c| c == who).then(|| self.at.get(&key(&t, who))).flatten();
        let &(o, len) = own.or_else(|| self.at.get(&key(&t, "n")))?;
        let mut f = File::open(&self.path).ok()?; f.seek(SeekFrom::Start(o)).ok()?;
        let mut b = vec![0; len as usize]; f.read_exact(&mut b).ok()?; Some(b)
    }
}
