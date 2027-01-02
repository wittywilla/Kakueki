//! For tests only, in builds with the "drive" feature: works the window from outside, silently, with a pretend microphone and a temporary folder.
//! None of this is in an ordinary build. Set KAKUEKI_TEST_HOME and KAKUEKI_TEST_DRIVE (a port). KAKUEKI_TEST_VOICE is optional.
use axum::{Router, body::Bytes, extract::{Query, State}, http::StatusCode, routing::{get, post}};
use std::{collections::HashMap, env, path::PathBuf, sync::{Mutex, atomic::{AtomicU64, Ordering}, mpsc}, time::{Duration, Instant}};
use tauri::{LogicalSize, Manager, WebviewWindow, WebviewWindowBuilder, Wry, async_runtime, menu::MenuItemKind};

static NOTES: Mutex<Vec<String>> = Mutex::new(Vec::new());
pub fn note(what: &str, more: &str) { NOTES.lock().unwrap().push(format!("{what} {more}")); }
pub fn home() -> PathBuf { env::var_os("KAKUEKI_TEST_HOME").expect("a test build needs KAKUEKI_TEST_HOME").into() }
pub fn voice() -> Vec<PathBuf> { env::var_os("KAKUEKI_TEST_VOICE").map(PathBuf::from).into_iter().collect() }

/// A pretend older app's folder, if the test has one. The real one is never looked at.
pub fn old_home() -> Option<PathBuf> { env::var_os("KAKUEKI_TEST_OLD").map(Into::into) }
/// What the person would press, in order: from KAKUEKI_TEST_ANSWERS ("0,2") and then /answer. With none left, it's the last button, which never changes anything.
static ANSWERS: Mutex<Option<Vec<usize>>> = Mutex::new(None);
fn answers(f: impl FnOnce(&mut Vec<usize>) -> usize) -> usize { f(ANSWERS.lock().unwrap().get_or_insert_with(|| env::var("KAKUEKI_TEST_ANSWERS").unwrap_or_default().split(',').filter_map(|n| n.parse().ok()).collect())) }
pub fn answer(buttons: usize) -> usize { answers(|a| if a.is_empty() { buttons - 1 } else { a.remove(0) }).min(buttons - 1) }

/// Nothing may be heard. Everything bound for the loudspeaker goes through a gain of zero, and media elements are muted unless they're being measured.
const SILENCE: &str = "(()=>{const c=AudioNode.prototype.connect;AudioNode.prototype.connect=function(to,...r){if(to instanceof AudioDestinationNode&&!(to.context instanceof OfflineAudioContext)){const g=to.context.__quiet??=(()=>{const g=to.context.createGain();g.gain.value=0;c.call(g,to);return g})();return c.call(this,g,...r)}return c.call(this,to,...r)};const p=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(!this.__measured)this.muted=true;return p.call(this)}})()";
pub fn prepare<'a>(b: WebviewWindowBuilder<'a, Wry, tauri::AppHandle>) -> WebviewWindowBuilder<'a, Wry, tauri::AppHandle> {
    let b = b.initialization_script(SILENCE);
    // Windows uses Chromium's own pretend microphone and silence. The first switch is what wry sets by itself.
    #[cfg(windows)] let b = b.additional_browser_args("--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --mute-audio --disable-gpu --use-fake-device-for-media-stream");
    b
}

/// What WebKit says about each page it loads, for when one doesn't arrive.
#[cfg(target_os = "linux")] pub fn watch_loads(v: &webkit2gtk::WebView) {
    use webkit2gtk::WebViewExt; let began = Instant::now();
    v.connect_load_changed(move |v, e| note("load", &format!("{} {e:?} {}", began.elapsed().as_millis(), v.uri().unwrap_or_default())));
    v.connect_load_failed(move |_, e, at, why| { note("load", &format!("{} failed {at} in {e:?}: {why}", began.elapsed().as_millis())); false }); v.connect_web_process_terminated(|_, why| note("load", &format!("the page's process ended: {why:?}")));
}

/// Closes this copy when its test is gone, however that ended. The test holds the other end of standard input and never writes to it.
pub fn leash() { if env::var_os("KAKUEKI_TEST_LEASH").is_some() { std::thread::spawn(|| { let _ = std::io::copy(&mut std::io::stdin(), &mut std::io::sink()); std::process::exit(9); }); } }

