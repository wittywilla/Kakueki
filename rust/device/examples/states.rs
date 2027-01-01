//! Prints what this computer really says about each permission, and its local time. It asks for nothing. On a Mac, run it from inside an app.
use kakueki_device::system;
fn main() { println!("notifications {}\nmicrophone {}\nlocal time {}", system::notifications("app.kakueki.client").name(), system::microphone().name(), system::local_minute()); }
