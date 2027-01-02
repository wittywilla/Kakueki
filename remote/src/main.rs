//! Runs beside a Kakueki server (`serve`) or beside the desktop app (`talk`), and the rest is for trying things out. Each prints one line of JSON for each thing that happens.
use anyhow::{Context, Result, bail};
#[cfg(feature = "meet")]
use iroh_relay::server::{ClientRateLimit, RelayConfig, Server, ServerConfig};
use kakueki_remote::{Net, away::{self, Away}, code::{Code, outside}, home::{Home, WAITS}, own_key, router::{Router, Said}, talk::talk};
use serde_json::{Value, json};
use std::{io::Write, net::SocketAddr, path::PathBuf, time::Duration};
use tokio::io::{AsyncBufReadExt, BufReader};

const HELP: &str = "kakueki-remote serve --data DIR --server 127.0.0.1:4649 --port N [--out NAME:PORT]
kakueki-remote talk --data DIR
kakueki-remote meet [--port N] [--rate BYTES]
kakueki-remote home --data DIR --server 127.0.0.1:4649 [--meet URL] [--out NAME:PORT] [--only-here]
kakueki-remote join --data DIR --name NAME CODE [--only-here]
kakueki-remote away --data DIR [--port N] [--meet URL] [--near] [--only-here] [--only-meet]
kakueki-remote id --data DIR

home reads commands: invite, allow ID NAME, remove ID, devices, off, on";

fn tell(v: Value) { let mut o = std::io::stdout().lock(); let _ = writeln!(o, "{v}"); let _ = o.flush(); }

