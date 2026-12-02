# AI Production Studio — agent instructions

Updated: 2026-12-02 · Workspace: `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio`  
**Current checkpoint and next action:** [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md)  
**Table of contents:** [docs/INDEX.md](docs/INDEX.md)  
**Code map, schema, recipes, how to change things:** [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) (read before editing code) · **Owner's how-to:** [docs/USER_GUIDE.md](docs/USER_GUIDE.md)
**Writing and production reference (hooks, story, cinematography, claims, model choice; inject `WRITER_PACK.md` into the story LLM):** [docs/reference/README.md](docs/reference/README.md)  

One independent, local-first AI Production Studio for Zynava, Biznuvita and Smart Repayouts. Priority one is realistic UGC video ads; priority two is cinematic work (The Last Guardian). ComfyUI is the generation engine. A local Next.js app is the primary production UI (D-018).

## How to start

1. Read this file, then [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md) and only the chapter your task needs from [docs/INDEX.md](docs/INDEX.md).
2. Do not read the entire handbook. Follow links only as needed.
3. Decisions live only in [docs/01-foundation/DECISIONS.md](docs/01-foundation/DECISIONS.md). Do not invent new standing rules in other files.

## Architecture (the running system)

- One Next.js app, bound to `127.0.0.1:3000`. ComfyUI at `127.0.0.1:8188` runs the recipes in `recipes/`.
- One `project.json` per production, at `D:\AI-Movie-Studio\_library\projects\<id>\project.json` (schema `studio.project.v1`).
- The guided UI is Cast → Story → Storyboard → Production → Render (review is part of Storyboard; the shot page is the detail view). Reuse existing APIs; do not rebuild the backend to change the UI. Code map and recipes: [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md).
- Production stages consume only approved inputs (D-025). Experimental clips and preview renders are allowed for testing and can never be marked approved. Never mark anything approved on the owner's behalf.
- Talking clips use the proven LTX-2.5 A2V two-stage recipe (benchmark B1) unless the shot says otherwise. One GPU job at a time.

## Where things live

| Role | Path |
|---|---|
| Workspace (open in Cursor; this is a junction) | `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio` (`STUDIO_APP_ROOT`) |
| Real files (source, deps, TTS runtime) | `%LOCALAPPDATA%\AI-Production-Studio\` (Desktop and `C:\Projects\AI-Production-Studio` both junction here) |
| Permanent library | `D:\AI-Movie-Studio` (`STUDIO_LIBRARY_ROOT`) |
| App-managed actors, voices, products, brands, projects, approved assets | `D:\AI-Movie-Studio\_library\...` |
| Incremental ComfyUI history | `D:\AI-Movie-Studio\03_Workflows\history_live` |
| ComfyUI Desktop runtime, models, temp input/output | `C:\Users\oscar\AppData\Local\Comfy-Desktop` (`STUDIO_COMFY_DESKTOP_ROOT`) |
| Library folder rules and prompt language | `D:\AI-Movie-Studio\AGENTS.md`, `VISUAL_PROMPTING.md`, `CINEMATOGRAPHY.md` |

Details: [docs/05-engineering/PATHS.md](docs/05-engineering/PATHS.md). Configurable roots are in `src/lib/storage/roots.ts`.

## Operating rules

- Work only on the local Windows machine. Bind the app and ComfyUI to `127.0.0.1`.
- Permanent files go on D:. Code stays in this workspace. The real tree lives in LocalAppData, not in the OneDrive sync root. Desktop\Projects and `C:\Projects\AI-Production-Studio` are junctions to that folder. Temporary ComfyUI renders stay on C: until a promote copy is written to D:.
- Never move, rename, overwrite or delete anything under `D:\AI-Movie-Studio` except by creating new files or promoting copies.
- Do not change ComfyUI's Python environment. Voice runtime stays in the isolated TTS folder, not ComfyUI's venv.
- Ask the owner before: additional large models, custom nodes, destructive changes, paid services, public exposure, or architecture changes beyond the approved direction.
- Standard app dependencies and authorized Qwen3-TTS work may proceed. No ElevenLabs or OpenAI generation. Google Gemini voice audio may be used when better, imported as WAV; confirm charges and usage rights with the owner before new paid audio (D-022 update, D-025).
- Evidence tags: VERIFIED LOCALLY, REPORTED BY CURSOR, VERIFIED FROM PRIMARY SOURCE, PROPOSED, UNVERIFIED, APPROVED, DEFERRED, SUPERSEDED.
- Do not mark untested functionality as complete. Test each component before moving on.
- Face_Photo and secrets stay out of docs and repos. Do not read `.env` secrets. `.env.local` is machine-specific and gitignored.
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

The desktop shortcut **AI Production Studio** runs `scripts/launch-studio.ps1` (starts the dev server and ComfyUI only if they are down, then opens the app). Recreate shortcuts with `scripts/install-desktop-shortcut.ps1`.

## Cursor and other agents

Cursor reviews independently. Use [docs/08-checkpoints/](docs/08-checkpoints/) and the handover document. Do not treat chat history as a substitute for the handbook.
