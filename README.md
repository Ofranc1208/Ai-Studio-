# AI Production Studio

A local-first studio that turns a creative brief into finished UGC ads and cinematic shorts on one RTX 5090, with ComfyUI as the engine and a local Next.js app as the UI.

**Workspace:** `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio`  
**Open the app:** double-click **AI Production Studio** on the desktop (starts the dev server and ComfyUI if needed, then opens http://127.0.0.1:3000).  
**Open the code in Cursor:** File → Open Folder, and choose this folder (or run `Cursor.exe` with this path).

Current status: [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md). Handbook: [docs/INDEX.md](docs/INDEX.md). Agent rules: [AGENTS.md](AGENTS.md).

## How to run

```bash
cd "C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio"
npm install          # only if node_modules is missing
npm run dev          # http://127.0.0.1:3000  (127.0.0.1 only)
npm test
npm run typecheck
npm run lint
```

ComfyUI Desktop must be running at http://127.0.0.1:8188. The desktop launcher will start it when it is not already up.

Do not use paid voice APIs. The Director LLM stays off unless you set `STUDIO_OPENAI_ENABLED` or `STUDIO_GEMINI_ENABLED` in `.env.local` (never commit that file).

## The production path

Each project is one `project.json` on D: and follows five steps in the app:

1. **Story** — brief, script lines and claims; paste or generate from the Director, then Preview / Apply.
2. **Storyboard** — a grid of every shot; generate missing or selected stills, one GPU job at a time.
3. **Shot review** — edit the prompt, regenerate one shot, compare versions, approve, or reset a field to the Director.
4. **Production** — approve voice takes, then queue talking clips and B-roll for approved shots only (experimental test clips are preview-only).
5. **Render** — the cut list and timeline, preview or final render, player and output checks.

Home (`/`) lists projects. Libraries (actors, voices, images, talking clips) sit in the top-bar menu. `/productions` and `/lab` still exist as legacy pages; their data is kept.

## Where things live

| What | Where |
|---|---|
| This workspace (source, docs, recipes, `.git`) | `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio` |
| `node_modules`, `.next`, and the Qwen3-TTS runtime | `%LOCALAPPDATA%\AI-Production-Studio\` (junctioned into this folder so OneDrive does not sync 8 GB+ of dependencies) |
| Permanent library | `D:\AI-Movie-Studio` |
| Actors, voices, products, brands, projects, approved assets | `D:\AI-Movie-Studio\_library\` |
| History exports and snapshots | `D:\AI-Movie-Studio\03_Workflows\`, `D:\AI-Movie-Studio\_snapshots\` |
| ComfyUI Desktop, model weights, temp renders | `C:\Users\oscar\AppData\Local\Comfy-Desktop\` |

Configurable roots: [docs/05-engineering/PATHS.md](docs/05-engineering/PATHS.md). Defaults are in `src/lib/storage/roots.ts`.

**OneDrive:** this folder is inside the Desktop sync root. Only source and docs should sync. Do not replace the `node_modules`, `.next`, or `runtimes` junctions with real folders, and do not “always keep on this device” those junction targets.

## Terms

| Term | Meaning |
|---|---|
| Recipe | A validated ComfyUI workflow (API JSON) plus a manifest of inputs the app may change (`recipes/`) |
| Take / version | One generated still or clip; earlier versions are kept |
| Promote | Copy a take from a temp folder on C: onto D: with its record |
| Gate | A point where the owner approves before the next stage can use the asset |
| Library | Reusable actors, products, voices, brands on D: |

## Layout

```
src/           Next.js App Router application (127.0.0.1 only)
recipes/       validated ComfyUI API workflows + manifests
runtimes/      junction → isolated Qwen3-TTS runtime (not synced)
docs/          engineering handbook (start at INDEX.md)
scripts/       desktop launcher and helpers
```
