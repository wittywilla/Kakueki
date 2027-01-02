//! Fetches files from the internet: the voice, the listening model, the extras and, later, updates. Everything comes over HTTPS, and a file counts only
//! once its size and its fingerprint are right. Until then it's a `.part` file, so there's never half a file under a real name.
//! These calls wait until they're finished, so give them a thread of their own.
use crate::accounts::hex;
use hyper::{Request, Response, body::{Body, Incoming}, header};
use hyper_util::rt::TokioIo;
use sha2::{Digest, Sha256};
use std::{fmt, fs::{self, File}, future::{Future, poll_fn}, io::{self, ErrorKind, Read, Write}, path::Path, pin::Pin, sync::{Arc, LazyLock}, time::Duration};
use tokio::{io::{AsyncRead, AsyncWrite}, net::TcpStream, time::timeout};
use tokio_rustls::{TlsConnector, rustls::{ClientConfig, RootCertStore, crypto::aws_lc_rs, pki_types::ServerName}};
use url::Url;

/// A file, and what it has to be.
pub struct Want<'a> { pub url: &'a str, pub bytes: u64, pub sha256: &'a str, /** The longest it may take. */ pub within: Duration, /** The longest the site may say nothing. */ pub quiet: Duration }
impl<'a> Want<'a> { pub fn new(url: &'a str, bytes: u64, sha256: &'a str) -> Self { Want { url, bytes, sha256, within: Duration::from_secs(3600), quiet: QUIET } } }
/// What went wrong. The caller has the words for it, because they depend on what was being fetched.
#[derive(Debug)] pub enum Trouble { /** No internet, no such site, a bad certificate, or an address that isn't allowed. */ Unreachable(String), /** The site answered with an error. */ Refused(u16), /** The wrong size or the wrong bytes. */ Damaged, /** The disk is full. */ Full, /** It began, and then broke off. */ Stopped(String) }
impl fmt::Display for Trouble { fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result { match self { Trouble::Unreachable(e) => write!(f, "no connection ({e})"), Trouble::Refused(n) => write!(f, "the site answered {n}"), Trouble::Damaged => f.write_str("the file is damaged"), Trouble::Full => f.write_str("the disk is full"), Trouble::Stopped(e) => write!(f, "it stopped ({e})") } } }
impl std::error::Error for Trouble {}
impl From<io::Error> for Trouble { fn from(e: io::Error) -> Self { if matches!(e.kind(), ErrorKind::StorageFull | ErrorKind::QuotaExceeded) { Trouble::Full } else { Trouble::Stopped(e.to_string()) } } }

const QUIET: Duration = Duration::from_secs(60);
const HOPS: usize = 20;

/// Fetches a file, checks it and puts it at `to`. `seen` hears how many bytes there are so far.
pub fn fetch(w: &Want, part: &Path, to: &Path, seen: &dyn Fn(u64)) -> Result<(), Trouble> { gather(w, part, seen)?; Ok(fs::rename(part, to)?) }

/// The same, but leaves the checked file at `part`. If the connection breaks, what came so far stays there and the next try carries on from it.
/// Every byte is checked either way. Anything damaged is removed, and so is everything when the disk is full.
pub fn gather(w: &Want, part: &Path, seen: &dyn Fn(u64)) -> Result<(), Trouble> {
    if let Some(dir) = part.parent() { fs::create_dir_all(dir)?; }
    let mut out = run(w.within, pull(w, part, true, seen));
    // What was left from before may have been the damaged half, so that gets one clean start.
    if let Err((Trouble::Damaged, true)) = out { out = run(w.within, pull(w, part, false, seen)); }
    out.map_err(|(e, _)| { if matches!(e, Trouble::Damaged | Trouble::Full) || fs::metadata(part).is_ok_and(|m| m.len() == 0) { let _ = fs::remove_file(part); } e })
}

