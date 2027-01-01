//! Questions in the system's own boxes, and links out of the app.
use std::path::Path;

pub enum Level { Info, Warning, Error }

/// Asks, and gives the number of the button that was pressed. Closing the box counts as the last one. Call it on the main thread.
pub fn ask(level: Level, title: &str, more: &str, buttons: &[&str]) -> usize {
    #[cfg(feature = "drive")] { crate::drive::note("asked", title); eprintln!("{title}: {more}"); if std::env::var_os("KAKUEKI_TEST_REAL_BOXES").is_none() { return crate::drive::answer(buttons.len()); } }
    show(level, title, more, buttons).min(buttons.len() - 1)
}
#[cfg(windows)] fn show(level: Level, title: &str, more: &str, buttons: &[&str]) -> usize {
    use rfd::{MessageButtons, MessageDialog, MessageDialogResult, MessageLevel};
    let b: Vec<String> = buttons.iter().map(|b| b.to_string()).collect(); let last = b.len() - 1;
    let kind = match &b[..] { [a] => MessageButtons::OkCustom(a.clone()), [a, c] => MessageButtons::OkCancelCustom(a.clone(), c.clone()), [a, c, d] => MessageButtons::YesNoCancelCustom(a.clone(), c.clone(), d.clone()), _ => MessageButtons::Ok };
    match MessageDialog::new().set_level(match level { Level::Info => MessageLevel::Info, Level::Warning => MessageLevel::Warning, Level::Error => MessageLevel::Error }).set_title("Kakueki").set_description(format!("{title}\n\n{more}")).set_buttons(kind).show() {
        MessageDialogResult::Custom(t) => b.iter().position(|b| *b == t).unwrap_or(last), MessageDialogResult::Ok | MessageDialogResult::Yes => 0, MessageDialogResult::No => 1, MessageDialogResult::Cancel => last,
    }
}
/// The app's own alert, with its icon. rfd would ask another program to show a plain one.
#[cfg(target_os = "macos")] fn show(level: Level, title: &str, more: &str, buttons: &[&str]) -> usize {
    use objc2_app_kit::{NSAlert, NSAlertFirstButtonReturn, NSAlertStyle, NSApplication, NSApplicationActivationPolicy}; use objc2_foundation::{MainThreadMarker, NSString};
    let Some(here) = MainThreadMarker::new() else { eprintln!("{title}\n{more}"); return buttons.len() - 1 }; let app = NSApplication::sharedApplication(here); app.setActivationPolicy(NSApplicationActivationPolicy::Regular); #[allow(deprecated)] app.activateIgnoringOtherApps(true);
    let a = NSAlert::new(here); a.setAlertStyle(match level { Level::Info => NSAlertStyle::Informational, Level::Warning => NSAlertStyle::Warning, Level::Error => NSAlertStyle::Critical }); a.setMessageText(&NSString::from_str(title)); a.setInformativeText(&NSString::from_str(more));
    for (i, b) in buttons.iter().enumerate() { let b = a.addButtonWithTitle(&NSString::from_str(b)); if i > 0 && i == buttons.len() - 1 { b.setKeyEquivalent(&NSString::from_str("\u{1b}")); } } // Return presses the first, and Escape the last
    usize::try_from(a.runModal() - NSAlertFirstButtonReturn).unwrap_or(buttons.len() - 1)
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

/// A Flatpak or Snap is kept apart from the person's folders. Their launchers say which they are. A test build only asks when it's told to.
pub fn shut_in() -> bool { cfg!(target_os = "linux") && crate::rules::shut_in(std::env::var("KAKUEKI_PACKAGE").ok().as_deref()) && (!cfg!(feature = "drive") || std::env::var_os("KAKUEKI_TEST_CHOOSER").is_some()) }
/// Asks where a waiting file should go. GTK asks through the system, which then lets the app write to that one place.
#[cfg(target_os = "linux")] pub fn save_as(from: &Path) -> std::io::Result<()> {
    use gtk::{FileChooserAction, FileChooserNative, ResponseType, prelude::*};
    let d = FileChooserNative::new(Some("Save"), None::<&gtk::Window>, FileChooserAction::Save, Some("Save"), Some("Cancel")); d.set_current_name(&*from.file_name().unwrap_or_default().to_string_lossy()); d.set_do_overwrite_confirmation(true);
    let done = if d.run() == ResponseType::Accept { d.filename().ok_or_else(|| std::io::Error::other("That isn't a folder on this computer.")).and_then(|to| std::fs::copy(from, to)).map(|_| ()) } else { Ok(()) };
    let _ = std::fs::remove_file(from); done
}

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
