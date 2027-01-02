//! Prints what this computer really says about each permission, and its local time. It asks for nothing. On a Mac, run it from inside an app.
//! With "remind" it also shows one reminder, and waits up to ten seconds for somebody to press it.
use kakueki_device::system;
use std::{sync::mpsc, time::Duration};
fn main() {
    println!("notifications {}\nmicrophone {}\nlocal time {}", system::notifications("app.kakueki.client").name(), system::microphone().name(), system::local_minute());
    if std::env::args().nth(1).as_deref() == Some("remind") { let (tx, rx) = mpsc::channel(); system::notify("app.kakueki.Lite", "Kakueki Lite", "Mike has been practising his にゃあ", "Yours might be better.", move || { let _ = tx.send(()); }); println!("{}", if rx.recv_timeout(Duration::from_secs(10)).is_ok() { "pressed" } else { "not pressed" }); }
}
