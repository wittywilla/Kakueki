//! Asks the router at home to let devices in, with UPnP. Only when the owner has asked for it. It's always the same port on both sides, so devices that are
//! away still find this computer after a restart. The opening runs out by itself two hours after this computer stops asking.
use crate::near;
use igd_next::{AddPortError, PortMappingProtocol::UDP, SearchOptions, aio::{Gateway, tokio::{Tokio, search_gateway}}};
use serde::Serialize;
use std::{net::{IpAddr, Ipv4Addr, SocketAddr}, time::Duration};
use tokio::{net::UdpSocket, sync::{oneshot, watch}, task::JoinHandle, time::{sleep, timeout}};

const LASTS: u32 = 7200;
const WAITS: Duration = Duration::from_secs(12);

/// What the router said. `Shared` means its own address isn't on the internet, so no port it opens can help.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase", tag = "opening")]
pub enum Said { Asking, Open { ip: Ipv4Addr }, Refused, Silent, Shared }

pub struct Router { pub said: watch::Receiver<Said>, stop: oneshot::Sender<()>, done: JoinHandle<bool> }

impl Router {
    /// `ask` is where to look for the router, for tests. Otherwise it's whatever answers on this network.
    pub fn open(port: u16, ask: Option<SocketAddr>) -> Router {
        let (tell, said) = watch::channel(Said::Asking); let (stop, mut stopped) = oneshot::channel();
        let done = tokio::spawn(async move {
            let mut mine: Option<Gateway<Tokio>> = None; // where there's an opening to close again
            loop {
                let wait = tokio::select! { _ = &mut stopped => break, r = timeout(WAITS, once(port, ask)) => match r.unwrap_or((Said::Silent, None)) {
                    (s, Some(g)) => { mine = Some(g); tell.send_replace(s); Duration::from_secs(LASTS as u64 / 2) }
                    (s, None) => { tell.send_replace(s); Duration::from_secs(300) }
                } };
                tokio::select! { _ = &mut stopped => break, _ = sleep(wait) => {} }
            }
            // True if there's nothing left open.
            match mine { Some(g) => matches!(timeout(Duration::from_secs(8), g.remove_port(UDP, port)).await, Ok(Ok(()))), None => true }
        });
        Router { said, stop, done }
    }
    /// Closes the port again. False if the router didn't answer, so the owner has to look for themselves.
    pub async fn close(self) -> bool { let _ = self.stop.send(()); self.done.await.unwrap_or(false) }
}

async fn once(port: u16, ask: Option<SocketAddr>) -> (Said, Option<Gateway<Tokio>>) {
    let mut o = SearchOptions::default(); o.timeout = Some(Duration::from_secs(5)); if let Some(a) = ask { o.broadcast_address = a; o.allowed_gateway_ips.push(a.ip()); }
    let Ok(g) = search_gateway(o).await else { return (Said::Silent, None) };
    let (IpAddr::V4(_), true) = (g.addr.ip(), near(g.addr.ip())) else { return (Said::Silent, None) };
    let Ok(IpAddr::V4(ip)) = g.get_external_ip().await else { return (Said::Refused, None) };
    if !public(ip) { return (Said::Shared, None); }
    // This computer's own address on the way to the router. Nothing is sent to find it out.
    let here = async { let s = UdpSocket::bind("0.0.0.0:0").await?; s.connect(g.addr).await?; s.local_addr() }.await; let Ok(here) = here else { return (Said::Silent, None) }; let to = SocketAddr::new(here.ip(), port);
    match g.add_port(UDP, port, to, LASTS, "Kakueki").await {
        // Some routers only know openings that never end. This one is closed again when the owner turns it off.
        Err(AddPortError::OnlyPermanentLeasesSupported) => if g.add_port(UDP, port, to, 0, "Kakueki").await.is_err() { return (Said::Refused, None); },
        Err(_) => return (Said::Refused, None),
        Ok(()) => {}
    }
    (Said::Open { ip }, Some(g))
}

/// Could someone on the internet reach this address?
pub fn public(a: Ipv4Addr) -> bool {
    let [x, y, z, _] = a.octets();
    !(a.is_private() || a.is_loopback() || a.is_link_local() || a.is_multicast() || x == 0 || x >= 240 || (x == 100 && (64..128).contains(&y)) || (x == 192 && y == 0 && z == 0) || (x == 198 && (y == 18 || y == 19)))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn shared_addresses_are_known() {
        for a in ["100.64.0.1", "100.127.9.9", "10.0.0.2", "192.168.1.1", "172.20.0.1", "0.0.0.0", "192.0.0.4", "169.254.1.1"] { assert!(!public(a.parse().unwrap()), "{a}"); }
        for a in ["100.63.0.1", "100.128.0.1", "8.8.4.4", "172.32.0.1"] { assert!(public(a.parse().unwrap()), "{a}"); }
    }
}
