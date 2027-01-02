//! The same few questions, put to each system in its own way.
use crate::{Permission, State};

pub use on::{ask_microphone, ask_notifications, local_minute, microphone, notifications, notify};

/// Opens the system's settings at the right page. False means there's no such page here.
#[cfg(target_os = "linux")] pub fn open_settings(p: Permission, _: &str) -> bool { on::open(p) }
#[cfg(not(target_os = "linux"))] pub fn open_settings(p: Permission, id: &str) -> bool { on::settings(p, id).is_some_and(|page| open::that_detached(page).is_ok()) }
#[cfg(unix)]
mod unix {
    pub fn local_minute() -> i64 { unsafe { let t = libc::time(std::ptr::null_mut()); let mut l: libc::tm = std::mem::zeroed(); libc::localtime_r(&t, &mut l); crate::remind::minutes(i64::from(l.tm_year) + 1900, i64::from(l.tm_mon) + 1, l.tm_mday.into(), l.tm_hour.into(), l.tm_min.into()) } }
}

#[cfg(target_os = "macos")]
mod on {
    use super::*;
    use block2::RcBlock;
    use objc2::runtime::Bool;
    use objc2_av_foundation::{AVAuthorizationStatus, AVCaptureDevice, AVMediaTypeAudio};
    use objc2_foundation::{NSBundle, NSError, NSString};
    use objc2_user_notifications::{UNAuthorizationOptions, UNAuthorizationStatus, UNMutableNotificationContent, UNNotificationRequest, UNNotificationSettings, UNUserNotificationCenter};
    use std::{ptr::NonNull, sync::mpsc, time::Duration};
    pub use super::unix::local_minute;

    /// A program that isn't in an app has no notifications, and asking for them would stop it.
    fn center() -> Option<objc2::rc::Retained<UNUserNotificationCenter>> { let b = NSBundle::mainBundle(); (b.bundleIdentifier().is_some() && b.bundlePath().to_string().ends_with(".app")).then(UNUserNotificationCenter::currentNotificationCenter) }
    pub fn notifications(_: &str) -> State {
        let Some(c) = center() else { return State::Unavailable }; let (tx, rx) = mpsc::channel();
        c.getNotificationSettingsWithCompletionHandler(&RcBlock::new(move |s: NonNull<UNNotificationSettings>| { let _ = tx.send(unsafe { s.as_ref() }.authorizationStatus()); }));
        match rx.recv_timeout(Duration::from_secs(3)) { Ok(UNAuthorizationStatus::NotDetermined) => State::Ask, Ok(UNAuthorizationStatus::Denied) => State::Denied, Ok(_) => State::Granted, Err(_) => State::Unknown }
    }
    /// The question stays up for as long as the person likes.
    pub fn ask_notifications() -> State {
        let Some(c) = center() else { return State::Unavailable }; let (tx, rx) = mpsc::channel();
        c.requestAuthorizationWithOptions_completionHandler(UNAuthorizationOptions::Alert, &RcBlock::new(move |yes: Bool, _: *mut NSError| { let _ = tx.send(yes.as_bool()); })); if rx.recv() == Ok(true) { State::Granted } else { State::Denied }
    }
    pub fn notify(_: &str, _: &str, title: &str, text: &str, _: impl Fn() + Send + Sync + 'static) {
        let Some(c) = center() else { return }; let n = UNMutableNotificationContent::new(); n.setTitle(&NSString::from_str(title)); n.setBody(&NSString::from_str(text)); // pressing it opens the app by itself
        c.addNotificationRequest_withCompletionHandler(&UNNotificationRequest::requestWithIdentifier_content_trigger(&NSString::from_str("lesson"), &n, None), None);
    }
    pub fn microphone() -> State {
        let Some(kind) = (unsafe { AVMediaTypeAudio }) else { return State::Unknown }; if unsafe { AVCaptureDevice::defaultDeviceWithMediaType(kind) }.is_none() { return State::Unavailable }
        match unsafe { AVCaptureDevice::authorizationStatusForMediaType(kind) } { AVAuthorizationStatus::NotDetermined => State::Ask, AVAuthorizationStatus::Authorized => State::Granted, _ => State::Denied }
    }
    pub fn ask_microphone() -> State {
        let Some(kind) = (unsafe { AVMediaTypeAudio }) else { return State::Unknown }; let (tx, rx) = mpsc::channel();
        unsafe { AVCaptureDevice::requestAccessForMediaType_completionHandler(kind, &RcBlock::new(move |yes: Bool| { let _ = tx.send(yes.as_bool()); })); } if rx.recv() == Ok(true) { State::Granted } else { State::Denied }
    }
    pub fn settings(p: Permission, id: &str) -> Option<String> {
        let privacy = |page: &str| Some(format!("x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?{page}"));
        match p { Permission::Notifications => Some(format!("x-apple.systempreferences:com.apple.Notifications-Settings.extension?id={id}")), Permission::Microphone => privacy("Privacy_Microphone"), Permission::LocalNetwork => privacy("Privacy_LocalNetwork"), Permission::Camera => None }
    }
}

