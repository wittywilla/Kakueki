//! Voice programs an owner can run beside Kakueki, and finding this server at home. Follows server/engines.js, voice.js, beat.js and home.js.
use crate::{Ask, Fail, Response, Server};

/// Answers a request that belongs here, or gives None.
pub(crate) fn route(_s: &Server, a: &Ask) -> Result<Option<Response>, Fail> {
    #[allow(clippy::match_single_binding)] match a.key.as_str() { _ => Ok(None) }
}
