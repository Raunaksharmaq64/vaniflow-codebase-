# VaaniFlow — Live Typing Architecture (Phase 7.4)

## 1. Two Dictation Modes

| Mode | Default | Workflow |
|---|---|---|
| **Accuracy Mode** | **Yes** | Record complete audio → Stop → Transcribe with full context → Refine → Single native insertion |
| **Live Typing Mode** | Opt-in (`Accuracy \| Live` toggle) | Continuous capture → Bounded overlapping segments → Overlap reconciliation → Progressive delta commits → Final flush on Stop |

## 2. Pseudo-Streaming Pipeline (Offline, Single Model)

```mermaid
flowchart LR
    Mic["Existing Microphone Capture"] --> Buf["Bounded Segment Buffer\n(16 kHz mono PCM)"]
    Buf --> API["POST /api/v1/live/sessions/{id}/segments\n(X-VaaniFlow-Token)"]
    API --> Engine["Single Local Faster Whisper Engine\n(CPU INT8, existing loaded model)"]
    Engine --> Reconcile["reconcile_overlap()\nPreserves legitimate repetitions"]
    Reconcile --> State["LiveSessionManager\n(Monotonic seq + sample_offset)"]
    State --> Delta["delta_text (new words only)"]
    Delta --> Insert["Native Insertion / Preview"]
```

## 3. Safety Guarantees

- **No duplicate microphone stream** and **no second simultaneously loaded model**.
- **No cloud inference** or external API calls.
- **Legitimate repetitions preserved** (`"very very good"`, `"no no no"`).
- **Monotonic `seq` & `sample_offset` enforcement** rejects out-of-order and duplicate commits (`409 Conflict`).
- **Cancellation immediately blocks** late/stale commits (`409 Conflict`).
- **Bounded session registry** (`max_sessions=32`) evicts oldest terminal sessions.
- **Authentication enforced** on all `/api/v1/live/*` endpoints (`X-VaaniFlow-Token`).