/// A short answer, such as GitHub's list of releases: its status and its bytes, `most` at the most. Errors from the site come back as they are.
pub fn read(url: &str, accept: &str, most: usize, within: Duration) -> Result<(u16, Vec<u8>), Trouble> {
    run(within, async {
        let mut r = open(url, 0, accept, QUIET).await?; let mut all = Vec::new();
        while let Some(b) = next(&mut r, QUIET).await? { if all.len() + b.len() > most { return Err(Trouble::Damaged); } all.extend_from_slice(&b); } Ok((r.status().as_u16(), all))
    })
}

trait Late { fn late() -> Self; }
impl Late for Trouble { fn late() -> Self { Trouble::Stopped("it took too long".into()) } }
impl Late for (Trouble, bool) { fn late() -> Self { (Trouble::late(), false) } }
/// The sockets get a small loop of their own, on this thread. So nothing here can hold up the server, and it works without one.
fn run<T, E: Late>(within: Duration, work: impl Future<Output = Result<T, E>>) -> Result<T, E> {
    let Ok(rt) = tokio::runtime::Builder::new_current_thread().enable_all().build() else { return Err(E::late()) };
    let out = rt.block_on(async { timeout(within, work).await.unwrap_or_else(|_| Err(E::late())) }); rt.shutdown_background(); out
}

/// One try. The flag in an error says that it carried on from an earlier one.
async fn pull(w: &Want<'_>, part: &Path, resume: bool, seen: &dyn Fn(u64)) -> Result<(), (Trouble, bool)> {
    let (mut hash, mut n) = (Sha256::new(), 0); let fresh = |e: Trouble| (e, false);
    let mut out = File::options().read(true).write(true).create(true).truncate(false).open(part).map_err(|e| fresh(e.into()))?;
    // Two writers would spoil the file, such as a server that was started again while the old one is still finishing.
    if let Err(fs::TryLockError::WouldBlock) = out.try_lock() { return Err(fresh(Trouble::Stopped("another download has this file".into()))); }
    if !resume { out.set_len(0).map_err(|e| fresh(e.into()))?; }
    if resume { let mut b = vec![0; 1 << 18]; loop { match out.read(&mut b).map_err(|e| fresh(e.into()))? { 0 => break, k => { hash.update(&b[..k]); n += k as u64; } } if n > w.bytes { break; } } }
    let mut resumed = n > 0; if n > w.bytes { return Err((Trouble::Damaged, true)); } seen(n);
    if n < w.bytes {
        let mut r = open(w.url, n, "*/*", w.quiet).await.map_err(fresh)?;
        // Carry on only if the site sends exactly what's missing. Otherwise take the whole file.
        let fits = r.status() == 206 && r.headers().get(header::CONTENT_RANGE).and_then(|v| v.to_str().ok()).is_some_and(|v| v == format!("bytes {n}-{}/{}", w.bytes - 1, w.bytes));
        if resumed && !fits {
            if matches!(r.status().as_u16(), 206 | 416) { r = open(w.url, 0, "*/*", w.quiet).await.map_err(fresh)?; }
            if r.status().is_success() { out.set_len(0).and_then(|_| io::Seek::rewind(&mut out)).map_err(|e| fresh(e.into()))?; (hash, n, resumed) = (Sha256::new(), 0, false); seen(0); }
        }
        if !r.status().is_success() { return Err(fresh(Trouble::Refused(r.status().as_u16()))); }
        while let Some(b) = next(&mut r, w.quiet).await.map_err(fresh)? {
            n += b.len() as u64; seen(n); if n > w.bytes { return Err((Trouble::Damaged, resumed)); } hash.update(&b); out.write_all(&b).map_err(|e| fresh(e.into()))?;
        }
    }
    if n != w.bytes || hex(&hash.finalize()) != w.sha256 { return Err((Trouble::Damaged, resumed)); }
    out.sync_all().map_err(|e| fresh(e.into())) // so a power cut can't leave a hollow file under the real name
}

async fn next(r: &mut Response<Incoming>, quiet: Duration) -> Result<Option<hyper::body::Bytes>, Trouble> {
    loop {
        let f = timeout(quiet, poll_fn(|cx| Pin::new(r.body_mut()).poll_frame(cx))).await.map_err(|_| Trouble::Stopped("the site went quiet".into()))?;
        match f { None => return Ok(None), Some(Err(e)) => return Err(Trouble::Stopped(e.to_string())), Some(Ok(f)) => if let Ok(b) = f.into_data() { return Ok(Some(b)); } }
    }
}

