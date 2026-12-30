export const APP_CONFIG = {
  appName: 'VaaniFlow',
  appVersion: '0.1.0',
  phaseLabel: 'Phase 7.5 — Offline Accuracy Edition',
  /** Live Typing is deferred in the current release; Accuracy Mode is always active. */
  liveTypingEnabled: false,
  defaultBackendUrl:
    (import.meta.env.VITE_BACKEND_URL as string | undefined)?.trim() ||
    'http://127.0.0.1:8765',
  sessionToken:
    (import.meta.env.VITE_SESSION_TOKEN as string | undefined)?.trim() || '',
  requestTimeoutMs: 4000,
} as const;

