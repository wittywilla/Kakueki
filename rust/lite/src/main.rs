// Kakueki Lite: a window for a Kakueki server. There's no course, voice or server in it.
//
// It shows one page at a time, and trusts only its own. The connect screen (mobile/shared, the same as on phones) can ask the app for the few things in `answer`.
// A server's page can call nothing: there are no Tauri commands at all, and `serve` answers nobody while a server is open. It can leave a question about permissions or reminders, which rust/device reads and may.rs answers.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod check;
mod desk;
#[cfg(feature = "drive")] mod drive;
mod may;
mod menu;
mod server;

use desk::{Area, Home, Kind, ask, browse, sorry};
use kakueki_device::{Device, Permission};
use serde_json::{Value, json};
use server::Server;
use std::{collections::HashMap, fs, path::{Path, PathBuf}, sync::{Mutex, atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering::SeqCst}, mpsc}, thread, time::{Duration, Instant}};
use tauri::{AppHandle, Manager, PhysicalPosition, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent, http::{Request, Response}, webview::{Color, DownloadEvent, NewWindowResponse, PageLoadEvent, PermissionKind, PermissionResponse}};

type AnyError = Box<dyn std::error::Error>;
const MAIN: &str = "main";
/// The phones' id for Lite, and not the full app's, so the two never share anything.
const ID: &str = "app.kakueki.client";
const SCHEME: &str = "kakueki-lite";
/// Where the app's own pages are. Windows can't have a scheme of its own, so there it's a name that never leaves the computer.
const OURS: &str = if cfg!(windows) { "http://kakueki-lite.localhost/" } else { "kakueki-lite://localhost/" };
/// client/stores.js reads the store, and client/app.js the last part, which adds "Change server" to Settings.
const WHO: &str = concat!("KakuekiApp/", env!("CARGO_PKG_VERSION"), " (github) KakuekiClient/1");

