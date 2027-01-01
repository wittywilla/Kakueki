//! The trial's three parts. Each prints one line of JSON for each thing that happens.
use anyhow::{Context, Result, bail};
use iroh_relay::server::{ClientRateLimit, RelayConfig, Server, ServerConfig};
use kakueki_remote::{Net, away, code::{Code, outside}, home::{Home, WAITS}};
use serde_json::{Value, json};
use std::{io::Write, net::SocketAddr, path::PathBuf, time::Duration};
use tokio::io::{AsyncBufReadExt, BufReader};

const HELP: &str = "kakueki-remote meet [--port N] [--rate BYTES]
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
    let (data, port, meet, server, name, rate) = (take("--data").map(PathBuf::from), take("--port").map(|p| p.parse::<u16>()).transpose()?.unwrap_or(0), take("--meet").map(|m| m.parse()).transpose()?, take("--server"), take("--name").unwrap_or("A device".into()), take("--rate"));
    let out: Vec<String> = take("--out").into_iter().collect(); if out.iter().any(|o| !outside(o)) { bail!("write the address as name:port"); }
    let net = Net { meet, only_here, only_meet, out, far }; let data = || data.clone().context("say where to keep things, with --data");
    match what.as_str() {
        // On this computer only, and without https. A real one is iroh's own relay program, with a certificate.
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
        "id" => tell(json!({ "id": away::id(&data()?)?.to_string() })),
        "join" => { let c = Code::read(all.first().context("give the code")?)?; away::join(&data()?, &c, &name, &net).await?; tell(json!({ "joined": c.server.to_string() })); }
        "away" => {
            let a = away::Away::open(&data()?, port, net, near).await?; tell(json!({ "open": a.door() })); let mut s = a.state(); let mut lines = BufReader::new(tokio::io::stdin()).lines();
            loop { tokio::select! { l = lines.next_line() => match l? { Some(l) if l == "wake" => a.wake().await, Some(_) => {}, None => break }, c = s.changed() => { c?; let now = *s.borrow_and_update(); tell(json!({ "state": format!("{now:?}").to_lowercase() })); } } }
            a.close().await;
        }
        _ => bail!("{HELP}"),
    }
    Ok(())
}
