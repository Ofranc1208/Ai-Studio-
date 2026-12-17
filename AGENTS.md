# AI Production Studio — agent instructions

Updated: 2026-12-03 · Workspace: `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio`  
**Live coordination (read before code):** [docs/08-checkpoints/ENGINEERING_BOARD.md](docs/08-checkpoints/ENGINEERING_BOARD.md) — active work, **production writer** (D: + GPU), debt status, handovers.  
**Current checkpoint and next action:** [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md)  
**Table of contents:** [docs/INDEX.md](docs/INDEX.md)  
**Code map, schema, recipes, how to change things:** [docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) (read before editing code) · **Owner's how-to:** [docs/USER_GUIDE.md](docs/USER_GUIDE.md)  
**Writing and production reference (hooks, story, cinematography, claims, model choice; inject `WRITER_PACK.md` into the story LLM):** [docs/reference/README.md](docs/reference/README.md)  

One independent, local-first AI Production Studio for Zynava, Biznuvita and Smart Repayouts. Priority one is realistic UGC video ads; priority two is cinematic work (The Last Guardian). ComfyUI is the generation engine. A local Next.js app is the primary production UI (D-018).

## Agent quick navigation

**Mandatory read order (stop when your task is unblocked):**

1. This file — standing rules, ports, safety.
2. [ENGINEERING_BOARD.md](docs/08-checkpoints/ENGINEERING_BOARD.md) **§A–B** — production writer, path claims, open debt.
3. [CURRENT_STATE.md](docs/CURRENT_STATE.md) — checkpoint, verified facts, owner next action.
4. [DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) — **§1a** task→code map, then only the sections your task needs.
5. [DECISIONS.md](docs/01-foundation/DECISIONS.md) — when policy or D-xxx IDs matter.

**Consult only when relevant** (do not read the whole handbook):

| Need | Open |
|---|---|
| Code location, APIs, recipes, tests | [DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) |
| YouTube Shorts, or one of its four departments | [youtube-shorts/README.md](src/lib/platforms/youtube-shorts/README.md) |
| Topic quality, YouTube headline quality, or a topics/headlines model failure | [DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) §1a Creative Studio. Protocols: [05-topic-selection](docs/reference/05-topic-selection.md), [11-youtube-shorts-headlines](docs/reference/11-youtube-shorts-headlines.md) |
| Owner-facing how-to | [USER_GUIDE.md](docs/USER_GUIDE.md) |
| Chapter pick-list | [docs/INDEX.md](docs/INDEX.md) |
| Paths, env names, standards | [05-engineering/](docs/05-engineering/INDEX.md) |
| Gates, pipelines, QC | [06-production/](docs/06-production/INDEX.md) |
| Story / hooks / cinematography for LLM prompts | [reference/](docs/reference/README.md) |
| Architecture or maturity snapshot (read-only) | Board-linked [audits](docs/08-checkpoints/INDEX.md) |
| Point-in-time evidence | [08-checkpoints/](docs/08-checkpoints/) — URLs/ports may be historical. Trust the 2026-12-07 audit and architecture report over older checkpoints. |

Decisions live only in [DECISIONS.md](docs/01-foundation/DECISIONS.md). Do not invent new standing rules elsewhere.

**Two kinds of instructions, kept apart.** *Engineering* instructions (this file, `CLAUDE.md`, `.cursor/rules/`, DEVELOPER_GUIDE) are for coding agents and never reach the Director. *Runtime creative* instructions are read by the app and sent to the Director LLM or pasted into ChatGPT: [DIRECTOR_PROMPT](docs/06-production/DIRECTOR_PROMPT.md) (block format), [WRITER_PACK](docs/reference/WRITER_PACK.md) (universal), [PROFILES](docs/reference/PROFILES.md) (one format profile + subject/brand rules per project). Brand-specific rules go only in a `## BRAND <id>` section or the app's brand profile. What footage proved goes in [MODEL_EVIDENCE](docs/reference/MODEL_EVIDENCE.md). Build new technology only when a real production shows the need.

## Documentation authority (what to trust)

