# AI Production Studio — agent instructions

Updated: 2026-12-01 · Workspace: `C:\Projects\AI-Production-Studio` · Status: Checkpoint 2 in progress (D-009, D-018, D-019).
**Current checkpoint and next action:** [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md)
**Table of contents:** [docs/INDEX.md](docs/INDEX.md)

One independent, local-first AI Production Studio for Zynava, Biznuvita and Smart Repayouts. Priority one is realistic UGC video ads; priority two is cinematic work (The Last Guardian). ComfyUI is the generation engine. A local Next.js app is the primary production UI (D-018).

## How to start

1. Read this file, then [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md) and the chapter your task needs from [docs/INDEX.md](docs/INDEX.md).
2. Do not read the entire handbook. Follow links only as needed.
3. Decisions live only in [docs/01-foundation/DECISIONS.md](docs/01-foundation/DECISIONS.md). Do not invent new standing rules in other files.

## Where things live

| Role | Path |
|---|---|
| Workspace (code, docs, recipes, Node deps, isolated TTS runtime) | `C:\Projects\AI-Production-Studio` (`STUDIO_APP_ROOT`) |
| Permanent library | `D:\AI-Movie-Studio` (`STUDIO_LIBRARY_ROOT`) |
| App-managed actors, voices, products, brands, projects, approved assets | `D:\AI-Movie-Studio\_library\...` |
| Incremental ComfyUI history | `D:\AI-Movie-Studio\03_Workflows\history_live` |
| ComfyUI Desktop runtime, models, temp input/output | `C:\Users\oscar\AppData\Local\Comfy-Desktop` (`STUDIO_COMFY_DESKTOP_ROOT`) |
| Library folder rules and prompt language | `D:\AI-Movie-Studio\AGENTS.md`, `VISUAL_PROMPTING.md`, `CINEMATOGRAPHY.md` |

Details: [docs/05-engineering/PATHS.md](docs/05-engineering/PATHS.md). Configurable roots are in `src/lib/storage/roots.ts`.

## Operating rules

- Work only on the local Windows machine. Bind the app and ComfyUI to `127.0.0.1`.
- Permanent files go on D:. Code, dependencies, ComfyUI runtime and temp renders stay on C:.
- Never move, rename, overwrite or delete anything under `D:\AI-Movie-Studio` except by creating new files or promoting copies. Encoder cleanup and the old OneDrive docs folder are deferred.
- Do not change ComfyUI's Python environment. Voice runtime stays in `runtimes/qwen3-tts/`.
- Ask the owner before: additional large models, custom nodes, destructive changes, paid services, public exposure, or architecture changes beyond the approved direction.
- Standard app dependencies and authorized Qwen3-TTS work may proceed. No ElevenLabs or OpenAI generation. Google Gemini voice audio may be used when better, imported as WAV; confirm charges and usage rights with the owner before new paid audio (D-022 update, D-025).
- Production stages consume only approved inputs (D-025, [docs/06-production/APPROVAL_GATES.md](docs/06-production/APPROVAL_GATES.md)). Never mark anything approved on the owner's behalf.
- Evidence tags: VERIFIED LOCALLY, REPORTED BY CURSOR, VERIFIED FROM PRIMARY SOURCE, PROPOSED, UNVERIFIED, APPROVED, DEFERRED, SUPERSEDED.
- Do not mark untested functionality as complete. Test each component before moving on.
- Face_Photo and secrets stay out of docs and repos. Do not read `.env` secrets.
- Leave Market Month, RepoBrain, Great Repos, and existing D: assets unmodified.

## App commands

```bash
npm install
npm run dev                 # http://127.0.0.1:3000
npm test
npm run typecheck
npm run lint
npm run preserve-history    # incremental /history export to D:
```

## Cursor and other agents

Cursor reviews independently. Use [docs/08-checkpoints/](docs/08-checkpoints/) and the handover document. Do not treat chat history as a substitute for the handbook.
