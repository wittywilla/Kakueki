//! Puts a folder of files inside a program, and takes them out again. A build script calls `make`, and the program calls `unpack`.
//! One compressed stream: a name's length, the name, a size, the bytes, and so on.
use sha2::{Digest, Sha256};
use std::{error::Error, fs, io::{Read, Write}, path::{Component, Path, PathBuf}};

/// Packs each (file or folder, its place inside). Gives a short fingerprint of all of it, which names the unpacked folder.
pub fn make(from: &[(PathBuf, String)], out: &Path) -> Result<String, Box<dyn Error>> {
    fn walk(p: &Path, name: String, all: &mut Vec<(String, PathBuf)>) -> Result<(), Box<dyn Error>> { if p.is_dir() { for e in fs::read_dir(p)? { let e = e?; walk(&e.path(), format!("{name}/{}", e.file_name().to_str().ok_or("A file has a name that isn't text.")?), all)?; } } else { all.push((name, p.into())); } Ok(()) }
    let mut all = vec![]; for (p, name) in from { walk(p, name.clone(), &mut all)?; } all.sort(); let (mut z, mut sum) = (flate2::write::ZlibEncoder::new(vec![], flate2::Compression::best()), Sha256::new());
    for (name, p) in all { let b = fs::read(p)?; for part in [&(name.len() as u32).to_le_bytes()[..], name.as_bytes(), &(b.len() as u64).to_le_bytes(), &b] { sum.update(part); z.write_all(part)?; } }
    fs::write(out, z.finish()?)?; Ok(sum.finalize()[..8].iter().map(|b| format!("{b:02x}")).collect())
}

/// Unpacks into `all/name`, once for each version, and clears away the versions before it. `all` is only for this.
pub fn unpack(pack: &[u8], name: &str, all: &Path) -> Result<PathBuf, Box<dyn Error + Send + Sync>> {
    let (to, half) = (all.join(name), all.join("new")); if to.is_dir() { return Ok(to); }
    let _ = fs::remove_dir_all(&half); let (mut data, mut size) = (flate2::read::ZlibDecoder::new(pack), [0; 8]);
    while data.read(&mut size[..1])? == 1 {
        data.read_exact(&mut size[1..4])?; let mut name = vec![0; u32::from_le_bytes(size[..4].try_into()?) as usize]; data.read_exact(&mut name)?; data.read_exact(&mut size)?; let name = PathBuf::from(String::from_utf8(name)?);
        if !name.components().all(|c| matches!(c, Component::Normal(_))) { return Err("A file in the app has a bad name.".into()); }
        let f = half.join(name); fs::create_dir_all(f.parent().unwrap())?; let n = u64::from_le_bytes(size); if std::io::copy(&mut (&mut data).take(n), &mut fs::File::create(f)?)? != n { return Err("The app is incomplete. Download it again.".into()); }
    }
    fs::rename(&half, &to)?; for e in fs::read_dir(all)?.flatten() { if e.file_name() != name { let _ = fs::remove_dir_all(e.path()); } } Ok(to)
}

#[test] fn there_and_back() {
    let d = std::env::temp_dir().join(format!("kk-pack-{}", std::process::id())); let _ = fs::remove_dir_all(&d); fs::create_dir_all(d.join("in/deep")).unwrap(); fs::write(d.join("in/a.txt"), "a").unwrap(); fs::write(d.join("in/deep/b.bin"), vec![9; 70000]).unwrap(); fs::write(d.join("one"), "").unwrap();
    let name = make(&[(d.join("in"), "pages".into()), (d.join("one"), "one".into())], &d.join("p")).unwrap(); let pack = fs::read(d.join("p")).unwrap(); let all = d.join("out"); fs::create_dir_all(all.join("older")).unwrap();
    let to = unpack(&pack, &name, &all).unwrap(); assert_eq!(fs::read(to.join("pages/deep/b.bin")).unwrap(), vec![9; 70000]); assert!(to.join("one").exists() && !all.join("older").exists()); assert_eq!(unpack(&[], &name, &all).unwrap(), to, "once is enough"); assert!(unpack(&pack[..pack.len() / 2], "half", &all).is_err() && !all.join("half").exists());
    let mut z = flate2::write::ZlibEncoder::new(vec![], flate2::Compression::fast()); z.write_all(&[4, 0, 0, 0]).unwrap(); z.write_all(b"../x").unwrap(); z.write_all(&[0; 8]).unwrap(); assert!(unpack(&z.finish().unwrap(), "bad", &all).is_err() && !d.join("x").exists()); fs::remove_dir_all(d).unwrap();
}
