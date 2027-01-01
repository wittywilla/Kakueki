// A trial of Kakueki's desktop app in Rust: the same screens, in the system's own web engine, with a small Rust server behind them.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#[cfg(feature = "drive")] mod drive;
mod rules;

use kakueki_server::{AnyError, Config, Server, http};
use rules::{is_note, may_ask, opens_outside, pick_port};
use serde_json::{Value, json};
use std::{fs, path::{Path, PathBuf}, sync::Arc};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent, async_runtime, webview::{DownloadEvent, NewWindowResponse, PageLoadEvent, PermissionResponse}};

const MAIN: &str = "main";

fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .setup(|app| start(app.handle()).map_err(|e| e as Box<dyn std::error::Error>))
        .build(tauri::generate_context!()).expect("Kakueki couldn't start");
    app.run(|_, _| {});
}
fn show(app: &AppHandle) { if let Some(w) = app.get_webview_window(MAIN) { let _ = w.unminimize(); let _ = w.show(); let _ = w.set_focus(); } }

/// Web links open in the person's own browser. Anything else is dropped.
fn outside(url: &Url) {
    if !opens_outside(url) { return; }
    #[cfg(feature = "drive")] drive::note("opened", url.as_str());
    #[cfg(not(feature = "drive"))] let _ = open::that_detached(url.as_str());
}

fn start(app: &AppHandle) -> Result<(), AnyError> {
    #[cfg(feature = "drive")] let (home, voice, isolated) = (drive::home(), drive::voice(), std::env::var_os("KAKUEKI_TRIAL_APART").is_none());
    #[cfg(not(feature = "drive"))] let (home, voice, isolated) = (app.path().app_data_dir()?, vec![], true);
    let files = app.path().resource_dir()?.join("kakueki"); let notes = home.join("desktop.json"); fs::create_dir_all(&home)?;
    let server = Arc::new(Server::open(Config { client: files.join("client"), course: files.join("course"), strokes: files.join("strokes.json"), data: home.join("data"), voice, desktop: true, isolated })?);
    // Browsers keep sign-ins and saved answers by address, and the port is part of it. So the app picks a port once and stays with it.
    let saved = read(&notes); let (listener, port, guest) = pick_port(saved["port"].as_u64())?; if !guest { remember(&notes, "port", json!(port)); }
    async_runtime::spawn(async move { match tokio::net::TcpListener::from_std(listener) { Ok(l) => if let Err(e) = http::serve(l, server).await { eprintln!("{e}") }, Err(e) => eprintln!("{e}") } });
    window(app, &home, notes, Url::parse(&format!("http://127.0.0.1:{port}/"))?)
}

fn window(app: &AppHandle, home: &Path, notes: PathBuf, url: Url) -> Result<(), AnyError> {
    let (own, own2, place) = (url.origin(), url.origin(), read(&notes)["window"].clone()); let size = |k: &str, usual: f64| place[k].as_f64().unwrap_or(usual);
    let b = WebviewWindowBuilder::new(app, MAIN, WebviewUrl::External(url)).title("Kakueki").inner_size(size("width", 1240.0), size("height", 880.0)).min_inner_size(380.0, 560.0).prevent_overflow().visible(false)
        // Every page is kept on Kakueki's own address.
        .on_navigation(move |u| { let stay = u.origin() == own || is_note(u); if !stay { outside(u); } stay })
        .on_new_window(move |u, _| { if u.origin() != own2 { outside(&u); } NewWindowResponse::Deny })
        .on_permission_request(|_, kind| { let yes = may_ask(kind); #[cfg(feature = "drive")] drive::note("asked", &format!("{kind} {yes}")); if yes { PermissionResponse::Allow } else { PermissionResponse::Deny } })
        .on_download(|w, e| { if let DownloadEvent::Requested { destination, .. } = e && let (Some(name), Ok(dir)) = (destination.file_name().map(|n| n.to_owned()), downloads(w.app_handle())) { *destination = rules::free_name(&dir, Path::new(&name)); } true })
        .on_page_load(|w, e| if e.event() == PageLoadEvent::Finished { let _ = w.show(); });
    // A Mac keeps web data in the person's Library, by app. Elsewhere it can go beside the progress.
    #[cfg(not(target_os = "macos"))] let b = b.data_directory(home.join("web"));
    #[cfg(feature = "drive")] let b = drive::prepare(b, home);
    #[cfg(not(feature = "drive"))] let _ = home;
    let w = b.build()?;
    // WebKitGTK has no microphone until it's told to have one.
    #[cfg(target_os = "linux")] w.with_webview(|v| { use webkit2gtk::{SettingsExt, WebViewExt}; if let Some(s) = WebViewExt::settings(&v.inner()) { s.set_enable_media_stream(true); } v.inner().reload(); })?;
    #[cfg(feature = "drive")] drive::start(&w);
    w.clone().on_window_event(move |e| if let WindowEvent::CloseRequested { .. } = e && let (Ok(size), Ok(scale), Ok(false)) = (w.inner_size(), w.scale_factor(), w.is_fullscreen()) { let s = size.to_logical::<f64>(scale); remember(&notes, "window", json!({ "width": s.width, "height": s.height })); });
    Ok(())
}
fn downloads(app: &AppHandle) -> tauri::Result<PathBuf> { #[cfg(feature = "drive")] { let _ = app; Ok(drive::home()) } #[cfg(not(feature = "drive"))] app.path().download_dir() }

// ---- What the app remembers about itself
fn read(file: &Path) -> Value { fs::read(file).ok().and_then(|b| serde_json::from_slice(&b).ok()).filter(Value::is_object).unwrap_or_else(|| json!({})) }
fn remember(file: &Path, k: &str, v: Value) { let mut n = read(file); n[k] = v; let new = file.with_extension("new"); if fs::write(&new, format!("{n:#}")).is_ok() { let _ = fs::rename(new, file); } }