| Priority | Document | Use for |
|---|---|---|
| 1 | This file + `.cursor/rules/studio.mdc` | Standing rules, safety |
| 2 | [ENGINEERING_BOARD.md](docs/08-checkpoints/ENGINEERING_BOARD.md) | Who is editing what; writer port; open debt |
| 3 | [CURRENT_STATE.md](docs/CURRENT_STATE.md) | Checkpoint, verified facts, next owner action |
| 4 | [DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) | Code map, schemas, recipes, limitations |
| 5 | [DECISIONS.md](docs/01-foundation/DECISIONS.md) | Policy IDs |
| 6 | [08-checkpoints/](docs/08-checkpoints/) | Point-in-time evidence. The 2026-12-07 audit and architecture report are the current ones. |

Prefer **verified** claims (tests, checkpoints) over older narrative docs.

## Architecture (the running system)

- One Next.js app on `127.0.0.1`. **Dev:** `npm run dev` → **5000** (`.next-5000`); desktop shortcut uses the same. **`npm start`** (after build) → **3000**. There is no other port: run one dev server; it is the **production writer** (board §A). ComfyUI at `127.0.0.1:8188` runs the recipes in `recipes/`.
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
npm run dev                 # http://127.0.0.1:5000 (.next-5000) — see package.json
npm start                   # http://127.0.0.1:3000 (after build)
npm test
npm run typecheck
npm run lint
npm run preserve-history    # incremental /history export to D: (writes D: — writer only)
```

The desktop shortcut **AI Production Studio** runs `scripts/launch-studio.ps1` (starts the dev server and ComfyUI only if they are down, then opens the app). Recreate shortcuts with `scripts/install-desktop-shortcut.ps1`.

## Coding conventions (short)

Full rules: [DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md), [STANDARDS.md](docs/05-engineering/STANDARDS.md). Thin orchestrators ([AUDIT_CP3B](docs/05-engineering/AUDIT_CP3B.md)): API routes stay thin; logic in `src/lib/*`; `StudioError` + `errorResponse`; Zod at boundaries; tests use `library-fixture` (never production D:). When a workflow both coordinates and implements several distinct jobs, keep the original file as the public entry and put those jobs in a sibling folder of the same name (`research.ts` / `research-files/`, `orchestrator.ts` / `orchestrator-files/`). The entry sequences the work. Each supporting file owns one responsibility. Callers import the entry. A cohesive module stays in one file. There is no line-count rule. Do not add a second barrel or a framework. Do not leave an old copy of that file beside the folder, and do not leave an unfinished extract in the tree. Before handover: board §C checklist.

## Multi-agent safety (Grok, Cursor, Claude Code, Codex)

- **Shared repo** — no branch/worktree requirement. Use [ENGINEERING_BOARD.md](docs/08-checkpoints/ENGINEERING_BOARD.md) §A before overlapping edits. **Claims are temporary**, not ownership.
- **Single writer:** Only one dev server may hold **production library + GPU** permission. Set the writer row (port + agent); clear it when done. The other server stays read-only for generation and D: writes.
- Dev port is **5000**; **3000** (`npm start`) stays. Do not add or use other ports (4000 was retired 2026-12-06); do not remove 3000 without owner approval.
- **Never** revert or overwrite another agent's in-progress work. Do not approve assets for the owner.
- **Handover:** Append board §D (archive when >5 entries). Update debt §B if you close or discover issues.

## When you change the product

Update docs in the same change set (or handover) when you alter **behavior, architecture, API contracts, recipes, approval gates, or dev workflow**. Minimum: [DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) if code map or limits move; [CURRENT_STATE.md](docs/CURRENT_STATE.md) if verified facts or checkpoint change; [ENGINEERING_BOARD.md](docs/08-checkpoints/ENGINEERING_BOARD.md) §B if debt opens/closes; [DECISIONS.md](docs/01-foundation/DECISIONS.md) only when the owner approves a new policy. Prefer **linking** one authoritative section over copying rules into multiple files.

## Cursor and other agents

Use [ENGINEERING_BOARD.md](docs/08-checkpoints/ENGINEERING_BOARD.md) for coordination and [docs/08-checkpoints/](docs/08-checkpoints/) for evidence. Do not treat chat history as a substitute for the handbook.
