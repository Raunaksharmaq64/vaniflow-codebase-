# VaaniFlow — Data & Security

**Last Updated:** 2026-12-30

- **Where speech processing happens:** Locally on your CPU using installed offline models. Zero external AI API calls occur during offline dictation.
- **What is stored locally:** Settings, optional transcription history, personal dictionary, correction rules, and downloaded voice models under `%LOCALAPPDATA%\VaaniFlow` (or `VAANIFLOW_DATA_DIR`).
- **How microphone access works:** Activated only on explicit user action (button or global shortcut).
- **Managing or deleting data:** Clear history, delete entries, or remove downloaded models anytime inside the app.
- **Diagnostic logs & telemetry:** Zero advertising or usage telemetry. Local JSON logs automatically redact secret/token patterns.
- **When internet access may be needed:** Only when explicitly downloading a model in the Lite edition or clicking an external link (Portfolio, GitHub).