#[cfg(windows)]
mod on {
    use super::*;
    use std::sync::Mutex;
    use windows::{Data::Xml::Dom::XmlDocument, Foundation::TypedEventHandler, UI::Notifications::{NotificationSetting, ToastNotification, ToastNotificationManager}, Win32::{Foundation::ERROR_SUCCESS, System::{Registry::*, SystemInformation::GetLocalTime}}, core::{HSTRING, IInspectable, Result, w}};

    /// Windows asks nobody. Notifications are on until the person turns them off.
    pub fn notifications(id: &str) -> State {
        match ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(id)).and_then(|n| n.Setting()) { Ok(NotificationSetting::DisabledByGroupPolicy | NotificationSetting::DisabledByManifest) => State::Unavailable, Ok(NotificationSetting::DisabledForApplication | NotificationSetting::DisabledForUser) => State::Denied, _ => State::Granted }
    }
    pub fn ask_notifications() -> State { State::Granted }
    static SHOWN: Mutex<Option<ToastNotification>> = Mutex::new(None);
    pub fn notify(id: &str, name: &str, title: &str, text: &str, pressed: impl Fn() + Send + Sync + 'static) { if let Err(e) = toast(id, name, title, text, pressed) { eprintln!("{e}"); } }
    fn toast(id: &str, name: &str, title: &str, text: &str, pressed: impl Fn() + Send + Sync + 'static) -> Result<()> {
        // Windows wants to know whose notification it is. The installer's menu entry says so, but a portable copy has none.
        let name: Vec<u16> = name.encode_utf16().chain([0]).collect(); unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, &HSTRING::from(format!(r"Software\Classes\AppUserModelId\{id}")), w!("DisplayName"), REG_SZ.0, Some(name.as_ptr().cast()), (name.len() * 2) as u32) }.ok()?;
        let x = XmlDocument::new()?; x.LoadXml(&HSTRING::from(format!("<toast><visual><binding template=\"ToastGeneric\"><text>{title}</text><text>{text}</text></binding></visual><audio silent=\"true\"/></toast>")))?; let t = ToastNotification::CreateToastNotification(&x)?;
        t.Activated(&TypedEventHandler::<ToastNotification, IInspectable>::new(move |_, _| { pressed(); Ok(()) }))?; ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(id))?.Show(&t)?; *SHOWN.lock().unwrap() = Some(t); Ok(())
    }
    /// Windows has one switch for the whole computer, one for the person, and one for all ordinary programs.
    pub fn microphone() -> State {
        const AT: &str = r"Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone"; let off = |root, at: &str| { let mut b = [0u16; 16]; let mut n = size_of_val(&b) as u32; let r = unsafe { RegGetValueW(root, &HSTRING::from(at), w!("Value"), RRF_RT_REG_SZ, None, Some(b.as_mut_ptr().cast()), Some(&mut n)) }; r == ERROR_SUCCESS && String::from_utf16_lossy(&b).trim_end_matches('\0') == "Deny" };
        if off(HKEY_LOCAL_MACHINE, AT) || off(HKEY_CURRENT_USER, AT) || off(HKEY_CURRENT_USER, &format!(r"{AT}\NonPackaged")) { State::Denied } else { State::Granted }
    }
    pub fn ask_microphone() -> State { microphone() }
    pub fn settings(p: Permission, _: &str) -> Option<String> { match p { Permission::Notifications => Some("ms-settings:notifications".into()), Permission::Microphone => Some("ms-settings:privacy-microphone".into()), _ => None } }
    pub fn local_minute() -> i64 { let t = unsafe { GetLocalTime() }; crate::remind::minutes(t.wYear.into(), t.wMonth.into(), t.wDay.into(), t.wHour.into(), t.wMinute.into()) }
}

