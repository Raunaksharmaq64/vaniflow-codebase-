//! Owned backend process tracking.
//! Guarantees VaaniFlow never terminates an externally started backend process.

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

pub const APP_DIR_NAME: &str = "VaaniFlow";

/// Single authoritative data-directory resolution shared by the native app,
/// session-token reader, and spawned packaged backend sidecar.
///
/// Priority:
/// 1. Explicit non-empty `VAANIFLOW_DATA_DIR` environment override (supports
///    Unicode/spaces and explicit D-drive development launches).
/// 2. Standard OS per-user directory (`%LOCALAPPDATA%\VaaniFlow` on Windows).
///
/// Never auto-selects `D:\VaaniFlowData` implicitly so production installs
/// cannot read a stale developer session token.
pub fn resolve_data_dir_from(
    env_override: Option<&str>,
    local_app_data: Option<&str>,
) -> Option<PathBuf> {
    if let Some(raw) = env_override {
        let trimmed = raw.trim();
        if !trimmed.is_empty() {
            return Some(PathBuf::from(trimmed));
        }
    }
    if let Some(base) = local_app_data {
        let trimmed = base.trim();
        if !trimmed.is_empty() {
            return Some(PathBuf::from(trimmed).join(APP_DIR_NAME));
        }
    }
    None
}

pub fn resolve_data_dir() -> Option<PathBuf> {
    let env_override = std::env::var("VAANIFLOW_DATA_DIR").ok();
    let local_app_data = std::env::var("LOCALAPPDATA").ok();
    resolve_data_dir_from(env_override.as_deref(), local_app_data.as_deref())
}

/// Strip the Windows extended-length verbatim path prefix (`\\?\` or `\\?\UNC\`)
/// returned by `std::fs::canonicalize` / Tauri `resource_dir()`.
/// CTranslate2's native C++ loader cannot open `model.bin` under `\\?\` paths.
pub fn strip_windows_verbatim_prefix(path: PathBuf) -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        if let Some(s) = path.to_str() {
            if let Some(rest) = s.strip_prefix(r"\\?\UNC\") {
                return PathBuf::from(format!(r"\\{rest}"));
            }
            if let Some(rest) = s.strip_prefix(r"\\?\") {
                return PathBuf::from(rest);
            }
        }
    }
    path
}

pub fn resolve_session_token_path(data_dir: &Path) -> PathBuf {
    data_dir.join("session.token")
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum BackendOwnership {
    None,
    OwnedByApp,
    External,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackendSupervisorState {
    pub ownership: BackendOwnership,
    pub pid: Option<u32>,
    pub host: String,
    pub port: u16,
}

impl Default for BackendSupervisorState {
    fn default() -> Self {
        Self {
            ownership: BackendOwnership::None,
            pid: None,
            host: "127.0.0.1".to_string(),
            port: 8765,
        }
    }
}

impl BackendSupervisorState {
    pub fn should_terminate_on_quit(&self) -> bool {
        self.ownership == BackendOwnership::OwnedByApp && self.pid.is_some()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_terminates_owned_backend() {
        let ext = BackendSupervisorState {
            ownership: BackendOwnership::External,
            pid: Some(1234),
            ..Default::default()
        };
        assert!(!ext.should_terminate_on_quit());

        let owned = BackendSupervisorState {
            ownership: BackendOwnership::OwnedByApp,
            pid: Some(5678),
            ..Default::default()
        };
        assert!(owned.should_terminate_on_quit());
    }

    #[test]
    fn resolves_production_data_dir_without_d_drive() {
        let resolved = resolve_data_dir_from(None, Some(r"C:\Users\Alice\AppData\Local"));
        assert_eq!(
            resolved,
            Some(PathBuf::from(r"C:\Users\Alice\AppData\Local\VaaniFlow"))
        );
        assert_eq!(
            resolve_session_token_path(resolved.as_deref().unwrap()),
            PathBuf::from(r"C:\Users\Alice\AppData\Local\VaaniFlow\session.token")
        );
    }

    #[test]
    fn explicit_env_override_takes_precedence_including_unicode_and_spaces() {
        let resolved = resolve_data_dir_from(
            Some(r"  D:\VaaniFlow Data\हिंदी  "),
            Some(r"C:\Users\Alice\AppData\Local"),
        );
        assert_eq!(resolved, Some(PathBuf::from(r"D:\VaaniFlow Data\हिंदी")));
    }

    #[test]
    fn blank_env_override_falls_back_to_local_app_data() {
        let resolved = resolve_data_dir_from(Some("   "), Some(r"C:\Users\Bob\AppData\Local"));
        assert_eq!(
            resolved,
            Some(PathBuf::from(r"C:\Users\Bob\AppData\Local\VaaniFlow"))
        );
    }

    #[test]
    fn strips_windows_verbatim_prefix_for_native_loaders() {
        let normal = strip_windows_verbatim_prefix(PathBuf::from(
            r"\\?\C:\Users\Alice\AppData\Local\VaaniFlow\resources\models",
        ));
        #[cfg(target_os = "windows")]
        assert_eq!(
            normal,
            PathBuf::from(r"C:\Users\Alice\AppData\Local\VaaniFlow\resources\models")
        );

        let unc = strip_windows_verbatim_prefix(PathBuf::from(r"\\?\UNC\server\share\models"));
        #[cfg(target_os = "windows")]
        assert_eq!(unc, PathBuf::from(r"\\server\share\models"));

        let unchanged = strip_windows_verbatim_prefix(PathBuf::from(r"C:\VaaniFlow\models"));
        assert_eq!(unchanged, PathBuf::from(r"C:\VaaniFlow\models"));
    }
}
