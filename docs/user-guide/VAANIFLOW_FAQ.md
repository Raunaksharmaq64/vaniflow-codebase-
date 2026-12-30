# VaaniFlow — Frequently Asked Questions (FAQ)

*VaaniFlow | Developed by Raunak Sharma*

1. **Is VaaniFlow free?**  
   Yes. VaaniFlow requires no paid API keys, subscriptions, or mandatory accounts.

2. **Does VaaniFlow require internet access?**  
   No for daily dictation. After models are installed locally, speech recognition works offline. Lite edition requires internet only for initial downloads (if applicable).

3. **Is my voice uploaded to any cloud server?**  
   No. Audio is captured and processed locally on your computer (`127.0.0.1`) with `local_files_only=True`.

4. **Which languages are supported?**  
   Primary targets are **English** (including Indian-accent English) and **Roman Hinglish**. Optional **Hindi (Devanagari)** mode is also available.

5. **Does it work on Windows 10?**  
   It is built for Windows 10/11 (x64), though current testing is primarily on Windows 11.

6. **Does it work on macOS?**  
   Not currently. Core architecture is portable, but only Windows x64 is built and tested.

7. **Does it work on Android or iOS?**  
   Not currently. Mobile apps are future roadmap items only.

8. **Why does Lite require model downloads?**  
   Lite keeps the installer compact (~`78.93 MB` pre-Phase-7.6 baseline) by omitting large AI speech model weights until you choose which ones you want.

9. **What is included in Complete Offline Edition?**  
   The desktop app, standalone PyTorch-free backend, **Whisper Small INT8**, **Hinglish Swift INT8**, required configs/tokenizers, and license notices.

10. **Do I need to install Python, Node.js, Rust, or PyTorch?**  
    No. The packaged backend runs standalone and contains zero PyTorch dependencies.

11. **Do I need a dedicated GPU?**  
    No. VaaniFlow uses quantized CPU INT8 inference tuned for standard laptops.

12. **Can it run on 8 GB RAM?**  
    Yes—8 GB RAM (AMD Ryzen 5) is the actual development baseline. Keeping heavy browser tabs closed helps when running `small`.

13. **Why is the first transcription slightly slower?**  
    The first recording lazily loads the speech model into memory (cold load: ~`266 ms` for Swift, ~`1.55 s` for Small). Subsequent recordings reuse the resident model.

14. **Is Live word-by-word typing available?**  
    No. Live Mode is disabled and deferred. VaaniFlow transcribes the complete utterance after you stop recording.

15. **Can I change the global shortcut?**  
    Yes. The default is **`Ctrl + Shift + Space`**, and you can configure a non-reserved combination in **Settings**.

16. **Can I use my own external microphone?**  
    Yes. Select any detected input device in the Dashboard microphone dropdown.

17. **Can I use Bluetooth headphones?**  
    Yes, though Bluetooth hands-free profiles may occasionally clip initial syllables or reduce quality compared to wired/USB mics.

18. **Can it type into WhatsApp Web or WhatsApp Desktop?**  
    Text insertion targets the focused input field using standard Windows APIs; compatibility varies by app and should be verified manually. It never presses Enter or sends messages automatically.

19. **Can it type into Microsoft Word?**  
    Expected compatible; manual verification on Word is still pending in the Phase 6/7 matrix.

20. **Can it type into VS Code?**  
    Expected compatible; avoid placing your cursor inside an active shell prompt unless you intend to review before executing.

21. **Does VaaniFlow automatically send messages or submit forms?**  
    No. VaaniFlow strips trailing newlines on insertion and never presses Enter automatically.

22. **Why are proper names or niche words sometimes incorrect?**  
    Speech models can mishear unfamiliar names or accents. Add them to **Personal Dictionary** for exact boundary-safe correction.

23. **Can I delete my transcription history?**  
    Yes. Delete individual entries or click **Clear All** on the **History** page.

24. **Where are my models and data stored?**  
    Under `%LOCALAPPDATA%\VaaniFlow` (`vaaniflow.db`, `models\`, `session.token`).

25. **How do I update VaaniFlow?**  
    Quit from the tray, verify the SHA-256 checksum of the newer official installer, and run it. Your user data is preserved.

26. **How do I uninstall VaaniFlow?**  
    Use **Windows Settings → Apps → Installed apps → VaaniFlow → Uninstall**. Your data under `%LOCALAPPDATA%\VaaniFlow` is preserved by default unless you delete it manually.
