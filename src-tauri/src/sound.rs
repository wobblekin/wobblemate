//! Plays the short sounds that the page works out. The system's own player does it, so nothing has to come along.

use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Manager};

/// Files that take turns, so that none is written while it is still heard.
const TURNS: u32 = 6;
static TURN: AtomicU32 = AtomicU32::new(0);

/// Takes a WAV file.
#[tauri::command(async)]
pub fn play_sound(app: AppHandle, request: Request) -> Result<(), String> {
    let sound = match request.body() {
        InvokeBody::Raw(bytes) => bytes.clone(),
        InvokeBody::Json(list) => serde_json::from_value(list.clone()).map_err(|e| e.to_string())?,
    };
    if !sound.starts_with(b"RIFF") {
        return Err("not a sound".into());
    }
    let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let file = dir.join(format!("sound-{}.wav", TURN.fetch_add(1, Relaxed) % TURNS));
    std::fs::write(&file, sound).map_err(|e| e.to_string())?;
    // somebody has to wait for the player to end
    std::thread::spawn(move || play(&file));
    Ok(())
}

#[cfg(target_os = "linux")]
fn play(file: &std::path::Path) {
    // whichever of them there is
    let quiet = std::process::Stdio::null;
    for player in ["pw-play", "paplay", "aplay"] {
        if crate::gnome::system(player).arg(file).stdout(quiet()).stderr(quiet()).status().is_ok_and(|s| s.success()) {
            return;
        }
    }
    eprintln!("sound: no player worked");
}
#[cfg(target_os = "macos")]
fn play(file: &std::path::Path) {
    if let Err(e) = std::process::Command::new("/usr/bin/afplay").arg(file).status() {
        eprintln!("sound: {e}");
    }
}
#[cfg(windows)]
fn play(file: &std::path::Path) {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Media::Audio::{PlaySoundW, SND_FILENAME, SND_NODEFAULT, SND_SYNC};
    let name: Vec<u16> = file.as_os_str().encode_wide().chain([0]).collect();
    // SAFETY: the name ends in a zero and outlives the call, which returns when the sound is over
    unsafe { PlaySoundW(name.as_ptr(), std::ptr::null_mut(), SND_FILENAME | SND_NODEFAULT | SND_SYNC) };
}