#[tokio::main]
async fn main() -> Result<()> {
    let mut all: Vec<String> = std::env::args().skip(1).collect(); if all.is_empty() { println!("{HELP}"); return Ok(()); } let what = all.remove(0);
    let mut has = |n: &str| all.iter().position(|a| a == n).map(|i| all.remove(i)).is_some(); let (only_here, only_meet, near, far) = (has("--only-here"), has("--only-meet"), has("--near"), has("--far"));
    let mut take = |n: &str| all.iter().position(|a| a == n).filter(|i| i + 1 < all.len()).map(|i| { all.remove(i); all.remove(i) });
    let (data, port, meet, server, name, rate) = (take("--data").map(PathBuf::from), take("--port").map(|p| p.parse::<u16>()).transpose()?.unwrap_or(0), take("--meet").map(|m| m.parse()).transpose()?, take("--server"), take("--name").unwrap_or("A device".into()), take("--rate")); let router = take("--router").map(|r| r.parse()).transpose()?;
    let out: Vec<String> = take("--out").into_iter().collect(); if out.iter().any(|o| !outside(o)) { bail!("write the address as name:port"); }
    let net = Net { meet, only_here, only_meet, out, far, ..Net::default() }; #[cfg(not(feature = "meet"))] let _ = rate; let data = || data.clone().context("say where to keep things, with --data");
    match what.as_str() {
        "serve" => serve(data()?, server.context("say which server, with --server")?.parse()?, port, Net { port: Some(port), proof: std::env::var("KAKUEKI_REMOTE_PROOF").ok(), ..net }, router).await?,
        // The desktop app's questions, one line each, with a number so the answers can come in any order. The key is in a file only this user can read.
        "talk" => {
            let dir = data()?; let key: String = own_key(&dir)?.to_bytes().iter().map(|b| format!("{b:02x}")).collect(); let mut lines = BufReader::new(tokio::io::stdin()).lines();
            while let Some(l) = lines.next_line().await? {
                let Ok(mut v) = serde_json::from_str::<Value>(&l) else { continue }; let (n, body) = (v["n"].clone(), v["body"].as_str().unwrap_or("").as_bytes().to_vec()); v["body"] = Value::Null; v["dir"] = json!(dir); v["key"] = json!(key); if only_here { v["only_here"] = json!(true); } if far { v["far"] = json!(true); }
                std::thread::spawn(move || { let a = talk(v.to_string().as_bytes(), body); let at = a.iter().position(|b| *b == b'\n').unwrap_or(a.len()); let mut v: Value = serde_json::from_slice(&a[..at]).unwrap_or(json!({})); v["n"] = n; v["body"] = json!(String::from_utf8_lossy(&a[(at + 1).min(a.len())..])); tell(v); });
            }
            talk(br#"{"do":"close"}"#, vec![]);
        }
        // On this computer only, and without https. A real one is iroh's own relay program, with a certificate.
        #[cfg(feature = "meet")]
        "meet" => {
            let mut r = RelayConfig::new(SocketAddr::from(([127, 0, 0, 1], port))); if let Some(n) = rate { r.limits.client_rx = Some(ClientRateLimit::new(n.parse()?)); }
            let mut c = ServerConfig::default(); c.relay = Some(r); let s = Server::spawn(c).await?; tell(json!({ "meet": format!("http://{}", s.http_addr().context("no address")?) })); tokio::signal::ctrl_c().await?; s.shutdown().await?;
        }
        "home" => {
            let (dir, to) = (data()?, server.context("say which server, with --server")?.parse::<SocketAddr>()?); if !to.ip().is_loopback() { bail!("the server has to be on this computer"); }
            let ready = async |h: &Home| { if h.at().is_empty() || net.meet.is_some() { let _ = tokio::time::timeout(Duration::from_secs(10), h.online()).await; } tell(json!({ "home": h.id().to_string(), "at": h.at() })); };
            let mut h = Some(Home::open(&dir, to, net.clone()).await?); ready(h.as_ref().unwrap()).await; let mut lines = BufReader::new(tokio::io::stdin()).lines();
            while let Some(l) = lines.next_line().await? {
                let mut w = l.splitn(3, ' ');
                let r: Result<Value> = async { Ok(match (w.next().unwrap_or(""), w.next(), w.next(), &h) {
                    ("invite", s, _, Some(x)) => json!({ "code": x.invite(s.and_then(|s| s.parse().ok()).map_or(WAITS, Duration::from_millis)).write() }),
                    ("allow", Some(id), n, Some(x)) => { x.allow(id.parse()?, n.unwrap_or("A device"))?; json!({ "allowed": id }) }
                    ("remove", Some(id), _, Some(x)) => json!({ "removed": x.remove(id.parse()?)? }),
                    ("devices", _, _, Some(x)) => json!({ "devices": x.devices(), "connected": x.connected() }),
                    ("off", _, _, Some(_)) => { h.take().unwrap().close().await; json!({ "off": true }) }
                    ("on", _, _, None) => { let x = Home::open(&dir, to, net.clone()).await?; ready(&x).await; h = Some(x); json!({ "on": true }) }
                    _ => bail!("no such command, or not now") }) }.await;
                tell(r.unwrap_or_else(|e| json!({ "error": e.to_string() })));
            }
            if let Some(h) = h { h.close().await; }
        }
        "id" => tell(json!({ "id": own_key(&data()?)?.public().to_string() })),
        "join" => { let c = Code::read(all.first().context("give the code")?)?; away::join(&data()?, own_key(&data()?)?, &c, &name, &net).await?; tell(json!({ "joined": c.server.to_string() })); }
        "away" => {
            let a = Away::open(&data()?, own_key(&data()?)?, Some(port), net, near).await?; tell(json!({ "open": a.door() })); let mut s = a.state(); let mut lines = BufReader::new(tokio::io::stdin()).lines();
            loop { tokio::select! { l = lines.next_line() => match l? { Some(l) if l == "wake" => a.wake().await, Some(_) => {}, None => break }, c = s.changed() => { c?; let now = *s.borrow_and_update(); tell(json!({ "state": format!("{now:?}").to_lowercase() })); } } }
            a.close().await;
        }
        _ => bail!("{HELP}"),
    }
    Ok(())
}

/// Beside a real server. The server sends one line of JSON for each thing it wants, with a number, and hears one back. When the server stops, so does this.
async fn serve(dir: PathBuf, to: SocketAddr, port: u16, net: Net, router: Option<SocketAddr>) -> Result<()> {
    if !to.ip().is_loopback() || port == 0 { bail!("the server has to be on this computer, and say which port"); }
    let ip = std::net::Ipv4Addr::from(if net.only_here { [127, 0, 0, 1] } else { [0, 0, 0, 0] }); if std::net::UdpSocket::bind((ip, port)).is_err_and(|e| e.kind() == std::io::ErrorKind::AddrInUse) { tell(json!({ "busy": port })); return Ok(()); }
    let h = Home::open(&dir, to, net).await?; for _ in 0..40 { if !h.at().is_empty() { break; } tokio::time::sleep(Duration::from_millis(50)).await; } tell(json!({ "home": h.id().to_string(), "at": h.at() }));
    let (mut lines, mut asked) = (BufReader::new(tokio::io::stdin()).lines(), None::<Router>);
    loop {
        let heard = async { match &mut asked { Some(r) => { if r.said.changed().await.is_err() { std::future::pending::<()>().await; } r.said.borrow_and_update().clone() } None => std::future::pending().await } };
        let line = tokio::select! { l = lines.next_line() => match l? { Some(l) => l, None => break }, s = heard => { tell(json!({ "router": s })); continue } };
        let Ok(v) = serde_json::from_str::<Value>(&line) else { continue }; let text = |k: &str| v[k].as_str().unwrap_or("").to_string();
        let r: Result<Value> = async { Ok(match v["do"].as_str().unwrap_or("") {
            "allow" => { h.allow(text("id").parse().map_err(|_| anyhow::anyhow!("not a key"))?, &text("name"))?; json!({ "at": h.at() }) }
            "remove" => json!({ "removed": h.remove(text("id").parse()?)? }),
            "devices" => json!({ "devices": h.devices(), "connected": h.connected(), "at": h.at() }),
            "out" => { let o = text("out"); if !o.is_empty() && !outside(&o) { bail!("write the address as name:port"); } h.set_out(if o.is_empty() { vec![] } else { vec![o] }); json!({}) }
            "open" => { if let Some(old) = asked.take() { old.close().await; } asked = Some(Router::open(port, router)); tell(json!({ "router": Said::Asking })); json!({}) }
            "shut" => json!({ "closed": match asked.take() { Some(r) => r.close().await, None => true } }),
            _ => bail!("no such command") }) }.await;
        let mut a = r.unwrap_or_else(|e| json!({ "error": e.to_string() })); a["n"] = v["n"].clone(); tell(a);
    }
    h.close().await; Ok(())
}
