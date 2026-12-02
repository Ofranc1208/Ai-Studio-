# AI Production Studio

Updated: 2026-11-30

A local-first studio that turns a creative brief into finished UGC ads and cinematic shorts on one RTX 5090, with ComfyUI as the engine and AI agents doing the technical production. Owner: Oscar Francis. Businesses served: Zynava, Biznuvita, Smart Repayouts.

**Status:** Checkpoint 1 application is implemented. Run `npm run dev` and open `http://127.0.0.1:3000`. Architecture: D-018 (Next.js UI, ComfyUI engine). Current checkpoint and next action: [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md).

## Two locations, one system

| Location | Holds |
|---|---|
| This folder (`C:\Projects\AI-Production-Studio`; moved out of OneDrive, D-012) | Engineering workspace: docs, and later the studio CLI and recipe definitions |
| ComfyUI Desktop (`C:\Users\oscar\AppData\Local\Comfy-Desktop\...`) | Engine, model weights, runtime, temporary outputs |
| `D:\AI-Movie-Studio` (8 TB USB) | Permanent asset library: references, actors, products, voices, projects, recovered workflows, approved media, finals |

Full detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/ASSET_MANAGEMENT.md](docs/ASSET_MANAGEMENT.md).

## Terms (used the same way in every doc)

| Term | Meaning |
|---|---|
| Recipe | A validated ComfyUI workflow (API JSON) + manifest naming the inputs automation may change |
| Take | One generated output file |
| Sidecar | JSON file next to a take recording how to reproduce it |
| Promote | Copy a take from the NVMe output folder to `D:\AI-Movie-Studio` with its sidecar |
| Gate | A point where the owner approves before the next layer starts |
| Library | Reusable actors, products, voices, brands on D: |

## Map

```
AGENTS.md                      entry point for every LLM agent
README.md                      this file
docs/
  VISION.md                    what and why, success criteria
  ARCHITECTURE.md              how the pieces connect
  CURRENT_STATE.md             what exists, what is missing, checkpoint, next action
  ROADMAP.md                   P0–P9 checkpoints with acceptance criteria
  DECISIONS.md                 approved and superseded decisions (single source)
  PRODUCTION_PIPELINES.md      UGC and cinematic workflows, gates, recovery
  ASSET_MANAGEMENT.md          folders, naming, metadata, backup
  ENGINEERING_STANDARDS.md     code, testing, security, reproducibility
  research/
    MODELS.md                  installed and candidate models, licences, VRAM
    GITHUB_REPOSITORIES.md     repos and Market Month patterns, reuse verdicts
    UGC_RESEARCH.md            talking avatars, voice, lip-sync, product fidelity
    COMFYUI_INTEGRATION.md     API, App Mode, recipes, MCP, CLI
    REUSE_MANIFEST.md          file-level reuse for this implementation
src/                           Next.js App Router application (127.0.0.1 only)
recipes/                       validated ComfyUI API workflows + manifests
```

## Run locally

```bash
npm install
npm run dev      # http://127.0.0.1:3000
npm test
npm run typecheck
npm run lint
```
