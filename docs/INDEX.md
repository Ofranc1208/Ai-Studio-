# Documentation catalog (every handbook file in one place)

Updated: 2026-12-05. One flat list so an agent or LLM can pick the right file in one read instead of opening chapter indexes.

**Read order:** [AGENTS.md](../AGENTS.md) (rules) → [08-checkpoints/ENGINEERING_BOARD.md](08-checkpoints/ENGINEERING_BOARD.md) (who is working on what) → [CURRENT_STATE.md](CURRENT_STATE.md) (where we are) → [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) (code) → only the file below that your task needs.

**Status column:** **live** = current truth, keep updated · reference = how things work, trust unless a live file disagrees · research = findings and comparisons · history = point-in-time evidence; ports, paths and plans in it may be out of date. Decisions live only in [01-foundation/DECISIONS.md](01-foundation/DECISIONS.md).

**Root files:** [AGENTS.md](../AGENTS.md) (live: standing rules, safety, ports) · [README.md](../README.md) (reference: setup) · [CLAUDE_CODE_HANDOFF.md](../CLAUDE_CODE_HANDOFF.md) (history: one-time handoff note from 2026-12-04; superseded by the board and CURRENT_STATE).

**Not listed:** `docs/archive/` (original Checkpoint 1 docs, history only; start at [archive/2026-12-01-checkpoint-1/ARCHIVE.md](archive/2026-12-01-checkpoint-1/ARCHIVE.md)) and `remotion/**` (293 vendored Remotion library docs, not part of this handbook).

**Rule for new docs:** add new findings to an existing file where one fits; if a new file is truly needed, add its row here in the same change.

### (top)

| File | What it is | Status |
|---|---|---|
| [CURRENT_STATE.md](CURRENT_STATE.md) | **Current state**. Workspace (2026-12-02, t74u): open C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio (a junction). The real files… | **live** |
| [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md) | **Developer guide (for Cursor and other LLM agents)**. One Next.js 16 app (App Router, TypeScript strict, Tailwind 3, Zod, vitest) on 127.0.0.1. Dev: npm run dev → port 5000… | **live** |
| [USER_GUIDE.md](USER_GUIDE.md) | **Using the Studio (for Oscar)**. Open AI Production Studio (desktop shortcut). It opens http://127.0.0.1:5000 (the dev server from npm run dev). If you use an… | **live** |

### 01-foundation

| File | What it is | Status |
|---|---|---|
| [01-foundation/ARCHITECTURE.md](01-foundation/ARCHITECTURE.md) | **Architecture**. Summary: ComfyUI is the only generation engine. People use it through ComfyUI's own interface and App Mode; agents use it… | reference |
| [01-foundation/DECISIONS.md](01-foundation/DECISIONS.md) | **Decisions**. Summary: The owner has approved an independent, local-first studio on ComfyUI at… | **live** |
| [01-foundation/INDEX.md](01-foundation/INDEX.md) | **01 — Foundation**. - Vision | reference |
| [01-foundation/ROADMAP.md](01-foundation/ROADMAP.md) | **Roadmap**. Summary: Stop planning, start producing. Finish relocation and cleanup, let Cursor validate the docs, prove one existing… | reference |
| [01-foundation/VISION.md](01-foundation/VISION.md) | **Vision**. Summary: One private, local studio that lets the owner act as creative director while agents and the RTX 5090 do the… | reference |

### 02-engines

| File | What it is | Status |
|---|---|---|
| [02-engines/A2V_ARCHITECTURE.md](02-engines/A2V_ARCHITECTURE.md) | **LTX-2.5 audio-to-video architecture**. Upstream (VERIFIED FROM PRIMARY SOURCE): Lightricks ComfyUI-LTXVideo master,… | reference |
| [02-engines/COMFYUI.md](02-engines/COMFYUI.md) | **ComfyUI Integration**. Summary: One workflow, three ways in: the graph editor (advanced), App Mode (simple manual screen), and the local HTTP API… | reference |
| [02-engines/HISTORY.md](02-engines/HISTORY.md) | **ComfyUI history preservation**. ComfyUI /history is in-memory and clears on restart. The studio writes incremental, non-destructive per-job files to D: so… | reference |
| [02-engines/INDEX.md](02-engines/INDEX.md) | **02 — Engines**. - ComfyUI | reference |
| [02-engines/MODELS.md](02-engines/MODELS.md) | **Models**. Summary: Business-usable installed families are Z-Image-Turbo, LTX-2.5, and MiniMax H3 for Smarter Payouts under the filed… | reference |

