//! The menu. What needs a server's page is grey while there isn't one.
use crate::{App, MAIN, choose, desk, quit, reload, show};
use tauri::{AppHandle, Manager, Wry, menu::{AboutMetadataBuilder, Menu, MenuItemBuilder as Item, PredefinedMenuItem as Ready, Submenu, SubmenuBuilder}};

const REPO: &str = "https://github.com/wittywilla/Kakueki";
const MAC: bool = cfg!(target_os = "macos");

pub fn build(app: &AppHandle, open: bool) -> tauri::Result<Menu<Wry>> {
    let item = |id: &str, text: &str, keys: Option<&str>, on: bool| { let b = Item::with_id(id, text).enabled(on); if let Some(k) = keys { b.accelerator(k) } else { b }.build(app) };
    let about = || Ready::about(app, Some("About Kakueki Lite"), Some(AboutMetadataBuilder::new().name(Some("Kakueki Lite")).version(Some(env!("CARGO_PKG_VERSION"))).comments(Some("Opens your Kakueki server in a window of its own")).copyright(Some("Copyright the Kakueki contributors")).license(Some("MPL-2.0")).website(Some(REPO)).build()));
    let first = SubmenuBuilder::new(app, if MAC { "Kakueki Lite" } else { "&File" }); let first = if MAC { first.item(&about()?).separator() } else { first }.item(&item("settings", "Settings…", Some("CmdOrCtrl+,"), open)?).item(&item("server", "Change server…", None, true)?).separator();
    let first = if MAC { first.services().separator().hide().hide_others().show_all().separator().quit() } else { first.item(&item("quit", "&Quit", Some("CmdOrCtrl+Q"), true)?) }.build()?;
    // Elsewhere, undo and redo have no ready-made items. Ctrl+Z works in the page without them.
    let edit = SubmenuBuilder::new(app, "&Edit"); let edit = if MAC { edit.undo().redo().separator() } else { edit }.cut().copy().paste().select_all().build()?;
    let view = SubmenuBuilder::new(app, "&View").item(&item("home", "Home", Some("CmdOrCtrl+Shift+H"), open)?).item(&item("reload", "Reload", Some("CmdOrCtrl+R"), true)?).separator()
        .item(&item("size-0", "Actual Size", Some("CmdOrCtrl+0"), true)?).item(&item("size-up", "Zoom In", Some("CmdOrCtrl+="), true)?).item(&item("size-down", "Zoom Out", Some("CmdOrCtrl+-"), true)?).separator().item(&item("full", "Full Screen", Some(if MAC { "Ctrl+Cmd+F" } else { "F11" }), true)?).build()?;
    let window = SubmenuBuilder::new(app, "&Window").minimize().maximize().separator().close_window().build()?;
    let help = SubmenuBuilder::new(app, "&Help").item(&item("guide", "App guide", None, true)?).item(&item("connecting", "Help with connecting", None, true)?).item(&item("new", "Look for a new version", None, true)?).item(&item("full-app", "Get the full Kakueki app", None, true)?).item(&item("problems", "Known problems", None, true)?);
    let help = if MAC { help } else { help.separator().item(&about()?) }.build()?;
    #[cfg(target_os = "macos")] { let _ = window.set_as_windows_menu_for_nsapp(); let _ = help.set_as_help_menu_for_nsapp(); }
    let all: [&Submenu<Wry>; 5] = [&first, &edit, &view, &window, &help]; let m = Menu::new(app)?; for s in all { m.append(s)?; } Ok(m)
}

pub fn chosen(app: &AppHandle, id: &str) {
    let Some(w) = app.get_webview_window(MAIN) else { return }; let go = |hash: &str| if app.state::<App>().open().is_some() { show(app); let _ = w.eval(format!("location.hash='{hash}'")); };
    match id {
        "settings" => go("#/settings"), "home" => go("#/"), "server" => { show(app); choose(app, None); } "quit" => quit(app), "reload" => reload(app), "size-0" => size(app, None), "size-up" => size(app, Some(1)), "size-down" => size(app, Some(-1)), "full" => { let _ = w.set_fullscreen(!w.is_fullscreen().unwrap_or(false)); }
        "guide" => desk::browse(&format!("{REPO}/blob/alpha/docs/GUIDE.md")), "connecting" => desk::browse(&format!("{REPO}/blob/alpha/docs/CONNECT.md")), "new" | "full-app" => desk::browse(&format!("{REPO}/releases")), "problems" => desk::browse(&format!("{REPO}/issues")), _ => {}
    }
}
/// Makes everything larger or smaller, and remembers it. Nothing means the usual size.
fn size(app: &AppHandle, by: Option<i64>) { let me = app.state::<App>(); let z = by.map_or(0, |by| (me.note("zoom").as_i64().unwrap_or(0) + by).clamp(-4, 8)); me.remember("zoom", if z == 0 { serde_json::Value::Null } else { z.into() }); zoom(app); }
pub fn zoom(app: &AppHandle) { if let Some(w) = app.get_webview_window(MAIN) { let _ = w.set_zoom(1.2f64.powi(app.state::<App>().note("zoom").as_i64().unwrap_or(0).clamp(-4, 8) as i32)); } }
