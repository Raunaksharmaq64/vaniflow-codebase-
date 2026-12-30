# VaaniFlow — Developer Branding Specification (Isolated Patch Plan)

*Parallel-safe specification — **zero** active source files under `desktop/src/` or `desktop/src-tauri/` were modified while Phase 7.6 runs.*

## 1. Required Attribution
- **Developer:** Raunak Sharma
- **Role:** Creator & Developer of VaaniFlow · Full-Stack & AI Software Engineer
- **Portfolio:** https://raunaksharmaq64.github.io/portfolieo/
- **GitHub:** https://github.com/raunaksharmaq64

## 2. Already Implemented in Current Codebase (`AboutPage.tsx`)
Verified present in `desktop/src/pages/AboutPage.tsx`:
- Product identity (`VaaniFlow`, version, `Windows x64`, `Offline-first`)
- `RS` monogram avatar, `Raunak Sharma`, `Creator & Developer of VaaniFlow`, `Full-Stack & AI Software Engineer`
- Verified `View Portfolio` & `GitHub` buttons (`validateExternalDeveloperUrl`)
- Offline bundled legal docs (`Privacy Policy`, `Terms & Conditions`, `Data & Security`, `Open-Source Licenses`)

## 3. Proposed Isolated Branding Additions (Apply After Phase 7.6 Completes)

### A. Reusable Footer Component (`desktop/src/components/DeveloperAttribution.tsx`)
```tsx
export function DeveloperAttribution() {
  return (
    <footer className="mt-8 border-t border-vf-border pt-3 text-center text-[11px] text-vf-text-muted">
      Made by Raunak Sharma
    </footer>
  );
}
```
- Place once inside `AppLayout.tsx` below main page content so **Home, History, Dictionary, Modes, Settings, System Health, and About** display it consistently with zero per-page duplication and zero render loops.
- Include inside `VoiceEngineSetupModal.tsx` footer row.

### B. Compact Floating Widget Attribution (`desktop/src/WidgetApp.tsx`)
- Add subtle `RS` micro-label (`text-[9px] text-vf-text-muted opacity-60`) inside the existing capsule layout without enlarging dimensions, adding Three.js, or affecting Stop/Cancel/focus behavior.

### C. Installer & Executable Metadata (`tauri.conf.json` / `Cargo.toml`)
- Note: Do **not** imply publisher metadata is a verified Authenticode signature.

### D. Strict User Content Protection
Never inject developer watermarks into:
- Transcribed text
- Native text insertion / clipboard output
- User documents, messages, or transcript exports