### 03-studios

| File | What it is | Status |
|---|---|---|
| [03-studios/INDEX.md](03-studios/INDEX.md) | **03 — Studios**. Do not hardcode a specific actor, brand, or model into core architecture. | reference |
| [03-studios/VOICE_IDENTITY.md](03-studios/VOICE_IDENTITY.md) | **Voice identity**. - Engine interface: src/lib/voices/engine.ts (registry, assertSpeaker). Qwen3-TTS implementation:… | reference |
| [03-studios/actor-studio.md](03-studios/actor-studio.md) | **Actor Studio**. - Create a reusable actor (id, display name, appearance, personality). | reference |
| [03-studios/planned.md](03-studios/planned.md) | **Planned modules**. The Dashboard lists these as planned. They are not implemented: | reference |
| [03-studios/ugc-studio.md](03-studios/ugc-studio.md) | **UGC Studio**. - Generate from UGC Studio (dev; npm start uses :3000) or run controlled experiments in the Production Lab (legacy). | reference |
| [03-studios/voice-studio.md](03-studios/voice-studio.md) | **Voice Studio**. - Official model: Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice (Apache-2.0). Smallest CustomVoice variant that supports nine timbres… | reference |

### 04-intelligence

| File | What it is | Status |
|---|---|---|
| [04-intelligence/AGENTS_AND_APIS.md](04-intelligence/AGENTS_AND_APIS.md) | **Agents and optional APIs**. - Optional OpenAI-powered help is disabled by default. It turns on only when STUDIO_OPENAI_ENABLED=true and a server-side key… | reference |
| [04-intelligence/INDEX.md](04-intelligence/INDEX.md) | **04 — Intelligence**. - Agents and optional APIs | reference |

### 05-engineering

