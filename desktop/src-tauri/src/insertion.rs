//! Safe text insertion strategy, Win32 Unicode SendInput, and clipboard-assisted paste
//! with sequence-number restoration. NEVER presses Enter, submits forms, or runs commands.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum InsertionStrategy {
    Unicode,
    Clipboard,
    Manual,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct ClipboardRestorationPlan {
    pub should_restore: bool,
    pub reason: &'static str,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InsertionOutcome {
    pub inserted: bool,
    pub strategy_used: InsertionStrategy,
    pub clipboard_restored: bool,
    pub message: String,
}

/// Restores prior clipboard contents ONLY when no intervening copy occurred.
pub fn decide_clipboard_restore(
    preserve_enabled: bool,
    sequence_after_write: u32,
    sequence_before_restore: u32,
) -> ClipboardRestorationPlan {
    if !preserve_enabled {
        return ClipboardRestorationPlan {
            should_restore: false,
            reason: "Clipboard preservation disabled by user preference.",
        };
    }
    if sequence_before_restore != sequence_after_write {
        return ClipboardRestorationPlan {
            should_restore: false,
            reason: "Clipboard changed externally during insertion; refusing to overwrite newer content.",
        };
    }
    ClipboardRestorationPlan {
        should_restore: true,
        reason: "Clipboard sequence unchanged; safe to restore.",
    }
}

#[cfg(target_os = "windows")]
pub fn insert_text_windows(
    text: &str,
    strategy: InsertionStrategy,
    preserve_clipboard: bool,
) -> InsertionOutcome {
    if text.is_empty() {
        return InsertionOutcome {
            inserted: false,
            strategy_used: InsertionStrategy::Manual,
            clipboard_restored: false,
            message: "No text to insert.".into(),
        };
    }

    match strategy {
        InsertionStrategy::Manual => InsertionOutcome {
            inserted: false,
            strategy_used: InsertionStrategy::Manual,
            clipboard_restored: false,
            message: "Manual-copy mode enabled; automatic insertion skipped.".into(),
        },
        InsertionStrategy::Unicode => send_unicode_text(text),
        InsertionStrategy::Clipboard => insert_via_clipboard(text, preserve_clipboard),
    }
}

#[cfg(target_os = "windows")]
fn send_unicode_text(text: &str) -> InsertionOutcome {
    use std::mem::size_of;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, KEYEVENTF_UNICODE,
    };

    // Strip any accidental trailing newline/CR so we never auto-submit forms or commands
    let safe_text = text.trim_end_matches(&['\r', '\n'][..]);
    let utf16: Vec<u16> = safe_text.encode_utf16().collect();
    let mut inputs: Vec<INPUT> = Vec::with_capacity(utf16.len() * 2);

    for code_unit in utf16 {
        // Key down
        inputs.push(INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: 0,
                    wScan: code_unit,
                    dwFlags: KEYEVENTF_UNICODE,
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        });
        // Key up
        inputs.push(INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: 0,
                    wScan: code_unit,
                    dwFlags: KEYEVENTF_UNICODE | KEYEVENTF_KEYUP,
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        });
    }

    let sent = unsafe {
        SendInput(
            inputs.len() as u32,
            inputs.as_ptr(),
            size_of::<INPUT>() as i32,
        )
    };
    if sent == inputs.len() as u32 {
        InsertionOutcome {
            inserted: true,
            strategy_used: InsertionStrategy::Unicode,
            clipboard_restored: false,
            message: "Inserted text via Windows Unicode SendInput.".into(),
        }
    } else {
        InsertionOutcome {
            inserted: false,
            strategy_used: InsertionStrategy::Unicode,
            clipboard_restored: false,
            message:
                "Unicode SendInput was partially blocked (UIPI/protected target). Copy manually."
                    .into(),
        }
    }
}

#[cfg(target_os = "windows")]
fn read_clipboard_unicode() -> Option<String> {
    use windows_sys::Win32::System::DataExchange::{
        CloseClipboard, GetClipboardData, OpenClipboard,
    };
    use windows_sys::Win32::System::Memory::{GlobalLock, GlobalUnlock};

    const CF_UNICODETEXT: u32 = 13;

    unsafe {
        if OpenClipboard(std::ptr::null_mut()) == 0 {
            return None;
        }
        let result = (|| {
            let handle = GetClipboardData(CF_UNICODETEXT);
            if handle.is_null() {
                return None;
            }
            let ptr = GlobalLock(handle) as *const u16;
            if ptr.is_null() {
                return None;
            }
            let mut len = 0usize;
            while *ptr.add(len) != 0 {
                len += 1;
            }
            let slice = std::slice::from_raw_parts(ptr, len);
            let s = String::from_utf16_lossy(slice);
            GlobalUnlock(handle);
            Some(s)
        })();
        CloseClipboard();
        result
    }
}

