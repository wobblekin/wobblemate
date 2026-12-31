//! Focus time: a clock, and a door for the browser helper in ../../browser, which covers Shorts and Reels meanwhile.
//!
//! The door is open to this computer only. The helper asks "is it focus time?" and says "caught one"; it never says
//! which page or video. Web pages cannot use the door: their requests lack the header, and a browser does not let
//! them add it without asking here first, which is refused.

use serde::Serialize;
use std::io::{Read, Write};
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};

/// The helper knows it too: browser/background.js.
const PORT: u16 = 47632;
/// The helper says hello every minute.
const GONE: Duration = Duration::from_secs(150);
const LONGEST: u64 = 4 * 60 * 60;
const HELPER: [(&str, &[u8]); 6] = [
    ("manifest.json", include_bytes!("../../browser/manifest.json")),
    ("background.js", include_bytes!("../../browser/background.js")),
    ("rules.js", include_bytes!("../../browser/rules.js")),
    ("page.js", include_bytes!("../../browser/page.js")),
    ("page.css", include_bytes!("../../browser/page.css")),
    ("icon.png", include_bytes!("../icons/128x128.png")),
];

#[derive(Default)]
pub struct Focus {
    /// Seconds since 1970, 0 when there is none.
    until: Mutex<u64>,
    /// Who is out, for the page that the helper shows.
    who: Mutex<String>,
    heard: Mutex<Option<Instant>>,
    /// Something else sits at the door.
    shut: AtomicBool,
}
fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}
impl Focus {
    fn left(&self) -> u64 {
        // a clock that was put back must not make it endless
        self.until.lock().unwrap().saturating_sub(now()).min(LONGEST)
    }
}
#[derive(Clone, Serialize)]
struct News {
    is: &'static str,
    left: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    what: Option<String>,
}
fn say(app: &AppHandle, is: &'static str, what: Option<String>) {
    let _ = app.emit("focus", News { is, left: app.state::<Focus>().left(), what });
}

/// Kept in a file, so that it goes on after an update or a restart.
fn note(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_local_data_dir().ok()?;
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir.join("focus-until"))
}
fn set(app: &AppHandle, until: u64) {
    *app.state::<Focus>().until.lock().unwrap() = until;
    if let Some(file) = note(app) {
        let _ = if until > 0 { std::fs::write(file, until.to_string()) } else { std::fs::remove_file(file) };
    }
}
#[tauri::command]
pub fn focus_start(app: AppHandle, minutes: u64) {
    set(&app, now() + (minutes * 60).clamp(60, LONGEST));
    say(&app, "started", None);
}
#[tauri::command]
pub fn focus_stop(app: AppHandle) {
    set(&app, 0);
    say(&app, "stopped", None);
}
/// From the tray.
pub fn toggle(app: &AppHandle) {
    if app.state::<Focus>().left() > 0 {
        focus_stop(app.clone());
    } else {
        focus_start(app.clone(), 25);
    }
}
#[derive(Serialize)]
pub struct Now {
    left: u64,
    /// The browser helper: "here", "away" or "shut" when another program has its door.
    helper: &'static str,
}
#[tauri::command]
pub fn focus_state(focus: State<Focus>) -> Now {
    let here = focus.heard.lock().unwrap().is_some_and(|t| t.elapsed() < GONE);
    Now { left: focus.left(), helper: if focus.shut.load(Relaxed) { "shut" } else if here { "here" } else { "away" } }
}
#[tauri::command]
pub fn focus_who(focus: State<Focus>, name: String) {
    *focus.who.lock().unwrap() = name;
}

/// Where everyone finds it: the browser asks for this folder, and hidden ones are hard to choose there.
fn folder(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().home_dir().map_err(|e| e.to_string())?.join("Wobblemate browser helper"))
}
fn put(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = folder(app)?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    for (name, text) in HELPER {
        let file = dir.join(name);
        if std::fs::read(&file).ok().as_deref() != Some(text) {
            std::fs::write(file, text).map_err(|e| e.to_string())?;
        }
    }
    Ok(dir)
}
/// Puts the helper in a folder and opens it, when someone presses the button for it.
#[tauri::command(async)]
pub fn browser_helper(app: AppHandle) -> Result<String, String> {
    let dir = put(&app)?;
    #[cfg(target_os = "linux")]
    let mut open = crate::gnome::system("xdg-open");
    #[cfg(target_os = "macos")]
    let mut open = std::process::Command::new("open");
    #[cfg(windows)]
    let mut open = std::process::Command::new("explorer");
    // the page says where it is, so nothing is lost if it does not open
    if let Ok(mut it) = open.arg(&dir).spawn() {
        std::thread::spawn(move || it.wait());
    }
    Ok(dir.display().to_string())
}