| File | What it is | Status |
|---|---|---|
| [05-engineering/AUDIT_CP3B.md](05-engineering/AUDIT_CP3B.md) | **Architecture audit — Checkpoint 3b**. Scope: whole app (src/, recipes/, scripts/, runtimes/qwen3-tts/generate.py), 4,604 lines before → 5,597 after (incl. +~450… | reference |
| [05-engineering/INDEX.md](05-engineering/INDEX.md) | **05 — Engineering**. - Standards | reference |
| [05-engineering/PATHS.md](05-engineering/PATHS.md) | **Paths and storage**. Keep this simple: one configurable root per drive. | reference |
| [05-engineering/QUALITY_VALIDATION.md](05-engineering/QUALITY_VALIDATION.md) | **Quality validation**. Statuses (src/lib/quality/schema.ts): generation_completed → technical_validation_passed/failed → production_review_pending →… | reference |
| [05-engineering/STANDARDS.md](05-engineering/STANDARDS.md) | **Engineering Standards**. Summary: Small, boring, local. One CLI, plain files, typed code, fail-closed workflow patching, tests for everything that… | reference |
| [05-engineering/TESTING.md](05-engineering/TESTING.md) | **Testing**. npm test | reference |

### 06-production

| File | What it is | Status |
|---|---|---|
| [06-production/APPROVAL_GATES.md](06-production/APPROVAL_GATES.md) | **Approval gates (hybrid, scene-by-scene production)**. Rule: every stage consumes only approved inputs. Each approval pins the content hashes of what was judged; if any pinned input… | reference |
| [06-production/APPROVAL_UI.md](06-production/APPROVAL_UI.md) | **Approval UI (how to review)**. Every decision asks for a Reviewer name (remembered in this browser) and records it with the time and notes. | reference |
| [06-production/ASSET_MANAGEMENT.md](06-production/ASSET_MANAGEMENT.md) | **Asset Management**. Summary: Renders land on the NVMe; keepers are copied to D:\AI-Movie-Studio with a JSON sidecar; reusable actors, products and… | reference |
| [06-production/CONTINUITY_BIBLE.md](06-production/CONTINUITY_BIBLE.md) | **Continuity bible (cast, wardrobe, props, sets, shot locks)**. Like a film production, every shot is locked to approved references before it is made. | reference |
| [06-production/DIRECTOR_PROMPT.md](06-production/DIRECTOR_PROMPT.md) | **Director prompt (Studio paste blocks)**. Sources: condensed from Oscar's Master Prompt Template short video.txt (research, evidence, hook, story, visual and red-team… | reference |
| [06-production/INDEX.md](06-production/INDEX.md) | **06 — Production**. - Pipelines | reference |
| [06-production/LIP_SYNC.md](06-production/LIP_SYNC.md) | **Lip sync**. What decides lip sync here is the generation topology, not muxing. In every clip measured (including the rejected one) the… | reference |
| [06-production/LTX_BENCHMARK.md](06-production/LTX_BENCHMARK.md) | **LTX benchmark B1 (versioned recipe benchmark)**. Use: POST /api/ugc with benchmarkId: "b1-cp3b-official-two-stage" applies seed 42 and the empty negative unless overridden,… | reference |
| [06-production/PIPELINES.md](06-production/PIPELINES.md) | **Production Pipelines**. Summary: Build every ad in layers: approved stills → approved voice → talking clips cut at natural pauses → B-roll and product… | reference |
| [06-production/PROMOTION_POLICY.md](06-production/PROMOTION_POLICY.md) | **Experimental → production promotion**. Experiments stay non-approvable through the normal review (unchanged). An experimental clip or scene reaches production only… | reference |
| [06-production/QC_PROCEDURE.md](06-production/QC_PROCEDURE.md) | **QC procedure (identity and lip sync)**. The approved master portrait is the only identity reference. Never compare against, or condition on, another generated… | reference |
| [06-production/STORYBOARD_PIPELINE_PLAN.md](06-production/STORYBOARD_PIPELINE_PLAN.md) | **Storyboard pipeline plan (55-second Zynava short)**. The files Oscar named sit on his OneDrive Desktop, next to Project SetUp: | reference |
| [06-production/STORYBOARD_REDO_VITAMIN_D.md](06-production/STORYBOARD_REDO_VITAMIN_D.md) | **Vitamin D storyboard: critique and redo plan**. The actress, voice and lip sync were good. The story and the pictures let them down. | reference |

### 07-research

| File | What it is | Status |
|---|---|---|
| [07-research/DEFERRED.md](07-research/DEFERRED.md) | **Deferred options**. These are recorded so agents do not rediscover and adopt them mid-build. | research |
| [07-research/HANNAH_LAB_EXPERIMENTS_2026-12-03.md](07-research/HANNAH_LAB_EXPERIMENTS_2026-12-03.md) | **0. Snapshot (before any change)**. ﻿# Hannah lab experiments, 2026-12-03 (INTERIM, GPU work paused for CU-42) | research |
| [07-research/INDEX.md](07-research/INDEX.md) | **07 — Research**. - Repositories and Market Month | research |
| [07-research/LTX_A2V_SOURCES.md](07-research/LTX_A2V_SOURCES.md) | **LTX-2.x audio-to-video sources (Checkpoint 3, updated 3b)**. > CP3b update. The active recipe is now the full official two-stage graph, recipes/ltx-2.5-a2v-two-stage/ (D-023). The… | research |
| [07-research/PLOTPARTY_GAP_ANALYSIS_2026-12-04.md](07-research/PLOTPARTY_GAP_ANALYSIS_2026-12-04.md) | **Plot Party vs. our studio: gap analysis (2026-12-04)**. Plot Party (plotparty.ai), built by Third Space AI Inc.; CEO Sophia Xing. A browser-based "AI microdrama studio" sold as… | research |
| [07-research/REPOSITORIES.md](07-research/REPOSITORIES.md) | **GitHub Repositories**. Summary: Use the official Comfy-Org stack (ComfyUI, its frontend's App Mode, workflow_templates, comfy-mcp). Add only… | research |
| [07-research/REUSE_MANIFEST.md](07-research/REUSE_MANIFEST.md) | **Reuse Manifest**. Summary: The studio client, fingerprint, and fail-closed patching are adapted from Market Month's comfy-h3 engine. YTS Prompt… | research |
| [07-research/STORY_QUALITY_DIAGNOSIS_2026-12-05.md](07-research/STORY_QUALITY_DIAGNOSIS_2026-12-05.md) | **Why our shorts still feel unnatural: diagnosis (2026-12-05)**. Where it does not work: the man's face shifts slightly between the office and the street; the lens flares are overused and… | research |
| [07-research/UGC_RESEARCH.md](07-research/UGC_RESEARCH.md) | **UGC Research**. Summary: For a US business, the only licensed paths are local TTS plus an audio-driven video model (Approach B), with LTX-2.5… | research |
| [07-research/UPSCALE_AND_CUTOUT_RESEARCH.md](07-research/UPSCALE_AND_CUTOUT_RESEARCH.md) | **1. Recommendation (short)**. ﻿# Upscale and cutout research (Kandinsky ImageSR 2.0 and related tools) | research |

### 08-checkpoints

| File | What it is | Status |
|---|---|---|
| [08-checkpoints/ARCHITECTURE_REPORT_2026-12-07.md](08-checkpoints/ARCHITECTURE_REPORT_2026-12-07.md) | **Architecture report: Phases 2 to 7**. What was built, what was verified, what is untested; next steps for the first real video | live |
| [benchmark/README.md](benchmark/README.md) | **Benchmark**: The Wrong Car and Before the Doors Open; arms A0, A1 and B; frozen dry runs; protocol | live |
| [knowledge/README.md](knowledge/README.md) | **Knowledge cards** for the planning layers | live |
| [08-checkpoints/ARCHITECTURE_AUDIT_2026-12-03.md](08-checkpoints/ARCHITECTURE_AUDIT_2026-12-03.md) | **AI Production Studio — Independent Architecture Audit**. Date: 2026-12-03 (America/New_York) | history |
| [08-checkpoints/CHECKPOINT-1.md](08-checkpoints/CHECKPOINT-1.md) | **Checkpoint 1 report**. Date: 2026-12-01. Evidence: VERIFIED LOCALLY unless noted. | history |
| [08-checkpoints/CHECKPOINT_E2E_PIPELINE.md](08-checkpoints/CHECKPOINT_E2E_PIPELINE.md) | **Checkpoint: first in-app production path (2026-12-02)**. Owner authorization t59u. All commands ran on the Windows PC (host Oscar2) through the running app (http://127.0.0.1:3000). | history |
| [08-checkpoints/CHECKPOINT_UI_VERIFICATION.md](08-checkpoints/CHECKPOINT_UI_VERIFICATION.md) | **Checkpoint t53u: gates verified, audit, approval UI (2026-12-02)**. Verified on the Windows PC between 9:35 and 9:38 AM America/New_York against the running dev server http://127.0.0.1:3000. No… | history |
| [08-checkpoints/CP3B_EXPERIMENTS.md](08-checkpoints/CP3B_EXPERIMENTS.md) | **Checkpoint 3b — experiments, failures and lessons**. Times America/New_York, 2026-12-01/02. All runs sequential on the RTX 5090, fixed portrait master_portrait_pending.png (sha… | history |
| [08-checkpoints/CURSOR_HANDOVER.md](08-checkpoints/CURSOR_HANDOVER.md) | **Cursor handover — Checkpoint 3b**. > Status: Historical snapshot (2026-12-02). For current checkpoint, writer rules, ports, and debt use CURRENT_STATE.md and… | history |
| [08-checkpoints/D3_FACE_DRIFT.md](08-checkpoints/D3_FACE_DRIFT.md) | **D3 promo face drift: root cause (2026-12-02)**. Corrected workflow: approved master → scene stills (no blend, face unchanged) compared at full resolution → owner approval →… | history |
| [08-checkpoints/DEV_PORTS_AND_STABILITY_REPORT_2026-12-03.md](08-checkpoints/DEV_PORTS_AND_STABILITY_REPORT_2026-12-03.md) | **Dev ports (3000 / 4000) — diagnosis and fix report**. Date: 2026-12-03 (America/New_York) | history |
| [08-checkpoints/ENGINEERING_BOARD.md](08-checkpoints/ENGINEERING_BOARD.md) | **Engineering board (live)**. Snapshots (read-only): ARCHITECTURE_AUDIT_2026-12-03.md · PRODUCT_MATURITY_AUDIT.md | **live** |
| [08-checkpoints/INDEX.md](08-checkpoints/INDEX.md) | **08 — Checkpoints**. Live coordination (not a snapshot): ENGINEERING_BOARD.md | history |
| [08-checkpoints/PRODUCT_MATURITY_AUDIT.md](08-checkpoints/PRODUCT_MATURITY_AUDIT.md) | **AI Production Studio — Product Maturity, Functional Readiness and Production Quality Audit (Supplementary)**. Date: 2026-12-03 (America/New_York) | history |

### 09-runbooks

| File | What it is | Status |
|---|---|---|
| [09-runbooks/INDEX.md](09-runbooks/INDEX.md) | **09 — Runbooks**. - Startup | reference |
| [09-runbooks/RECOVERY.md](09-runbooks/RECOVERY.md) | **Recovery**. /history is in-memory. After a restart, recover jobs from D:\AI-Movie-Studio\03_Workflows\history_live\jobs\. If a job… | reference |
| [09-runbooks/STARTUP.md](09-runbooks/STARTUP.md) | **Startup**. 1. Do not start or restart ComfyUI unless the owner asked. If it is already running, leave it running. | reference |
| [09-runbooks/TROUBLESHOOTING.md](09-runbooks/TROUBLESHOOTING.md) | **Troubleshooting**.  | reference |

### 10-recalibration

| File | What it is | Status |
|---|---|---|
| [10-recalibration/APP_AUDIT.md](10-recalibration/APP_AUDIT.md) | **App audit: verified baseline, complexity, and what lives outside the app**. All facts were gathered read-only on 2026-12-02 between 11:05 AM and 11:40 AM ET. The box mirror /workspace/aps-gates/repo was… | history |
| [10-recalibration/CONSISTENCY_AND_QC.md](10-recalibration/CONSISTENCY_AND_QC.md) | **Character consistency, visual continuity and QC**. The current scene-still method (rebuild\SCENE_IMAGE_PLAN.md, run_scene_v2.py): | history |
| [10-recalibration/INDEX.md](10-recalibration/INDEX.md) | **10 — Recalibration (strategic pause, 2026-12-02)**. Not implementation truth — strategy, research, and deferred plans from the 2026-12-02 pause. Running system facts:… | history |
| [10-recalibration/MARKETMONTH_DECISION.md](10-recalibration/MARKETMONTH_DECISION.md) | **MarketMonth vs AI Production Studio: decision memo**. Date: 2026-12-02 (America/New_York). Scope: read-only review of both repos on Oscar's PC, the live MarketMonth content page… | history |
| [10-recalibration/METHODOLOGY.md](10-recalibration/METHODOLOGY.md) | **Production methodology**. Correction to my previous plan (STORYBOARD_PIPELINE_PLAN.md, t55u): I proposed turning scene.json into a shot (schema v2).… | history |
| [10-recalibration/PLOTPARTY.md](10-recalibration/PLOTPARTY.md) | **PlotParty (plotparty.ai): what it shows, what we should take**. Sources, all read 2026-12-02: | history |
| [10-recalibration/RECALIBRATION_REPORT.md](10-recalibration/RECALIBRATION_REPORT.md) | **Recalibration report: strategic pause (t56u)**. Date: 2026-12-02, 11:45 AM ET · Author: Grok Bot (research and red-team role) · Status: for owner review; nothing implemented | history |
| [10-recalibration/REPOSITORIES.md](10-recalibration/REPOSITORIES.md) | **RepoBrain and Great Repos: what is reusable (checked against the source)**. Read-only. Nothing in RepoBrain, Great Repos or the snapshots was modified. One side effect is by RepoBrain's design: its… | history |
| [10-recalibration/ROADMAP.md](10-recalibration/ROADMAP.md) | **Roadmap (RECOMMENDATION): smallest end-to-end storyboard-driven short first**. Principles: | history |
| [10-recalibration/TOPVIEW.md](10-recalibration/TOPVIEW.md) | **Topview Film Studio: techniques, and whether our installed models can reproduce them**. Sources (read 2026-12-02): | history |
| [10-recalibration/TOPVIEW_3D_BUILDER.md](10-recalibration/TOPVIEW_3D_BUILDER.md) | **topview-3d-builder: source inspection**. Inspected copies: | history |

### licences

| File | What it is | Status |
|---|---|---|
| [licences/MINIMAX_H3_AUTHORIZATION.md](licences/MINIMAX_H3_AUTHORIZATION.md) | **MiniMax H3 authorization**. Filed: 2026-12-02, America/New_York | reference |
| [licences/QWEN_IMAGE_2.1_SCOPE.md](licences/QWEN_IMAGE_2.1_SCOPE.md) | **Qwen-Image 2.1 licence scope**. Filed: 2026-12-02, America/New_York | reference |

### reference

| File | What it is | Status |
|---|---|---|
| [reference/01-hooks.md](reference/01-hooks.md) | **01 Hooks**. A Short is chosen or skipped in the first moments of the feed. YouTube measures this as "Stayed to watch": the share of feed… | reference |
| [reference/02-story-structure.md](reference/02-story-structure.md) | **02 Story structure**. A Short is a tiny story with a question, complications and an answer. The viewer should be able to retell the core insight in… | reference |
| [reference/03-retention-pacing.md](reference/03-retention-pacing.md) | **03 Retention and pacing**. - Stayed to watch: share of feed appearances where viewers stayed past the initial seconds. Engaged views: stays, loops… | reference |
| [reference/04-hooked-model.md](reference/04-hooked-model.md) | **04 The Hook model applied to Shorts**. Source: Nir Eyal, Hooked: How to Build Habit-Forming Products (Portfolio/Penguin, 2014), with Ryan Hoover. Paraphrased here;… | reference |
| [reference/05-topic-selection.md](reference/05-topic-selection.md) | **05 Topic selection**. Do not make the broad category the topic. Narrow it to one question that one audience asks, can be shown visually, can be… | reference |
| [reference/06-cinematography.md](reference/06-cinematography.md) | **06 Cinematography for vertical Shorts**. Oscar already has two longer studio guides on D: that this file condenses and does not replace:… | reference |
| [reference/07-brand-and-claims.md](reference/07-brand-and-claims.md) | **07 Brand and claims**. Brand voice (Zynava, default): one intelligent friend, calm, curious, plain words, no hype. Educational first, price last. | reference |
| [reference/08-checklists.md](reference/08-checklists.md) | **08 Checklists, scoring and red team**. Run in order: claims check, hook check, story check, edit check, visual check, then score. If the score is below 90 or any… | reference |
| [reference/08-realistic-short-look.md](reference/08-realistic-short-look.md) | **08. Realistic short look (film, not stock photo)**. Why this exists: our v1–v3 shorts looked like stock photos because every image prompt ended "premium photorealistic...… | reference |
| [reference/10-directing-craft.md](reference/10-directing-craft.md) | **10 Directing craft**. Scene cards, playable verbs for AI actors, shot choice, contrast/affinity, cutting order, multi-shot reference-video prompts (from the film books and shot-director/FXI/LTX repos). For us, not injected whole. | reference |
| [reference/09-cinematic-backgrounds.md](reference/09-cinematic-backgrounds.md) | **Why the first plates (v1) looked bland**. ﻿# 09 Cinematic backgrounds (scene plates) | reference |
| [reference/BACKGROUND_REFERENCES.md](reference/BACKGROUND_REFERENCES.md) | **Background and set-creation references**. > For the LLM writer: read 09-cinematic-backgrounds first (the practical rules). This file is the source list; sections A to C… | reference |
| [reference/MODEL_CHOICE.md](reference/MODEL_CHOICE.md) | **Model choice for the writing jobs**. Researched 2026-12-02 from vendor pricing and model pages and the public EQ-Bench Creative Writing leaderboard (links in… | reference |
| [reference/README.md](reference/README.md) | **Writing and production reference library**. Purpose: one small, organized set of rules for writing short, engaging vertical videos (YouTube Shorts first, Reels/TikTok… | reference |
| [reference/REPOS.md](reference/REPOS.md) | **GitHub repositories worth adding to "Great Repos"**. Target folder: C:\Users\oscar\OneDrive\Desktop\Great Repos. Nothing here has been cloned. Each repository was confirmed to… | reference |
| [reference/WRITER_PACK.md](reference/WRITER_PACK.md) | **WRITER PACK** (runtime, injected into every Director prompt). Version 2026-12-06: universal, brand-neutral hard rules, terms (scene/shot/source clip/cut), short-form standard, directing, prompts, claims, score. | live |
| [reference/PROFILES.md](reference/PROFILES.md) | **Production profiles** (runtime). One profile per project (educational, ugc-ad, business-commercial, cinematic-short, product-demo, story-ad) with MAX CUT; health-and-claims rules; per-brand extras. | live |
| [reference/MODEL_EVIDENCE.md](reference/MODEL_EVIDENCE.md) | **Model evidence**. What our own graded footage proved: one entry per take, lessons table, next correction. | live |
| [reference/sources.md](reference/sources.md) | **Sources**. Checked 2026-12-02. "Fetched" means the page loaded when checked; "from search" means the link came from a search result and… | reference |
