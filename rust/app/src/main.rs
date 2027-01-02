// Kakueki's desktop app: the same screens as everywhere else, in the system's own web engine, with the Rust server behind them.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod ask;
mod carry;
#[cfg(feature = "drive")] mod drive;
mod may;
mod menu;
mod rules;

use ask::{Level, ask, browse, sorry, tell};
use carry::Carried;
use kakueki_device::{Device, RING};
use kakueki_server::{AnyError, Config, Gone, Server, admin::Host, engines, http, log};
use rules::{Area, Home, ID, answer_of, connect_page, explain, is_note, looks_like_kakueki, may_ask, opens_outside, pick_port, place, server_address};
use serde_json::{Value, json};
use std::{fs, path::{Path, PathBuf}, sync::{Arc, Mutex, RwLock, atomic::{AtomicU64, Ordering::SeqCst}}, time::{Duration, Instant}};
use tauri::{AppHandle, Manager, PhysicalPosition, Theme, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent, async_runtime, webview::{Color, DownloadEvent, NewWindowResponse, PageLoadEvent, PermissionResponse}};

#[cfg(not(feature = "drive"))] mod drive { pub const fn skip(_: &str) -> bool { false } }

const MAIN: &str = "main";
const ASKING: &str = "connect";
const QUIET: Duration = Duration::from_millis(400);
const LONG: Duration = Duration::from_secs(45);
const STUCK: Duration = Duration::from_secs(6);

