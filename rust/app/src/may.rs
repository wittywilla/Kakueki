//! What Kakueki's own pages may know and ask about this computer. rust/device does the rest, and Kakueki Lite uses it too.
//! Another server's page gets none of it here. Kakueki Lite is the app for that, because it asks about each server.
use crate::{App, rules::ID, show};
#[cfg(feature = "drive")] use kakueki_device::system;
use kakueki_device::{Host, SCRIPT};
use serde_json::Value;
use tauri::{AppHandle, Manager, Url};

pub struct Full(pub AppHandle);
impl Full {
    fn me(&self) -> tauri::State<'_, App> { self.0.state() }
    fn keep(&self, k: &str, v: Value) { let me = self.me(); if me.note(k) != v { me.remember(k, v); } }
}
impl Host for Full {
    /// Always the plain id, which is the one a Mac knows, even for a portable copy.
    fn id(&self) -> String { ID.into() }
    fn name(&self) -> &'static str { "Kakueki" }
    fn menu_entry(&self) -> String { menu_entry(std::env::var("KAKUEKI_PACKAGE").ok().as_deref()).into() }
    fn ours(&self, page: &Url) -> bool { let me = self.me(); !me.elsewhere() && page.origin() == me.at().origin() }
    fn reminders(&self) -> Value { self.me().note("reminders") }
    fn keep_reminders(&self, r: Value) { self.keep("reminders", if r["on"] == true { r } else { Value::Null }); }
    fn studied(&self) -> Value { self.me().note("studied") }
    fn keep_studied(&self, day: Value) { self.keep("studied", day); }
    fn in_front(&self) -> bool { #[cfg(feature = "drive")] return system::in_front(); #[cfg(not(feature = "drive"))] self.0.get_webview_window(crate::MAIN).is_some_and(|w| w.is_focused().unwrap_or(false)) }
    fn show(&self) { let a = self.0.clone(); let _ = self.0.run_on_main_thread(move || show(&a)); }
}
/// With another server's page in the window, nobody could turn reminders off. The app's own page sets them again when it's back.
pub fn forget(me: &App) { for k in ["reminders", "studied"] { if !me.note(k).is_null() { me.remember(k, Value::Null); } } }
/// For the window. A page that isn't ours would wait for answers that never come, so only our own address gets it: the saved port, or one that `pick_port` could choose.
pub fn script(saved: Option<u64>) -> String { format!("if(location.protocol==='http:'&&location.hostname==='127.0.0.1'&&(location.port>=20000&&location.port<30000||location.port==={:?})){{{SCRIPT}}}", saved.unwrap_or(0).to_string()) }
/// A Flatpak's menu entry has to start with the package's own id, and a Snap renames it.
fn menu_entry(package: Option<&str>) -> &'static str { if package == Some("snap") { "kakueki_kakueki" } else { "app.kakueki.Kakueki" } }

#[cfg(test)]
mod tests { #[test] fn menu_entries() { assert_eq!(super::menu_entry(Some("snap")), "kakueki_kakueki"); for p in [None, Some("deb"), Some("flatpak")] { assert_eq!(super::menu_entry(p), "app.kakueki.Kakueki"); } } }
