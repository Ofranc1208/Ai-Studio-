# Deferred options

These are recorded so agents do not rediscover and adopt them mid-build.

| Item | Status | Notes |
|---|---|---|
| Gemini voice (Google) | DEFERRED optional fallback only | The owner noted it is inexpensive. Do **not** adopt it. No paid voice API is in the current architecture. Revisit only if local Qwen3-TTS cannot meet quality and the owner approves a paid fallback. |
| OpenAI generation | DISABLED by default | Optional later, never required for production voice or image. |
| Firebase | NOT a current dependency | Possible future integration only. |
| ElevenLabs | NOT authorized | Paid voice API. |
| InfiniteTalk / extra video models / custom nodes | Not approved | Investigate LTX-2.5 audio-to-video first. |
| Duplicate Gemma encoder cleanup (D-013) | Deferred | Leave in place. |
| OneDrive docs folder removal | Deferred | Stale copy only. |

- Alternative lip-sync engines (InfiniteTalk etc.): DEFERRED in CP3b because the official LTX-2.5 two-stage A2V met the owner bar on EXP-B1. No research or downloads were done; add via `src/lib/lipsync/engine.ts` if needed.
