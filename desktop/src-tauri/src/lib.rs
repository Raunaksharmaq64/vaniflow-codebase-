mod insertion;
mod session;
mod shortcut;
mod supervisor;
mod target;
mod widget_pos;

use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;
use std::time::Duration;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

use serde::Serialize;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Emitter, Manager, PhysicalPosition, State, WindowEvent,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

use crate::insertion::{insert_text_windows, InsertionOutcome, InsertionStrategy};
use crate::session::{NativeSessionState, SessionCoordinator, SessionSnapshot};
use crate::shortcut::{validate_shortcut, ActivationMode, ShortcutValidationResult};
use crate::supervisor::{
    resolve_data_dir, resolve_session_token_path, strip_windows_verbatim_prefix, BackendOwnership,
    BackendSupervisorState,
};
use crate::target::{
    capture_foreground_window, is_app_excluded, is_window_alive_with_pid,
    restore_foreground_window, validate_target_before_insert, TargetValidationDecision,
    TargetWindowInfo,
};
use crate::widget_pos::{calculate_widget_position, WidgetAnchor, WidgetPoint, WorkArea};

fn is_backend_listening(port: u16) -> bool {
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    TcpStream::connect_timeout(&addr, Duration::from_millis(250)).is_ok()
}

/// Verify that a listener on loopback port is actually VaaniFlow's backend
/// by checking its HTTP /health response body and (when a local session token
/// is available) verifying authenticated /api/v1/system/status readiness.
fn verify_vaaniflow_backend(port: u16) -> bool {
    use std::io::{Read, Write};
    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(300)) else {
        return false;
    };
    let _ = stream.set_read_timeout(Some(Duration::from_millis(500)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(300)));
    let req =
        format!("GET /health HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n");
    if stream.write_all(req.as_bytes()).is_err() {
        return false;
    }
    let mut buf = String::new();
    if stream.read_to_string(&mut buf).is_err() {
        return false;
    }
    if !(buf.contains("200 OK") && buf.contains("vaaniflow-backend")) {
        return false;
    }

    // If a session token exists locally, require authenticated /api/v1/system/status confirmation.
    if let Some(token) = read_local_session_token() {
        let Ok(mut auth_stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(300))
        else {
            return false;
        };
        let _ = auth_stream.set_read_timeout(Some(Duration::from_millis(600)));
        let _ = auth_stream.set_write_timeout(Some(Duration::from_millis(300)));
        let auth_req = format!(
            "GET /api/v1/system/status HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nX-VaaniFlow-Token: {token}\r\nConnection: close\r\n\r\n"
        );
        if auth_stream.write_all(auth_req.as_bytes()).is_err() {
            return false;
        }
        let mut auth_buf = String::new();
        if auth_stream.read_to_string(&mut auth_buf).is_err() {
            return false;
        }
        return auth_buf.contains("200 OK") && auth_buf.contains("vaaniflow-backend");
    }

    true
}

