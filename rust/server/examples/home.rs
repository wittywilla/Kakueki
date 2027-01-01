//! Stage D by itself, for test/engines.test.js and test/home.test.js. Until the server holds `Speech`, this stands in front of it: the server still decides who is signed in.
//! cargo run --example home -- serve <project folder> <data folder> | find <folders> | start <program> <port> | packets | lines | announce <name> <port> | near <host> <secure> <https port>
use axum::{Router, body::{Body as Out, to_bytes}, extract::Request as In, http::{Response as Reply, header}};
use kakueki_server::{ALWAYS, AnyError, Body, Config, Request, Server, beat, engines::{self, Log, Program, Recorded, Speech}, home, voice::Voice};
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
    let voice: Vec<PathBuf> = env::var_os("KAKUEKI_VOICE").map(PathBuf::from).into_iter().collect(); let rec = Voice::find(&voice, ""); let course = root.join("rust/build/course"); let rules: Value = serde_json::from_slice(&std::fs::read(course.join("rules.json"))?)?;
    let server = Server::open(Config { client: root.join("client"), course, strokes: root.join("third_party/kanjivg/strokes.json"), data: data.clone(), voice, desktop: true, isolated: true })?;
    let speech = Speech::new(&env::var("TTS_URL").unwrap_or_default(), &env::var("STT_URL").unwrap_or_default(), &data); let cast: Vec<String> = serde_json::from_value(rules["cast"].clone())?; let credits = rules["credits"].as_str().unwrap_or("").to_string();
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await?; let at = listener.local_addr()?; println!("http://{at}");
    let all = Arc::new(move |r: Request| {
        let (path, query) = r.target.split_once('?').unwrap_or((&r.target, "")); let first = server.answer(&r); if first.status == 401 { return first; }
        let read = |t: &str, k: &str, w: &str| rec.as_ref()?.read(t, k, w, &cast); let Some(a) = speech.answer(&r, path, query, &Recorded { ready: rec.is_some(), credits: &credits, read: &read }) else { return first };
        let mut a = a.unwrap_or_else(|e| kakueki_server::Response { status: e.status, headers: vec![("content-type", "application/json".into())], body: Body::Bytes(json!({ "error": e.say }).to_string().into()) });
        if !a.headers.iter().any(|h| h.0 == "cache-control") { a.headers.push(("cache-control", "no-store".into())); } for (k, v) in ALWAYS { a.headers.push((k, v.into())); } a
    });
    let app = Router::new().fallback(move |r: In| { let all = all.clone(); async move {
        let (head, body) = r.into_parts(); let h = |k: header::HeaderName| head.headers.get(k).and_then(|v| v.to_str().ok()).unwrap_or("").to_string(); let body = to_bytes(body, 9_000_000).await.unwrap_or_default().to_vec();
        let r = Request { method: head.method.to_string(), target: head.uri.path_and_query().map_or("/".into(), |p| p.to_string()), kind: h(header::CONTENT_TYPE), cookie: h(header::COOKIE), range: h(header::RANGE), body, from: "127.0.0.1".into(), port: at.port(), ..Default::default() };
        let a = tokio::task::spawn_blocking(move || all(r)).await.unwrap(); let mut out = Reply::builder().status(a.status); for (k, v) in a.headers { out = out.header(k, v); }
        out.body(match a.body { Body::Bytes(b) => Out::from(b), Body::File(_) => Out::empty() }).unwrap()
    } }); Ok(axum::serve(listener, app).await?)
}