#[cfg(target_os = "windows")]
fn write_clipboard_unicode(text: &str) -> Result<u32, &'static str> {
    use windows_sys::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, GetClipboardSequenceNumber, OpenClipboard, SetClipboardData,
    };
    use windows_sys::Win32::System::Memory::{
        GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE,
    };

    const CF_UNICODETEXT: u32 = 13;

    let mut utf16: Vec<u16> = text.encode_utf16().collect();
    utf16.push(0);
    let byte_len = utf16.len() * std::mem::size_of::<u16>();

    unsafe {
        if OpenClipboard(std::ptr::null_mut()) == 0 {
            return Err("Clipboard is temporarily locked by another application.");
        }
        EmptyClipboard();
        let mem = GlobalAlloc(GMEM_MOVEABLE, byte_len);
        if mem.is_null() {
            CloseClipboard();
            return Err("Failed to allocate clipboard memory.");
        }
        let ptr = GlobalLock(mem) as *mut u16;
        if ptr.is_null() {
            CloseClipboard();
            return Err("Failed to lock clipboard memory.");
        }
        std::ptr::copy_nonoverlapping(utf16.as_ptr(), ptr, utf16.len());
        GlobalUnlock(mem);
        if SetClipboardData(CF_UNICODETEXT, mem).is_null() {
            CloseClipboard();
            return Err("Failed to place text on clipboard.");
        }
        let seq = GetClipboardSequenceNumber();
        CloseClipboard();
        Ok(seq)
    }
}

#[cfg(target_os = "windows")]
fn send_ctrl_v() -> bool {
    use std::mem::size_of;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VK_CONTROL, VK_V,
    };

    let make = |vk: u16, flags: u32| INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                wScan: 0,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };

    let inputs = [
        make(VK_CONTROL, 0),
        make(VK_V, 0),
        make(VK_V, KEYEVENTF_KEYUP),
        make(VK_CONTROL, KEYEVENTF_KEYUP),
    ];

    let sent = unsafe {
        SendInput(
            inputs.len() as u32,
            inputs.as_ptr(),
            size_of::<INPUT>() as i32,
        )
    };
    sent == inputs.len() as u32
}

#[cfg(target_os = "windows")]
fn insert_via_clipboard(text: &str, preserve_clipboard: bool) -> InsertionOutcome {
    use windows_sys::Win32::System::DataExchange::GetClipboardSequenceNumber;

    let previous = if preserve_clipboard {
        read_clipboard_unicode()
    } else {
        None
    };

    let seq_after_write = match write_clipboard_unicode(text) {
        Ok(seq) => seq,
        Err(msg) => {
            return InsertionOutcome {
                inserted: false,
                strategy_used: InsertionStrategy::Clipboard,
                clipboard_restored: false,
                message: msg.into(),
            };
        }
    };

    let pasted = send_ctrl_v();
    // Brief settle so the target app reads clipboard before safe restoration
    std::thread::sleep(std::time::Duration::from_millis(60));

    let mut restored = false;
    if let Some(prev_text) = previous {
        let seq_now = unsafe { GetClipboardSequenceNumber() };
        let plan = decide_clipboard_restore(preserve_clipboard, seq_after_write, seq_now);
        if plan.should_restore && write_clipboard_unicode(&prev_text).is_ok() {
            restored = true;
        }
    }

    InsertionOutcome {
        inserted: pasted,
        strategy_used: InsertionStrategy::Clipboard,
        clipboard_restored: restored,
        message: if pasted {
            "Inserted text via clipboard paste.".into()
        } else {
            "Paste input blocked (UIPI/protected target). Text remains ready to copy.".into()
        },
    }
}

#[cfg(not(target_os = "windows"))]
pub fn insert_text_windows(
    _text: &str,
    _strategy: InsertionStrategy,
    _preserve_clipboard: bool,
) -> InsertionOutcome {
    InsertionOutcome {
        inserted: false,
        strategy_used: InsertionStrategy::Manual,
        clipboard_restored: false,
        message: "Automatic text insertion is only supported on Windows.".into(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_to_overwrite_newer_clipboard_content() {
        assert!(decide_clipboard_restore(true, 42, 42).should_restore);
        assert!(!decide_clipboard_restore(true, 42, 43).should_restore);
        assert!(!decide_clipboard_restore(false, 42, 42).should_restore);
    }
}
