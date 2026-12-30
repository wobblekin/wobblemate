//! Where the pointer is and whether its buttons are down, anywhere on the desktop. Nothing is stored or sent.

use serde::Serialize;
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::{Arc, Mutex};
use std::time::Duration;

#[derive(Clone, Copy, Default, PartialEq)]
pub struct Raw {
    pub x: f64,
    pub y: f64,
    pub left: bool,
    pub right: bool,
}

#[derive(Clone, Copy, Default, Serialize)]
pub struct Pointer {
    /// False while the system does not say where the pointer is.
    known: bool,
    x: f64,
    y: f64,
    left: bool,
    /// How often each button went down since the start, so that no click is lost between two frames.
    lefts: u32,
    rights: u32,
}

impl Pointer {
    fn take(&mut self, was: Raw, now: Raw) {
        (self.known, self.x, self.y, self.left) = (true, now.x, now.y, now.left);
        self.lefts = self.lefts.wrapping_add((now.left && !was.left) as u32);
        self.rights = self.rights.wrapping_add((now.right && !was.right) as u32);
    }
}

#[derive(Default)]
struct Shared {
    now: Mutex<Pointer>,
    slow: AtomicBool,
    rest: AtomicBool,
}
/// Looks at the pointer on a thread of its own, sixty times a second while the creature is awake.
pub struct Watch(Arc<Shared>);

impl Watch {
    pub fn start() -> Self {
        let shared = Arc::new(Shared::default());
        shared.rest.store(true, Relaxed);
        let mine = shared.clone();
        std::thread::spawn(move || {
            let mut eye = Eye::open();
            let mut was = Raw::default();
            loop {
                if mine.rest.load(Relaxed) {
                    std::thread::sleep(Duration::from_millis(250));
                    continue;
                }
                match eye.look() {
                    Some(raw) => {
                        mine.now.lock().unwrap().take(was, raw);
                        was = raw;
                    }
                    None => mine.now.lock().unwrap().known = false,
                }
                std::thread::sleep(Duration::from_millis(if mine.slow.load(Relaxed) { 80 } else { 15 }));
            }
        });
        Watch(shared)
    }
    pub fn now(&self) -> Pointer {
        *self.0.now.lock().unwrap()
    }
    pub fn slow(&self, on: bool) {
        self.0.slow.store(on, Relaxed);
    }
    pub fn rest(&self, on: bool) {
        self.0.rest.store(on, Relaxed);
    }
}

#[cfg(windows)]
struct Eye;
#[cfg(windows)]
impl Eye {
    fn open() -> Self {
        Eye
    }
    fn look(&mut self) -> Option<Raw> {
        use windows_sys::Win32::Foundation::POINT;
        use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON, VK_RBUTTON};
        use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;
        let mut p = POINT { x: 0, y: 0 };
        // SAFETY: GetCursorPos writes to a valid POINT, GetAsyncKeyState takes no pointer
        unsafe {
            if GetCursorPos(&mut p) == 0 {
                return None;
            }
            let down = |key: u16| GetAsyncKeyState(key as i32) < 0;
            Some(Raw { x: p.x as f64, y: p.y as f64, left: down(VK_LBUTTON), right: down(VK_RBUTTON) })
        }
    }
}

#[cfg(target_os = "macos")]
struct Eye;
#[cfg(target_os = "macos")]
#[link(name = "CoreGraphics", kind = "framework")]
extern "C" {
    fn CGEventSourceButtonState(state: i32, button: u32) -> bool;
}
#[cfg(target_os = "macos")]
impl Eye {
    fn open() -> Self {
        Eye
    }
    fn look(&mut self) -> Option<Raw> {
        use core_graphics::event::CGEvent;
        use core_graphics::event_source::{CGEventSource, CGEventSourceStateID};
        let source = CGEventSource::new(CGEventSourceStateID::CombinedSessionState).ok()?;
        let at = CGEvent::new(source).ok()?.location();
        // SAFETY: a plain question with two numbers; 0 is the state of the whole session
        let down = |button| unsafe { CGEventSourceButtonState(0, button) };
        Some(Raw { x: at.x, y: at.y, left: down(0), right: down(1) })
    }
}

