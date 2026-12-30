# VaaniFlow — Phase 6 Dependency Inventory & SBOM Summary

**Date:** 2026-12-30  
**Production PyTorch Status:** **Confirmed Absent (`PYTORCH_INSTALLED = False`)**  
**Temporary Conversion Venv (`D:\DevCache\ct2-convert-venv`):** **Removed & Verified**

## Essential Production Dependencies

### Backend (`backend/.venv` — `366.3 MB`)
- Web/API: `fastapi==0.170.3`, `uvicorn==0.58.0`, `starlette==1.11.2`, `pydantic==2.14.4`, `pydantic-settings==2.16.4`, `python-dotenv==1.2.5`, `anyio==4.16.0`
- Offline ASR & Audio: `faster-whisper==1.2.1`, `ctranslate2==4.9.5`, `onnxruntime==1.32.0` (Silero VAD), `numpy==2.6.0`, `av==19.1.0`, `tokenizers==0.23.3`
- Model download (explicit user action only): `huggingface_hub==2.8.0`, `httpx2==2.18.4`, `filelock==4.7.0`

### Frontend (`desktop/package.json` — `dist/` `1.5 MB`)
- Runtime: `react 18.3.1`, `react-dom 18.3.1`, `@tauri-apps/api 2.1.1`, `framer-motion 15.0.3`, `lucide-react 0.468.0`, `three 0.188.0` (lazy-loaded only)
- Local fonts (zero CDN): `@fontsource/geist-sans`, `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`, `@fontsource/noto-sans-devanagari`

### Native Desktop (`desktop/src-tauri/`)
- Tauri v2, `tauri-plugin-global-shortcut 2.4.1`, `tauri-plugin-single-instance 2.5.5`, `windows-sys 0.61.2`

## Development-Only Dependencies
- Backend: `pytest==8.4.2`, `ruff==0.17.8`
- Frontend: `vite 6.0.3`, `vitest 2.1.8`, `typescript 5.7.2`, `eslint 9.16.0`, `prettier 3.4.2`, `tailwindcss 4.0.0`, `jsdom 25.0.1`, `@tauri-apps/cli 2.1.0`

## Installed Local Model Inventory (`D:\VaaniFlowData\models` — `757.0 MB` total)
- `tiny` (`74.6 MB`, MIT)
- `base` (`141.0 MB`, MIT)
- `small` (`463.7 MB`, MIT)
- `hinglish-swift` (`77.7 MB`, Apache-2.0, `README.md` attribution preserved)
