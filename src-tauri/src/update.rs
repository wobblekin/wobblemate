//! Keeps the app up to date by itself: it looks when it starts and every few hours, loads a new version in the
//! background, and starts again as that version when nobody is looking at its window.

use serde::Serialize;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_updater::UpdaterExt;

const EVERY: Duration = Duration::from_secs(4 * 60 * 60);
/// This soon after the start nobody has begun to do anything yet.
const START: Duration = Duration::from_secs(15);

#[derive(Clone, Default, Serialize)]
#[serde(tag = "is", content = "what", rename_all = "lowercase")]
pub enum Is {
    #[default]
    Idle,
    Checking,
    Latest,
    Loading(String),
    Ready(String),
    Failed(String),
}
#[derive(Default)]
pub struct Update {
    is: Mutex<Is>,
    ready: Mutex<Option<(tauri_plugin_updater::Update, Vec<u8>)>>,
    /// Only one look at a time.
    busy: tauri::async_runtime::Mutex<()>,
}
fn say(app: &AppHandle, is: Is) {
    *app.state::<Update>().is.lock().unwrap() = is.clone();
    let _ = app.emit("update", is);
}

#[tauri::command]
pub fn update_state(update: State<Update>) -> Is {
    update.is.lock().unwrap().clone()
}
/// The button in the window: start again as the new version, or look for one.
#[tauri::command]
pub async fn update_now(app: AppHandle) {
    if !install(&app).await {
        check(&app).await;
    }
}

/// Looks for a newer version and loads it.
pub async fn check(app: &AppHandle) {
    let update = app.state::<Update>();
    let _one = update.busy.lock().await;
    if update.ready.lock().unwrap().is_some() {
        return;
    }
    say(app, Is::Checking);
    let found = async {
        let Some(next) = app.updater()?.check().await? else { return Ok(None) };
        say(app, Is::Loading(next.version.clone()));
        let bytes = next.download(|_, _| {}, || {}).await?;
        Ok::<_, tauri_plugin_updater::Error>(Some((next, bytes)))
    };
    match found.await {
        Ok(None) => say(app, Is::Latest),
        Ok(Some((next, bytes))) => {
            let version = next.version.clone();
            *update.ready.lock().unwrap() = Some((next, bytes));
            say(app, Is::Ready(version));
        }
        Err(e) => {
            eprintln!("update: {e}");
            say(app, Is::Failed(e.to_string()));
        }
    }
}

/// Which version was put in last. If it is offered again, it did not take, and trying by itself for ever would not help.
fn note(app: &AppHandle) -> Option<std::path::PathBuf> {
    let dir = app.path().app_local_data_dir().ok()?;
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir.join("last-update"))
}
fn tried(app: &AppHandle) -> bool {
    let last = note(app).and_then(|f| std::fs::read_to_string(f).ok());
    app.state::<Update>().ready.lock().unwrap().as_ref().is_some_and(|(next, _)| Some(&next.version) == last.as_ref())
}

/// Puts the loaded version in and starts it. False if there is none.
async fn install(app: &AppHandle) -> bool {
    let Some((next, bytes)) = app.state::<Update>().ready.lock().unwrap().take() else { return false };
    if let Some(file) = note(app) {
        let _ = std::fs::write(file, &next.version);
    }
    // on Windows the installer closes the app and opens the new one
    match tauri::async_runtime::spawn_blocking(move || next.install(bytes)).await {
        Ok(Ok(())) => app.restart(),
        Ok(Err(e)) => say(app, Is::Failed(e.to_string())),
        Err(e) => say(app, Is::Failed(e.to_string())),
    }
    true
}

pub fn keep_checking(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let started = Instant::now();
        loop {
            check(&app).await;
            // right after the start it changes at once; later it waits until its window is closed
            let mut left = EVERY;
            while !left.is_zero() {
                let seen = app.get_webview_window("home").is_some_and(|w| w.is_visible().unwrap_or(false));
                let ready = app.state::<Update>().ready.lock().unwrap().is_some();
                if ready && (started.elapsed() < START || !seen) && !tried(&app) {
                    install(&app).await;
                }
                let nap = Duration::from_secs(20).min(left);
                tokio::time::sleep(nap).await;
                left -= nap;
            }
        }
    });
}
