# Cursor handover — Checkpoint 3b

> **Status:** Historical snapshot (2026-12-02). For current checkpoint, writer rules, ports, and debt use [CURRENT_STATE.md](../CURRENT_STATE.md) and [ENGINEERING_BOARD.md](ENGINEERING_BOARD.md). Do not treat URLs or “next action” here as live truth.

Prepared: 2026-12-02, 12:20 AM America/New_York, by Grok Bot. Reproduce on the PC; do not treat untested items as done.

## State

- CP3 verdict: engineering integration passed provisionally; production quality **failed** (owner rejected `avery-quinn-talking-01`: no sync, weak lips, female voice on a male face, poor performance).
- CP3b: official LTX-2.5 two-stage A2V is the default engine (D-023). Owner judged EXP-B1 lip sync "very, very good". App reproduces B1 bit-identically. App clips 02/03 await owner review. Portrait and voices remain pending_review.
- Quality gates (D-024) and Production Lab (`/lab`) are live.

## Architecture

Local Next.js (127.0.0.1:3000) → ComfyUI Desktop (127.0.0.1:8188, never restarted by the app) + isolated Qwen3-TTS venv. Files are the database (`D:\AI-Movie-Studio\_library`). Orchestrators (`ugc/generate.ts`, `actors/generate-portrait.ts`, `voices/generate.ts`) coordinate focused services: `recipes/preflight.ts`, `comfy/jobs.ts`, `lipsync/*`, `voices/engine.ts`, `quality/*`, `ugc/inputs.ts`, `ugc/review.ts`. Audit: [../05-engineering/AUDIT_CP3B.md](../05-engineering/AUDIT_CP3B.md).

## Key locations

| Area | Path |
|---|---|
| Active A2V recipe | `recipes/ltx-2.5-a2v-two-stage/` (fingerprint v2 `3fa53f85…`) |
| Superseded recipe | `recipes/ltx-2.5-talking-clip/` (refuses to run) |
| Lip-sync engines | `src/lib/lipsync/` |
| Voice engines | `src/lib/voices/engine.ts`, `qwen3-engine.ts`, `runtimes/qwen3-tts/generate.py` |
| Quality | `src/lib/quality/`, `scripts/quality/validate_av.py` |
| Lab | `src/app/lab/`, `src/components/lab/` |
| Experiments | `D:\AI-Movie-Studio\_experiments\cp3b\` |
| Pre-CP3b snapshot | `D:\AI-Movie-Studio\_snapshots\app-checkpoint-3-rejected_2026-12-01_2339ET\` |

## Tests actually run

`npx vitest run`: 71/71 (16 files). `npx tsc --noEmit` clean. `npx eslint .` clean. HTTP 200: `/lab`, `/ugc`, `/voices`, `/api/ugc`. Experiments: [CP3B_EXPERIMENTS.md](CP3B_EXPERIMENTS.md).

## Known limitations

- No local ASR: dialogue accuracy is an owner check.
- Mouth-motion correlation is indicative only; B1 mouth leads audio by ~1 frame, 03-app by ~2 frames (indicator, not verified by eye).
- `actor.presentation` for zynava-presenter-01 is still the neutral default; set it to the owner's choice (e.g. male / "His") before generating with the default prompt.
- `health/inspect.ts` only checks the portrait recipe; `roots.ts` defaults contain the Windows username (env-overridable).
- Takes limited to 1–10 s per clip; longer scripts must be split (no multi-clip assembly yet).
- Duplicate Gemma encoder (`vae\`) still present; deletion DEFERRED (D-013).

## Do not

Install models/custom nodes, use partner/API nodes, use Gemini/ElevenLabs/OpenAI, publish to GitHub, restart ComfyUI, or auto-approve assets without owner approval.

## Next

1. Owner reviews 02/03 in `/lab` (all owner checks).
2. Set actor presentation; generate the third line; then a multi-line short.
3. Optional with approval: local ASR (e.g. Whisper) for dialogue accuracy; Google TTS as a second voice engine.
