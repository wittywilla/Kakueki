//! A trial of reaching a Kakueki server from away, straight from device to device. See README.md.
//!
//! `home` runs beside the server and `away` in an app. Everything between them goes through iroh (QUIC and TLS 1.3), which does all the
//! encryption. Nothing here invents any.
pub mod away;
pub mod carry;
pub mod code;
pub mod home;

use anyhow::{Context, Result};
use iroh::{dns::DnsResolver, Endpoint, RelayMode, RelayUrl, SecretKey, endpoint::{IdleTimeout, NetReportConfig, QuicTransportConfig, presets}};
use std::{net::{IpAddr, SocketAddr}, path::Path, time::{Duration, SystemTime, UNIX_EPOCH}};

/// Two names for what a connection is for. A server only offers the first while an invitation is open. Anyone along the way can read these, so they
/// don't say what the app is.
pub const JOIN: &[u8] = b"join/1";
pub const WEB: &[u8] = b"web/1";
/// Why a connection was closed. Strangers are never told more than `NO`.
pub const NO: u32 = 0;
pub const REMOVED: u32 = 16;

/// How to reach the network.
#[derive(Clone, Default)]
pub struct Net { /** The meeting point. Without one, only devices on the same network find each other. */ pub meet: Option<RelayUrl>, /** Nothing leaves this computer. For tests. */ pub only_here: bool, /** Never by a direct path, to try what happens when a router allows none. */ pub only_meet: bool,
    /** Where this server can be reached from the internet, as `name:port` or `address:port`. Its owner has opened that port. Empty means nobody is heard from there. */ pub out: Vec<String>,
    /** Acts as if the other side were far away, even on this computer. For tests. */ pub far: bool }
impl Net { pub(crate) fn near(&self, ip: IpAddr) -> bool { !self.far && near(ip) } }

/// Is this address on the same network, and not on the internet?
pub fn near(ip: IpAddr) -> bool {
    match ip.to_canonical() { IpAddr::V4(a) => a.is_loopback() || a.is_private() || a.is_link_local(), IpAddr::V6(a) => a.is_loopback() || a.is_unique_local() || a.is_unicast_link_local() }
}

pub(crate) fn now() -> u64 { SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs()) }
pub(crate) fn random<const N: usize>() -> [u8; N] { let mut b = [0; N]; getrandom::fill(&mut b).expect("this computer gives no random numbers"); b }
pub(crate) fn hex(b: &[u8]) -> String { b.iter().map(|x| format!("{x:02x}")).collect() }

/// Writes a file that only this user can read, all of it or none of it.
pub(crate) fn keep(path: &Path, what: &[u8]) -> Result<()> {
    let part = path.with_extension("part"); let _ = std::fs::remove_file(&part);
    let mut o = std::fs::OpenOptions::new(); o.write(true).create_new(true); #[cfg(unix)] { use std::os::unix::fs::OpenOptionsExt; o.mode(0o600); }
    let mut f = o.open(&part)?; std::io::Write::write_all(&mut f, what)?; f.sync_all()?; std::fs::rename(&part, path)?; Ok(())
}

/// This device's own key, made the first time. A real app keeps it in the Keychain or Android's Keystore instead of a file.
pub(crate) fn own_key(dir: &Path) -> Result<SecretKey> {
    std::fs::create_dir_all(dir)?; let path = dir.join("remote.key");
    match std::fs::read(&path) {
        Ok(b) => Ok(SecretKey::from_bytes(&b.try_into().ok().context("remote.key is damaged")?)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => { let k = SecretKey::from_bytes(&random()); keep(&path, &k.to_bytes())?; Ok(k) }
        Err(e) => Err(e.into()),
    }
}

/// Checks the meeting point over its web address too, or it would never be found on networks that block UDP. Nothing else is contacted.
fn probes() -> NetReportConfig { let mut c = NetReportConfig::minimal(); c.https_probes = true; c }

/// No look-ups, no public relays: this talks to the meeting point it's given and to nothing else.
pub(crate) async fn endpoint(key: SecretKey, net: &Net, port: u16, offer: Vec<Vec<u8>>) -> Result<Endpoint> {
    let quic = QuicTransportConfig::builder().max_idle_timeout(Some(IdleTimeout::try_from(Duration::from_secs(15))?)).keep_alive_interval(Duration::from_secs(4)).max_concurrent_bidi_streams(64u32.into()).max_concurrent_uni_streams(4u32.into()).build();
    let mut b = Endpoint::builder(presets::Minimal).secret_key(key).alpns(offer).transport_config(quic).net_report_config(probes())
        // Only this network's own name servers. Otherwise iroh may ask public ones.
        .dns_resolver(DnsResolver::builder().with_system_defaults().disable_fallback().build())
        .relay_mode(net.meet.clone().map_or(RelayMode::Disabled, |u| RelayMode::custom([u])));
    if net.only_meet { b = b.clear_ip_transports(); } else if net.only_here { b = b.clear_ip_transports().bind_addr(SocketAddr::from(([127, 0, 0, 1], port)))?; }
    else if port != 0 { b = b.clear_ip_transports().bind_addr(SocketAddr::from(([0, 0, 0, 0], port)))?.bind_addr(SocketAddr::from(([0u16; 8], 0)))?; }
    Ok(b.bind().await?)
}

/// So the phone builds carry everything an app would, and their size means something. A real app gets proper Swift and Kotlin wrappers instead.
#[unsafe(no_mangle)]
pub extern "C" fn kakueki_remote_size_check(port: u16) -> bool {
    let Ok(rt) = tokio::runtime::Runtime::new() else { return false }; let dir = std::env::temp_dir();
    rt.block_on(async { let Ok(c) = code::Code::read("") else { return false }; away::join(&dir, &c, "", &Net::default()).await.is_ok() && away::Away::open(&dir, port, Net::default(), false).await.is_ok() })
}
