//! GNOME on Wayland tells no app where the pointer is. A small extension of the desktop, in ../gnome, does.

use crate::pointer::Raw;
use std::{env, fs, io, path::PathBuf, process::Command};
use zbus::blocking::{connection::Builder, Connection};

const ID: &str = "pointer@wobblemate";
const FILES: [(&str, &str); 2] = [("metadata.json", include_str!("../gnome/metadata.json")), ("extension.js", include_str!("../gnome/extension.js"))];

pub fn on_wayland() -> bool {
    env::var_os("WAYLAND_DISPLAY").is_some() && env::var("XDG_CURRENT_DESKTOP").is_ok_and(|d| d.split(':').any(|d| d == "GNOME"))
}

pub struct Shell {
    bus: Connection,
    /// Looks to let pass before it asks again: the helper is not there.
    wait: u32,
}
impl Shell {
    pub fn new() -> Option<Self> {
        let bus = Builder::session().ok()?.method_timeout(std::time::Duration::from_millis(500)).build().ok()?;
        Some(Shell { bus, wait: 0 })
    }
    fn ask(&self) -> zbus::Result<(i32, i32, u32, f64)> {
        self.bus.call_method(Some("org.gnome.Shell"), "/dev/wobblemate/Pointer", Some("dev.wobblemate.Pointer"), "Read", &())?.body().deserialize()
    }
    /// `wide` is the width of all screens for X11, which can count in other pixels than GNOME.
    pub fn look(&mut self, wide: Option<f64>) -> Option<Raw> {
        if self.wait > 0 {
            self.wait -= 1;
            return None;
        }
        match self.ask() {
            Ok((x, y, buttons, stage)) => {
                let k = wide.map_or(1.0, |w| w / stage.max(1.0));
                Some(Raw { x: x as f64 * k, y: y as f64 * k, left: buttons & 1 << 8 != 0, right: buttons & 1 << 10 != 0 })
            }
            Err(_) => {
                self.wait = 120;
                None
            }
        }
    }
}

fn folder() -> Option<PathBuf> {
    let data = env::var_os("XDG_DATA_HOME").map(PathBuf::from).or_else(|| Some(PathBuf::from(env::var_os("HOME")?).join(".local/share")))?;
    Some(data.join("gnome-shell/extensions").join(ID))
}
pub fn help() -> &'static str {
    if Shell::new().is_some_and(|s| s.ask().is_ok()) {
        ""
    } else if folder().is_some_and(|f| f.join("extension.js").exists()) {
        "login"
    } else {
        "helper"
    }
}

/// A program of the system, without the libraries that an AppImage brings along for itself.
pub fn system(name: &str) -> Command {
    let mut c = Command::new(name);
    c.env_remove("LD_LIBRARY_PATH").env_remove("GIO_MODULE_DIR").env_remove("GSETTINGS_SCHEMA_DIR");
    c
}
pub fn install() -> io::Result<()> {
    let folder = folder().ok_or_else(|| io::Error::other("no home folder"))?;
    fs::create_dir_all(&folder)?;
    for (name, text) in FILES {
        fs::write(folder.join(name), text)?;
    }
    // GNOME only knows it after the next login, so it is put on the list of what to start then
    let list = system("gsettings").args(["get", "org.gnome.shell", "enabled-extensions"]).output()?;
    if !list.status.success() {
        return Err(io::Error::other("GNOME's settings could not be read"));
    }
    if let Some(next) = with_helper(&String::from_utf8_lossy(&list.stdout)) {
        if !system("gsettings").args(["set", "org.gnome.shell", "enabled-extensions", &next]).status()?.success() {
            return Err(io::Error::other("GNOME's settings could not be changed"));
        }
    }
    Ok(())
}
/// The list with the helper on it, or nothing if it is there already.
fn with_helper(list: &str) -> Option<String> {
    let quoted = format!("'{ID}'");
    if list.contains(&quoted) {
        return None;
    }
    let inside = list.trim().trim_start_matches("@as").trim().trim_start_matches('[').trim_end_matches(']').trim();
    Some(if inside.is_empty() { format!("[{quoted}]") } else { format!("[{inside}, {quoted}]") })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn the_helper_joins_the_list_and_keeps_the_others() {
        assert_eq!(with_helper("@as []\n").unwrap(), "['pointer@wobblemate']");
        assert_eq!(with_helper("['a@b', 'c@d']\n").unwrap(), "['a@b', 'c@d', 'pointer@wobblemate']");
        assert_eq!(with_helper("['pointer@wobblemate']"), None);
    }
}
