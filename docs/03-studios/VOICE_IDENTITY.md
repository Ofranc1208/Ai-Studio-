# Voice identity

- Engine interface: `src/lib/voices/engine.ts` (registry, `assertSpeaker`). Qwen3-TTS implementation: `src/lib/voices/qwen3-engine.ts` → `runtimes/qwen3-tts/generate.py` (isolated venv).
- Speaker is required and validated against the model's list; no silent default (CP3 defaulted to Serena in the form and the script). Every speaker declares `presentation` so a female voice on a male-presenting actor is visible before rendering.
- Seeds: profile `characteristics.seed` or per-take `seed`. Same text + speaker + seed reproduces the same WAV byte-for-byte (VERIFIED: standalone and app takes share SHA-256).
- Each take records seed, SHA-256, duration and sample rate in `voice.json` and its sidecar.
- Google/Gemini TTS: DEFERRED (needs API key + owner approval for off-box audio). It would be a second `VoiceEngine`.

## Male voice test (2026-12-01, VERIFIED LOCALLY)

Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice (snapshot `85e237c1…`), qwen-tts 0.1.1, torch 2.14.1+cu130, bf16, sdpa, speaker Aiden, seed 1234, 24 kHz mono PCM16.

| Line | Dur | Peak | Clipped | WPM | F0 median | SHA-256 |
|---|---|---|---|---|---|---|
| "Before we begin, I want to make one thing perfectly clear." | 3.84 s | 0.73 | 0 | 199 | 156 Hz | 7590811c… |
| "Most people make their mornings far more complicated than they need to be." | 5.04 s | 0.61 | 0 | 170 | 126 Hz | 803f939a… |
| "Here is the simple routine I use every single day." | 3.92 s | 0.98 | 0 | 175 | 140 Hz | b6404512… |

The CP3 Serena take measured F0 median 258 Hz (female range). Exact-word check: no local ASR (Whisper not installed in the TTS venv; not added). Words are UNVERIFIED by machine; owner listens. Line 3 peaks at 0.98 (no clipping, little headroom).
