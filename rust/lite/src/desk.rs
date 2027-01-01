//! What any desktop app needs from the system: questions, links, folders, and where the window goes. Nothing here knows about servers.
//! rust/app has most of this too, and it should become one crate for both.
use serde_json::Value;
use std::{ffi::OsStr, path::{Path, PathBuf}};

#[derive(Clone, Copy)] pub enum Kind { Info, Error }

/// Asks, and gives the number of the button that was pressed. Closing the box counts as the last one. Call it on the main thread.
pub fn ask(kind: Kind, title: &str, more: &str, buttons: &[&str]) -> usize {
    #[cfg(feature = "drive")] { let _ = (kind, more); crate::drive::note("asked", title); crate::drive::answer(buttons.len()) }
    #[cfg(not(feature = "drive"))] { ask_for_real(kind, title, more, buttons) }
}
pub fn sorry(title: &str, more: &str) { ask(Kind::Error, title, more, &["OK"]); }

#[cfg(all(not(feature = "drive"), not(target_os = "linux")))]
fn ask_for_real(kind: Kind, title: &str, more: &str, buttons: &[&str]) -> usize {
    use rfd::{MessageButtons as B, MessageDialog, MessageDialogResult as R, MessageLevel as L}; let b: Vec<String> = buttons.iter().map(|b| b.to_string()).collect();
    let choice = match &b[..] { [a] => B::OkCustom(a.clone()), [a, c] => B::OkCancelCustom(a.clone(), c.clone()), [a, c, d] => B::YesNoCancelCustom(a.clone(), c.clone(), d.clone()), _ => B::Ok };
    // The box has one title and one text. A Mac shows the title in bold. On Windows it's the name of the box, so the text starts with it again.
    let (name, text) = if cfg!(target_os = "macos") { (title, more.to_string()) } else { ("Kakueki Lite", format!("{title}\n\n{more}")) };
    match MessageDialog::new().set_level(match kind { Kind::Info => L::Info, Kind::Error => L::Error }).set_title(name).set_description(text).set_buttons(choice).show() {
        R::Custom(t) => b.iter().position(|b| *b == t).unwrap_or(b.len() - 1), R::Ok | R::Yes => 0, R::No => 1, R::Cancel => b.len() - 1,
    }
}
/// GTK's own box. rfd's waits on a second thread, which can't draw while Tauri's has the screen.
#[cfg(all(not(feature = "drive"), target_os = "linux"))]
fn ask_for_real(kind: Kind, title: &str, more: &str, buttons: &[&str]) -> usize {
    use gtk::{ButtonsType, DialogFlags, MessageDialog, MessageType as T, ResponseType, prelude::*}; if !gtk::is_initialized() && gtk::init().is_err() { eprintln!("{title}\n{more}"); return buttons.len() - 1; }
    let d = MessageDialog::new(None::<&gtk::Window>, DialogFlags::MODAL, match kind { Kind::Info => T::Info, Kind::Error => T::Error }, ButtonsType::None, title); d.set_title("Kakueki Lite"); d.set_secondary_text(Some(more)); d.set_position(gtk::WindowPosition::Center);
    for (i, b) in buttons.iter().enumerate() { d.add_button(b, ResponseType::Other(i as u16)); } d.set_default_response(ResponseType::Other(0)); let r = d.run(); unsafe { d.destroy(); } if let ResponseType::Other(n) = r { n as usize } else { buttons.len() - 1 }
}

