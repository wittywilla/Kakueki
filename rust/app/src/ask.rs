//! Questions in the system's own boxes, and links out of the app.
use std::path::Path;

pub enum Level { Info, Warning, Error }

/// Asks, and gives the number of the button that was pressed. Closing the box counts as the last one. Call it on the main thread.
pub fn ask(level: Level, title: &str, more: &str, buttons: &[&str]) -> usize {
    #[cfg(feature = "drive")] { crate::drive::note("asked", title); if std::env::var_os("KAKUEKI_TEST_REAL_BOXES").is_none() { return crate::drive::answer(buttons.len()); } }
    show(level, title, more, buttons).min(buttons.len() - 1)
}
#[cfg(not(target_os = "linux"))] fn show(level: Level, title: &str, more: &str, buttons: &[&str]) -> usize {
    use rfd::{MessageButtons, MessageDialog, MessageDialogResult, MessageLevel};
    let b: Vec<String> = buttons.iter().map(|b| b.to_string()).collect(); let last = b.len() - 1;
    let kind = match &b[..] { [a] => MessageButtons::OkCustom(a.clone()), [a, c] => MessageButtons::OkCancelCustom(a.clone(), c.clone()), [a, c, d] => MessageButtons::YesNoCancelCustom(a.clone(), c.clone(), d.clone()), _ => MessageButtons::Ok };
    // A Mac shows the title in bold. On Windows it's the name of the box, so the text starts with it again.
    let (name, text) = if cfg!(target_os = "macos") { (title, more.to_string()) } else { ("Kakueki", format!("{title}\n\n{more}")) };
    match MessageDialog::new().set_level(match level { Level::Info => MessageLevel::Info, Level::Warning => MessageLevel::Warning, Level::Error => MessageLevel::Error }).set_title(name).set_description(text).set_buttons(kind).show() {
        MessageDialogResult::Custom(t) => b.iter().position(|b| *b == t).unwrap_or(last), MessageDialogResult::Ok | MessageDialogResult::Yes => 0, MessageDialogResult::No => 1, MessageDialogResult::Cancel => last,
    }
}
/// rfd gives GTK a thread of its own, and would wait for ever here, because GTK already belongs to this one.
#[cfg(target_os = "linux")] fn show(level: Level, title: &str, more: &str, buttons: &[&str]) -> usize {
    use gtk::{ButtonsType, DialogFlags, MessageDialog, MessageType, ResponseType, prelude::*};
    if gtk::init().is_err() { eprintln!("{title}\n{more}"); return buttons.len() - 1; }
    let d = MessageDialog::new(None::<&gtk::Window>, DialogFlags::MODAL, match level { Level::Info => MessageType::Info, Level::Warning => MessageType::Warning, Level::Error => MessageType::Error }, ButtonsType::None, title);
    d.set_title("Kakueki"); d.set_secondary_text(Some(more)); for (i, b) in buttons.iter().enumerate().rev() { d.add_button(b, ResponseType::Other(i as u16)); } d.set_default_response(ResponseType::Other(0));
    let r = d.run(); unsafe { d.destroy(); } while gtk::events_pending() { gtk::main_iteration(); }
    if let ResponseType::Other(i) = r { i as usize } else { buttons.len() - 1 }
}
pub fn tell(title: &str, more: &str) { ask(Level::Info, title, more, &["OK"]); }
pub fn sorry(title: &str, more: &str) { ask(Level::Error, title, more, &["OK"]); }

/// A web page in the person's own browser.
pub fn browse(url: &str) { #[cfg(feature = "drive")] crate::drive::note("opened", url); #[cfg(not(feature = "drive"))] hand_over(url.as_ref()); }
/// A folder in Finder, Explorer or Files.
pub fn folder(p: &Path) { #[cfg(feature = "drive")] crate::drive::note("folder", &p.to_string_lossy()); #[cfg(not(feature = "drive"))] hand_over(p.as_os_str()); }

#[cfg(not(feature = "drive"))] fn hand_over(what: &std::ffi::OsStr) {
    #[cfg(target_os = "linux")] if let Some(inside) = std::env::var_os("APPDIR").map(|d| d.to_string_lossy().into_owned()).filter(|d| !d.is_empty()) {
        let mut c = std::process::Command::new("xdg-open"); c.arg(what);
        for (k, v) in std::env::vars_os() { let v = v.to_string_lossy(); if v.contains(&inside) { match crate::rules::outside_path(&v, &inside) { Some(v) => c.env(&k, v), None => c.env_remove(&k) }; } }
        if let Ok(mut kid) = c.spawn() { std::thread::spawn(move || kid.wait()); } return;
    }
    let _ = open::that_detached(what);
}
