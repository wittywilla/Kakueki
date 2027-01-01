//! What's in the code someone scans at home: which server it is, where to find it, and a secret that works once.
use anyhow::{Context, Result, bail};
use iroh::{EndpointId, RelayUrl};
use std::net::SocketAddr;

const START: &str = "kakueki-join:1?";

#[derive(Clone, Debug, PartialEq)]
pub struct Code { pub server: EndpointId, pub secret: String, pub meet: Option<RelayUrl>, pub at: Vec<SocketAddr> }

impl Code {
    pub fn write(&self) -> String {
        let mut s = format!("{START}to={}&key={}", self.server, self.secret);
        for a in &self.at { s += &format!("&at={a}"); }
        // Last, because an address could have an & in it.
        if let Some(m) = &self.meet { s += &format!("&meet={m}"); }
        s
    }
    pub fn read(text: &str) -> Result<Code> {
        if text.len() > 2000 { bail!("that code is too long"); }
        let mut rest = text.trim().strip_prefix(START).context("that isn't a Kakueki code")?; let (mut to, mut secret, mut meet, mut at) = (None, None, None, vec![]);
        while !rest.is_empty() {
            if let Some(m) = rest.strip_prefix("meet=") { meet = Some(m.parse::<RelayUrl>().context("the meeting point's address is damaged")?); break; }
            let (one, more) = rest.split_once('&').unwrap_or((rest, "")); rest = more;
            match one.split_once('=') {
                Some(("to", v)) => to = Some(v.parse().context("the server's name is damaged")?),
                Some(("key", v)) if v.len() == 32 && v.bytes().all(|b| b.is_ascii_hexdigit()) => secret = Some(v.to_string()),
                Some(("at", v)) if at.len() < 16 => at.push(v.parse().context("an address is damaged")?),
                _ => bail!("that code is damaged"),
            }
        }
        Ok(Code { server: to.context("the server's name is missing")?, secret: secret.context("the secret is missing")?, meet, at })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn one() -> Code { Code { server: iroh::SecretKey::from_bytes(&[7; 32]).public(), secret: "0123456789abcdef0123456789abcdef".into(), meet: Some("https://meet.example/?a=1&b=2".parse().unwrap()), at: vec!["192.168.1.20:4650".parse().unwrap(), "[fd00::1]:4650".parse().unwrap()] } }
    #[test] fn a_code_comes_back_as_it_was() { let c = one(); assert_eq!(Code::read(&c.write()).unwrap(), c); let bare = Code { meet: None, at: vec![], ..c }; assert_eq!(Code::read(&bare.write()).unwrap(), bare); }
    #[test] fn a_damaged_code_is_refused() {
        let t = one().write();
        for bad in ["", "https://example.com", &t[..40], &t.replace("key=0", "key=!"), &t.replace("at=192", "at=x"), &t.replace("&at=", "&what="), &"k".repeat(3000)] { assert!(Code::read(bad).is_err(), "{bad}"); }
    }
}
