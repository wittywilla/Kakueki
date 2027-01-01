//! Kakueki for servers: one file, with the pages, the course and the server inside it. It needs no Node and nothing else installed.
//! This is the shape of stage G (README.md). Settings for hosting, such as HTTPS cookies and the home network, come with stages B to D.
#[allow(dead_code)] // nothing downloads an update yet
mod update;

use kakueki_server::{AnyError, Config, Server, admin::Host, engines, http::{finish, serve}, log};
use std::{env, net::IpAddr, path::PathBuf, process::ExitCode, sync::Arc};

const HELP: &str = "Kakueki, to study Japanese in your browser.

  kakueki-server [--data <folder>] [--port <number>] [--host <address>]

  --data     where progress is kept (DATA_DIR, or a folder named \"data\" here)
  --port     4649, unless you choose another (PORT)
  --host     127.0.0.1, so only this computer can open it, unless you choose another (HOST)
  --version  show the version";

struct Ask { data: PathBuf, port: u16, host: IpAddr }
/// What was asked for. Words on the command line win over the environment. Nothing means it was only a question, and it's been answered.
fn read(mut words: impl Iterator<Item = String>, var: impl Fn(&str) -> Option<String>) -> Result<Option<Ask>, String> {
    let (mut data, mut port, mut host) = (var("DATA_DIR"), var("PORT"), var("HOST"));
    while let Some(w) = words.next() { let to = match w.as_str() { "--help" | "-h" => { println!("{HELP}"); return Ok(None); } "--version" => { println!("{}", env!("CARGO_PKG_VERSION")); return Ok(None); } "--data" => &mut data, "--port" => &mut port, "--host" => &mut host, _ => return Err(format!("Kakueki doesn't know \"{w}\".\n\n{HELP}")) }; *to = Some(words.next().ok_or(format!("{w} needs something after it."))?); }
    let some = |v: Option<String>, usual: &str| v.filter(|v| !v.is_empty()).unwrap_or(usual.into()); let (port, host) = (some(port, "4649"), some(host, "127.0.0.1"));
    Ok(Some(Ask { data: some(data, "data").into(), port: port.parse().map_err(|_| format!("\"{port}\" isn't a port. Use a number from 1 to 65535."))?, host: if host == "localhost" { "127.0.0.1" } else { &host }.parse().map_err(|_| format!("\"{host}\" isn't an address. Use one like 127.0.0.1 or 0.0.0.0."))? }))
}

#[tokio::main]
async fn main() -> ExitCode { match run().await { Ok(()) => ExitCode::SUCCESS, Err(e) => { eprintln!("{e}"); ExitCode::FAILURE } } }
async fn run() -> Result<(), AnyError> {
    let Some(a) = read(env::args().skip(1), |k| env::var(k).ok())? else { return Ok(()) };
    std::fs::create_dir_all(&a.data).map_err(|e| format!("Kakueki can't use the folder {}: {e}", a.data.display()))?; let files = kakueki_pack::unpack(include_bytes!(concat!(env!("OUT_DIR"), "/pack.bin")), env!("KAKUEKI_PACK"), &a.data.join("app"))?;
    let l = std::net::TcpListener::bind((a.host, a.port)).map_err(|e| format!("Kakueki can't use port {}: {e}. Another program may have it. Choose another with --port.", a.port))?; l.set_nonblocking(true)?; let l = Arc::new(tokio::net::TcpListener::from_std(l)?);
    let open = || -> Result<Arc<Server>, AnyError> {
        let s = Server::open(Config { client: files.join("client"), course: files.join("course"), strokes: files.join("strokes.json"), data: a.data.clone(), voice: vec![], desktop: false, isolated: true })?; s.with_programs(engines::set_up(&a.data, &[], Arc::new(|t| log::info(t)))); let s = Arc::new(s); let weak = Arc::downgrade(&s);
        s.hosted_by(Host { signup: env::var("ALLOW_SIGNUP").is_ok_and(|v| v == "1"), restart: Some(Arc::new(move || if let Some(s) = weak.upgrade() { s.stop(); })) }); Ok(s)
    };
    let mut server = open()?; println!("Kakueki {} is running at http://{}:{}", env!("CARGO_PKG_VERSION"), if a.host.is_unspecified() { "localhost".into() } else { a.host.to_string() }, l.local_addr()?.port());
    // The server stops when it's asked to restart. Then it's opened again, on the same port. Ctrl+C or the system's own stop ends the program.
    loop { let end = { let s = server.clone(); let going = serve(l.clone(), server.clone()); tokio::pin!(going); tokio::select! { r = &mut going => { r?; false } _ = asked_to_end() => { s.stop(); going.await?; true } } }; let gone = finish(server).await; if end { return Ok(()); }
        if !gone { return Err("Kakueki couldn't restart, because it's still finishing something. Start it again.".into()); } server = open()?; }
}
async fn asked_to_end() {
    #[cfg(unix)] { let mut t = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()).unwrap(); tokio::select! { _ = tokio::signal::ctrl_c() => {} _ = t.recv() => {} } }
    #[cfg(not(unix))] { let _ = tokio::signal::ctrl_c().await; }
}

#[test] fn words() {
    let of = |w: &[&str], env: &[(&str, &str)]| { let env: Vec<_> = env.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect(); read(w.iter().map(|s| s.to_string()), move |k| env.iter().find(|e| e.0 == k).map(|e| e.1.clone())) };
    let a = of(&[], &[]).unwrap().unwrap(); assert_eq!((a.data, a.port, a.host.to_string()), ("data".into(), 4649, "127.0.0.1".into())); let a = of(&["--port", "80", "--host", "0.0.0.0"], &[("PORT", "1"), ("DATA_DIR", "/d")]).unwrap().unwrap(); assert_eq!((a.data, a.port, a.host.to_string()), ("/d".into(), 80, "0.0.0.0".into()));
    for w in [&["--port"][..], &["--port", "x"], &["--host", "my house"], &["--dta", "x"]] { assert!(of(w, &[]).is_err()); }
}
