//! Global keyboard shortcut validation and activation-mode helpers.
//! Never monitors arbitrary keystrokes; only validates explicitly configured combinations.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ActivationMode {
    Toggle,
    PushToTalk,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ShortcutValidationResult {
    pub valid: bool,
    pub normalized: String,
    pub reason: Option<String>,
}

const VALID_MODIFIERS: &[&str] = &["ctrl", "control", "alt", "shift", "super", "win", "meta"];
const RESERVED_COMBOS: &[&str] = &[
    "ctrl+alt+delete",
    "alt+f4",
    "win+l",
    "super+l",
    "ctrl+c",
    "ctrl+v",
];

pub fn validate_shortcut(raw: &str) -> ShortcutValidationResult {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return ShortcutValidationResult {
            valid: false,
            normalized: String::new(),
            reason: Some("Shortcut cannot be empty.".into()),
        };
    }

    let parts: Vec<&str> = trimmed
        .split('+')
        .map(str::trim)
        .filter(|p| !p.is_empty())
        .collect();

    if parts.len() < 2 {
        return ShortcutValidationResult {
            valid: false,
            normalized: trimmed.to_string(),
            reason: Some("Shortcut must include at least one modifier and one key.".into()),
        };
    }

    let modifiers = &parts[..parts.len() - 1];
    let _key = parts[parts.len() - 1];

    for m in modifiers {
        if !VALID_MODIFIERS.contains(&m.to_lowercase().as_str()) {
            return ShortcutValidationResult {
                valid: false,
                normalized: trimmed.to_string(),
                reason: Some(format!("Unknown modifier key: '{m}'.")),
            };
        }
    }

    let normalized_parts: Vec<String> = parts
        .iter()
        .map(|p| {
            let mut chars = p.chars();
            match chars.next() {
                None => String::new(),
                Some(first) => {
                    first.to_uppercase().collect::<String>() + &chars.as_str().to_lowercase()
                }
            }
        })
        .collect();
    let normalized = normalized_parts.join("+");
    let lower = normalized.to_lowercase();

    if RESERVED_COMBOS.contains(&lower.as_str()) {
        return ShortcutValidationResult {
            valid: false,
            normalized,
            reason: Some(
                "This shortcut conflicts with a reserved operating system command.".into(),
            ),
        };
    }

    ShortcutValidationResult {
        valid: true,
        normalized,
        reason: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_default_and_rejects_reserved_shortcuts() {
        let ok = validate_shortcut("ctrl + shift + space");
        assert!(ok.valid);
        assert_eq!(ok.normalized, "Ctrl+Shift+Space");

        let single = validate_shortcut("Space");
        assert!(!single.valid);

        let reserved = validate_shortcut("Ctrl+Alt+Delete");
        assert!(!reserved.valid);
    }
}
