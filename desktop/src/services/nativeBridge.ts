/**
 * Typed bridge isolating Tauri v2 native desktop IPC from React components.
 * Degrades cleanly to WebOnly mode when running in a standard browser.
 */

export interface NativeCapabilities {
  runtime: 'tauri-v2' | 'web-only';
  os: string;
  tray_available: boolean;
  global_shortcut_plugin_enabled: boolean;
  win32_insertion_enabled: boolean;
}

export function isTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return '__TAURI_INTERNALS__' in window;
}

export async function readNativeSessionToken(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const token = await invoke<string | null>('read_local_session_token');
    return token && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
}

export async function getNativeCapabilities(): Promise<NativeCapabilities> {
  if (!isTauriRuntime()) {
    return {
      runtime: 'web-only',
      os: 'browser',
      tray_available: false,
      global_shortcut_plugin_enabled: false,
      win32_insertion_enabled: false,
    };
  }

  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<NativeCapabilities>('get_native_capabilities');
  } catch {
    return {
      runtime: 'tauri-v2',
      os: 'windows',
      tray_available: false,
      global_shortcut_plugin_enabled: false,
      win32_insertion_enabled: false,
    };
  }
}

export interface ShortcutValidation {
  valid: boolean;
  normalized: string;
  reason: string | null;
}

const VALID_MODIFIERS = new Set(['ctrl', 'control', 'alt', 'shift', 'super', 'win', 'meta']);
const RESERVED_COMBOS = new Set([
  'ctrl+alt+delete',
  'alt+f4',
  'win+l',
  'super+l',
  'ctrl+c',
  'ctrl+v',
]);

/**
 * Pure shortcut validation usable identically in WebOnly and native modes.
 */
export function validateShortcutLocal(raw: string): ShortcutValidation {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', reason: 'Shortcut cannot be empty.' };
  }
  const parts = trimmed
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) {
    return {
      valid: false,
      normalized: trimmed,
      reason: 'Include at least one modifier (Ctrl/Alt/Shift) and one key.',
    };
  }
  for (const mod of parts.slice(0, -1)) {
    if (!VALID_MODIFIERS.has(mod.toLowerCase())) {
      return {
        valid: false,
        normalized: trimmed,
        reason: `Unknown modifier key: "${mod}".`,
      };
    }
  }
  const normalized = parts
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join('+');
  if (RESERVED_COMBOS.has(normalized.toLowerCase())) {
    return {
      valid: false,
      normalized,
      reason: 'Conflicts with a reserved operating system shortcut.',
    };
  }
  return { valid: true, normalized, reason: null };
}