/// HTTPS only, and that goes for every redirect too. A debug build also takes plain http from this computer, for the tests. A release build can't.
pub fn allowed(u: &Url) -> bool { u.scheme() == "https" || (cfg!(debug_assertions) && u.scheme() == "http" && u.host_str() == Some("127.0.0.1")) }

/// Asks for a file from byte `from` on, and follows redirects. Gives the answer once its headers are here, whatever its status.
async fn open(url: &str, from: u64, accept: &str, quiet: Duration) -> Result<Response<Incoming>, Trouble> {
    let lost = |e: String| Trouble::Unreachable(e); let mut url = Url::parse(url).map_err(|e| lost(e.to_string()))?;
    for _ in 0..=HOPS {
        if !allowed(&url) { return Err(lost(format!("{}://{} isn't a safe address", url.scheme(), url.host_str().unwrap_or("")))); }
        let r = timeout(quiet, send(&url, from, accept)).await.map_err(|_| lost("no answer in time".into()))?.map_err(|e| lost(e.to_string()))?;
        let to = r.headers().get(header::LOCATION).filter(|_| matches!(r.status().as_u16(), 301 | 302 | 303 | 307 | 308)).and_then(|v| v.to_str().ok());
        match to { Some(to) => url = url.join(to).map_err(|e| lost(e.to_string()))?, None => return Ok(r) }
    }
    Err(lost("too many redirects".into()))
}

trait Wire: AsyncRead + AsyncWrite + Send + Unpin {}
impl<T: AsyncRead + AsyncWrite + Send + Unpin> Wire for T {}
/// Trusts the same list of certificate authorities as Firefox and Node, built in, so it doesn't depend on what the system has.
static TLS: LazyLock<Arc<ClientConfig>> = LazyLock::new(|| {
    let roots = RootCertStore { roots: webpki_roots::TLS_SERVER_ROOTS.to_vec() };
    Arc::new(ClientConfig::builder_with_provider(Arc::new(aws_lc_rs::default_provider())).with_safe_default_protocol_versions().expect("AWS-LC has TLS 1.2 and 1.3").with_root_certificates(roots).with_no_client_auth())
});

async fn send(url: &Url, from: u64, accept: &str) -> Result<Response<Incoming>, crate::AnyError> {
    let host = url.host_str().ok_or("no site in the address")?; let bare = host.trim_matches(['[', ']']).to_string(); let port = url.port_or_known_default().unwrap_or(443);
    let (mut tcp, mut why) = (None, io::Error::from(ErrorKind::NotFound)); // some networks offer an IPv6 address that goes nowhere, so each gets its own time
    for a in tokio::net::lookup_host((bare.as_str(), port)).await? { match timeout(Duration::from_secs(5), TcpStream::connect(a)).await { Ok(Ok(s)) => { tcp = Some(s); break; } Ok(Err(e)) => why = e, Err(_) => why = ErrorKind::TimedOut.into() } }
    let tcp = tcp.ok_or(why)?; let wire: Box<dyn Wire> = if url.scheme() == "https" { Box::new(TlsConnector::from(TLS.clone()).connect(ServerName::try_from(bare)?, tcp).await?) } else { Box::new(tcp) };
    let (mut ask, line) = hyper::client::conn::http1::handshake(TokioIo::new(wire)).await?; tokio::spawn(line);
    let path = &url[url::Position::BeforePath..url::Position::AfterQuery]; let at = url.port().map_or(host.to_string(), |p| format!("{host}:{p}"));
    let mut r = Request::get(path).header(header::HOST, at).header(header::USER_AGENT, "kakueki").header(header::ACCEPT, accept).header(header::ACCEPT_ENCODING, "identity");
    if from > 0 { r = r.header(header::RANGE, format!("bytes={from}-")); }
    Ok(ask.send_request(r.body(String::new())?).await?)
}