#[cfg(target_os = "linux")]
struct Eye {
    x11: Option<(x11rb::rust_connection::RustConnection, u32, f64)>,
    gnome: Option<crate::gnome::Shell>,
    hypr: Option<std::path::PathBuf>,
}
#[cfg(target_os = "linux")]
impl Eye {
    fn open() -> Self {
        use x11rb::connection::Connection;
        let x11 = x11rb::connect(None).ok().map(|(c, n)| {
            let screen = &c.setup().roots[n];
            let (root, wide) = (screen.root, screen.width_in_pixels as f64);
            (c, root, wide)
        });
        let hypr = std::env::var("HYPRLAND_INSTANCE_SIGNATURE").ok().zip(std::env::var("XDG_RUNTIME_DIR").ok())
            .map(|(id, dir)| std::path::Path::new(&dir).join("hypr").join(id).join(".socket.sock"));
        Eye { x11, gnome: crate::gnome::on_wayland().then(crate::gnome::Shell::new).flatten(), hypr }
    }
    fn look(&mut self) -> Option<Raw> {
        // X11 only hears about the pointer over its own windows when the session is Wayland, so the desktop is asked first
        if let Some(raw) = self.gnome.as_mut().and_then(|g| g.look(self.x11.as_ref().map(|x| x.2))) {
            return Some(raw);
        }
        let x = self.x11.as_ref().and_then(|(c, root, _)| {
            use x11rb::protocol::xproto::{query_pointer, KeyButMask};
            let p = query_pointer(c, *root).ok()?.reply().ok()?;
            Some(Raw { x: p.root_x as f64, y: p.root_y as f64, left: p.mask.contains(KeyButMask::BUTTON1), right: p.mask.contains(KeyButMask::BUTTON3) })
        });
        if let Some((hx, hy)) = self.hypr.as_deref().and_then(hyprland) {
            return Some(Raw { x: hx, y: hy, ..x.unwrap_or_default() });
        }
        x
    }
}
/// Hyprland says where the pointer is on its socket, as "812, 440".
#[cfg(target_os = "linux")]
fn hyprland(socket: &std::path::Path) -> Option<(f64, f64)> {
    use std::io::{Read, Write};
    let mut s = std::os::unix::net::UnixStream::connect(socket).ok()?;
    s.set_read_timeout(Some(Duration::from_millis(200))).ok()?;
    s.write_all(b"cursorpos").ok()?;
    let mut text = String::new();
    s.read_to_string(&mut text).ok()?;
    let (x, y) = text.split_once(',')?;
    Some((x.trim().parse().ok()?, y.trim().parse().ok()?))
}

/// What stands between the creature and the pointer: "" for nothing, "helper" when GNOME needs the helper,
/// "login" when the helper waits for the next login, "partly" on other Wayland desktops.
#[tauri::command(async)]
pub fn pointer_help() -> &'static str {
    #[cfg(target_os = "linux")]
    {
        if crate::gnome::on_wayland() {
            return crate::gnome::help();
        }
        if std::env::var_os("WAYLAND_DISPLAY").is_some() && std::env::var_os("HYPRLAND_INSTANCE_SIGNATURE").is_none() {
            return "partly";
        }
    }
    ""
}

/// Puts the GNOME helper in place, when someone presses the button for it.
#[tauri::command(async)]
pub fn install_helper() -> Result<(), String> {
    #[cfg(target_os = "linux")]
    return crate::gnome::install().map_err(|e| e.to_string());
    #[cfg(not(target_os = "linux"))]
    Err("only GNOME needs this".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn each_press_counts_once() {
        let (up, down) = (Raw::default(), Raw { left: true, x: 5.0, ..Raw::default() });
        let mut p = Pointer::default();
        for (was, now) in [(up, down), (down, down), (down, up), (up, down)] {
            p.take(was, now);
        }
        assert_eq!((p.known, p.lefts, p.rights, p.left, p.x), (true, 2, 0, true, 5.0));
    }
}
