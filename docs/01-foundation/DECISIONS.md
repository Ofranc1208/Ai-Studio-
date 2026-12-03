# Decisions

Updated: 2026-12-02 (D-029 MiniMax H3 authorization filed; Qwen-Image 2.1 personal/non-commercial clearance) · Single source of truth for decisions. Other docs cite these IDs instead of restating them.

**Summary:** The owner has approved an independent, local-first studio on ComfyUI at `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio` (moved from `C:\Projects\AI-Production-Studio` on 2026-12-02, t74u; see D-012), a local Next.js production UI with ComfyUI as the engine (D-018, P-001…P-009 as revised), UGC first with Zynava and an original synthetic presenter, Qwen3-TTS as the first voice engine, and LTX-2.5 audio-to-video before any InfiniteTalk download. MiniMax H3 is cleared under the Community Licence plus MiniMax's written authorization to Smarter Payouts (D-029, superseding D-010). Qwen-Image 2.1 is cleared for personal, local, non-commercial use only (F-002 still bars business output). Market Month as production host is SUPERSEDED. Items in "Not approved yet" need a new owner decision.

Format: ID · Status · Decision · Reason · Source/date.

## Approved

| ID | Status | Decision | Reason | Source |
|---|---|---|---|---|
| D-001 | APPROVED | AI Production Studio is an independent project (workspace location: D-012); `D:\AI-Movie-Studio` is the permanent asset library | One system for all businesses; separates code from 8 TB of media | Owner brief 2026-11-30 |
| D-002 | APPROVED | ComfyUI (local, 127.0.0.1) is the generation engine and advanced editor | Already installed and proven (93 jobs) | Owner brief 2026-11-30 |
| D-003 | APPROVED | Do not add another node editor, model manager, database, auth system or cloud platform without a demonstrated need recorded here | Avoid parallel infrastructure | Owner brief 2026-11-30 |
| D-004 | APPROVED | No ElevenLabs, no paid voice APIs, no recurring generation charges; ComfyUI API (partner) nodes not used | Cost and privacy | Owner brief 2026-11-30 |
| D-005 | APPROVED (sequence refined by D-017) | Priorities P0–P9; UGC first, cinematic second | Business value | Owner brief 2026-11-30 |
| D-006 | APPROVED | Roles: owner = direction and approvals; Cursor = local validation/implementation; SuperGrok/Grok Bot = research/docs/challenge; ChatGPT = oversight | Clear accountability | Owner brief 2026-11-30 |
| D-007 | APPROVED | Every claim carries an evidence tag (AGENTS.md §3); external research ≠ local proof | Prevent invented findings | Owner brief 2026-11-30 |
| D-008 | APPROVED | Never move/delete existing D: assets; never modify ComfyUI, Market Month or RepoBrain without explicit approval | Protect working assets | Owner brief 2026-11-30 |
| D-009 | APPROVED | Architecture proposals P-001…P-009 below are approved. Keep it simple and modular. **Any additional model download requires validated necessity first** | Move from research to engineering | Oscar t3u, 2026-11-30 |
| D-010 | SUPERSEDED by D-029 | MiniMax H3 is retained, subject to the licensing authorization Oscar has indicated covers it. Until that authorization is filed in this repo (source, scope, territory, date), **no public or commercial use**. The licence-text finding stands: the published Community Licence lists the USA as an Excluded Territory and covers Outputs ([research/MODELS.md](../02-engines/MODELS.md)). **Update (D-029, 2026-12-02):** the authorization is now filed; see D-029 for current clearance and conditions. | Keep a capable model without assuming rights | Oscar t3u, 2026-11-30; superseded Oscar t102u/t103u, 2026-12-02 |
| D-011 | APPROVED | Disable ComfyUI auto-update temporarily; after workflows are validated, update only deliberately, followed by smoke tests. Cursor performs the change | Reproducibility | Oscar t3u, 2026-11-30 |
| D-012 | APPROVED, location updated 2026-12-02 | Originally: engineering workspace is `C:\Projects\AI-Production-Studio` (outside OneDrive), and the former desktop docs folder is a stale copy to remove after review. **Update (Oscar t73u/t74u, 2026-12-02):** the stale desktop docs folder is deleted (it was superseded by this repo). The running workspace is now `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio` so Oscar can open it from the desktop. `node_modules`, `.next` and the TTS runtime stay off OneDrive under `%LOCALAPPDATA%\AI-Production-Studio\` and are junctioned in — the original D-012 reason (do not sync dependencies) still holds for those folders. | Easier to find and open in Cursor, without OneDrive syncing 8 GB+ of `node_modules` / runtime | Oscar t3u, 2026-11-30; t73u/t74u, 2026-12-02 |
| D-013 | APPROVED (conditional) | Remove the duplicate 14.32 GB Gemma 4 LTX encoder in `models\vae\` only after Cursor verifies: (1) identical SHA-256 to the `models\text_encoders\` copy; (2) separate physical files, not hard links; (3) no recovered or active workflow references the `vae` copy; (4) the retained encoder loads in an LTX run. Quarantine it on D: first; delete permanently after the test passes. Recovers storage only, no speed gain | Storage hygiene without risk | Oscar t3u, 2026-11-30 |
| D-014 | APPROVED (plan) | `PRODUCTION_LESSONS.md` gets one authoritative copy at `C:\Projects\AI-Production-Studio\docs\PRODUCTION_LESSONS.md`. Cursor moves it; the old Desktop copy is then replaced by a pointer or removed | One source of truth | Oscar t3u, 2026-11-30 |
| D-015 | APPROVED | First brand: **Zynava**, a product-oriented UGC test (specific product: to be chosen with the owner) | Business priority | Oscar t3u, 2026-11-30 |
| D-016 | APPROVED | First actor: an **original photorealistic synthetic presenter** (no real person's likeness) with a reusable identity and a reusable voice | Consistency and rights | Oscar t3u, 2026-11-30 |
| D-017 | APPROVED | Delivery sequence as in [ROADMAP.md](ROADMAP.md): docs → relocation and cleanup → Cursor doc validation → one existing-generation smoke test (single Z-Image job) → local voice (Qwen3-TTS first; Chatterbox only if needed) → photorealistic actor → first UGC talking clip (LTX-2.5 audio-to-video before any InfiniteTalk download) → full 15–20 s vertical Zynava ad → recipes and App Mode. The Last Guardian reproduction is DEFERRED | Reach a real UGC result fast | Oscar t3u, 2026-11-30 |
| D-018 | APPROVED | A lightweight **Next.js application is the primary production interface**. ComfyUI remains the generation engine and advanced workflow editor. The previous "no standalone web app" rule is withdrawn. Keep the app local (127.0.0.1), TypeScript strict, Tailwind, Zod, local JSON storage, no Firebase/cloud DB/auth/Docker/paid APIs in this phase | Owner wants a professional studio UI without replacing ComfyUI | Oscar t5u, 2026-12-01 |

## Superseded

| ID | Status | Was | Replaced by |
|---|---|---|---|
| S-001 | SUPERSEDED | Earlier idea: build the production engine inside Market Month (its `comfy-h3` engine + RunPod) | D-001. Consistent with the Grok Bot research report (2026-11-30), which rejected extending Market Month. Market Month keeps only optional future integration (P9) and is a source of reusable code patterns ([research/GITHUB_REPOSITORIES.md](../07-research/REPOSITORIES.md) §Market Month) |
| S-002 | SUPERSEDED | Market Month's `RUNPOD_COMFY_URL` + `pod-control.ts` cloud GPU path | Local ComfyUI on the RTX 5090 (D-002) |
| S-003 | SUPERSEDED | The "no standalone web app" clause of P-001, and N-003 (no custom interface beyond ComfyUI/App Mode) | D-018. App Mode and a future CLI remain useful; they are no longer the only UI |

## Architecture proposals (APPROVED via D-009)

| ID | Decision | Reason |
|---|---|---|
| P-001 | **Revised by D-018:** Next.js is the primary production UI; ComfyUI remains the engine and advanced editor. App Mode and a small CLI stay optional later. The original "no standalone web app" clause is SUPERSEDED (S-003) | Official engine, professional local interface |
| P-002 | **Recipe = validated workflow API JSON + manifest** (named patch targets, SHA-256 fingerprint, required models/nodes), stored in this workspace under `recipes/`; fail closed on mismatch | Pattern proven in Market Month; reproducible runs |
| P-003 | **Files are the database:** one JSON sidecar per promoted output on D:; no SQLite/Postgres | Zero infrastructure |
| P-004 | **UGC Approach B primary:** local TTS → audio-driven video. LTX-2.5 audio-to-video is tested first; InfiniteTalk only if that fails (N-001). Approach A (one-pass audiovisual) only as an LTX-2.5 native-audio baseline | Consistent reusable voice; H3 now authorized for Smarter Payouts (D-029) |
| P-005 | **Voice:** Qwen3-TTS 1.7B (Apache-2.0) first. Chatterbox / Chatterbox-Turbo (MIT) only if Qwen3-TTS proves insufficient (N-002) | Permissive, local |
| P-006 | **Business-safe image stack:** Z-Image-Turbo (Apache-2.0) for generation; Qwen-Image-Edit-2511 (Apache-2.0) for edits once its necessity is shown (D-009) | Qwen-Image 2.1 is research-only |
| P-007 | Active renders on NVMe; promote approved/keeper takes to D: | USB drive too slow and risky as a render target |
| P-008 | Studio CLI in **TypeScript on Node 24**; Python only where a model's tooling requires it | Reuse proven Market Month patterns |
| P-009 | Ads use clearly presented spokespeople, not invented "real customer" testimonials; AI disclosure where platforms require it | FTC rule on fake reviews/testimonials ([16 CFR Part 465](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-D/part-465)) |

## Not approved yet (need a new owner decision)

| ID | Item |
|---|---|
| N-001 | Downloading InfiniteTalk (or other talking-video weights) before LTX-2.5 audio-to-video has been tested |
| N-002 | Installing more than one voice engine at a time |
| N-003 | SUPERSEDED by D-018 / S-003. A local Next.js studio UI is now the approved primary interface |
| N-004 | Modifying ComfyUI's core dependencies (Python packages, torch, Desktop environment) |
| N-005 | Committing Market Month's 184 uncommitted changes without a separate review |
| N-006 | Any infrastructure that does not directly contribute to the first working UGC video |

## Deferred

| ID | Item | Revisit when |
|---|---|---|
| F-001 | MiniMax H3 for public or commercial output | RESOLVED by D-029: written authorization for Smarter Payouts is filed; use remains subject to that authorization's conditions |
| F-002 | Qwen-Image 2.1 for business output | Never under the current Qwen Research licence |
| F-003 | LongCat-Video-Avatar 1.6, Wan Animate 2, HuMo, Wan S2V | LTX-2.5 A2V and (if approved) InfiniteTalk both fail, or a specific need appears |
| F-004 | Market Month integration | P9; Market Month consumes studio capabilities, not the reverse |
| F-005 | Third-party web front ends (ViewComfy, WorkflowUI, SwarmUI) | Our Next.js app is the UI (D-018); do not add another front end |
| F-006 | Reproducing The Last Guardian scenes (e.g. Scene 1, job 74) | After the first complete UGC ad (D-017) |

## Open questions for the owner

| # | Question |
|---|---|
| O-1 | Which Zynava product for the first test (D-015)? Cursor needs real product photos in `D:\AI-Movie-Studio\_library\products\` |
| O-2 | ANSWERED (D-029): MiniMax H3 authorization is filed at `docs/licences/MINIMAX_H3_AUTHORIZATION.md` and `D:\AI-Movie-Studio\_licences\minimax-h3\` |

## D-019 — One configurable root per drive (2026-12-01)

Status: APPROVED (t7u). The workspace root is `STUDIO_APP_ROOT` (`C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio`). The permanent library root is `STUDIO_LIBRARY_ROOT` (`D:\AI-Movie-Studio`). The ComfyUI Desktop runtime root is `STUDIO_COMFY_DESKTOP_ROOT`. Derived folders (actors, voices, history, models, temp input/output) come from those roots. No second application tree on D:.

## D-020 — Incremental ComfyUI history preservation (2026-12-01)

Status: APPROVED (t7u). The studio incrementally writes per-job `/history` entries to `D:\AI-Movie-Studio\03_Workflows\history_live`. Exports must survive ComfyUI restarts, be idempotent, and never reconstruct lost jobs. The 2026-12-01 post-restart gap is recorded as unrecoverable.

## D-011 — ComfyUI auto-update (update)

Status: DONE 2026-12-01 11:00 PM America/New_York, after verification. Comfy Desktop **1.2.3** (ProductVersion 1.2.3.0, FileVersion 261201obhz5ydeo) is installed over 1.2.2; the install completed at 6:22 PM ET and is the restart that cleared `/history`. Running core remains **0.46.2**. `autoUpdateComfyUI` on `inst-1795318142549` is now `false`. Backup: `D:\AI-Movie-Studio\_snapshots\comfy-autoupdate-backup_2026-12-01_2300ET`. Leftover updater files under `%LOCALAPPDATA%\comfyui-desktop-2-updater\pending\` were not deleted.

## D-022 — Gemini voice is a deferred optional fallback only (2026-12-01)

Status: DEFERRED. The owner noted Gemini voice is inexpensive. It is not adopted. No paid voice API is in the current system. Local Qwen3-TTS is the authorized path.

## D-021 — Qwen3-TTS 0.6B CustomVoice in an isolated runtime (2026-12-01)

Status: DONE. Official source `Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice` and `qwen-tts` 0.1.1, licence Apache-2.0 (model card and package). Isolated venv at `runtimes/qwen3-tts/`, PyTorch 2.14.1+cu130, not ComfyUI's environment. This is the smallest CustomVoice variant that supports official timbres and instruction control. Flash-Attention was skipped on Windows (`sdpa` used).

D-013 update, 2026-12-01: condition (4) was checked during the first talking-clip job. ComfyUI loaded models\\text_encoders\\gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors (CLIPLoader, type ltxv). The vae\\ copy was not used, moved, or deleted. Quarantine/delete remains **DEFERRED**.

## D-023 — Official two-stage LTX-2.5 A2V is the default lip-sync recipe (2026-12-01)

Status: APPROVED by the owner after reviewing EXP-B1 ("lip sync looks very, very good"); the clip itself stays production_review_pending until reviewed in the Production Lab. Recipe `recipes/ltx-2.5-a2v-two-stage/` (fingerprint v2 `3fa53f85…`) behind the lip-sync engine adapter `src/lib/lipsync/ltx-a2v.ts`. The CP3 single-stage recipe `ltx-2.5-talking-clip` is `status: superseded` and refuses to run; kept for reproduction. Evidence: [../08-checkpoints/CP3B_EXPERIMENTS.md](../08-checkpoints/CP3B_EXPERIMENTS.md).

## D-025 — Hybrid scene-by-scene production with enforceable approval gates (2026-12-02)

Status: DONE (code + tests); owner authorization t51u. Five gates: master actor reference, scene image, dialogue audio (profile + take), animated clip, final production. Production services refuse unapproved inputs; experimental runs are flagged and never approvable. Approvals pin input hashes; any change invalidates downstream approvals. Scene images are independent, versioned assets. External voice audio is imported as WAV (providers interchangeable; local Qwen3-TTS unchanged). LTX benchmark B1 registered as a versioned recipe benchmark. See [../06-production/APPROVAL_GATES.md](../06-production/APPROVAL_GATES.md), [../08-checkpoints/D3_FACE_DRIFT.md](../08-checkpoints/D3_FACE_DRIFT.md).

D-022 update (2026-12-02, t51u): the owner accepts Google Gemini / Google Cloud voices when quality is better. Use them through WAV import only (no in-app cloud engine). Confirm expected charges and usage rights with the owner before generating new paid audio.

## D-026 — Experimental assets reach production only through promotion (2026-12-02)

Status: DONE (code, unit + HTTP tests; checkpoint t53u). Normal review still refuses experimental outputs. Promotion requires verified source metadata, cleared model licences from the registry (unknown = blocked), inputs approved now with the exact hashes used, technical validation, explicit owner approval under the ordinary review rules, and records provenance. Missing information keeps the asset experimental. See [../06-production/PROMOTION_POLICY.md](../06-production/PROMOTION_POLICY.md).

## D-029 — MiniMax H3 authorization filed; Qwen-Image 2.1 personal/non-commercial clearance (2026-12-02)

Status: APPROVED (t102u, t103u). MiniMax's written authorization to Smarter Payouts is filed at `docs/licences/MINIMAX_H3_AUTHORIZATION.md` and `D:\AI-Movie-Studio\_licences\minimax-h3\` (screenshot plus this note: source API@minimax.io, subject "MiniMax H3 License Authorization", to ofrancis@smarterpayouts.com, received 1:12 AM as shown on the email). MiniMax authorizes Smarter Payouts to use MiniMax H3 and MiniMax H3 Works, subject to continued compliance with the commitments and representations in Smarter Payouts's request email. The pending-documentation hold in D-010 is **superseded**; both MiniMax H3 registry entries (FL2VA and Ref2VA) are cleared, and H3 recipes may be used under that authorization. Qwen-Image 2.1 is cleared for personal, local, non-commercial use under the Qwen Research Licence (owner statement t103u); F-002 still bars business or published commercial use.

## D-028 — Studio is the one app; Director paste import (2026-12-02)

Status: DONE (code + tests; no LLM, no GPU). Owner direction t64u: MarketMonth stays a read-only reference; the Studio is built forward ([decision](../10-recalibration/MARKETMONTH_DECISION.md)). Story comes in as a Director paste parsed locally into `project.json` ([prompt](../06-production/DIRECTOR_PROMPT.md)). Each shot keeps a Director baseline (edited fields kept on re-import, per-field reset); media carry a source hash and show stale when their prompt changes. An LLM "Generate storyboard" button is deferred until the owner approves it.

## D-027 — One project record per production; editing in the app (2026-12-02)

Status: DONE (code + unit tests, dry runs; no GPU run yet); owner authorization t58u. Each production has one `project.json` (script, shots, cuts, audio, renders) under `_library\projects\<id>\`. Shots point at existing scene, UGC and voice records, so their approvals still apply; new takes are approved per shot. Fewer, longer clips; pacing comes from cuts (`maxCutS`, push-in zoom ≤ `maxZoom`). Stills and B-roll run as recipes; assembly is one FFmpeg encode from the EDL. Renders are versioned and never overwritten.

## D-024 — Quality gates separate render, measurement and approval (2026-12-01)

Status: DONE. Statuses: generation_completed → technical_validation_passed/failed → production_review_pending → production_approved/rejected. A render never implies approval; approval requires a technical pass and an owner pass on every owner check. See [../05-engineering/QUALITY_VALIDATION.md](../05-engineering/QUALITY_VALIDATION.md).
