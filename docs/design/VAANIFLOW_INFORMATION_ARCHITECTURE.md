# VaaniFlow — Information Architecture (Phase 7.2)

## 1. UX Audit Summary (Before Phase 7.2)

Issues identified during the Phase 7.2 audit of the existing 6-page layout (`Dashboard`, `History`, `Dictionary`, `AI Modes`, `Settings`, `System Health`):
1. **Navigation complexity:** 6 top-level items exposed technical/secondary features (`Dictionary`, `AI Modes`, `System Health`) equal in weight to core dictation.
2. **Developer-oriented Home page:** `DashboardPage` displayed 4 technical dropdowns (`Local Model`, `Inference Profile`, `Writing Mode`, `Language`), raw diagnostic checkboxes (`Raw diagnostic mode`, `Silero VAD`), and a 5-row P1/P2/P3 readiness ledger alongside recording controls.
3. **Technical jargon in ordinary UX:** Terms like `CTranslate2`, `beam 3`, `Silero VAD`, `P1/P2/P3`, and `Session Token` appeared during everyday usage.
4. **No dedicated About page:** Product description, version metadata, privacy summary, and creator attribution (**Raunak Sharma**) had no home.
5. **Floating widget waveform:** `WidgetApp.tsx` showed a text label and timer without a compact real-time audio waveform bar indicator or clean insertion confirmation styling.

## 2. Simplified Primary Navigation (4 Items)

```mermaid
flowchart TD
    Root["VaaniFlow Desktop App"]
    Root --> Home["1. Home (Voice Typing)"]
    Root --> History["2. History (Search, Date Groups, Copy, Edit, Delete, Export)"]
    Root --> Settings["3. Settings (Sectioned Tabs)"]
    Root --> About["4. About (Product, Raunak Sharma, Version, Privacy, Licenses)"]

    Settings --> S1["General (Theme, Language, Startup)"]
    Settings --> S2["Voice (Microphone, Default Language, Engine Preference)"]
    Settings --> S3["Shortcuts (Global Shortcut, Recording Behavior)"]
    Settings --> S4["Personalization (Dictionary, Writing Modes, Correction Rules)"]
    Settings --> S5["Privacy & Storage (History Retention, Audio Retention, Local Data)"]
    Settings --> S6["Advanced (Offline Model Management, Diagnostics, System Health, Troubleshooting)"]
```

## 3. Compatibility & Preservation

- Existing backend routes, SQLite tables, settings keys, and Tauri IPC commands remain **100% unchanged**.
- `DictionaryPage`, `ModesPage`, and `SystemHealthPage` are preserved as lazy-loaded embedded panels inside **Settings → Personalization** and **Settings → Advanced** — zero working features deleted.
- Subtle developer attribution (`Designed & developed by Raunak Sharma`) appears on the **About** page and in a discreet sidebar footer line without cluttering the primary workflow.
