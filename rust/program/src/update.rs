//! Decides if a new version is really Kakueki's, before anything is replaced. UPDATES.md explains the design, and who holds the key.
//! A release has a list of its files, with their sizes and fingerprints, and a signature over that exact list. Nothing in the list is believed until the signature is good.
use minisign_verify::{PublicKey, Signature};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{fs::File, io::Read, path::Path};

/// Keys this version believes: the one in use, and a spare for the day it's lost. **There are none yet**, and with none, no update is ever accepted.
pub const KEYS: &[&str] = &[];

#[derive(Debug, Deserialize)] pub struct Release { pub app: String, pub version: String, pub files: Vec<Item> }
#[derive(Debug, Deserialize)] pub struct Item { /** What it's for, like "server-linux-x64". */ #[serde(rename = "for")] pub system: String, pub name: String, pub size: u64, pub sha256: String }

/// "0.2.0-alpha" as numbers that can be compared. Alpha comes before beta, and beta before the finished version.
fn order(v: &str) -> Option<[u32; 4]> {
    let (n, kind) = v.split_once('-').map_or((v, 2), |(n, k)| (n, match k { "alpha" => 0, "beta" => 1, _ => 9 })); let mut p = n.split('.').map(|x| x.parse().ok()); let o = [p.next()??, p.next()??, p.next()??, kind]; (p.next().is_none() && kind < 9).then_some(o)
}
/// Reads a release's list, if one of `keys` signed it and it's newer than `now`. An older one is refused even with a good signature, so nobody can bring back a version with a known hole.
pub fn check(list: &[u8], signature: &str, keys: &[&str], now: &str) -> Result<Release, &'static str> {
    if keys.is_empty() { return Err("This version can't check updates, so it doesn't install them. Download the new one from Kakueki's page."); }
    let s = Signature::decode(signature).map_err(|_| "The update's signature can't be read.")?;
    if !keys.iter().any(|k| PublicKey::from_base64(k).is_ok_and(|k| k.verify(list, &s, false).is_ok())) { return Err("This update wasn't signed by Kakueki, so it wasn't installed."); }
    let r: Release = serde_json::from_slice(list).map_err(|_| "The update's list of files can't be read.")?; if r.app != "kakueki" { return Err("This update is for another app."); }
    match (order(&r.version), order(now)) { (Some(new), Some(old)) if new > old => Ok(r), _ => Err("This update isn't newer than what you have.") }
}
impl Release { pub fn file(&self, system: &str) -> Option<&Item> { self.files.iter().find(|f| f.system == system) } }
impl Item {
    /// If the download is the file in the list, to the last byte.
    pub fn matches(&self, file: &Path) -> std::io::Result<bool> {
        let mut f = File::open(file)?; if f.metadata()?.len() != self.size { return Ok(false); } let (mut sum, mut part) = (Sha256::new(), vec![0; 1 << 16]); loop { let n = f.read(&mut part)?; if n == 0 { break; } sum.update(&part[..n]); }
        Ok(sum.finalize().iter().map(|b| format!("{b:02x}")).collect::<String>().eq_ignore_ascii_case(&self.sha256))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use minisign::KeyPair;
    use std::io::Cursor;
    /// A key made for one test and forgotten.
    fn key() -> (String, impl Fn(&[u8]) -> String) { let KeyPair { pk, sk } = KeyPair::generate_unencrypted_keypair(minisign::KeyAlgorithm::Ed25519).unwrap(); let p = pk.clone(); (pk.to_base64(), move |b: &[u8]| minisign::sign(Some(&p), &sk, Cursor::new(b), None, None).unwrap().into_string()) }
    fn list(version: &str) -> Vec<u8> { format!(r#"{{"app":"kakueki","version":"{version}","files":[{{"for":"server-linux-x64","name":"k","size":5,"sha256":"2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"}}]}}"#).into() }
    #[test] fn only_kakuekis_own_releases() {
        let ((mine, sign), (_, forge)) = (key(), key()); let (good, now) = (list("0.2.0-alpha"), "0.1.1-alpha"); let s = sign(&good);
        assert_eq!(check(&good, &s, &[&mine], now).unwrap().file("server-linux-x64").unwrap().size, 5); assert!(check(&good, &forge(&good), &[&mine], now).is_err(), "someone else's key"); let mut bad = good.clone(); *bad.last_mut().unwrap() = b' '; assert!(check(&bad, &s, &[&mine], now).is_err(), "one byte changed"); assert!(check(&good, "nonsense", &[&mine], now).is_err());
        let (spare, sign2) = key(); assert!(check(&good, &sign2(&good), &[&mine, &spare], now).is_ok(), "the spare key"); assert!(check(&good, &s, &[], now).is_err() && check(&good, &s, KEYS, now).is_err(), "no keys means no updates");
        let other = String::from_utf8(good).unwrap().replace("\"kakueki\"", "\"other\""); assert!(check(other.as_bytes(), &sign(other.as_bytes()), &[&mine], now).is_err());
    }
    #[test] fn never_backwards() {
        let (k, sign) = key(); for (v, now, yes) in [("0.2.0", "0.2.0-beta", true), ("0.2.0-beta", "0.2.0-alpha", true), ("0.10.0", "0.9.9", true), ("0.1.1-alpha", "0.1.1-alpha", false), ("0.1.0", "0.1.1-alpha", false), ("0.3", "0.1.0", false), ("9.9.9-odd", "0.1.0", false)] { let l = list(v); assert_eq!(check(&l, &sign(&l), &[&k], now).is_ok(), yes, "{v} after {now}"); }
    }
    #[test] fn the_right_bytes() {
        let f = std::env::temp_dir().join(format!("kk-update-{}", std::process::id())); let r: Release = serde_json::from_slice(&list("1.0.0")).unwrap(); let i = &r.files[0]; for (b, yes) in [("hello", true), ("hellp", false), ("hello ", false), ("", false)] { std::fs::write(&f, b).unwrap(); assert_eq!(i.matches(&f).unwrap(), yes, "{b:?}"); } std::fs::remove_file(f).unwrap();
    }
}
