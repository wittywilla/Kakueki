//! Fetching the voice, the listening model and the optional extras. Follows server/recordings.js, listening.js and extras.js.
use crate::{Ask, Fail, Response, Server};

/// Answers a request that belongs here, or gives None.
pub(crate) fn route(_s: &Server, a: &Ask) -> Result<Option<Response>, Fail> {
    #[allow(clippy::match_single_binding)] match a.key.as_str() { _ => Ok(None) }
}
