# Architecture

Updated: 2026-11-30 · Status: APPROVED (D-001, D-002, D-009, D-012, D-018). Checkpoint 1 Next.js UI is implemented; ComfyUI remains the only generation engine. Decisions referenced by ID live in [DECISIONS.md](DECISIONS.md).

**Summary:** ComfyUI is the only generation engine. People use it through ComfyUI's own interface and App Mode; agents use it through the same workflows via the native HTTP API, the official comfy-mcp server, and a small studio CLI. Files are the database: the CLI writes a metadata sidecar next to every promoted output in `D:\AI-Movie-Studio`. FFmpeg assembles. A human approves at every gate.

## Components

| Component | Role | Status |
|---|---|---|
| ComfyUI Desktop (core 0.46.2) | Generation engine, queue, history, advanced workflow editor | VERIFIED LOCALLY (Grok Bot, 2026-11-30) |
| ComfyUI App Mode (`.app.json`) | Simplified manual screens per recipe | VERIFIED FROM PRIMARY SOURCE; not yet used here |
| Recipes | A validated workflow + manifest (named inputs, fingerprint, model files) | APPROVED (P-002); none built |
| Next.js studio app | Primary production UI (guided projects path, Health, Actor/Voice/Scene modules) on 127.0.0.1 — dev **5000** (`npm run dev`), production preview **3000** (`npm start`) | APPROVED (D-018); Checkpoint 1+ implemented |
| Studio CLI | Run recipe, wait, fetch, write sidecar, promote, assemble | APPROVED (P-001, P-008); not built |
| comfy-mcp | Lets Cursor drive local ComfyUI | VERIFIED FROM PRIMARY SOURCE; not installed |
| Local voice | Qwen3-TTS first; Chatterbox only if needed | APPROVED (P-005); not installed |
| FFmpeg / ffprobe | Assembly and verification | Not on PATH (VERIFIED LOCALLY); Market Month uses `ffmpeg-static` |
| DaVinci Resolve | Optional manual finishing | Not found at default path (VERIFIED LOCALLY); install only if the owner wants manual finishing |

Not in the architecture: databases, auth, web servers, cloud GPUs, RunPod, paid APIs, a second node editor (D-003, D-004).

## Data flow

```
Owner brief ──► Storyboard/script (D:\...\<Project>\02_Scripts)
                      │
   ┌──────────────────┴──────────────────┐
   ▼ manual                              ▼ automated
ComfyUI / App Mode                Cursor ─► comfy-mcp or studio CLI
   │                                     │  (same recipe, patched inputs)
   └──────────────► ComfyUI 127.0.0.1:8188 ◄──┘
                      │ renders to NVMe output folder
                      ▼
            studio CLI: fetch + sidecar JSON + promote copy
                      ▼
      D:\AI-Movie-Studio\<Company>\<Project>\04_... (+ _jobs sidecars)
                      ▼
            FFmpeg assemble ─► owner review gate ─► 06_Final_Movie
```

## Storage strategy (one authoritative home per category)

| Category | Authoritative location |
|---|---|
| Project docs, app source, recipe definitions (API JSON + manifest) | `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio` (`recipes/`; heavy folders junctioned from `%LOCALAPPDATA%\AI-Production-Studio`) |
| ComfyUI install, models, Python env, caches | `C:\Users\oscar\AppData\Local\Comfy-Desktop\...` (NVMe) |
| Every new take (temporary) | ComfyUI output folder on NVMe |
| References, actor/product/voice libraries, projects, recovered history, approved media, finals, sidecars | `D:\AI-Movie-Studio` |
| Studio production guides (prompting, cinematography, project folder rules) | `D:\AI-Movie-Studio\*.md` (referenced, not copied) |

Details and naming: [ASSET_MANAGEMENT.md](../06-production/ASSET_MANAGEMENT.md).

## Hardware use

- One heavy model family in VRAM at a time; ComfyUI already holds ~29.8 GB while idle with models cached (VERIFIED LOCALLY). Recipes run sequentially; batches run overnight.
- ~128 GB RAM (125.4 GB usable, VERIFIED LOCALLY) absorbs ComfyUI offloading of large encoders (e.g. LTX Gemma 4 12B, 14.3 GB).
- Renders never write directly to the USB drive; only promoted copies go to D:.

## Agent integration

| Agent | Can | Cannot |
|---|---|---|
| Cursor (local) | Read workspace and D:, run recipes via comfy-mcp/CLI, write new files, run tests | Approve output, install or download without owner approval |
| Grok Bot (cloud, via approved machine connection) | Read-only audits, research, docs | Generate, install, modify ComfyUI unless explicitly authorised |
| ChatGPT | Review docs pasted to it | Touch the PC |

Integration detail: [research/COMFYUI_INTEGRATION.md](../02-engines/COMFYUI.md).