/// A web page in the person's own browser.
pub fn browse(url: &str) { #[cfg(feature = "drive")] crate::drive::note("opened", url); if !cfg!(feature = "drive") { hand_over(url.as_ref()); } }
/// A folder in Finder, Explorer or Files.
pub fn folder(p: &Path) { #[cfg(feature = "drive")] crate::drive::note("folder", &p.to_string_lossy()); if !cfg!(feature = "drive") { hand_over(p.as_os_str()); } }
/// A Flatpak or Snap can't see Downloads. The packages' launchers say which kind they are. A test build only asks when it's told to.
pub fn shut_in() -> bool { cfg!(target_os = "linux") && shut_in_by(std::env::var("KAKUEKI_PACKAGE").ok().as_deref()) && (!cfg!(feature = "drive") || std::env::var_os("KAKUEKI_TEST_CHOOSER").is_some()) }
fn shut_in_by(package: Option<&str>) -> bool { matches!(package, Some("flatpak" | "snap")) }
/// Asks where a file should go, and moves it there. Nothing means the person changed their mind. GTK asks through the system, which then lets the app write to that one place.
#[cfg(target_os = "linux")]
pub fn save_as(from: &Path, name: &str) -> Option<std::io::Result<PathBuf>> {
    use gtk::{FileChooserAction, FileChooserNative, ResponseType, prelude::*}; let d = FileChooserNative::new(Some("Save"), None::<&gtk::Window>, FileChooserAction::Save, Some("Save"), Some("Cancel")); d.set_current_name(name); d.set_do_overwrite_confirmation(true);
    let to = (d.run() == ResponseType::Accept).then(|| d.filename().ok_or_else(|| std::io::Error::other("that isn't a folder on this computer"))); let done = to.map(|t| t.and_then(|t| std::fs::copy(from, &t).map(|_| t))); let _ = std::fs::remove_file(from); done
}
fn hand_over(what: &OsStr) {
    #[cfg(target_os = "linux")] if let Some(inside) = std::env::var_os("APPDIR").map(|d| d.to_string_lossy().into_owned()).filter(|d| !d.is_empty()) {
        let mut c = std::process::Command::new("xdg-open"); c.arg(what); for (k, v) in std::env::vars_os() { let v = v.to_string_lossy(); if v.contains(&inside) { match outside_path(&v, &inside) { Some(v) => c.env(&k, v), None => c.env_remove(&k) }; } }
        if let Ok(mut kid) = c.spawn() { std::thread::spawn(move || kid.wait()); } return;
    }
    let _ = open::that_detached(what);
}
/// An AppImage points programs at the libraries inside it. The person's browser needs the system's own, so those paths are left out.
#[cfg(any(target_os = "linux", test))] fn outside_path(value: &str, inside: &str) -> Option<String> { let left: Vec<_> = value.split(':').filter(|p| !p.is_empty() && !p.starts_with(inside)).collect(); (!left.is_empty()).then(|| left.join(":")) }

// ---- Where everything is kept
#[derive(Debug, PartialEq)] pub enum Home { /** This computer's own folder for apps. */ Usual, /** A portable copy keeps everything beside itself, so it can live on a USB stick. */ Beside(PathBuf), /** macOS runs a fresh download from a hidden, temporary place, so "beside itself" would be lost. */ Moved }
/// `marked` says this copy was built as a portable one. An AppImage always is.
pub fn portable_home(os: &str, exe: &Path, appimage: Option<&Path>, marked: bool, folder: &str) -> Home {
    let beside = |p: Option<&Path>| p.and_then(Path::parent).map_or(Home::Usual, |d| Home::Beside(d.join(folder)));
    match os {
        "linux" => beside(appimage), "windows" if marked => beside(Some(exe)),
        "macos" if marked => if exe.components().any(|c| c.as_os_str() == "AppTranslocation") { Home::Moved } else { beside(exe.ancestors().find(|p| p.extension().is_some_and(|e| e == "app"))) }, _ => Home::Usual,
    }
}
pub fn can_keep(dir: &Path) -> bool { let probe = dir.join(".kakueki-test"); std::fs::create_dir_all(dir).and_then(|_| std::fs::write(&probe, "")).and_then(|_| std::fs::remove_file(&probe)).is_ok() }
/// "code.txt", then "code 2.txt", so nothing is ever replaced.
pub fn free_name(dir: &Path, name: &Path) -> PathBuf {
    let (stem, ext) = (name.file_stem().unwrap_or_default().to_string_lossy(), name.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default());
    (1..).map(|n| dir.join(if n == 1 { format!("{stem}{ext}") } else { format!("{stem} {n}{ext}") })).find(|p| !p.exists()).unwrap()
}

// ---- The window
#[derive(Clone, Copy, Debug)] pub struct Area { pub x: f64, pub y: f64, pub w: f64, pub h: f64 }
#[derive(Debug, PartialEq)] pub struct Place { pub size: (f64, f64), pub least: (f64, f64), /** Which screen, and where on it. Nothing if that screen is gone. */ pub at: Option<(usize, f64, f64)> }
/// Puts the window back where it was, unless that screen is gone. The first area is the main screen.
pub fn place(saved: &Value, areas: &[Area]) -> Place {
    let n = |k: &str| saved[k].as_f64().filter(|v| v.is_finite()); let size = n("width").zip(n("height"));
    let on = size.zip(n("x").zip(n("y"))).and_then(|((w, _), (x, y))| areas.iter().position(|a| x + w > a.x + 80.0 && x < a.x + a.w - 80.0 && y >= a.y - 10.0 && y < a.y + a.h - 60.0).map(|i| (i, x, y)));
    let a = areas.get(on.map_or(0, |o| o.0)).copied().unwrap_or(Area { x: 0.0, y: 0.0, w: 1240.0, h: 880.0 }); let fit = |v: f64, lo: f64, hi: f64| v.min(hi).max(lo.min(hi)).round(); let (w, h) = size.unwrap_or((1240.0, 880.0));
    Place { size: (fit(w, 380.0, a.w), fit(h, 560.0, a.h)), least: (380f64.min(a.w), 560f64.min(a.h)), at: on }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test] fn names() { let d = std::env::temp_dir().join(format!("kk-lite-{}", std::process::id())); std::fs::create_dir_all(&d).unwrap(); std::fs::write(d.join("a.txt"), "").unwrap(); assert_eq!(free_name(&d, Path::new("a.txt")), d.join("a 2.txt")); assert_eq!(free_name(&d, Path::new("b")), d.join("b")); assert!(can_keep(&d.join("new"))); assert!(!can_keep(&d.join("a.txt/x"))); std::fs::remove_dir_all(d).unwrap(); }
    #[test] fn homes() {
        let of = |os, exe: &str, image: Option<&str>, marked| portable_home(os, Path::new(exe), image.map(Path::new), marked, "D"); let at = |p: &str| Home::Beside(Path::new(p).join("D"));
        assert_eq!(of("linux", "/usr/bin/k", None, false), Home::Usual); assert_eq!(of("linux", "/tmp/.mount_1/k", Some("/media/usb/K.AppImage"), false), at("/media/usb")); assert_eq!(of("windows", "/x/K.exe", None, false), Home::Usual); assert_eq!(of("windows", "/usb/K.exe", None, true), at("/usb"));
        let mac = "/Volumes/USB/Kakueki Lite.app/Contents/MacOS/k"; assert_eq!(of("macos", mac, None, false), Home::Usual); assert_eq!(of("macos", mac, None, true), at("/Volumes/USB")); assert_eq!(of("macos", "/private/var/folders/x/T/AppTranslocation/1-2/d/K.app/Contents/MacOS/k", None, true), Home::Moved);
    }
    #[test] fn windows() {
        let (a, b) = (Area { x: 0.0, y: 25.0, w: 1440.0, h: 850.0 }, Area { x: 1440.0, y: 0.0, w: 1920.0, h: 1080.0 }); assert_eq!(place(&json!(null), &[a]), Place { size: (1240.0, 850.0), least: (380.0, 560.0), at: None }); assert_eq!(place(&json!(null), &[Area { x: 0.0, y: 0.0, w: 360.0, h: 500.0 }]).least, (360.0, 500.0));
        let far = json!({ "x": 1600, "y": 50, "width": 1000, "height": 700 }); assert_eq!(place(&far, &[a, b]).at, Some((1, 1600.0, 50.0))); assert_eq!(place(&far, &[a]).at, None, "that screen was unplugged"); assert_eq!(place(&json!({ "width": "x" }), &[]).size, (1240.0, 880.0));
    }
    #[test] fn packages() { assert!(shut_in_by(Some("flatpak")) && shut_in_by(Some("snap"))); for p in [None, Some("deb"), Some("appimage"), Some("")] { assert!(!shut_in_by(p)); } }
    #[test] fn clean_paths() { assert_eq!(outside_path("/tmp/.mount_1/lib:/usr/lib", "/tmp/.mount_1").as_deref(), Some("/usr/lib")); assert_eq!(outside_path("/tmp/.mount_1/lib:", "/tmp/.mount_1"), None); }
}