/// The server on this computer, while it runs. Clearing `stay` and stopping the server frees the port.
struct Own { stay: Arc<Mutex<bool>>, now: Arc<Mutex<Option<Arc<Server>>>> }
/// What the app knows while it's open.
struct App { home: PathBuf, files: PathBuf, notes: Mutex<Value>, /** The address the window is kept on. */ at: RwLock<Url>, own: Mutex<Option<Own>>, /** Ends when the last server has closed its files. */ last: Mutex<Option<Gone>>, /** This time's port, once it's chosen. */ port: Mutex<Option<u16>>, zoom: Mutex<i32>, loads: AtomicU64, moves: AtomicU64 }
impl App {
    fn note(&self, k: &str) -> Value { self.notes.lock().unwrap()[k].clone() }
    fn remember(&self, k: &str, v: Value) { let mut n = self.notes.lock().unwrap(); if v.is_null() { n.as_object_mut().unwrap().remove(k); } else { n[k] = v; } save(&self.home, &n); }
    fn at(&self) -> Url { self.at.read().unwrap().clone() }
    fn elsewhere(&self) -> bool { !self.note("server").is_null() }
}
fn read(home: &Path) -> Value { fs::read(home.join("desktop.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).filter(Value::is_object).unwrap_or_else(|| json!({})) }
fn save(home: &Path, n: &Value) { let (f, new) = (home.join("desktop.json"), home.join("desktop.json.new")); if fs::write(&new, format!("{n:#}")).is_ok() { let _ = fs::rename(new, f); } }

fn main() {
    let (home, portable) = where_to_keep(); let mut made = tauri::generate_context!();
    // One window for each data folder. The installed app keeps its plain id, and every other copy gets one of its own.
    if portable { made.config_mut().identifier = own_id(&home); }
    #[cfg(feature = "drive")] drive::leash();
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .on_menu_event(|app, e| menu::chosen(app, e.id().as_ref()))
        .setup(move |app| { if let Err(e) = start(app.handle(), home, portable) { sorry("Kakueki couldn't start", &e.to_string()); end(app.handle(), 1) } Ok(()) })
        .build(made);
    match app { Ok(app) => app.run(|_app, _e| { #[cfg(target_os = "macos")] if let tauri::RunEvent::Reopen { has_visible_windows: false, .. } = _e { show(_app); } }), Err(e) => { sorry("Kakueki couldn't start", &e.to_string()); std::process::exit(1) } }
}
/// The folder for this copy's data, and if it's one of its own. Only a portable copy that can't keep its data has to ask.
fn where_to_keep() -> (PathBuf, bool) {
    #[cfg(feature = "drive")] if !cfg!(feature = "portable") { return (drive::home(), true); }
    let usual = || dirs::data_dir().expect("This computer has no folder for apps.").join(ID);
    let exe = std::env::current_exe().and_then(|p| p.canonicalize()).unwrap_or_default(); let marked = cfg!(feature = "portable") || exe.parent().is_some_and(|d| d.join("../Resources/portable").exists());
    let moved = match rules::portable_home(std::env::consts::OS, &exe, std::env::var_os("APPIMAGE").map(PathBuf::from).as_deref(), marked) { Home::Usual => return (usual(), false), Home::Beside(d) if rules::can_keep(&d) => return (plain(d), true), Home::Beside(_) => false, Home::Moved => true };
    let (title, why) = if moved { ("Move Kakueki first", "Your Mac opens a new download from a temporary place, so this portable copy can't keep your progress beside it yet. In Finder, drag Kakueki on its own into the folder or onto the USB stick where you'd like to keep it, then open it there.") } else { ("Kakueki can't save its data here", "This portable copy keeps your progress in a folder beside it, and it can't write to this one. Move it somewhere you can save files, then open it again.") };
    if ask(Level::Info, title, &format!("{why}\n\nOr keep your progress in this computer's own folder for apps."), &["Use this computer's own folder", "Quit"]) == 1 { std::process::exit(0); } (usual(), false)
}
/// Windows writes full paths as \\?\C:\…, which its web engine doesn't accept.
fn plain(p: PathBuf) -> PathBuf { p.to_str().and_then(|s| s.strip_prefix(r"\\?\")).filter(|s| !s.starts_with("UNC")).map_or(p.clone(), PathBuf::from) }
/// Linux wants each part of an id to begin with a letter.
fn own_id(home: &Path) -> String { format!("{ID}.copy{}", kakueki_server::accounts::hex(&fingerprint(home)[..6])) }
fn fingerprint(home: &Path) -> [u8; 16] { let mut k = [0; 16]; for (i, who) in ["a", "b"].iter().enumerate() { k[i * 8..][..8].copy_from_slice(&kakueki_server::voice::key(&home.to_string_lossy(), who)); } k }

fn show(app: &AppHandle) { if let Some(w) = app.get_webview_window(ASKING).or_else(|| app.get_webview_window(MAIN)) { let _ = w.unminimize(); let _ = w.show(); let _ = w.set_focus(); } }
/// Before there's a window, asking the app to end may not be enough on Windows: it stayed open unseen, and opening it again did nothing.
fn quit(app: &AppHandle) { if app.webview_windows().is_empty() { end(app, 0) } app.exit(0); #[cfg(windows)] std::thread::spawn(|| { std::thread::sleep(Duration::from_secs(1)); std::process::exit(0) }); }
fn end(app: &AppHandle, code: i32) -> ! { app.cleanup_before_exit(); std::process::exit(code) }

fn start(app: &AppHandle, home: PathBuf, portable: bool) -> Result<(), AnyError> {
    fs::create_dir_all(&home)?; let mut notes = read(&home);
    if tauri::webview_version().is_err() {
        if ask(Level::Error, "Kakueki needs one more part", "This computer doesn't have the web engine that Kakueki shows its pages with. On Windows it's Microsoft's WebView2, which is free. Install it, then open Kakueki again.", if cfg!(windows) { &["Get WebView2", "Quit"] } else { &["Quit"] }) == 0 && cfg!(windows) { browse("https://developer.microsoft.com/microsoft-edge/webview2/"); } quit(app); return Ok(());
    }
    if !move_in(&home, &mut notes, portable) { quit(app); return Ok(()); } save(&home, &notes);
    #[cfg(feature = "portable")] let files = kakueki_pack::unpack(include_bytes!(concat!(env!("OUT_DIR"), "/pack.bin")), env!("KAKUEKI_PACK"), &home.join("app"))?;
    #[cfg(not(feature = "portable"))] let files = app.path().resource_dir()?.join("inside");
    let other = notes["server"].as_str().and_then(server_address);
    app.manage(App { home, files, notes: Mutex::new(notes), at: RwLock::new(other.clone().unwrap_or(Url::parse("http://127.0.0.1/")?)), own: Mutex::new(None), last: Mutex::new(None), port: Mutex::new(None), zoom: Mutex::new(0), loads: AtomicU64::new(0), moves: AtomicU64::new(0) });
    if other.is_none() { app.state::<App>().remember("server", Value::Null); if !use_own(app)? { quit(app); return Ok(()); } }
    app.manage(Device::new(may::Full(app.clone()))); if !drive::skip("menu") { app.set_menu(menu::build(app, other.is_some())?)?; } window(app)
}
/// Brings progress over from the Electron app. No means the person would rather stop here.
fn move_in(home: &Path, notes: &mut Value, portable: bool) -> bool {
    #[cfg(feature = "drive")] let old = drive::old_home(); #[cfg(not(feature = "drive"))] let old = if portable { None } else { carry::old_home() };
    if old.is_none() && portable && let Err(e) = carry::keep_copy(home, notes) { sorry("Kakueki couldn't make a copy of your progress", &format!("It makes one before it opens progress from an older version. There may not be enough room.\n\n{e}")); return false; }
    let Some(old) = old else { return true };
    loop {
        let (title, more, buttons): (_, _, &[&str]) = match carry::carry(&old, home, notes) {
            Ok(Carried::Nothing) => return true,
            Ok(Carried::Yes(_)) => { save(home, notes); tell("Your progress is here", "Kakueki copied it from the version you used before. Sign in with the same name and password.\n\nThe older version's own copy is still on this computer. Anything you do there from now on won't show up here."); return true; }
            Ok(Carried::Open) => ("Close the older Kakueki first", "It's still open. Close it, so that this version can copy all of your progress.".to_string(), &["Try again", "Quit"]),
            Err(e) => ("Kakueki couldn't copy your progress", format!("Your progress is safe in the older version's folder:\n{}\n\n{e}", old.display()), &["Try again", "Start without it", "Quit"]),
        };
        let pick = ask(Level::Warning, title, &more, buttons); 
        if pick == buttons.len() - 1 { return false; }
        if pick == 1 { return true; }
    }
}

// ---- The server on this computer
/// Starts it, and points the window at it. No means it can't start and the person chose to quit.
fn use_own(app: &AppHandle) -> Result<bool, AnyError> {
    let me = app.state::<App>(); let now = *me.port.lock().unwrap();
    let (l, port, guest) = pick_port(now.map(u64::from).or(me.note("port").as_u64()))?; *me.port.lock().unwrap() = Some(port);
    if guest { tell("Another program is using Kakueki's usual address", "Kakueki will use a different one for now, so you may need to sign in again. Your progress is safe."); } else if now.is_none() { me.remember("port", json!(port)); }
    let Some(first) = open_server(app) else { return Ok(false) }; let own = Own { stay: Arc::new(Mutex::new(true)), now: Arc::new(Mutex::new(Some(first.clone()))) }; let (stay, seen, app2) = (own.stay.clone(), own.now.clone(), app.clone());
    *me.at.write().unwrap() = Url::parse(&format!("http://127.0.0.1:{port}/"))?; *me.own.lock().unwrap() = Some(own);
    // The server stops when it's asked to restart, and then it's opened again on the same port. `l` holds the port in between.
    async_runtime::spawn(async move { let mut server = first; let l = match tokio::net::TcpListener::from_std(l) { Ok(l) => Arc::new(l), Err(e) => { log::error(e); return quit(&app2); } }; loop {
        if let Err(e) = http::serve(l.clone(), server.clone()).await { eprintln!("{e}"); tokio::time::sleep(Duration::from_secs(1)).await; }
        *seen.lock().unwrap() = None; http::finish(server).await; if !*stay.lock().unwrap() { break; }
        let (tx, rx) = tokio::sync::oneshot::channel(); let app3 = app2.clone(); let _ = app2.run_on_main_thread(move || { let _ = tx.send(open_server(&app3)); });
        match rx.await { Ok(Some(s)) => { *seen.lock().unwrap() = Some(s.clone()); if !*stay.lock().unwrap() { break; } server = s; } _ => { quit(&app2); break; } }
    } });
    Ok(true)
}
fn open_server(app: &AppHandle) -> Option<Arc<Server>> {
    let me = app.state::<App>(); #[cfg(feature = "drive")] let (voice, isolated) = (drive::voice(), std::env::var_os("KAKUEKI_TEST_APART").is_none()); #[cfg(not(feature = "drive"))] let (voice, isolated) = (vec![], true);
    loop {
        // Two servers must never have the same files open. The last one is nearly always gone by now.
        let end = Instant::now() + Duration::from_secs(10); let busy = loop { match &*me.last.lock().unwrap() { Some(g) if !g.yet() => {} _ => break false } if Instant::now() > end { break true; } std::thread::sleep(Duration::from_millis(20)); };
        #[cfg(feature = "drive")] drive::note("opening", if busy { "while the last one is still there" } else { "alone" });
        let config = Config { client: me.files.join("client"), course: me.files.join("course"), strokes: me.files.join("strokes.json"), data: me.home.join("data"), voice: voice.clone(), desktop: true, isolated };
        match if busy { Err("Kakueki is still finishing something. Wait a moment, then try again.".into()) } else { Server::open(config) } {
            Ok(s) => {
                s.with_programs(engines::set_up(&me.home.join("data"), &voice, Arc::new(|t| log::info(t)))); *me.last.lock().unwrap() = Some(s.gone()); let s = Arc::new(s); let weak = Arc::downgrade(&s);
                s.hosted_by(Host { signup: false, restart: Some(Arc::new(move || if let Some(s) = weak.upgrade() { s.stop(); })) }); return Some(s);
            }
            Err(e) => match ask(Level::Error, "Kakueki can't open its files", &format!("Your progress is in a folder on this computer, and nothing in it was deleted.\n\n{e}"), &["Try again", "Open the data folder", "Quit"]) { 0 => {} 1 => { ask::folder(&me.home); return None; } _ => return None },
        }
    }
}
fn stop_own(app: &AppHandle) { if let Some(o) = app.state::<App>().own.lock().unwrap().take() { *o.stay.lock().unwrap() = false; if let Some(s) = &*o.now.lock().unwrap() { s.stop(); } } }

// ---- The window
fn outside(app: &AppHandle, url: &Url) { if opens_outside(url, &app.state::<App>().at()) { browse(url.as_str()); } }
fn window(app: &AppHandle) -> Result<(), AnyError> {
    let me = app.state::<App>(); let (a, b, saved) = (app.clone(), app.clone(), me.note("window"));
    let mut screens: Vec<_> = app.primary_monitor()?.into_iter().collect(); screens.extend(app.available_monitors()?);
    let areas: Vec<_> = screens.iter().map(|m| { let (r, s) = (m.work_area(), m.scale_factor()); Area { x: r.position.x as f64 / s, y: r.position.y as f64 / s, w: r.size.width as f64 / s, h: r.size.height as f64 / s } }).collect(); let p = place(&saved, &areas);
    let w = WebviewWindowBuilder::new(app, MAIN, WebviewUrl::External(me.at())).title("Kakueki").inner_size(p.size.0, p.size.1).min_inner_size(p.least.0, p.least.1).prevent_overflow().visible(false)
        .initialization_script(may::script(me.port.lock().unwrap().map(u64::from).or(me.note("port").as_u64())))
        // Every page is kept on Kakueki's own address.
        .on_navigation(move |u| { if u.scheme() == RING { if let Some(w) = a.get_webview_window(MAIN) { a.state::<Device>().rung(&w); } return false; } let stay = u.origin() == a.state::<App>().at().origin() || is_note(u); if !stay { outside(&a, u); } stay })
        .on_new_window(move |u, _| { outside(&b, &u); NewWindowResponse::Deny })
        .on_permission_request(|_, kind| { let yes = may_ask(kind); #[cfg(feature = "drive")] drive::note("asked for", &format!("{kind} {yes}")); if yes { PermissionResponse::Allow } else { PermissionResponse::Deny } })
        .on_download(|w, e| download(w.app_handle(), e))
        .on_page_load(|w, e| if e.event() == PageLoadEvent::Finished && !w.app_handle().state::<App>().elsewhere() { let _ = w.show(); });
    // A Mac keeps web data in the person's Library, by app. Elsewhere it goes beside the progress. A portable copy on a Mac gets a part of its own there.
    #[cfg(not(target_os = "macos"))] let w = w.data_directory(me.home.join("web"));
    #[cfg(target_os = "macos")] let w = if app.config().identifier == ID { w } else { w.profile_identifier(web_id(&me)) };
    #[cfg(windows)] let w = w.zoom_hotkeys_enabled(!drive::skip("zoom"));
    #[cfg(feature = "drive")] let w = drive::prepare(w);
    let w = w.build()?;
    if !drive::skip("theme") && matches!(w.theme(), Ok(Theme::Dark)) { let _ = w.set_background_color(Some(Color(20, 33, 43, 255))); }
    if let Some((i, x, y)) = p.at { let s = screens[i].scale_factor(); let _ = w.set_position(PhysicalPosition::new((x * s).round() as i32, (y * s).round() as i32)); }
    // Windows adds the menu after making the window, and takes its height from the page. Without this, the window would be that much shorter each time it opens. A narrow window's menu has two lines, which only shows once it's there.
    #[cfg(windows)] if let (Ok(s), Ok(mut now), Ok(all)) = (w.scale_factor(), w.inner_size(), w.outer_size()) {
        let most = areas.get(p.at.map_or(0, |a| a.0)).map_or(u32::MAX, |a| (a.h * s) as u32); let want = ((p.size.1 * s).round() as u32).min(now.height + most.saturating_sub(all.height)); let mut ask = now.height;
        for _ in 0..2 { if now.height >= want { break; } ask += want - now.height; let _ = w.set_size(tauri::PhysicalSize::new(now.width, ask)); now = w.inner_size()?; }
    }
    if saved["full"] == true { let _ = w.maximize(); }
    // WebKitGTK has no microphone until it's told to have one.
    #[cfg(target_os = "linux")] w.with_webview(|v| { use webkit2gtk::{SettingsExt, WebViewExt}; if let Some(s) = WebViewExt::settings(&v.inner()) { s.set_enable_media_stream(true); } #[cfg(feature = "drive")] drive::watch_loads(&v.inner()); v.inner().reload(); })?;
    #[cfg(windows)] w.with_webview(|v| if let Err(e) = unsafe { edge(&v.controller()) } { eprintln!("{e}"); })?;
    #[cfg(feature = "drive")] drive::start(&w);
    let (w2, app2) = (w.clone(), app.clone());
    w.on_window_event(move |e| match e {
        WindowEvent::Moved(_) | WindowEvent::Resized(_) => { let (w, app) = (w2.clone(), app2.clone()); let n = app.state::<App>().moves.fetch_add(1, SeqCst) + 1; async_runtime::spawn(async move { tokio::time::sleep(QUIET).await; if app.state::<App>().moves.load(SeqCst) == n { keep_place(&w); } }); }
        WindowEvent::CloseRequested { .. } => keep_place(&w2), WindowEvent::Destroyed => quit(&app2), _ => {}
    });
    if !drive::skip("watch") { watch(app); } Ok(())
}
#[cfg(target_os = "macos")] fn web_id(me: &App) -> [u8; 16] {
    let saved = me.note("web").as_str().and_then(|s| u128::from_str_radix(s, 16).ok()); let id = saved.unwrap_or_else(|| u128::from_be_bytes(kakueki_server::accounts::random())); if saved.is_none() { me.remember("web", json!(format!("{id:032x}"))); } id.to_be_bytes()
}
fn keep_place(w: &tauri::WebviewWindow) {
    let (Ok(size), Ok(at), Ok(s), Ok(full), Ok(false), Ok(false)) = (w.inner_size(), w.outer_position(), w.scale_factor(), w.is_maximized(), w.is_fullscreen(), w.is_minimized()) else { return }; let me = w.state::<App>(); let mut n = me.note("window"); if !n.is_object() { n = json!({}); }
    if !full && size.width > 0 { let (size, at) = (size.to_logical::<f64>(s), at.to_logical::<f64>(s)); for (k, v) in [("x", at.x), ("y", at.y), ("width", size.width), ("height", size.height)] { n[k] = json!(v.round()); } } n["full"] = json!(full); me.remember("window", n);
}
/// Edge would offer to go on past a bad certificate. This doesn't.
#[cfg(windows)] unsafe fn edge(c: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Controller) -> windows_core::Result<()> {
    use webview2_com::{Microsoft::Web::WebView2::Win32::*, ServerCertificateErrorDetectedEventHandler}; use windows_core::Interface; let mut token = 0;
    unsafe { c.CoreWebView2()?.cast::<ICoreWebView2_14>()?.add_ServerCertificateErrorDetected(&ServerCertificateErrorDetectedEventHandler::create(Box::new(|_, a| { if let Some(a) = a { a.SetAction(COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_CANCEL)?; } Ok(()) })), &mut token) }
}
fn downloads(app: &AppHandle) -> tauri::Result<PathBuf> { #[cfg(feature = "drive")] { let _ = app; Ok(drive::home()) } #[cfg(not(feature = "drive"))] app.path().download_dir() }

/// Files go in Downloads. A Flatpak or Snap can't see that, so there they wait in the app's own folder until the person has said where they belong.
fn download(app: &AppHandle, e: DownloadEvent<'_>) -> bool {
    let waiting = ask::shut_in().then(|| app.state::<App>().home.join("waiting"));
    match e {
        DownloadEvent::Requested { destination, .. } => {
            let dir = match &waiting { Some(d) => fs::create_dir_all(d).is_ok().then(|| d.clone()), None => downloads(app).ok() };
            let (Some(name), Some(dir)) = (destination.file_name().map(|n| n.to_owned()), dir) else { return waiting.is_none() }; *destination = rules::free_name(&dir, Path::new(&name));
        }
        #[cfg(target_os = "linux")] DownloadEvent::Finished { path, success, .. } if let Some(dir) = waiting => {
            let Some(at) = path.filter(|p| p.starts_with(&dir)) else { return true }; if !success { let _ = fs::remove_file(at); }
            else { let a = app.clone(); std::thread::spawn(move || { let _ = a.run_on_main_thread(move || if let Err(e) = ask::save_as(&at) { sorry("That file couldn't be saved", &format!("Try again, and choose another place.\n\n{e}")); }); }); }
        }
        _ => {}
    }
    true
}

/// Waits for the page to be there, then shows it. These engines don't say when a page can't be reached, so with another server the app looks for itself.
fn watch(app: &AppHandle) {
    let app = app.clone(); let n = app.state::<App>().loads.fetch_add(1, SeqCst) + 1;
    async_runtime::spawn(async move {
        let (me, began) = (app.state::<App>(), Instant::now()); let at = me.at(); let (mut looked, mut tries) = (None, 0); let look = at.clone(); let mut looking = async_runtime::spawn_blocking(move || status(&look)); tokio::time::sleep(QUIET).await;
        while me.loads.load(SeqCst) == n {
            let Some(w) = app.get_webview_window(MAIN) else { return }; let (tx, rx) = tokio::sync::oneshot::channel(); let tx = Mutex::new(Some(tx));
            let _ = w.eval_with_callback(format!("location.origin==={:?}&&!!document.getElementById('app')&&!window.__before", at.origin().ascii_serialization()), move |s| { if let Some(tx) = tx.lock().unwrap().take() { let _ = tx.send(s == "true"); } });
            if matches!(tokio::time::timeout(Duration::from_secs(2), rx).await, Ok(Ok(true))) { let _ = w.show(); return; }
            if looked.is_none() && let Ok(r) = tokio::time::timeout(Duration::from_millis(50), &mut looking).await { looked = Some(r.unwrap_or(false)); }
            let gone = began.elapsed(); if me.elsewhere() && (looked == Some(false) && gone > Duration::from_secs(4) || gone > LONG) { let app2 = app.clone(); let _ = app.run_on_main_thread(move || lost(&app2)); return; }
            if gone > LONG { let _ = w.show(); return; }
            // WebKitGTK sometimes starts on our page and never gets there, when its service worker doesn't wake up. Asking again is enough, or forgetting the worker. Our own server is always quick.
            if !me.elsewhere() && looked == Some(true) && gone > STUCK * (tries + 1) { tries += 1; unstick(&w, at.clone(), tries > 1); }
            tokio::time::sleep(QUIET).await;
        }
    });
}
/// Asks for the page again. `forget` also takes away the service workers, which come back with the page.
fn unstick(w: &tauri::WebviewWindow, at: Url, forget: bool) {
    #[cfg(feature = "drive")] drive::note("asked again for", &format!("{at} {forget}"));
    #[cfg(target_os = "linux")] { let w2 = w.clone(); let _ = w.with_webview(move |v| {
        use webkit2gtk::{WebContextExt, WebViewExt, WebsiteDataManagerExtManual, WebsiteDataTypes}; let v = v.inner(); v.stop_loading();
        let Some(d) = v.context().and_then(|c| c.website_data_manager()).filter(|_| forget) else { return v.load_uri(at.as_str()) };
        d.clear(WebsiteDataTypes::SERVICE_WORKER_REGISTRATIONS, gtk::glib::TimeSpan(0), None::<&gtk::gio::Cancellable>, move |_| { let _ = w2.navigate(at); });
    }); }
    #[cfg(not(target_os = "linux"))] { let _ = forget; let _ = w.navigate(at); }
}
/// Goes to Kakueki's first page, or loads this one again. If that fails, WebKit leaves the old page up, so it's marked first: only a page without the mark is a new one.
fn load(app: &AppHandle, again: bool) { if let Some(w) = app.get_webview_window(MAIN) { let _ = w.eval("window.__before=1"); let _ = if again { w.reload() } else { w.navigate(app.state::<App>().at()) }; watch(app); } }
fn lost(app: &AppHandle) {
    let to = app.state::<App>().at(); match ask(Level::Warning, "Kakueki can't reach that server", &format!("{} isn't answering. Check that it's on and that you're connected.", to.origin().ascii_serialization()), &["Try again", "Use this computer instead", "Quit"]) { 0 => load(app, false), 1 => use_this_computer(app), _ => quit(app) }
}

// ---- Another Kakueki server
/// Asks for its address, in a small window of its own.
fn ask_server(app: &AppHandle, error: &str) {
    if let Some(w) = app.get_webview_window(ASKING) { let _ = w.set_focus(); if !error.is_empty() { let _ = w.eval(explain(error)); } return; }
    let page = connect_page(app.state::<App>().note("server").as_str().unwrap_or("").trim_end_matches('/')); let a = app.clone();
    let b = WebviewWindowBuilder::new(app, ASKING, WebviewUrl::External(page)).title("Use another Kakueki server").inner_size(520.0, 430.0).min_inner_size(320.0, 300.0).prevent_overflow().maximizable(false).minimizable(false)
        .on_navigation(move |u| { if let Some(t) = answer_of(u) { connect(&a, t); } u.as_str().starts_with("data:text/html;charset=utf-8,") }).on_new_window(|_, _| NewWindowResponse::Deny).on_permission_request(|_, _| PermissionResponse::Deny).on_download(|_, _| false);
    #[cfg(not(target_os = "macos"))] let b = b.data_directory(app.state::<App>().home.join("web"));
    #[cfg(feature = "drive")] let b = drive::prepare(b);
    let b = match app.get_webview_window(MAIN) { Some(w) => b.parent(&w), None => Ok(b) };
    match b.and_then(|b| b.build()) { Ok(w) => { #[cfg(not(target_os = "macos"))] let _ = w.remove_menu(); let _ = w.set_focus(); } Err(e) => sorry("Kakueki couldn't open that window", &e.to_string()) }
}
fn connect(app: &AppHandle, text: String) {
    let app = app.clone();
    async_runtime::spawn(async move {
        let to = server_address(&text); let no = match &to { None => "That doesn't look like a web address. It usually starts with https://.", Some(u) => { let u = u.clone(); if async_runtime::spawn_blocking(move || status(&u)).await.unwrap_or(false) { "" } else { "There's no Kakueki server answering there. Check the address, and that you can reach it from this computer." } } };
        let app2 = app.clone(); let _ = app.run_on_main_thread(move || {
            let Some(asking) = app2.get_webview_window(ASKING) else { return }; let (true, Some(to)) = (no.is_empty(), to) else { return ask_server(&app2, no) };
            let me = app2.state::<App>(); may::forget(&me); me.remember("server", json!(to.origin().ascii_serialization())); *me.at.write().unwrap() = to; if let Ok(m) = menu::build(&app2, true) { let _ = app2.set_menu(m); } let _ = asking.close(); load(&app2, false); stop_own(&app2);
        });
    });
}
fn use_this_computer(app: &AppHandle) {
    let me = app.state::<App>(); if !me.elsewhere() { return; } me.remember("server", Value::Null);
    match use_own(app) { Ok(true) => {} Ok(false) => return quit(app), Err(e) => { sorry("Kakueki couldn't start", &e.to_string()); return quit(app); } } if let Ok(m) = menu::build(app, false) { let _ = app.set_menu(m); } load(app, false);
}
/// If a Kakueki answers there. Certificates are judged the way the system does it, so a home server's own certificate works if this computer trusts it. Redirects aren't followed.
#[allow(deprecated)] // ring has no protection against future quantum computers. This only reads a public page, and sends nothing of the person's.
fn status(at: &Url) -> bool {
    use ureq::tls::{RootCerts, TlsConfig}; let tls = TlsConfig::builder().root_certs(RootCerts::PlatformVerifier).unversioned_rustls_crypto_provider(Arc::new(rustls::crypto::aws_lc_rs::default_provider())).build();
    let r = ureq::Agent::config_builder().timeout_global(Some(Duration::from_secs(10))).max_redirects(0).tls_config(tls).build().new_agent().get(at.join("api/status").unwrap().as_str()).call();
    r.ok().filter(|r| r.status() == 200).and_then(|mut r| r.body_mut().with_config().limit(1 << 20).read_to_string().ok()).and_then(|t| serde_json::from_str(&t).ok()).is_some_and(|s| looks_like_kakueki(&s))
}

#[test] fn ids() { let all: std::collections::HashSet<_> = (0..50).map(|n| own_id(Path::new(&format!("/usb {n}/Kakueki Data")))).collect(); assert_eq!(all.len(), 50); for id in all { assert!(id.split('.').all(|p| p.starts_with(|c: char| c.is_ascii_alphabetic()) && p.chars().all(|c| c.is_ascii_alphanumeric())), "{id}"); } }
