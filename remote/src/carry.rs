//! Passing one web request along, and its answer back.
use anyhow::Result;
use http_body_util::{BodyExt, Full, combinators::BoxBody};
use hyper::{HeaderMap, Request, Response, StatusCode, body::{Bytes, Incoming}, header};
use hyper_util::rt::TokioIo;
use tokio::io::{AsyncRead, AsyncWrite};

pub type Body = BoxBody<Bytes, hyper::Error>;

/// Bigger files wait for a direct path. They'd be slow through the meeting point, and whoever runs it pays for them.
pub const BIG: u64 = 20_000_000;
/// Which device is asking. The server side always writes this itself and drops whatever arrived.
pub const DEVICE: &str = "x-kakueki-device";

/// Shows the server that `DEVICE` was written here and not by somebody else who can reach it.
pub const PROOF: &str = "x-kakueki-proof";

/// Takes out what belongs to one connection and not to the request, and anything that claims to know who is asking.
pub fn clean(h: &mut HeaderMap) {
    let named: Vec<_> = h.get_all(header::CONNECTION).iter().filter_map(|v| v.to_str().ok()).flat_map(|v| v.split(',')).map(|s| s.trim().to_ascii_lowercase()).collect();
    let bad: Vec<_> = h.keys().filter(|k| { let k = k.as_str(); matches!(k, "connection" | "keep-alive" | "proxy-connection" | "proxy-authorization" | "te" | "trailer" | "transfer-encoding" | "upgrade" | "forwarded" | "x-real-ip") || k.starts_with("x-forwarded-") || k.starts_with("x-kakueki-") || named.iter().any(|n| n == k) }).cloned().collect();
    for k in bad { h.remove(k); }
}

/// Sends a request over anything that carries bytes. The answer's body arrives as it's read.
pub async fn send<I, B>(io: I, r: Request<B>) -> Result<Response<Incoming>> where I: AsyncRead + AsyncWrite + Send + Unpin + 'static, B: hyper::body::Body<Data = Bytes> + Send + 'static, B::Error: Into<Box<dyn std::error::Error + Send + Sync>> {
    let (mut to, line) = hyper::client::conn::http1::handshake(TokioIo::new(io)).await?;
    tokio::spawn(line); Ok(to.send_request(r).await?)
}

pub fn say(status: StatusCode, what: &str) -> Response<Body> {
    let text = serde_json::json!({ "error": what }).to_string();
    Response::builder().status(status).header(header::CONTENT_TYPE, "application/json").header(header::CACHE_CONTROL, "no-store").body(Full::from(text).map_err(|e| match e {}).boxed()).unwrap()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn nobody_can_say_who_they_are() {
        let mut h = HeaderMap::new(); for (k, v) in [("x-kakueki-device", "me"), ("x-forwarded-for", "1.2.3.4"), ("forwarded", "for=1"), ("connection", "close, x-mine"), ("x-mine", "1"), ("cookie", "a=b"), ("range", "bytes=0-1")] { h.append(k, v.parse().unwrap()); }
        clean(&mut h); let mut left: Vec<_> = h.keys().map(|k| k.as_str()).collect(); left.sort(); assert_eq!(left, ["cookie", "range"]);
    }
}
