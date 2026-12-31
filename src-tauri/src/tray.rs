use tauri::menu::{MenuBuilder, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter};

/// The icon beside the clock. What it says about the creature, the creature's page does.
pub fn make(app: &AppHandle) -> tauri::Result<()> {
    let item = |id: &str, text: &str| MenuItemBuilder::with_id(id, text).build(app);
    let menu = MenuBuilder::new(app)
        .items(&[&item("home", "Choose a creature")?, &item("toggle", "Let out or call home")?, &item("surprise", "Surprise me")?])
        .separator()
        .items(&[&item("feed", "Feed it")?, &item("focus", "Start or stop focus time")?])
        .separator()
        .items(&[&item("update", "Check for updates")?, &item("quit", "Quit Wobblemate")?])
        .build()?;
    TrayIconBuilder::with_id("tray")
        .icon(app.default_window_icon().expect("the app has an icon").clone())
        .tooltip("Wobblemate")
        .menu(&menu)
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(|app, e| match e.id().as_ref() {
            "home" => crate::show_home(app),
            "update" => {
                crate::show_home(app);
                let app = app.clone();
                tauri::async_runtime::spawn(async move { crate::update::check(&app).await });
            }
            "focus" => crate::focus::toggle(app),
            "quit" => app.exit(0),
            other => {
                let _ = app.emit("tray", other);
            }
        })
        .on_tray_icon_event(|tray, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                if cfg!(windows) {
                    crate::show_home(tray.app_handle());
                }
            }
        })
        .build(app)?;
    Ok(())
}
