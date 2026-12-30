# VaaniFlow — Phase 6 Windows Application Compatibility Matrix

**Date:** 2026-12-30

| Target Application | Status | Notes |
|---|---|---|
| Windows Notepad | **NOT RUN (Phase 6)** | Previously confirmed working in Phase 3; re-verify with updated `small` + `hinglish-swift` + anti-repetition guards |
| Google Chrome | **NOT RUN (Phase 6)** | Test harmless text field without submitting forms |
| Microsoft Edge | **NOT RUN (Phase 6)** | Test harmless text field without submitting forms |
| VS Code | **NOT RUN (Phase 6)** | Test editor pane with English/code/Hinglish |
| IntelliJ IDEA | **NOT RUN** | Requires manual test if installed |
| Microsoft Word | **NOT RUN** | Requires manual test if installed |
| WhatsApp Web | **NOT RUN** | Test compose box **without sending** |
| Gmail compose | **NOT RUN** | Test compose box **without sending** |
| Windows Terminal | **NOT RUN** | Test harmless text **without executing** |

*Test cases for each available app: English, Hinglish, multiline, Unicode, punctuation, numbers, clipboard preservation, focus change safety, and cancellation.*