pub fn start(app: &AppHandle) {
    app.manage(Focus::default());
    let kept = note(app).and_then(|f| std::fs::read_to_string(f).ok()).and_then(|t| t.trim().parse().ok()).unwrap_or(0);
    *app.state::<Focus>().until.lock().unwrap() = if kept > now() { kept } else { 0 };
    // whoever has the helper gets the new one with the new app
    if folder(app).is_ok_and(|f| f.join("manifest.json").exists()) {
        let _ = put(app);
    }
    let clock = app.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_millis(500)).await;
            let until = *clock.state::<Focus>().until.lock().unwrap();
            if until > 0 && until <= now() {
                set(&clock, 0);
                say(&clock, "done", None);
            }
        }
    });
    let door = app.clone();
    std::thread::spawn(move || match TcpListener::bind((Ipv4Addr::LOCALHOST, PORT)) {
        Ok(list) => {
            for guest in list.incoming().flatten() {
                let app = door.clone();
                std::thread::spawn(move || answer(&app, guest));
            }
        }
        Err(e) => {
            eprintln!("focus: {e}");
            door.state::<Focus>().shut.store(true, Relaxed);
        }
    });
}

/// The path that is asked for, if the helper asks.
fn asked(head: &str) -> Option<&str> {
    let mut lines = head.split("\r\n");
    let path = lines.next()?.strip_prefix("GET ")?.strip_suffix(" HTTP/1.1")?;
    let (mut mine, mut here) = (false, false);
    for (name, value) in lines.filter_map(|l| l.split_once(':')) {
        mine |= name.eq_ignore_ascii_case("x-wobblemate");
        // another name for this computer would be a page that pretends
        here |= name.eq_ignore_ascii_case("host") && value.trim() == format!("127.0.0.1:{PORT}");
    }
    (mine && here).then_some(path)
}
/// What was caught, if it is one of the names that the helper uses.
fn caught(path: &str) -> Option<&'static str> {
    let what = path.strip_prefix("/caught?")?;
    ["Shorts", "Reels", "TikTok", "scrolling"].into_iter().find(|w| *w == what)
}
fn answer(app: &AppHandle, mut guest: TcpStream) {
    let _ = guest.set_read_timeout(Some(Duration::from_secs(2)));
    let mut head = Vec::new();
    let mut part = [0; 1024];
    while !head.windows(4).any(|w| w == b"\r\n\r\n") && head.len() < 16_384 {
        match guest.read(&mut part) {
            Ok(n) if n > 0 => head.extend_from_slice(&part[..n]),
            _ => return,
        }
    }
    let head = String::from_utf8_lossy(&head);
    let focus = app.state::<Focus>();
    let reply = asked(&head).and_then(|path| {
        if let Some(what) = caught(path) {
            if focus.left() > 0 {
                say(app, "caught", Some(what.into()));
            }
        } else if path != "/focus" {
            return None;
        }
        *focus.heard.lock().unwrap() = Some(Instant::now());
        Some(serde_json::json!({ "left": focus.left(), "who": *focus.who.lock().unwrap() }).to_string())
    });
    let (status, body) = reply.map_or(("403 Forbidden", String::new()), |b| ("200 OK", b));
    let _ = write!(guest, "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n{body}", body.len());
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_the_helper_gets_an_answer() {
        let ask = |first: &str, host: &str, more: &str| asked(&format!("{first}\r\nHost: {host}\r\n{more}\r\n\r\n")).map(str::to_owned);
        let me = "127.0.0.1:47632";
        assert_eq!(ask("GET /focus HTTP/1.1", me, "X-Wobblemate: 1").as_deref(), Some("/focus"));
        assert_eq!(ask("GET /focus HTTP/1.1", me, "Origin: https://example.com"), None);
        assert_eq!(ask("GET /focus HTTP/1.1", "evil.example:47632", "X-Wobblemate: 1"), None);
        // what a browser asks before a page may add the header
        assert_eq!(ask("OPTIONS /focus HTTP/1.1", me, "Access-Control-Request-Headers: x-wobblemate"), None);
    }
    #[test]
    fn it_only_passes_on_names_it_knows() {
        assert_eq!(caught("/caught?Shorts"), Some("Shorts"));
        assert_eq!(caught("/caught?%3Cb%3E"), None);
        assert_eq!(caught("/focus"), None);
    }
}
