const SETUP_DISMISSED_KEY = 'vaaniflow.voiceSetup.dismissed';

export function isVoiceSetupDismissed(): boolean {
  try {
    return window.localStorage.getItem(SETUP_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markVoiceSetupDismissed(): void {
  try {
    window.localStorage.setItem(SETUP_DISMISSED_KEY, 'true');
  } catch {
    // Ignore storage errors (private mode / restricted WebView)
  }
}
