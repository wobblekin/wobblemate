//! The desktop as the creature sees it, and its window on it.
//!
//! Everything is measured in the units that the system itself uses for the pointer: points on macOS, pixels elsewhere.

use crate::pointer::{Pointer, Watch};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, LogicalSize, Manager, State, WebviewWindow};

#[derive(Serialize)]
pub struct Desk {
    x: f64,
    y: f64,
    wide: f64,
    high: f64,
    /// Units to a CSS pixel.
    unit: f64,
}

/// The rectangle round all screens.
#[tauri::command]
pub fn desk(window: WebviewWindow) -> Result<Desk, String> {
    let screens = window.available_monitors().map_err(|e| e.to_string())?;
    let (mut x0, mut y0, mut x1, mut y1) = (f64::MAX, f64::MAX, f64::MIN, f64::MIN);
    for s in &screens {
        let k = if cfg!(target_os = "macos") { s.scale_factor() } else { 1.0 };
        let (x, y) = (s.position().x as f64 / k, s.position().y as f64 / k);
        x0 = x0.min(x);
        y0 = y0.min(y);
        x1 = x1.max(x + s.size().width as f64 / k);
        y1 = y1.max(y + s.size().height as f64 / k);
    }
    if screens.is_empty() {
        return Err("no screen".into());
    }
    let unit = if cfg!(target_os = "macos") { 1.0 } else { window.scale_factor().unwrap_or(1.0) };
    Ok(Desk { x: x0, y: y0, wide: x1 - x0, high: y1 - y0, unit })
}

/// Gives the creature's window its size, in CSS pixels, and shows or hides it.
#[tauri::command]
pub fn fit(window: WebviewWindow, watch: State<Watch>, wide: f64, high: f64, out: bool) -> Result<(), String> {
    window.set_size(LogicalSize::new(wide, high)).map_err(|e| e.to_string())?;
    watch.rest(!out);
    if !out {
        return window.hide().map_err(|e| e.to_string());
    }
    window.show().map_err(|e| e.to_string())?;
    // some systems forget both while a window is hidden
    let _ = window.set_always_on_top(true);
    window.set_ignore_cursor_events(true).map_err(|e| e.to_string())
}

fn place(window: &WebviewWindow, (x, y): (f64, f64)) {
    #[cfg(target_os = "macos")]
    let _ = window.set_position(tauri::LogicalPosition::new(x, y));
    #[cfg(not(target_os = "macos"))]
    let _ = window.set_position(tauri::PhysicalPosition::new(x.round() as i32, y.round() as i32));
}

/// Puts food on the desktop, or clears it away. Its window is made the first time. It never takes a click.
/// Not on the main thread: to make a window there while a page waits would block it on Windows.
#[tauri::command(async)]
pub fn serve(app: AppHandle, wide: f64, to: Option<(f64, f64)>) -> Result<(), String> {
    let window = app.get_webview_window("food");
    let Some(to) = to else { return window.map_or(Ok(()), |w| w.hide().map_err(|e| e.to_string())) };
    let window = window.map_or_else(|| crate::ghost(&app, "food", wide), Ok).map_err(|e| e.to_string())?;
    window.set_size(LogicalSize::new(wide, wide)).map_err(|e| e.to_string())?;
    place(&window, to);
    window.show().map_err(|e| e.to_string())?;
    // some systems forget all of this while a window is hidden
    place(&window, to);
    let _ = window.set_always_on_top(true);
    window.set_ignore_cursor_events(true).map_err(|e| e.to_string())
}

#[derive(Deserialize)]
pub struct Step {
    /// Where the window goes, left out when it stays.
    to: Option<(f64, f64)>,
    /// Let the mouse take hold of it, left out when that does not change.
    touch: Option<bool>,
    /// It is asleep, so the pointer is looked at less often.
    slow: bool,
}

/// One frame: moves the window and says where the pointer is.
#[tauri::command]
pub fn step(window: WebviewWindow, watch: State<Watch>, now: Step) -> Pointer {
    if let Some(to) = now.to {
        place(&window, to);
    }
    if let Some(touch) = now.touch {
        let _ = window.set_ignore_cursor_events(!touch);
    }
    watch.slow(now.slow);
    watch.now()
}
