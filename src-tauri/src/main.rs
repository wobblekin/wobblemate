#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod desk;
mod focus;
mod pointer;
#[cfg(target_os = "linux")]
mod gnome;
mod sound;
mod tray;
mod update;

use tauri::{Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

/// Shows the window where you choose a creature.
pub fn show_home(app: &tauri::AppHandle) {
    if let Some(home) = app.get_webview_window("home") {
        let _ = home.show();
        let _ = home.unminimize();
        let _ = home.set_focus();
    }
}

/// A window that is only what is drawn in it, on top of everything.
pub fn ghost(app: &tauri::AppHandle, name: &str, wide: f64) -> tauri::Result<tauri::WebviewWindow> {
    WebviewWindowBuilder::new(app, name, WebviewUrl::App(format!("{name}.html").into()))
        .title(format!("Wobblemate {}", if name == "mate" { "creature" } else { name }))
        .inner_size(wide, wide)
        .transparent(true)
        .decorations(false)
        .shadow(false)
        .always_on_top(true)
        .visible_on_all_workspaces(true)
        .skip_taskbar(true)
        .focused(false)
        .focusable(false)
        .accept_first_mouse(true)
        .visible(false)
        .build()
}

fn main() {
    // On Wayland a window cannot place itself. Through XWayland it can.
    #[cfg(target_os = "linux")]
    if std::env::var_os("WAYLAND_DISPLAY").is_some() && std::env::var_os("DISPLAY").is_some() {
        std::env::set_var("GDK_BACKEND", "x11");
    }

    tauri::Builder::default()
        // opened a second time, it shows the window of the first
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show_home(app)))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            desk::desk, desk::fit, desk::step, desk::serve, sound::play_sound, pointer::pointer_help, pointer::install_helper,
            focus::focus_start, focus::focus_stop, focus::focus_state, focus::focus_who, focus::browser_helper,
            update::update_state, update::update_now
        ])
        .setup(|app| {
            // made click-through when it is first shown: on Linux a window has no shape before that
            ghost(app.handle(), "mate", 270.0)?;
            app.manage(pointer::Watch::start());
            app.manage(update::Update::default());
            focus::start(app.handle());
            tray::make(app.handle())?;
            update::keep_checking(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            // the creature stays out when its window closes: Quit is in the tray
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "home" {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("Wobblemate could not start")
        .run(|_app, _event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = _event {
                show_home(_app);
            }
        });
}
