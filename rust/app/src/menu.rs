//! The menu: the same one the Electron app has.
use crate::{App, MAIN, ask, show};
use tauri::{AppHandle, Manager, Wry, menu::{AboutMetadataBuilder, Menu, MenuItemBuilder as Item, PredefinedMenuItem as Ready, Submenu, SubmenuBuilder}};

const REPO: &str = "https://github.com/wittywilla/Kakueki";
const MAC: bool = cfg!(target_os = "macos");

pub fn build(app: &AppHandle, elsewhere: bool) -> tauri::Result<Menu<Wry>> {
    let item = |id: &str, text: &str, keys: Option<&str>| { let b = Item::with_id(id, text); if let Some(k) = keys { b.accelerator(k) } else { b }.build(app) };
    let about = || Ready::about(app, Some("About Kakueki"), Some(AboutMetadataBuilder::new().name(Some("Kakueki")).version(Some(env!("CARGO_PKG_VERSION"))).comments(Some("Learn Japanese, one station at a time")).copyright(Some("Copyright the Kakueki contributors")).license(Some("MPL-2.0")).website(Some(REPO)).build()));
    let (settings, other, back) = (item("settings", "Settings…", Some("CmdOrCtrl+,"))?, item("other", "Use another Kakueki server…", None)?, item("back", "Go back to this computer", None)?);
    let first = SubmenuBuilder::new(app, if MAC { "Kakueki" } else { "&File" }); let first = if MAC { first.item(&about()?).separator() } else { first }.item(&settings).item(&other); let first = if elsewhere { first.item(&back) } else { first }.separator();
    let first = if MAC { first.services().separator().hide().hide_others().show_all().separator().quit() } else { first.item(&item("quit", "&Quit", Some("CmdOrCtrl+Q"))?) }.build()?;
    // Elsewhere, undo and redo have no ready-made items. Ctrl+Z works in the page without them.
    let edit = SubmenuBuilder::new(app, "&Edit"); let edit = if MAC { edit.undo().redo().separator() } else { edit }.cut().copy().paste().select_all().build()?;
    let view = SubmenuBuilder::new(app, "&View").item(&item("home", "Home", Some("CmdOrCtrl+Shift+H"))?).item(&item("reload", "Reload", Some("CmdOrCtrl+R"))?).separator()
        .item(&item("size-0", "Actual Size", Some("CmdOrCtrl+0"))?).item(&item("size-up", "Zoom In", Some("CmdOrCtrl+="))?).item(&item("size-down", "Zoom Out", Some("CmdOrCtrl+-"))?).separator().item(&item("full", "Full Screen", Some(if MAC { "Ctrl+Cmd+F" } else { "F11" }))?).build()?;
    let window = SubmenuBuilder::new(app, "&Window").minimize().maximize().separator().close_window().build()?;
    let help = SubmenuBuilder::new(app, "&Help").item(&item("guide", "App guide", None)?).item(&item("about-app", "About the desktop app", None)?).item(&item("new", "Look for a new version", None)?).item(&item("problems", "Known problems", None)?).separator().item(&item("folder", "Open the folder with my progress", None)?);
    let help = if MAC { help } else { help.separator().item(&about()?) }.build()?;
    #[cfg(target_os = "macos")] { let _ = window.set_as_windows_menu_for_nsapp(); let _ = help.set_as_help_menu_for_nsapp(); }
    let all: [&Submenu<Wry>; 5] = [&first, &edit, &view, &window, &help]; let m = Menu::new(app)?; for s in all { m.append(s)?; } Ok(m)
}

pub fn chosen(app: &AppHandle, id: &str) {
    let me = app.state::<App>(); let Some(w) = app.get_webview_window(MAIN) else { return }; let go = |hash: &str| { show(app); let _ = w.eval(format!("location.hash='{hash}'")); };
    let size = |by: Option<i32>| { let mut z = me.zoom.lock().unwrap(); *z = by.map_or(0, |by| (*z + by).clamp(-4, 8)); let _ = w.set_zoom(1.2f64.powi(*z)); };
    match id {
        "settings" => go("#/settings"), "home" => go("#/"), "other" => crate::ask_server(app, ""), "back" => crate::use_this_computer(app), "quit" => app.exit(0),
        "reload" => crate::load(app, true), "size-0" => size(None), "size-up" => size(Some(1)), "size-down" => size(Some(-1)), "full" => { let _ = w.set_fullscreen(!w.is_fullscreen().unwrap_or(false)); }
        "guide" => ask::browse(&format!("{REPO}/blob/alpha/docs/GUIDE.md")), "about-app" => ask::browse(&format!("{REPO}/blob/alpha/docs/DESKTOP.md")), "new" => ask::browse(&format!("{REPO}/releases")), "problems" => ask::browse(&format!("{REPO}/issues")),
        "folder" => ask::folder(&me.home), _ => {}
    }
}
