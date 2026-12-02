# AGENTS.md — AI Production Studio

Updated: 2026-12-01 · Workspace: `C:\Projects\AI-Production-Studio` · Status: architecture APPROVED (D-009, D-018). **Current checkpoint: Checkpoint 1 app is running locally. Next action: owner reviews the pending Zynava presenter portrait** (details in CURRENT_STATE.md)

Read this file first. It is short on purpose: it tells you what to read next and what you may not do.

## 1. What this project is

One independent, local-first AI Production Studio for Zynava, Biznuvita and Smart Repayouts. Priority one is realistic UGC video ads; priority two is cinematic work (The Last Guardian). ComfyUI on this PC is the generation engine. Details: [docs/VISION.md](docs/VISION.md).

## 2. Mandatory reading order (progressive)

1. This file.
2. [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md) — what exists, what is missing, **current checkpoint and next action**.
3. [docs/DECISIONS.md](docs/DECISIONS.md) — approved decisions. Do not re-litigate them without the owner.
4. Only what your task needs:

| Task | Read |
|---|---|
| Architecture, storage, data flow | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| What to build next, acceptance criteria | [docs/ROADMAP.md](docs/ROADMAP.md) |
| Producing a UGC ad or a cinematic shot | [docs/PRODUCTION_PIPELINES.md](docs/PRODUCTION_PIPELINES.md) |
| Where files go, naming, metadata | [docs/ASSET_MANAGEMENT.md](docs/ASSET_MANAGEMENT.md) |
| Writing or reviewing code | [docs/ENGINEERING_STANDARDS.md](docs/ENGINEERING_STANDARDS.md) |
| Which model, licence, VRAM | [docs/research/MODELS.md](docs/research/MODELS.md) |
| ComfyUI API, App Mode, MCP, CLI | [docs/research/COMFYUI_INTEGRATION.md](docs/research/COMFYUI_INTEGRATION.md) |
| Reusable repos, Great Repos code (Market Month, YTS), RepoBrain MCP use | [docs/research/GITHUB_REPOSITORIES.md](docs/research/GITHUB_REPOSITORIES.md), [docs/research/REUSE_MANIFEST.md](docs/research/REUSE_MANIFEST.md) |
| Talking avatars, voice, lip-sync evidence | [docs/research/UGC_RESEARCH.md](docs/research/UGC_RESEARCH.md) |
| Prompt writing, camera language | `D:\AI-Movie-Studio\VISUAL_PROMPTING.md`, `CINEMATOGRAPHY.md` |
| Experiment discipline, failure recovery | `docs/PRODUCTION_LESSONS.md` once Cursor moves it there (D-014); until then `C:\Users\oscar\OneDrive\Desktop\PRODUCTION_LESSONS.md` |
| Folder rules inside a production project | `D:\AI-Movie-Studio\AGENTS.md` |

## 3. Evidence tags (use exactly these)

| Tag | Meaning |
|---|---|
| VERIFIED LOCALLY | Observed on this PC. Always say by whom and when, e.g. `VERIFIED LOCALLY (Grok Bot read-only audit, 2026-11-30)`. |
| REPORTED BY CURSOR | Cursor reported it; not independently re-checked. |
| VERIFIED FROM PRIMARY SOURCE | Read from the official repo, model card, licence or docs (link required). Says nothing about our machine. |
| PROPOSED | A recommendation not yet approved by the owner. |
| UNVERIFIED | Plausible but not checked. Treat as unknown. |
| APPROVED | Owner-approved; recorded in DECISIONS.md. |
| DEFERRED | Deliberately postponed; condition for revisiting stated. |
| SUPERSEDED | Replaced; points to the replacement. |

External research is never proof that something works on our machine.

## 4. Roles

| Who | Does |
|---|---|
| Owner (Oscar) | Creative direction, architecture approval, install approval, quality judgement, publication approval |
| Cursor | Local inspection, validation, implementation, dependency management, workflow execution, testing, reporting real results |
| SuperGrok / Grok Bot | External research, GitHub discovery, comparisons, documentation, architecture challenges |
| ChatGPT | Architectural oversight, research comparison, gap finding, prioritisation |

## 5. Hard rules

- Ask the owner before: installing packages or custom nodes, downloading models (necessity must be shown first, D-009), changing ComfyUI settings or updating it, or anything that spends money. Respect "Not approved yet" N-001…N-006 in DECISIONS.md.
- Never move, rename, overwrite or delete anything under `D:\AI-Movie-Studio`. Create new files; promote copies only through the approved process (ASSET_MANAGEMENT.md).
- Never modify Market Month, RepoBrain snapshots or Great Repos. Read and adapt patterns only.
- Keep ComfyUI bound to `127.0.0.1`. No cloud services, databases, auth systems or new node editors without a recorded decision.
- No ElevenLabs and no paid voice or generation APIs. Leave `COMFY_API_KEY` unset.
- Check the licence column in MODELS.md before using a model for business output. Qwen-Image 2.1 is research-only; MiniMax H3 has no public/commercial use until its authorization is filed (D-010).
- No secrets, tokens or private reference images in this folder.
- Never mark a clip approved; only the owner approves.

## 6. Validation expectations

Report what you ran, on what, and the actual result (file path, dimensions, duration, seed, timing). Update CURRENT_STATE.md when a fact changes and DECISIONS.md when the owner approves something. One fact lives in one file; link to it elsewhere.
