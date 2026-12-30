//! Active foreground window identity snapshot and safe target validation.
//! Stores minimal metadata (HWND, PID, process basename) — never reads document contents or titles.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TargetWindowInfo {
    pub hwnd: usize,
    pub pid: u32,
    pub app_name: String,
    pub session_id: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum TargetValidationDecision {
    Allow,
    ExcludedApp,
    TargetChanged,
    TargetClosed,
    InvalidSession,
}

pub fn is_app_excluded(app_name: &str, excluded_apps: &[String]) -> bool {
    let needle = app_name.trim().to_lowercase();
    if needle.is_empty() {
        return false;
    }
    excluded_apps
        .iter()
        .any(|entry| entry.trim().to_lowercase() == needle)
}

pub fn validate_target_before_insert(
    original: &TargetWindowInfo,
    current: Option<&TargetWindowInfo>,
    active_session_id: u64,
    excluded_apps: &[String],
) -> TargetValidationDecision {
    if original.session_id != active_session_id {
        return TargetValidationDecision::InvalidSession;
    }
    if is_app_excluded(&original.app_name, excluded_apps) {
        return TargetValidationDecision::ExcludedApp;
    }
    let Some(now) = current else {
        return TargetValidationDecision::TargetClosed;
    };
    if now.hwnd != original.hwnd || now.pid != original.pid || now.hwnd == 0 {
        return TargetValidationDecision::TargetChanged;
    }
    TargetValidationDecision::Allow
}

#[cfg(target_os = "windows")]
pub fn capture_foreground_window(session_id: u64) -> Option<TargetWindowInfo> {
    use std::path::Path;
    use windows_sys::Win32::Foundation::{CloseHandle, HWND};
    use windows_sys::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowThreadProcessId, IsWindow,
    };

    unsafe {
        let hwnd: HWND = GetForegroundWindow();
        if hwnd.is_null() || IsWindow(hwnd) == 0 {
            return None;
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return None;
        }

        let mut app_name = String::new();
        let proc_handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if !proc_handle.is_null() {
            let mut buf = [0u16; 512];
            let mut size = buf.len() as u32;
            if QueryFullProcessImageNameW(
                proc_handle,
                PROCESS_NAME_WIN32,
                buf.as_mut_ptr(),
                &mut size,
            ) != 0
            {
                let full_path = String::from_utf16_lossy(&buf[..size as usize]);
                if let Some(name) = Path::new(&full_path).file_name().and_then(|n| n.to_str()) {
                    app_name = name.to_string();
                }
            }
            CloseHandle(proc_handle);
        }

        Some(TargetWindowInfo {
            hwnd: hwnd as usize,
            pid,
            app_name,
            session_id,
        })
    }
}

#[cfg(not(target_os = "windows"))]
pub fn capture_foreground_window(_session_id: u64) -> Option<TargetWindowInfo> {
    None
}

#[cfg(target_os = "windows")]
pub fn is_window_alive_with_pid(hwnd_val: usize, expected_pid: u32) -> bool {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetWindowThreadProcessId, IsWindow};

    unsafe {
        let hwnd = hwnd_val as HWND;
        if hwnd.is_null() || IsWindow(hwnd) == 0 {
            return false;
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        pid == expected_pid
    }
}

#[cfg(not(target_os = "windows"))]
pub fn is_window_alive_with_pid(_hwnd_val: usize, _expected_pid: u32) -> bool {
    false
}

#[cfg(target_os = "windows")]
pub fn restore_foreground_window(hwnd_val: usize) -> bool {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::{IsWindow, SetForegroundWindow};

    unsafe {
        let hwnd = hwnd_val as HWND;
        if hwnd.is_null() || IsWindow(hwnd) == 0 {
            return false;
        }
        SetForegroundWindow(hwnd) != 0
    }
}

#[cfg(not(target_os = "windows"))]
pub fn restore_foreground_window(_hwnd_val: usize) -> bool {
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(hwnd: usize, pid: u32, app: &str, session_id: u64) -> TargetWindowInfo {
        TargetWindowInfo {
            hwnd,
            pid,
            app_name: app.to_string(),
            session_id,
        }
    }

    #[test]
    fn enforces_identity_and_exclusions() {
        let orig = sample(101, 2020, "notepad.exe", 7);
        assert_eq!(
            validate_target_before_insert(&orig, Some(&orig), 7, &[]),
            TargetValidationDecision::Allow
        );
        assert_eq!(
            validate_target_before_insert(&orig, Some(&orig), 7, &["Notepad.exe".into()]),
            TargetValidationDecision::ExcludedApp
        );
        let switched = sample(999, 3030, "chrome.exe", 7);
        assert_eq!(
            validate_target_before_insert(&orig, Some(&switched), 7, &[]),
            TargetValidationDecision::TargetChanged
        );
        assert_eq!(
            validate_target_before_insert(&orig, None, 7, &[]),
            TargetValidationDecision::TargetClosed
        );
        assert_eq!(
            validate_target_before_insert(&orig, Some(&orig), 8, &[]),
            TargetValidationDecision::InvalidSession
        );
    }
}