pub fn start(w: &WebviewWindow) {
    #[cfg(target_os = "macos")] if env::var_os("KAKUEKI_TEST_REAL_MIC").is_none() { w.with_webview(|v| mac::quiet(v.inner())).unwrap(); }
    #[cfg(target_os = "linux")] let pretend = env::var_os("KAKUEKI_TEST_REAL_MIC").is_none();
    #[cfg(target_os = "linux")] w.with_webview(move |v| { use webkit2gtk::{SettingsExt, WebViewExt}; v.inner().set_is_muted(true); if let Some(s) = WebViewExt::settings(&v.inner()) { s.set_enable_mock_capture_devices(pretend); } }).unwrap();
    let port: u16 = env::var("KAKUEKI_TEST_DRIVE").ok().and_then(|p| p.parse().ok()).expect("a test build needs KAKUEKI_TEST_DRIVE"); let w = w.clone();
    let app = Router::new().route("/js", post(js)).route("/menu", get(items).post(choose)).route("/restart", post(|State(w): State<WebviewWindow>| async move { let me = w.state::<crate::App>(); if let Some(o) = &*me.own.lock().unwrap() && let Some(s) = &*o.now.lock().unwrap() { s.stop(); } })).route("/health", get(health)).route("/answer", post(|n: String| async move { answers(|a| { a.extend(n.parse::<usize>()); 0 }); })).route("/size", post(size)).route("/shot", get(shot)).route("/notes", get(|| async { NOTES.lock().unwrap().join("\n") })).route("/device", get(|| async { kakueki_device::system::list() }).post(|s: String| async move { kakueki_device::system::set(&s) })).route("/close", post(|State(w): State<WebviewWindow>, Query(q): Query<HashMap<String, String>>| async move { if let Some(w) = q.get("w").map_or(Some(w.clone()), |n| w.get_webview_window(n)) { let _ = w.close(); } })).with_state(w);
    async_runtime::spawn(async move { let l = tokio::net::TcpListener::bind(("127.0.0.1", port)).await.unwrap(); axum::serve(l, app).await.unwrap(); });
}