/// What's in the window: the connect screen, with the reason if a server couldn't be reached, or a server.
enum Now { Connect(Option<&'static str>), Open(Server) }
struct App { home: PathBuf, notes: Mutex<Value>, now: Mutex<Now>, /** Proves that a question comes from the connect screen. */ key: String, loads: AtomicU64, moves: AtomicU64, /** The person said no to the microphone, this time. */ no_mic: AtomicBool, /** If the server that's open has answered. */ reached: AtomicBool, /** Times a server has asked about the microphone after a no. */ again: AtomicU32, links: Mutex<Budget>, files: Mutex<Budget>, saving: Mutex<HashMap<String, PathBuf>> }
impl App {
    fn note(&self, k: &str) -> Value { self.notes.lock().unwrap()[k].clone() }
    fn remember(&self, k: &str, v: Value) { let mut n = self.notes.lock().unwrap(); if v.is_null() { n.as_object_mut().unwrap().remove(k); } else { n[k] = v; } keep(&self.home, &n); }
    fn open(&self) -> Option<Server> { if let Now::Open(s) = &*self.now.lock().unwrap() { Some(s.clone()) } else { None } }
    fn saved(&self) -> Option<Server> { self.note("server").as_str().and_then(Server::of) }
}
/// Settings are written beside the old ones first, so a computer that stops halfway still has one good copy.
fn keep(home: &Path, notes: &Value) { let (f, new) = (home.join("lite.json"), home.join("lite.json.new")); if fs::write(&new, format!("{notes:#}")).is_ok() { let _ = fs::rename(new, f); } }
fn kept(home: &Path) -> Value { fs::read(home.join("lite.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).filter(Value::is_object).unwrap_or_else(|| json!({})) }
/// So that a page can't bury the person in browser tabs or files: five at once, then one every five seconds.
struct Budget { left: f64, at: Instant }
impl Budget { fn new() -> Mutex<Self> { Mutex::new(Self { left: 5.0, at: Instant::now() }) } fn take(&mut self) -> bool { self.left = (self.left + self.at.elapsed().as_secs_f64() / 5.0).min(5.0); self.at = Instant::now(); let ok = self.left >= 1.0; if ok { self.left -= 1.0; } ok } }

fn main() {
    let (home, own) = where_to_keep(); let mut made = tauri::generate_context!();
    // One window for each data folder. The installed app keeps its plain id, and every other copy gets one of its own. Linux makes a D-Bus name of it, where no part may start with a digit.
    if own { made.config_mut().identifier = format!("{ID}.p{:016x}", fingerprint(&home)); }
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .register_asynchronous_uri_scheme_protocol(SCHEME, |c, r, to| { let app = c.app_handle().clone(); serve(&app, &r, move |a| to.respond(a)); })
        .on_menu_event(|app, e| menu::chosen(app, e.id().as_ref()))
        .setup(move |app| { if let Err(e) = start(app.handle(), home) { sorry("Kakueki Lite couldn't start", &e.to_string()); end(app.handle(), 1) } Ok(()) })
        .build(made);
    match app { Ok(app) => app.run(|_, _| {}), Err(e) => { sorry("Kakueki Lite couldn't start", &e.to_string()); std::process::exit(1) } }
}
/// The folder for this copy's data, and if it's one of its own. Only a portable copy that can't keep its data has to ask.
fn where_to_keep() -> (PathBuf, bool) {
    #[cfg(feature = "drive")] if !cfg!(feature = "portable") { return (drive::home(), true); }
    let usual = || dirs::data_dir().expect("This computer has no folder for apps.").join(ID); let exe = std::env::current_exe().and_then(|p| p.canonicalize()).unwrap_or_default();
    let marked = cfg!(feature = "portable") || cfg!(target_os = "macos") && exe.parent().is_some_and(|d| d.join("../Resources/portable").exists()); let image = std::env::var_os("APPIMAGE").map(PathBuf::from);
    let moved = match desk::portable_home(std::env::consts::OS, &exe, image.as_deref(), marked, "Kakueki Lite Data") { Home::Usual => return (usual(), false), Home::Beside(d) if desk::can_keep(&d) => return (plain(d), true), Home::Beside(_) => false, Home::Moved => true };
    let (title, why) = if moved { ("Move Kakueki Lite first", "Your Mac opens a new download from a temporary place, so this portable copy can't keep its settings beside it yet. In Finder, drag Kakueki Lite on its own into the folder or onto the USB stick where you'd like to keep it, then open it there.") } else { ("Kakueki Lite can't save its settings here", "This portable copy keeps its settings in a folder beside it, and it can't write to this one. Move it somewhere you can save files, then open it again.") };
    if ask(Kind::Info, title, &format!("{why}\n\nOr keep them in this computer's own folder for apps."), &["Use this computer's own folder", "Quit"]) == 1 { std::process::exit(0); } (usual(), false)
}
/// Windows writes full paths as \\?\C:\…, which its web engine doesn't accept.
fn plain(p: PathBuf) -> PathBuf { p.to_str().and_then(|s| s.strip_prefix(r"\\?\")).filter(|s| !s.starts_with("UNC")).map_or(p.clone(), PathBuf::from) }
fn fingerprint(home: &Path) -> u64 { home.to_string_lossy().bytes().fold(0xcbf2_9ce4_8422_2325, |h, b| (h ^ b as u64).wrapping_mul(0x100_0000_01b3)) }
fn random() -> u128 { let mut b = [0; 16]; getrandom::fill(&mut b).expect("This computer gave no random numbers."); u128::from_be_bytes(b) }

fn show(app: &AppHandle) { if let Some(w) = app.get_webview_window(MAIN) { let _ = w.unminimize(); let _ = w.show(); let _ = w.set_focus(); } }

/// On Windows, Tauri only stops once Windows has asked it to repaint, and with no window that may never come. Lite would stay open unseen, and opening it again would do nothing. So it stops by itself if Tauri hasn't.
fn quit(app: &AppHandle) { app.exit(0); #[cfg(windows)] thread::spawn(|| { thread::sleep(Duration::from_secs(1)); std::process::exit(0) }); }
/// For when there's no window yet.
fn end(app: &AppHandle, code: i32) -> ! { app.cleanup_before_exit(); std::process::exit(code) }
fn start(app: &AppHandle, home: PathBuf) -> Result<(), AnyError> {
    fs::create_dir_all(&home)?; let _ = fs::remove_dir_all(home.join(WAITING)); let notes = kept(&home);
    if tauri::webview_version().is_err() {
        if ask(Kind::Error, "Kakueki Lite needs one more part", "This computer doesn't have the web engine that Kakueki shows its pages with. On Windows it's Microsoft's WebView2, which is free. Install it, then open Kakueki Lite again.", if cfg!(windows) { &["Get WebView2", "Quit"] } else { &["Quit"] }) == 0 && cfg!(windows) { browse("https://developer.microsoft.com/microsoft-edge/webview2/"); } end(app, 0)
    }
    app.manage(App { home, notes: Mutex::new(notes), now: Mutex::new(Now::Connect(None)), key: format!("{:032x}", random()), loads: AtomicU64::new(0), moves: AtomicU64::new(0), no_mic: AtomicBool::new(false), reached: AtomicBool::new(false), again: AtomicU32::new(0), links: Budget::new(), files: Budget::new(), saving: Mutex::default() }); app.manage(Device::new(may::Lite(app.clone())));
    app.set_menu(menu::build(app, false)?)?; window(app)
}

// ---- The connect screen
/// The app's own pages, and the answers to what the connect screen asks. While a server is open there's nothing here at all.
fn serve(app: &AppHandle, r: &Request<Vec<u8>>, to: impl FnOnce(Response<Vec<u8>>) + Send + 'static) {
    const INDEX: &str = include_str!("../../../mobile/shared/index.html"); let me = app.state::<App>();
    let give = |status: u16, kind: &str, body: Vec<u8>| Response::builder().status(status).header("Content-Type", kind).header("Cache-Control", "no-store").header("X-Content-Type-Options", "nosniff").header("X-Frame-Options", "DENY").header("Content-Security-Policy", "frame-ancestors 'none'").header("Cross-Origin-Resource-Policy", "same-origin").body(body).unwrap();
    let none = move || give(404, "text/plain", vec![]); if me.open().is_some() { return to(none()); }
    let (kind, body): (_, &[u8]) = match r.uri().path() {
        "/" => return to(give(200, "text/html; charset=utf-8", with_bridge(INDEX, &me.key).into_bytes())),
        "/app" => {
            let asked: HashMap<_, _> = Url::parse(&format!("x://x/?{}", r.uri().query().unwrap_or_default())).map(|u| u.query_pairs().into_owned().collect()).unwrap_or_default(); if asked.get("key") != Some(&me.key) { return to(give(403, "text/plain", vec![])); }
            let Some(a) = asked.get("ask").and_then(|a| serde_json::from_str::<Value>(a).ok()) else { return to(none()) }; let id = a["id"].as_u64().unwrap_or(0);
            return answer(app, a["what"].as_str().unwrap_or_default(), a["url"].as_str().unwrap_or_default(), move |v| to(give(200, "text/javascript; charset=utf-8", format!("kakuekiReply({id},{v})").into_bytes())));
        }
        "/wait.html" => ("text/html; charset=utf-8", include_bytes!("../page/wait.html")), "/desktop.js" => ("text/javascript; charset=utf-8", include_bytes!("../page/desktop.js")),
        "/connect.js" => ("text/javascript; charset=utf-8", include_bytes!("../../../mobile/shared/connect.js")), "/address.js" => ("text/javascript; charset=utf-8", include_bytes!("../../../mobile/shared/address.js")), "/connect.css" => ("text/css; charset=utf-8", include_bytes!("../../../mobile/shared/connect.css")),
        "/mike-wave.svg" => ("image/svg+xml", include_bytes!("../../../mobile/shared/mike-wave.svg")), "/mike-think.svg" => ("image/svg+xml", include_bytes!("../../../mobile/shared/mike-think.svg")), _ => return to(none()),
    };
    to(give(200, kind, body.to_vec()));
}
/// The shared page, unchanged but for the script that lets it reach this app.
fn with_bridge(page: &str, key: &str) -> String { page.replacen("</title>", &format!("</title>\n<meta name=\"kakueki-key\" content=\"{key}\">"), 1).replacen("<script src=\"connect.js\">", "<script src=\"desktop.js\"></script>\n<script src=\"connect.js\">", 1) }

/// Everything the connect screen can ask for.
fn answer(app: &AppHandle, what: &str, url: &str, to: impl FnOnce(Value) + Send + 'static) {
    let me = app.state::<App>();
    match what {
        "start" => { let why = if let Now::Connect(w) = *me.now.lock().unwrap() { w } else { None }; to(json!({ "edition": "lite", "server": me.saved().map(|s| s.url.to_string()), "why": why, "camera": false, "needsHttps": true })); }
        "check" => { let Some(s) = Server::of(url) else { return to(json!({ "failed": "insecure" })) }; let a = app.clone(); thread::spawn(move || to(may::first_check(&a, &s))); }
        "open" | "demo" => { to(json!({})); if let Some(s) = Server::of(if what == "demo" { server::DEMO } else { url }) { let a = app.clone(); let _ = app.run_on_main_thread(move || open(&a, s)); } }
        "settings" => { thread::spawn(move || kakueki_device::system::open_settings(Permission::LocalNetwork, ID)); to(json!({})); }
        "browse" => { if url.starts_with("https://") && me.links.lock().unwrap().take() { browse(url); } to(json!({})); }
        _ => to(json!({})),
    }
}

// ---- Going from one to the other. Both are called on the main thread.
fn go(app: &AppHandle, now: Now, to: Url) {
    let me = app.state::<App>(); let open = matches!(now, Now::Open(_)); *me.now.lock().unwrap() = now; me.loads.fetch_add(1, SeqCst);
    if let Ok(m) = menu::build(app, open) { let _ = app.set_menu(m); }
    if let Some(w) = app.get_webview_window(MAIN) { let _ = w.navigate(to); }
    if open { watch(app); }
}
fn open(app: &AppHandle, s: Server) {
    let me = app.state::<App>(); if me.saved().as_ref() != Some(&s) { me.remember("mic", Value::Null); me.no_mic.store(false, SeqCst); me.remember("reminders", Value::Null); me.remember("studied", Value::Null); } me.reached.store(false, SeqCst); me.remember("server", s.url.as_str().into()); let to = s.url.clone(); go(app, Now::Open(s), to);
}
/// `why` is the reason the server couldn't be reached, if that's what brought us here.
fn choose(app: &AppHandle, why: Option<&'static str>) { go(app, Now::Connect(why), Url::parse(OURS).unwrap()); }
fn reload(app: &AppHandle) {
    let Some(w) = app.get_webview_window(MAIN) else { return }; if app.state::<App>().open().is_none() { let _ = w.reload(); return; }
    // The old page stays if the new one can't be reached, so it's marked to tell the two apart.
    let _ = w.eval("window.__leaving=true;location.reload()"); watch(app);
}

/// Sees to it that the server's page arrives. These engines don't say when a page can't be reached, so the app looks for it, and asks the server itself if it's late.
fn watch(app: &AppHandle) {
    let app = app.clone(); let me = app.state::<App>(); let Some(s) = me.open() else { return }; let n = me.loads.fetch_add(1, SeqCst) + 1;
    thread::spawn(move || {
        let me = app.state::<App>(); let (began, mut asked, mut said) = (Instant::now(), None, None); thread::sleep(Duration::from_millis(250));
        while me.loads.load(SeqCst) == n {
            let Some(w) = app.get_webview_window(MAIN) else { return }; let (tx, rx) = mpsc::channel(); let _ = w.eval_with_callback(format!("!window.__leaving&&location.href.startsWith({:?})&&!!document.getElementById('app')", s.url.as_str()), move |a| { let _ = tx.send(a == "true"); });
            if rx.recv_timeout(Duration::from_secs(2)) == Ok(true) { return; }
            let r = asked.get_or_insert_with(|| { let (tx, rx) = mpsc::channel(); let s = s.clone(); thread::spawn(move || tx.send(check::trouble(&check::check(&s)))); rx }); if let Ok(t) = r.try_recv() { said = Some((t, Instant::now())); }
            // A page kept for studying offline gets a moment to appear. One behind a certificate that can't be trusted doesn't.
            let why = match said { Some((Some("cert"), _)) => Some("cert"), Some((Some(w), at)) if at.elapsed() > Duration::from_secs(3) => Some(w), Some((None, at)) if at.elapsed() > Duration::from_secs(45) => Some("other"), None if began.elapsed() > Duration::from_secs(60) => Some("timeout"), _ => None };
            if why.is_some() { let a = app.clone(); let _ = app.run_on_main_thread(move || if a.state::<App>().loads.load(SeqCst) == n { choose(&a, why) }); return; }
            thread::sleep(Duration::from_millis(250));
        }
    });
}

// ---- The window
/// Web links open in the person's own browser. Anything else, such as file: or another program's links, is dropped.
fn outside(app: &AppHandle, u: &Url) { if u.scheme() == "https" && app.state::<App>().links.lock().unwrap().take() { browse(u.as_str()); } }
/// If the window may go there. A server's page stays on its server, and the connect screen stays where it is.
fn may_go(app: &AppHandle, u: &Url) -> bool {
    let me = app.state::<App>(); let Some(s) = me.open() else { return u.as_str().starts_with(OURS) };
    if s.owns(u) { watch(app); return true; }
    if u.scheme() == kakueki_device::RING { if let Some(w) = app.get_webview_window(MAIN) { app.state::<Device>().rung(&w); } return false; }
    let leave = u.scheme() == "kakueki-app" || s.is_demo() && s.shares_origin(u); // "Change server" in Settings, and the demo's own way out
    if leave { let a = app.clone(); thread::spawn(move || { let b = a.clone(); let _ = a.run_on_main_thread(move || if b.state::<App>().open().is_some() { choose(&b, None) }); }); return false; }
    // WebKitGTK asks about a file the page made, like the recovery code, as if it were a new page.
    if cfg!(target_os = "linux") && u.as_str().starts_with("data:text/plain") { return true; }
    outside(app, u); false
}
/// What the web engine asks about. Edge asks before a second file, such as an export after the recovery code. That's fine, because `save` checks and counts every file.
fn may_use(app: &AppHandle, kind: PermissionKind) -> PermissionResponse { if match kind { PermissionKind::Microphone => may::listen(app), PermissionKind::AutomaticDownloads => app.state::<App>().open().is_some(), _ => false } { PermissionResponse::Allow } else { PermissionResponse::Deny } }
/// Files go in Downloads, or where the person chooses in a Flatpak or Snap. They have to come from the server's page, and be of a kind that Kakueki makes: the recovery code, an export, a backup.
fn save(app: &AppHandle, e: DownloadEvent<'_>) -> bool {
    let me = app.state::<App>();
    match e {
        DownloadEvent::Requested { url, destination } => {
            let ours = me.open().is_some_and(|s| url.scheme() == "data" || s.owns(&url) || url.scheme() == "blob" && s.shares_origin(&url)); let Some(name) = destination.file_name().map(|n| n.to_string_lossy().trim_start_matches('.').to_string()) else { return false };
            if !ours || !is_ours(&name) || !me.files.lock().unwrap().take() { return false; } let Ok(dir) = (if desk::shut_in() { let d = me.home.join(WAITING); fs::create_dir_all(&d).map(|_| d).map_err(Into::into) } else { downloads(app) }) else { return false }; *destination = desk::free_name(&dir, Path::new(&name)); me.saving.lock().unwrap().insert(url.into(), destination.clone()); true
        }
        DownloadEvent::Finished { url, success, .. } => {
            let Some(at) = me.saving.lock().unwrap().remove(url.as_str()) else { return true }; let a = app.clone();
            thread::spawn(move || { let _ = a.run_on_main_thread(move || {
                let name = at.file_name().unwrap_or_default().to_string_lossy(); if !success { return sorry("That file couldn't be saved", &format!("{name} didn't arrive. Check that {} has room, then try again.", if desk::shut_in() { "this computer" } else { "your Downloads folder" })); }
                #[cfg(target_os = "linux")] if desk::shut_in() {
                    match desk::save_as(&at, &name) { None => {} Some(Ok(to)) => { ask(Kind::Info, "Saved", &format!("{} is in the place you chose.", to.file_name().unwrap_or_default().to_string_lossy()), &["OK"]); } Some(Err(e)) => sorry("That file couldn't be saved", &format!("{name} couldn't be put there: {e}. Try again, and choose another place.")) } return;
                }
                if ask(Kind::Info, "Saved", &format!("{name} is in your Downloads folder."), &["Show the folder", "OK"]) == 0 { desk::folder(at.parent().unwrap()); }
            }); }); true
        }
        _ => true,
    }
}
/// Where a file waits, in the app's own folder, until a Flatpak or Snap has asked where it should go.
const WAITING: &str = "waiting";
fn is_ours(name: &str) -> bool { Path::new(name).extension().is_some_and(|e| ["txt", "json", "db", "csv"].contains(&e.to_string_lossy().to_lowercase().as_str())) }
fn downloads(app: &AppHandle) -> tauri::Result<PathBuf> { #[cfg(feature = "drive")] { let _ = app; Ok(drive::home()) } #[cfg(not(feature = "drive"))] app.path().download_dir() }

fn window(app: &AppHandle) -> Result<(), AnyError> {
    let me = app.state::<App>(); let (a, b, c, d, saved, old) = (app.clone(), app.clone(), app.clone(), app.clone(), me.note("window"), me.saved());
    let mut screens: Vec<_> = app.primary_monitor()?.into_iter().collect(); screens.extend(app.available_monitors()?);
    let areas: Vec<_> = screens.iter().map(|m| { let (r, s) = (m.work_area(), m.scale_factor()); Area { x: r.position.x as f64 / s, y: r.position.y as f64 / s, w: r.size.width as f64 / s, h: r.size.height as f64 / s } }).collect(); let p = desk::place(&saved, &areas);
    let first = Url::parse(OURS)?.join(if old.is_some() { "wait.html" } else { "" })?; let first = if cfg!(windows) { Url::parse(&format!("{SCHEME}://localhost{}", first.path()))? } else { first }; let old = Mutex::new(old);
    // Windows' web engine can stop while it's starting, and then nothing ever says so. The window isn't there yet, so without this nobody would see anything at all.
    #[cfg(windows)] static UP: AtomicBool = AtomicBool::new(false); #[cfg(windows)] thread::spawn(|| loop {
        thread::sleep(Duration::from_secs(60)); if UP.load(SeqCst) { return; }
        match ask(Kind::Error, "Kakueki Lite can't open its window", "Microsoft's WebView2, which Kakueki shows its pages with, hasn't started. Try restarting your computer. If that doesn't help, install WebView2 again. It's free.", &["Get WebView2", "Keep waiting", "Quit"]) { 0 => browse("https://developer.microsoft.com/microsoft-edge/webview2/"), 1 => continue, _ => {} } std::process::exit(1)
    });
    let w = WebviewWindowBuilder::new(app, MAIN, WebviewUrl::CustomProtocol(first)).title("Kakueki Lite").inner_size(p.size.0, p.size.1).min_inner_size(p.least.0, p.least.1).prevent_overflow().visible(false).background_color(Color(23, 25, 48, 255)).disable_drag_drop_handler()
        .initialization_script(format!("if(!location.href.startsWith({OURS:?})&&!location.href.startsWith({:?})){{{}}}", server::DEMO, kakueki_device::SCRIPT)).on_navigation(move |u| may_go(&a, u))
        .on_new_window(move |u, _| { if b.state::<App>().open().is_some_and(|s| s.owns(&u)) { if let Some(w) = b.get_webview_window(MAIN) { thread::spawn(move || w.navigate(u)); } } else { outside(&b, &u); } NewWindowResponse::Deny })
        .on_permission_request(move |_, kind| { let r = may_use(&c, kind); #[cfg(feature = "drive")] drive::note("permission", &format!("{kind} {r}")); r })
        .on_download(move |_, e| save(&d, e))
        .on_page_load(move |w, e| if e.event() == PageLoadEvent::Finished { #[cfg(windows)] UP.store(true, SeqCst); let app = w.app_handle(); let _ = w.show(); menu::zoom(app); if let Some(s) = old.lock().unwrap().take() { let a = app.clone(); thread::spawn(move || { let b = a.clone(); let _ = a.run_on_main_thread(move || open(&b, s)); }); } else { watch(app); } });
    #[cfg(windows)] let w = w.zoom_hotkeys_enabled(true);
    // A Mac keeps web data in the person's Library, by app. Elsewhere it goes beside the settings. A portable copy on a Mac gets a part of its own there.
    #[cfg(not(target_os = "macos"))] let w = w.data_directory(me.home.join("web"));
    #[cfg(target_os = "macos")] let w = if app.config().identifier == ID { w } else { w.profile_identifier(web_id(&me)) };
    // WebKit's own name for itself on a Mac, which has been the same for years, and ours after it. Elsewhere it's added in `engine`.
    #[cfg(target_os = "macos")] let w = w.user_agent(&format!("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) {WHO}"));
    #[cfg(feature = "drive")] let w = drive::prepare(w);
    let w = w.build()?; engine(&w)?;
    // On Linux the window's own colour would show behind the menu bar, where a light theme's dark words can't be read. The page keeps its colour.
    #[cfg(target_os = "linux")] w.as_ref().window().set_background_color(None)?;
    if let Some((i, x, y)) = p.at { let s = screens[i].scale_factor(); let _ = w.set_position(PhysicalPosition::new((x * s).round() as i32, (y * s).round() as i32)); }
    // Windows adds the menu after making the window, and takes its height from the page. Without this, the window would be that much shorter each time it opens. A narrow window's menu has two lines, which only shows once it's there.
    #[cfg(windows)] if let (Ok(s), Ok(mut now), Ok(all)) = (w.scale_factor(), w.inner_size(), w.outer_size()) {
        let most = areas.get(p.at.map_or(0, |a| a.0)).map_or(u32::MAX, |a| (a.h * s) as u32); let want = ((p.size.1 * s).round() as u32).min(now.height + most.saturating_sub(all.height)); let mut ask = now.height;
        for _ in 0..2 { if now.height >= want { break; } ask += want - now.height; let _ = w.set_size(tauri::PhysicalSize::new(now.width, ask)); now = w.inner_size()?; }
    }
    if saved["full"] == true { let _ = w.maximize(); }
    #[cfg(feature = "drive")] drive::start(&w);
    let (w2, app2) = (w.clone(), app.clone());
    w.on_window_event(move |e| match e {
        WindowEvent::Moved(_) | WindowEvent::Resized(_) => { let (w, n) = (w2.clone(), app2.state::<App>().moves.fetch_add(1, SeqCst) + 1); thread::spawn(move || { thread::sleep(Duration::from_millis(400)); if w.state::<App>().moves.load(SeqCst) == n { keep_place(&w); } }); }
        WindowEvent::CloseRequested { .. } => keep_place(&w2), WindowEvent::Destroyed => quit(&app2), _ => {}
    });
    Ok(())
}
/// What Tauri has no setting for.
fn engine(w: &WebviewWindow) -> tauri::Result<()> {
    #[cfg(target_os = "linux")] w.with_webview(|v| { use webkit2gtk::{SettingsExt, WebViewExt}; if let Some(s) = WebViewExt::settings(&v.inner()) { s.set_user_agent(Some(&format!("{} {WHO}", s.user_agent().unwrap_or_default()))); s.set_enable_media_stream(true); } })?; // WebKitGTK has no microphone until it's told to have one
    #[cfg(windows)] w.with_webview(|v| if let Err(e) = unsafe { edge(&v.controller()) } { eprintln!("{e}"); })?;
    #[cfg(target_os = "macos")] let _ = w; Ok(())
}
#[cfg(windows)] unsafe fn edge(c: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Controller) -> windows_core::Result<()> {
    use webview2_com::{Microsoft::Web::WebView2::Win32::*, PermissionRequestedEventHandler, ServerCertificateErrorDetectedEventHandler, take_pwstr}; use windows_core::{HSTRING, Interface, PWSTR};
    unsafe {
        let core = c.CoreWebView2()?; let s: ICoreWebView2Settings2 = core.Settings()?.cast()?; let mut ua = PWSTR::null(); s.UserAgent(&mut ua)?; s.SetUserAgent(&HSTRING::from(format!("{} {WHO}", take_pwstr(ua))))?;
        // Edge would keep a no to the microphone for good, and never ask the app again. The app keeps its own answers, so they can be changed.
        let mut token = 0; core.add_PermissionRequested(&PermissionRequestedEventHandler::create(Box::new(|_, a| { if let Some(a) = a { a.cast::<ICoreWebView2PermissionRequestedEventArgs3>()?.SetSavesInProfile(false)?; } Ok(()) })), &mut token)?;
        // Edge would offer to go on past a bad certificate. This doesn't.
        let mut token = 0; core.cast::<ICoreWebView2_14>()?.add_ServerCertificateErrorDetected(&ServerCertificateErrorDetectedEventHandler::create(Box::new(|_, a| { if let Some(a) = a { a.SetAction(COREWEBVIEW2_SERVER_CERTIFICATE_ERROR_ACTION_CANCEL)?; } Ok(()) })), &mut token)
    }
}
#[cfg(target_os = "macos")] fn web_id(me: &App) -> [u8; 16] { let saved = me.note("web").as_str().and_then(|s| u128::from_str_radix(s, 16).ok()); let id = saved.unwrap_or_else(random); if saved.is_none() { me.remember("web", format!("{id:032x}").into()); } id.to_be_bytes() }
fn keep_place(w: &WebviewWindow) {
    let (Ok(size), Ok(at), Ok(s), Ok(full), Ok(false), Ok(false)) = (w.inner_size(), w.outer_position(), w.scale_factor(), w.is_maximized(), w.is_fullscreen(), w.is_minimized()) else { return }; let me = w.state::<App>(); let mut n = me.note("window"); if !n.is_object() { n = json!({}); }
    if !full && size.width > 0 { let (size, at) = (size.to_logical::<f64>(s), at.to_logical::<f64>(s)); for (k, v) in [("x", at.x), ("y", at.y), ("width", size.width), ("height", size.height)] { n[k] = json!(v.round()); } } n["full"] = json!(full); me.remember("window", n);
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn the_shared_page_gets_its_bridge() { let p = with_bridge(include_str!("../../../mobile/shared/index.html"), "k1"); let at = |t: &str| p.find(t).unwrap_or_else(|| panic!("{t} is gone from mobile/shared/index.html")); assert!(at("content=\"k1\"") < at("address.js") && at("address.js") < at("desktop.js") && at("desktop.js") < at("\"connect.js")); }
    #[test] fn files() { for (n, yes) in [("kakueki-recovery-code.txt", true), ("kakueki-export.json", true), ("kakueki-2027-01-01.DB", true), ("run.command", false), ("a.txt.exe", false), ("txt", false), ("x.html", false)] { assert_eq!(is_ours(n), yes, "{n}"); } }
    #[test] fn settings() {
        let d = std::env::temp_dir().join(format!("kk-lite-settings-{}", std::process::id())); fs::create_dir_all(&d).unwrap(); assert_eq!(kept(&d), json!({})); for zoom in 1..4 { let n = json!({ "server": "http://localhost:4649/", "zoom": zoom, "name": "各駅" }); keep(&d, &n); assert_eq!(kept(&d), n); }
        fs::write(d.join("lite.json"), "{\"zoom\":").unwrap(); assert_eq!(kept(&d), json!({}), "a damaged file is like a new start"); keep(&d, &json!({ "zoom": 1 })); assert_eq!(kept(&d)["zoom"], 1); assert!(!d.join("lite.json.new").exists()); fs::remove_dir_all(d).unwrap();
    }
    #[test] fn a_budget() { let b = Budget::new(); assert_eq!((0..50).filter(|_| b.lock().unwrap().take()).count(), 5); b.lock().unwrap().at = Instant::now() - Duration::from_secs(6); assert!(b.lock().unwrap().take() && !b.lock().unwrap().take()); }
}
