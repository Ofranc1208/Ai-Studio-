# AI Production Studio

A local-first studio that turns a creative brief into finished UGC ads and cinematic shorts on one RTX 5090, with ComfyUI as the engine and a local Next.js app as the UI.

**Workspace:** `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio`  
**Open the app:** double-click **AI Production Studio** on the desktop (starts the dev server and ComfyUI if needed, then opens http://127.0.0.1:5000).  
**Open the code in Cursor:** File → Open Folder, and choose this folder (or run `Cursor.exe` with this path).

Current status: [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md). Handbook: [docs/INDEX.md](docs/INDEX.md). Agent rules: [AGENTS.md](AGENTS.md).

## How to run

```bash
cd "C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio"
npm install          # only if node_modules is missing
npm run dev          # http://127.0.0.1:5000  (127.0.0.1 only)
npm start            # http://127.0.0.1:3000  (after build)
npm test
npm run typecheck
npm run lint
```

ComfyUI Desktop must be running at http://127.0.0.1:8188. The desktop launcher will start it when it is not already up.

Do not use paid voice APIs. The Director LLM stays off unless you set `STUDIO_OPENAI_ENABLED` or `STUDIO_GEMINI_ENABLED` in `.env.local` (never commit that file).

## The production path

Each project is one `project.json` on D: and follows five steps in the app:

0. Code map for agents: [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md); how to use it: [docs/USER_GUIDE.md](docs/USER_GUIDE.md). The steps are now Cast → Story → Storyboard → Production → Render.
1. **Story** — type what you want; Write the story or paste your own script (Director paste is under Advanced).
2. **Storyboard** — Create storyboard, then per shot: edit prompt, Regenerate, versions, Approve, Replace image.
3. **Shot review** — edit the prompt, regenerate one shot, compare versions, approve, or reset a field to the Director.
4. **Production** — approve voice takes, then queue talking clips and B-roll for approved shots only (experimental test clips are preview-only).
5. **Render** — the cut list and timeline, preview or final render, player and output checks.

Home (`/`) lists projects. Libraries (actors, voices, images, talking clips) sit in the top-bar menu. `/productions` and `/lab` still exist as legacy pages; their data is kept.

## Where things live

| What | Where |
|---|---|
| This workspace (open this in Cursor) | `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio` — a folder junction |
| Real files (source, `.git`, `node_modules`, `.next`, TTS runtime) | `%LOCALAPPDATA%\AI-Production-Studio\` |
| Older path, also a junction to the same files | `C:\Projects\AI-Production-Studio` |
| Permanent library | `D:\AI-Movie-Studio` |
| Actors, voices, products, brands, projects, approved assets | `D:\AI-Movie-Studio\_library\` |
| History exports and snapshots | `D:\AI-Movie-Studio\03_Workflows\`, `D:\AI-Movie-Studio\_snapshots\` |
| ComfyUI Desktop, model weights, temp renders | `C:\Users\oscar\AppData\Local\Comfy-Desktop\` |

Configurable roots: [docs/05-engineering/PATHS.md](docs/05-engineering/PATHS.md). Defaults are in `src/lib/storage/roots.ts`.

**OneDrive:** the folder you see under Desktop\Projects is a junction to LocalAppData, so the real tree (including `node_modules`) is not inside the OneDrive sync root. Next.js 16 Turbopack cannot resolve `next` if only `node_modules` is junctioned out of the project, which is why the whole repo lives off OneDrive. Do not replace the Desktop or `C:\Projects` junctions with a real copy. If Explorer shows the desktop folder as empty, open `%LOCALAPPDATA%\AI-Production-Studio` instead and tell us — OneDrive sometimes hides junctions.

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
runtimes/      isolated Qwen3-TTS runtime (gitignored)
docs/          engineering handbook (start at INDEX.md)
scripts/       desktop launcher and helpers
```
