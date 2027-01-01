//! Voice programs and the home network by themselves, for test/engines.test.js and test/home.test.js.
//! cargo run --example home -- serve <project folder> <data folder> | find <folders> | start <program> <port> | packets | lines | announce <name> <port> | near <host> <secure> <https port>
use kakueki_server::{AnyError, Config, Server, beat, engines::{self, Log, Program, Speech}, home};
use serde_json::{Value, json};
use std::{env, io::{BufRead, Read}, path::PathBuf, sync::Arc, time::Duration};

fn main() -> Result<(), AnyError> {
    let a: Vec<String> = env::args().skip(1).collect(); let a: Vec<&str> = a.iter().map(String::as_str).collect(); let log: Log = Arc::new(|t| println!("{t}")); let wait = || { let _ = std::io::stdin().read(&mut [0]); };
    match a[..] {
        ["serve", root, data] => serve(root.into(), data.into())?,
        ["find", ref dirs @ ..] => { let f = engines::find_all(&dirs.iter().map(PathBuf::from).collect::<Vec<_>>(), &env::var_os("PATH").unwrap_or_default()); let show = |p: Option<Program>| p.map(|p| json!({ "cmd": p.cmd, "args": p.args.iter().map(|a| a.to_string_lossy()).collect::<Vec<_>>(), "url": p.url, "check": p.check, "name": p.name })); println!("{}", json!({ "tts": show(f.tts), "stt": show(f.stt), "held": f.held })) }
        // Runs until something arrives on standard input, or until it's killed.
        ["start", cmd, port] => { let running = engines::start(vec![Program { cmd: cmd.into(), args: vec![port.into()], url: format!("http://127.0.0.1:{port}"), check: "/version", name: "Stand-in" }], log); wait(); drop(running); println!("Stopped.") }
        ["packets"] => for l in std::io::stdin().lock().lines() { let l = l?; let b: Vec<u8> = (0..l.len() / 2).map(|i| u8::from_str_radix(&l[i * 2..i * 2 + 2], 16)).collect::<Result<_, _>>()?; println!("{}", home::parse(&b).map_or(Value::Null, |p| json!({ "id": p.id, "reply": p.reply, "qs": p.questions.iter().map(|q| json!({ "name": q.name, "type": q.kind, "unicast": q.unicast })).collect::<Vec<_>>(), "as": p.answers.iter().map(|a| json!({ "name": a.name, "type": a.kind, "data": a.data })).collect::<Vec<_>>() }))) },
        ["lines"] => for l in std::io::stdin().lock().lines() { println!("{}", beat::spelled(&l?)) },
        ["announce", name, port] => { let me = home::announce(home::Announce { name: name.into(), port: port.parse()?, wait: Duration::from_millis(300), ..Default::default() }); println!("{}", if me.is_some() { "ours" } else { "no" }); if me.is_some() { wait(); } }
        ["near", host, secure, https] => { let net = home::Whereabouts::now(4649); println!("{}", json!({ "net": net.json(), "link": home::phone_link(host.parse().ok(), secure == "1", &net, https.parse()?) })) }
        _ => return Err("See the top of this file.".into()),
    } Ok(())
}

#[tokio::main(flavor = "multi_thread")]
async fn serve(root: PathBuf, data: PathBuf) -> Result<(), AnyError> {
    let voice: Vec<PathBuf> = env::var_os("KAKUEKI_VOICE").map(PathBuf::from).into_iter().collect(); let course = root.join("rust/build/course");
    let server = Server::open(Config { client: root.join("client"), course, strokes: root.join("third_party/kanjivg/strokes.json"), data: data.clone(), voice, desktop: true, isolated: true })?;
    server.with_programs(engines::Voices { speech: Speech::new(&env::var("TTS_URL").unwrap_or_default(), &env::var("STT_URL").unwrap_or_default(), &data), ..engines::Voices::none(&data) });
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await?; println!("http://{}", listener.local_addr()?); kakueki_server::http::serve(listener, Arc::new(server)).await
}
