# VaaniFlow — Phase 7.7 Final Acceptance Checklist

## Verified Automated & Packaged Gates
- [x] Working Phase 7.6.2 rollback installers preserved untouched in `dist/releases/v0.1.0/`.
- [x] Thread sweep completed (`cpu_threads=4` confirmed optimal on Ryzen 5 7520U).
- [x] Profile sweep completed (`balanced` `beam=3` confirmed optimal WER/CER/latency).
- [x] Slower DSP experiment reverted cleanly (`enhancement.py`).
- [x] 50-job real stress test with 40 model switches completed (`0` failures, `5/5` silence clean).
- [x] `npm audit --omit=dev --audit-level=moderate` → `0` vulnerabilities.
- [x] `PYTORCH_INSTALLED=False`, zero external CDN/font requests.
- [x] Live Mode disabled (`404` on `/api/v1/live/sessions`).
- [x] Stale `D:\VaaniFlowData` token rejected (`401`).
- [x] Fresh backend/Rust/frontend regressions verified (`77/77`).

## Pending Manual / External Gates
- [ ] Physical microphone recording & Notepad text insertion acceptance (English + Roman Hinglish).
- [ ] 60-sample human speech accuracy evaluation (`PHASE_07_7_HUMAN_SPEECH_EVALUATION.md`).
- [ ] 60-minute continuous soak test.
- [ ] Clean disconnected Windows VM installation test.
- [ ] Official offline WebView2 runtime bundling & public `hinglish-swift` endpoint for Lite Edition.
- [ ] Authenticode code signing & legal document final approval.