#[cfg(target_os = "linux")]
mod on {
    use super::*;
    use std::{collections::HashMap, process::Command, sync::atomic::{AtomicU32, Ordering::SeqCst}, thread};
    use zbus::{blocking::{Connection, Proxy}, zvariant::Value};
    pub use super::unix::local_minute;

    fn bus() -> zbus::Result<Proxy<'static>> { Proxy::new(&Connection::session()?, "org.freedesktop.Notifications", "/org/freedesktop/Notifications", "org.freedesktop.Notifications") }
    /// Nothing is asked here either. Some desktops have nothing that shows notifications.
    pub fn notifications(_: &str) -> State { if bus().and_then(|b| b.call::<_, _, (String, String, String, String)>("GetServerInformation", &())).is_ok() { State::Granted } else { State::Unavailable } }
    pub fn ask_notifications() -> State { State::Granted }
    static LAST: AtomicU32 = AtomicU32::new(0);
    pub fn notify(id: &str, name: &str, title: &str, text: &str, pressed: impl Fn() + Send + Sync + 'static) {
        let (id, name, title, text) = (id.to_string(), name.to_string(), title.to_string(), text.to_string());
        // It waits in a thread of its own until the notification is pressed or gone.
        thread::spawn(move || { let r: zbus::Result<()> = (|| {
            let b = bus()?; let signals = b.receive_all_signals()?; let more: HashMap<&str, Value> = [("desktop-entry", Value::from(id.as_str())), ("suppress-sound", Value::from(true))].into();
            let n: u32 = b.call("Notify", &(name.as_str(), LAST.load(SeqCst), "", title.as_str(), text.as_str(), ["default", "Open"].as_slice(), more, -1i32))?; LAST.store(n, SeqCst);
            for s in signals { let body = s.body(); match s.header().member().map(|m| m.as_str()) { Some("ActionInvoked") if body.deserialize::<(u32, String)>().is_ok_and(|a| a.0 == n) => { pressed(); break; } Some("NotificationClosed") if body.deserialize::<(u32, u32)>().is_ok_and(|a| a.0 == n) => break, _ => {} } } Ok(())
        })(); if let Err(e) = r { eprintln!("{e}"); } });
    }
    /// Linux has no switch for ordinary programs. The app asks for itself.
    pub fn microphone() -> State { State::Granted }
    pub fn ask_microphone() -> State { State::Granted }
    /// Each desktop has its own settings program, and some have none. A Flatpak or Snap can't start them.
    pub fn open(p: Permission) -> bool {
        if p != Permission::Notifications { return false; } let desktop = std::env::var("XDG_CURRENT_DESKTOP").unwrap_or_default().to_uppercase();
        let (program, page) = if desktop.contains("KDE") { ("systemsettings", "kcm_notifications") } else if desktop.contains("GNOME") { ("gnome-control-center", "notifications") } else { return false }; let mut c = Command::new(program); c.arg(page);
        // An AppImage points programs at the libraries inside it, and this one needs the system's own.
        if let Some(inside) = std::env::var("APPDIR").ok().filter(|d| !d.is_empty()) { for (k, v) in std::env::vars_os() { let v = v.to_string_lossy(); if v.contains(&inside) { let left: Vec<_> = v.split(':').filter(|p| !p.is_empty() && !p.starts_with(&inside)).collect(); if left.is_empty() { c.env_remove(&k); } else { c.env(&k, left.join(":")); } } } }
        c.spawn().map(|mut kid| { thread::spawn(move || kid.wait()); }).is_ok()
    }
}