fn find_sidecar_exe(app: &tauri::AppHandle) -> Option<PathBuf> {
    if let Ok(res_dir) = app.path().resource_dir() {
        let candidate = res_dir
            .join("resources")
            .join("backend")
            .join("vaaniflow-backend.exe");
        if candidate.is_file() {
            return Some(candidate);
        }
        let alt = res_dir.join("backend").join("vaaniflow-backend.exe");
        if alt.is_file() {
            return Some(alt);
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let candidate = dir
                .join("resources")
                .join("backend")
                .join("vaaniflow-backend.exe");
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    None
}

fn find_bundled_models_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    if let Ok(res_dir) = app.path().resource_dir() {
        let candidate = res_dir.join("resources").join("models");
        if candidate.is_dir() {
            return Some(strip_windows_verbatim_prefix(candidate));
        }
        let alt = res_dir.join("models");
        if alt.is_dir() {
            return Some(strip_windows_verbatim_prefix(alt));
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let candidate = dir.join("resources").join("models");
            if candidate.is_dir() {
                return Some(strip_windows_verbatim_prefix(candidate));
            }
        }
    }
    None
}

fn maybe_spawn_sidecar(app: &tauri::AppHandle) {
    let state = app.state::<NativeAppState>();
    let port = 8765u16;
    if is_backend_listening(port) {
        if verify_vaaniflow_backend(port) {
            let mut sup = state.supervisor.lock().expect("supervisor lock poisoned");
            sup.ownership = BackendOwnership::External;
            sup.pid = None;
        }
        // Do NOT kill or trust an unrelated process occupying the port.
        return;
    }

    if let Some(exe_path) = find_sidecar_exe(app) {
        let mut cmd = Command::new(&exe_path);
        cmd.args(["--host", "127.0.0.1", "--port", &port.to_string()]);
        if let Some(data_dir) = resolve_data_dir() {
            let _ = std::fs::create_dir_all(&data_dir);
            cmd.env("VAANIFLOW_DATA_DIR", &data_dir);
            cmd.arg("--data-dir").arg(&data_dir);
        }
        cmd.env("VAANIFLOW_ENV", "production");
        if let Some(models_dir) = find_bundled_models_dir(app) {
            cmd.env("VAANIFLOW_BUNDLED_MODELS_DIR", &models_dir);
            cmd.arg("--bundled-models-dir").arg(&models_dir);
        }
        #[cfg(target_os = "windows")]
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        if let Ok(child) = cmd.spawn() {
            let mut sup = state.supervisor.lock().expect("supervisor lock poisoned");
            sup.ownership = BackendOwnership::OwnedByApp;
            sup.pid = Some(child.id());
        }
    }
}

fn terminate_owned_sidecar(app: &tauri::AppHandle) {
    let state = app.state::<NativeAppState>();
    let pid_opt = {
        let mut sup = state.supervisor.lock().expect("supervisor lock poisoned");
        if sup.should_terminate_on_quit() {
            let pid = sup.pid;
            sup.ownership = BackendOwnership::None;
            sup.pid = None;
            pid
        } else {
            None
        }
    };
    if let Some(pid) = pid_opt {
        let mut cmd = Command::new("taskkill");
        cmd.args(["/T", "/F", "/PID", &pid.to_string()]);
        #[cfg(target_os = "windows")]
        cmd.creation_flags(0x0800_0000);
        let _ = cmd.status();
    }
}

pub struct NativeAppState {
    pub coordinator: Mutex<SessionCoordinator>,
    pub supervisor: Mutex<BackendSupervisorState>,
    pub current_target: Mutex<Option<TargetWindowInfo>>,
    pub excluded_apps: Mutex<Vec<String>>,
    pub activation_mode: Mutex<ActivationMode>,
    pub shortcuts_paused: Mutex<bool>,
}

#[derive(Serialize)]
pub struct NativeCapabilities {
    pub runtime: &'static str,
    pub os: &'static str,
    pub tray_available: bool,
    pub global_shortcut_plugin_enabled: bool,
    pub win32_insertion_enabled: bool,
}

#[tauri::command]
fn get_native_capabilities() -> NativeCapabilities {
    NativeCapabilities {
        runtime: "tauri-v2",
        os: std::env::consts::OS,
        tray_available: true,
        global_shortcut_plugin_enabled: true,
        win32_insertion_enabled: cfg!(target_os = "windows"),
    }
}

#[tauri::command]
fn get_session_state(state: State<'_, NativeAppState>) -> SessionSnapshot {
    let coord = state.coordinator.lock().expect("session lock poisoned");
    coord.snapshot()
}

#[tauri::command]
fn validate_shortcut_cmd(shortcut: String) -> ShortcutValidationResult {
    validate_shortcut(&shortcut)
}

#[tauri::command]
fn calculate_widget_position_cmd(
    area: WorkArea,
    width: i32,
    height: i32,
    anchor: WidgetAnchor,
    margin: i32,
) -> WidgetPoint {
    calculate_widget_position(area, width, height, anchor, margin)
}

#[tauri::command]
fn read_local_session_token() -> Option<String> {
    let data_dir = resolve_data_dir()?;
    let path = resolve_session_token_path(&data_dir);
    std::fs::read_to_string(&path)
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

#[tauri::command]
fn capture_target_window(
    state: State<'_, NativeAppState>,
    session_id: u64,
) -> Option<TargetWindowInfo> {
    let info = capture_foreground_window(session_id);
    let mut guard = state.current_target.lock().expect("target lock poisoned");
    *guard = info.clone();
    info
}

#[tauri::command]
fn set_excluded_apps(state: State<'_, NativeAppState>, apps: Vec<String>) {
    let mut guard = state.excluded_apps.lock().expect("excluded lock poisoned");
    *guard = apps;
}

#[tauri::command]
fn set_activation_mode(state: State<'_, NativeAppState>, mode: ActivationMode) {
    let mut guard = state.activation_mode.lock().expect("mode lock poisoned");
    *guard = mode;
}

#[tauri::command]
fn insert_transcript_text(
    state: State<'_, NativeAppState>,
    session_id: u64,
    text: String,
    strategy: InsertionStrategy,
    preserve_clipboard: bool,
) -> InsertionOutcome {
    let original = state
        .current_target
        .lock()
        .expect("target lock poisoned")
        .clone();
    let excluded = state
        .excluded_apps
        .lock()
        .expect("excluded lock poisoned")
        .clone();
    let active_sid = state
        .coordinator
        .lock()
        .expect("session lock poisoned")
        .snapshot()
        .session_id;

    if strategy != InsertionStrategy::Manual {
        if let Some(orig) = original {
            if orig.session_id != active_sid {
                return InsertionOutcome {
                    inserted: false,
                    strategy_used: InsertionStrategy::Manual,
                    clipboard_restored: false,
                    message: "Insertion rejected: session is no longer active.".into(),
                };
            }
            if is_app_excluded(&orig.app_name, &excluded) {
                return InsertionOutcome {
                    inserted: false,
                    strategy_used: InsertionStrategy::Manual,
                    clipboard_restored: false,
                    message: format!(
                        "Automatic insertion skipped: {} is excluded.",
                        orig.app_name
                    ),
                };
            }

            let current = capture_foreground_window(session_id);
            let self_pid = std::process::id();
            let clicked_our_widget = current.as_ref().map(|c| c.pid == self_pid).unwrap_or(false);

            if clicked_our_widget {
                // User clicked Stop on our own floating widget: safely restore original target focus
                // ONLY if the exact original window handle + PID still exist.
                if !is_window_alive_with_pid(orig.hwnd, orig.pid) {
                    return InsertionOutcome {
                        inserted: false,
                        strategy_used: InsertionStrategy::Manual,
                        clipboard_restored: false,
                        message: "Original target window was closed. Copy transcript manually."
                            .into(),
                    };
                }
                let _ = restore_foreground_window(orig.hwnd);
                std::thread::sleep(std::time::Duration::from_millis(80));
            } else {
                let decision =
                    validate_target_before_insert(&orig, current.as_ref(), session_id, &excluded);
                if decision != TargetValidationDecision::Allow {
                    return InsertionOutcome {
                        inserted: false,
                        strategy_used: InsertionStrategy::Manual,
                        clipboard_restored: false,
                        message: format!(
                            "Automatic insertion withheld ({decision:?}). Transcript preserved for manual copy."
                        ),
                    };
                }
            }
        }
    }

    insert_text_windows(&text, strategy, preserve_clipboard)
}

#[tauri::command]
fn finish_session(state: State<'_, NativeAppState>, session_id: u64) {
    let mut coord = state.coordinator.lock().expect("session lock poisoned");
    if coord.snapshot().session_id == session_id {
        coord.reset();
    }
}

#[tauri::command]
fn cancel_session(state: State<'_, NativeAppState>) {
    let mut coord = state.coordinator.lock().expect("session lock poisoned");
    let _ = coord.cancel_active();
}

#[tauri::command]
fn show_widget(app: tauri::AppHandle) {
    position_and_show_widget(&app);
}

#[tauri::command]
fn hide_widget(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("widget") {
        let _ = win.hide();
    }
}

const ALLOWED_EXTERNAL_URLS: &[&str] = &[
    "https://raunaksharmaq64.github.io/portfolieo/",
    "https://github.com/raunaksharmaq64",
];

pub fn is_allowed_external_url(url: &str) -> bool {
    ALLOWED_EXTERNAL_URLS.contains(&url.trim())
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !is_allowed_external_url(trimmed) {
        return Err("URL is not in the VaaniFlow allowlist.".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", trimmed])
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = trimmed;
        Err("External URL opening is only implemented for Windows.".to_string())
    }
}

fn position_and_show_widget(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("widget") {
        if let Ok(Some(monitor)) = win.current_monitor().or_else(|_| app.primary_monitor()) {
            let pos = monitor.position();
            let size = monitor.size();
            let area = WorkArea {
                x: pos.x,
                y: pos.y,
                width: size.width as i32,
                height: size.height as i32,
            };
            let target_pt =
                calculate_widget_position(area, 340, 60, WidgetAnchor::BottomCenter, 48);
            let _ = win.set_position(PhysicalPosition::new(target_pt.x, target_pt.y));
        }
        let _ = win.show();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let native_state = NativeAppState {
        coordinator: Mutex::new(SessionCoordinator::new()),
        supervisor: Mutex::new(BackendSupervisorState::default()),
        current_target: Mutex::new(None),
        excluded_apps: Mutex::new(vec![]),
        activation_mode: Mutex::new(ActivationMode::Toggle),
        shortcuts_paused: Mutex::new(false),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    let state = app.state::<NativeAppState>();
                    let paused = *state.shortcuts_paused.lock().expect("pause lock poisoned");
                    if paused {
                        return;
                    }
                    let mode = *state.activation_mode.lock().expect("mode lock poisoned");
                    match (mode, event.state()) {
                        (ActivationMode::Toggle, ShortcutState::Pressed) => {
                            let mut coord =
                                state.coordinator.lock().expect("session lock poisoned");
                            if coord.is_busy() {
                                if let Some(sid) = coord.begin_stopping() {
                                    drop(coord);
                                    let _ = app.emit("vaaniflow://shortcut-stop", sid);
                                }
                            } else if let Some(sid) = coord.begin_session() {
                                let target = capture_foreground_window(sid);
                                {
                                    let mut tg =
                                        state.current_target.lock().expect("target lock poisoned");
                                    *tg = target;
                                }
                                let _ = coord.transition(sid, NativeSessionState::Recording, None);
                                drop(coord);
                                position_and_show_widget(app);
                                let _ = app.emit("vaaniflow://shortcut-start", sid);
                            }
                        }
                        (ActivationMode::PushToTalk, ShortcutState::Pressed) => {
                            let mut coord =
                                state.coordinator.lock().expect("session lock poisoned");
                            if let Some(sid) = coord.begin_session() {
                                let target = capture_foreground_window(sid);
                                {
                                    let mut tg =
                                        state.current_target.lock().expect("target lock poisoned");
                                    *tg = target;
                                }
                                let _ = coord.transition(sid, NativeSessionState::Recording, None);
                                drop(coord);
                                position_and_show_widget(app);
                                let _ = app.emit("vaaniflow://shortcut-start", sid);
                            }
                        }
                        (ActivationMode::PushToTalk, ShortcutState::Released) => {
                            let mut coord =
                                state.coordinator.lock().expect("session lock poisoned");
                            if coord.is_busy() {
                                if let Some(sid) = coord.begin_stopping() {
                                    drop(coord);
                                    let _ = app.emit("vaaniflow://shortcut-stop", sid);
                                }
                            }
                        }
                        _ => {}
                    }
                })
                .build(),
        )
        .manage(native_state)
        .invoke_handler(tauri::generate_handler![
            get_native_capabilities,
            get_session_state,
            validate_shortcut_cmd,
            calculate_widget_position_cmd,
            read_local_session_token,
            capture_target_window,
            set_excluded_apps,
            set_activation_mode,
            insert_transcript_text,
            finish_session,
            cancel_session,
            show_widget,
            hide_widget,
            open_external_url,
        ])
        .setup(|app| {
            maybe_spawn_sidecar(app.handle());

            // Register default Ctrl+Shift+Space global shortcut safely
            if let Ok(default_sc) = "Ctrl+Shift+Space".parse::<Shortcut>() {
                let _ = app.global_shortcut().register(default_sc);
            }

            let show_item = MenuItem::with_id(app, "show", "Show VaaniFlow", true, None::<&str>)?;
            let hide_item = MenuItem::with_id(app, "hide", "Hide to Tray", true, None::<&str>)?;
            let settings_item =
                MenuItem::with_id(app, "settings", "Open Settings", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit VaaniFlow", true, None::<&str>)?;
            let menu =
                Menu::with_items(app, &[&show_item, &hide_item, &settings_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::with_id("main-tray")
                .menu(&menu)
                .tooltip("VaaniFlow — Ready (Offline-First)")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "hide" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.hide();
                        }
                    }
                    "settings" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                        let _ = app.emit("vaaniflow://navigate", "settings");
                    }
                    "quit" => {
                        let _ = app.global_shortcut().unregister_all();
                        terminate_owned_sidecar(app);
                        app.exit(0);
                    }
                    _ => {}
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            tray_builder.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // Closing the main window hides it to the system tray instead of quitting.
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running VaaniFlow Tauri application");
}