fn eval(w: &WebviewWindow, code: String) -> Result<String, String> { let (tx, rx) = mpsc::channel(); w.eval_with_callback(code, move |s| { let _ = tx.send(s); }).map_err(|e| e.to_string())?; rx.recv_timeout(Duration::from_secs(5)).map_err(|e| e.to_string()) }
/// Runs an expression in the page, waits for it if it's a promise, and gives back {"v": …} or {"e": …}.
async fn js(State(w): State<WebviewWindow>, Query(q): Query<HashMap<String, String>>, code: Bytes) -> (StatusCode, String) {
    let Some(w) = q.get("w").map_or(Some(w.clone()), |n| w.get_webview_window(n)) else { return (StatusCode::NOT_FOUND, "No such window.".into()) };
    static N: AtomicU64 = AtomicU64::new(0); let id = N.fetch_add(1, Ordering::Relaxed); let code = String::from_utf8_lossy(&code).into_owned();
    async_runtime::spawn_blocking(move || {
        let start = eval(&w, format!("((window.__d??={{}})[{id}]=0,(async()=>({code}))().then(v=>window.__d[{id}]={{v:v===undefined?null:v}},e=>window.__d[{id}]={{e:String(e&&e.stack||e)}}),1)")); let end = Instant::now() + Duration::from_secs(40); if start.is_err() { return (StatusCode::BAD_GATEWAY, format!("{start:?}")); }
        while Instant::now() < end {
            // The answer is JSON inside JSON. An empty one means the page has gone elsewhere.
            match eval(&w, format!("JSON.stringify(window.__d?window.__d[{id}]:null)")).ok().and_then(|s| serde_json::from_str::<String>(&s).ok()) { Some(s) if s == "0" => {} Some(s) if s != "null" => return (StatusCode::OK, s), _ => return (StatusCode::GONE, "The page changed, or that isn't a single expression.".into()) }
            std::thread::sleep(Duration::from_millis(15));
        } (StatusCode::GATEWAY_TIMEOUT, "Too slow.".into())
    }).await.unwrap()
}
/// For a window that doesn't answer: is the main thread free, where is the page, and can it be seen?
async fn health(State(w): State<WebviewWindow>) -> String {
    let (tx, rx) = mpsc::channel(); let _ = w.run_on_main_thread(move || { let _ = tx.send(()); }); async_runtime::spawn_blocking(move || { if rx.recv_timeout(Duration::from_secs(4)).is_err() { return "the main thread is stuck".into(); } format!("the main thread is free, the page is {:?}, the window is visible: {:?}\n{}", w.url().map(|u| u.to_string()), w.is_visible(), NOTES.lock().unwrap().join("\n")) }).await.unwrap()
}
/// Leaves out a piece, to find which one is at fault: KAKUEKI_TEST_SKIP=menu,watch
pub fn skip(what: &str) -> bool { env::var("KAKUEKI_TEST_SKIP").is_ok_and(|s| s.split(',').any(|s| s == what)) }
/// Every item in the menu, as "id text".
async fn items(State(w): State<WebviewWindow>) -> String {
    fn look(l: Vec<MenuItemKind<Wry>>, out: &mut Vec<String>) { for i in l { match i { MenuItemKind::Submenu(s) => { out.push(format!("- {}", s.text().unwrap_or_default())); look(s.items().unwrap_or_default(), out); } MenuItemKind::MenuItem(i) => out.push(format!("{} {}", i.id().as_ref(), i.text().unwrap_or_default())), MenuItemKind::Predefined(i) => out.push(format!("ready {}", i.text().unwrap_or_default())), _ => {} } } }
    let (tx, rx) = mpsc::channel(); let app = w.app_handle().clone(); let _ = w.run_on_main_thread(move || { let mut out = vec![]; if let Some(m) = app.menu() { look(m.items().unwrap_or_default(), &mut out); } let _ = tx.send(out.join("\n")); }); async_runtime::spawn_blocking(move || rx.recv_timeout(Duration::from_secs(5)).unwrap_or_default()).await.unwrap()
}
async fn choose(State(w): State<WebviewWindow>, id: String) { let app = w.app_handle().clone(); let _ = w.run_on_main_thread(move || crate::menu::chosen(&app, &id)); }
async fn size(State(w): State<WebviewWindow>, body: String) -> String { let mut n = body.split('x').filter_map(|n| n.parse::<f64>().ok()); let _ = w.set_size(LogicalSize::new(n.next().unwrap_or(1240.0), n.next().unwrap_or(880.0))); tokio::time::sleep(Duration::from_millis(400)).await; format!("inside {:?}, outside {:?}", w.inner_size(), w.outer_size()) }
async fn shot(State(w): State<WebviewWindow>) -> Vec<u8> {
    #[cfg(target_os = "macos")] return async_runtime::spawn_blocking(move || { let (tx, rx) = mpsc::channel(); w.with_webview(move |v| mac::shot(v.inner(), tx)).unwrap(); rx.recv_timeout(Duration::from_secs(10)).unwrap_or_default() }).await.unwrap();
    #[cfg(not(target_os = "macos"))] { let _ = w; Vec::new() }
}

#[cfg(target_os = "macos")]
mod mac {
    use block2::RcBlock;
    use objc2::{AnyThread, msg_send, runtime::AnyObject};
    use objc2_app_kit::{NSBitmapImageFileType, NSBitmapImageRep, NSImage};
    use objc2_foundation::{NSDictionary, NSError};
    use objc2_web_kit::WKWebView;
    use std::{ffi::c_void, sync::mpsc::Sender};
    /// WebKit's own switches for its tests. They aren't public, so they stay out of ordinary builds.
    /// The second keeps the page awake when the screen is locked or the window is covered.
    pub fn quiet(v: *mut c_void) { let v = unsafe { &*v.cast::<WKWebView>() }; unsafe { let _: () = msg_send![v, _setPageMuted: 1usize]; let _: () = msg_send![v, _setWindowOcclusionDetectionEnabled: false]; let p: *mut AnyObject = msg_send![&v.configuration(), preferences]; let _: () = msg_send![p, _setMockCaptureDevicesEnabled: true]; } }
    pub fn shot(v: *mut c_void, tx: Sender<Vec<u8>>) {
        let v = unsafe { &*v.cast::<WKWebView>() };
        let done = RcBlock::new(move |img: *mut NSImage, _: *mut NSError| { let png = unsafe { img.as_ref() }.and_then(|i| i.TIFFRepresentation()).and_then(|t| NSBitmapImageRep::initWithData(NSBitmapImageRep::alloc(), &t)).and_then(|r| unsafe { r.representationUsingType_properties(NSBitmapImageFileType::PNG, &NSDictionary::new()) }); let _ = tx.send(png.map(|d| d.to_vec()).unwrap_or_default()); });
        unsafe { v.takeSnapshotWithConfiguration_completionHandler(None, &done) };
    }
}
