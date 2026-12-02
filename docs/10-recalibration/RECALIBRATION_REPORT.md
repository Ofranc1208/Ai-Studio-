# Recalibration report: strategic pause (t56u)

Date: 2026-12-02, 11:45 AM ET · Author: Grok Bot (research and red-team role) · Status: **for owner review; nothing implemented**

Scope: research, inspection and documentation only. No code, ComfyUI, model or GPU changes. Evidence files are in this folder ([INDEX](INDEX.md)). Tags: VERIFIED / INFERRED / RECOMMENDATION / HYPOTHESIS.

## 1. Executive summary: direct answers

**Are we overengineering?**
- **The code: no.** About 7,200 lines, no file over 263 lines, one shared approval core, no runtime import cycles, 136/136 tests, tsc and eslint clean (VERIFIED, [APP_AUDIT](APP_AUDIT.md)).
- **The sequence: yes.** We built governance (five gates, hash pins, promotion, experimental flags, 68 docs = 82% of the code's size) before one production went through the app. The library holds 1 actor, 2 voices, 3 clips, **0 scenes, 0 productions** (VERIFIED). All real production work ran in about 20 external scripts.
- The risk is not too much code. It is building more control systems instead of the production path.

**What is worth retaining?** Keep these unchanged or nearly so:
- the ComfyUI client and jobs;
- the recipe registry with fingerprints and benchmark B1;
- the model registry with licence blocking;
- the approval core and gates;
- the technical clip validator;
- Actor and Voice records (Qwen + WAV import);
- the talking-clip path (plan → gate → run);
- the env-driven storage layout on D:.

These are the expensive, correct parts.

**What should be consolidated?**
- *Orchestration:* the external Python runners become app recipes run by the existing client. One path, not two.
- *Workflow definitions:* graphs inlined in scripts move into `recipes/`.
- *Ordering:* production segments are replaced by the project's shot order.
- *Pages:* Production Lab folds into Generate; the "planned modules" page goes, after approval.
- *Docs:* one current-state page plus one report per checkpoint.

**What is genuinely missing?** Five things:
1. **A project document** holding brief, script, masters and ordered shots.
2. **Scene-still and B-roll generation in the app** (still, i2v and flf2v recipes).
3. **An editor** (ffmpeg timeline, captions, graphics, music, disclaimer).
4. **Reference-conditioned image generation.** No licensed local model for it is installed.
5. Rescue of **box-only knowledge**: the Gemini TTS client and the brand kit exist only in `/workspace`.

**Lessons from PlotParty:**
- One project ties every shot (image + audio + clip) to its references and versions.
- Review checkpoints run in order: script → characters → storyboard → video.
- "Use next frame as end" and version history with "use this one".
- Compile, or export a timeline to a real editor.
- Its value is the project model, not the 13 cloud models ([PLOTPARTY](PLOTPARTY.md)).

**Lessons from Topview:**
- *Assets first, then shots:* location plate → character sheet → prop sheet → plan hard shots → write each shot with attached references → draft → upgrade the take you like.
- Labelled prompt sections and 180°/eyeline discipline.
- All of it reproduces locally except *conditioning on a reference image*, which needs one licensed download ([TOPVIEW](TOPVIEW.md)).

**Can the 3D Builder help?**
- Not now. It plans blocking and cameras very well (Apache-2.0 code, CC BY 4.0 assets, local Playwright renderer).
- But its renders are grey-mannequin RGB only (no depth or pose passes), its realism step is Topview's cloud, and we have no ControlNet weights.
- Our failures are identity, compositing, hands and over-animation, not camera geometry.
- **Study it; optionally run it standalone later for hard multi-character shots; don't integrate it** ([TOPVIEW_3D_BUILDER](TOPVIEW_3D_BUILDER.md)).

**Do we need multiple agents?**
- **No.** One Director (one model, task-specific instructions, a structured output per step, deterministic validators) plus Oscar as approver. Everything else is ordinary software.
- PlotParty's visible design is also one Copilot (INFERRED).
- Grok Bot and Cursor are development and operations tools, not runtime parts of the studio.

**What is the simplest architecture for the long-term vision?**
- **One Next.js app, one project folder per production on D:, three modules sharing that project:**
  - *Director:* templates + zod schemas + an optional LLM call;
  - *Engine:* existing ComfyUI client + recipes + gates;
  - *Editor:* ffmpeg.
- No database, queue framework, extra services or multi-agent orchestration. A 30-second ad and a 5-minute film differ only in `project.json` ([METHODOLOGY](METHODOLOGY.md)).

**How do we improve consistency and continuity?**
- *Now, with installed models:*
  - lock masters before shots;
  - design shots so faces matter only in talking shots;
  - start every clip from an approved keyframe;
  - use flf2v/end-frame chaining;
  - reuse location plates;
  - composite real packshots;
  - record blocking (axis, screen position, gaze) per shot;
  - calm performance prompts.
- *Test without downloads:* harvest extra angles from an LTX "turnaround" clip of the master (HYPOTHESIS).
- *Real upgrade:* one owner-approved reference-edit model (Qwen-Image-Edit-2511, Apache-2.0 to verify), tested blind against the current method.
- Pixel face-pasting stays as a QC reference, not the generation method ([CONSISTENCY_AND_QC](CONSISTENCY_AND_QC.md)).

**What is the next practical production experiment?** When GPU work is authorized again:
1. Oscar's current priority, unchanged: crossed-arm stills fixed → approved food scene kept → **one talking clip with B1 + an approved Gemini line**.
2. **Two B-roll shots with LTX i2v** from Z-Image keyframes (face absent), to validate the B-roll recipe.
3. **One turnaround-harvest test** (master → slow head turn → extract 3/4 view → QC).

The results feed the first in-app project.

**What is the correct implementation order?**
1. Rescue box-only knowledge to D:.
2. Project document + Project page.
3. Shot generation through recipes.
4. Editor.
5. **Prove one 30–55 s short through the app.**
6. QC helpers.
7. Director.
8. Optional model upgrade.
9. Optional previz.

Details: [ROADMAP](ROADMAP.md).

**What should we deliberately avoid building?**
- multiple agents or an agent framework;
- a node-canvas UI;
- our own NLE or timeline editor (export FCPXML/EDL instead if fine cuts are needed);
- 3D Builder integration;
- a database or job-queue framework;
- more studios or pages;
- a model zoo;
- cloud generation;
- dubbing or IP checker;
- more governance layers;
- more docs than one report per checkpoint.

## 2. Current verified system state

- **App on the PC:** byte-identical to the box mirror (167/167 files). vitest 136/136, tsc 0, eslint 0 (VERIFIED, 2026-12-02 11:10 AM ET). `next build` was not run because the dev server is live on :3000.
- **The tests prove** records, gates, pins, recipes, frame math and dry-run plans work. They **don't prove** generation quality, the UI or any assembly (there is none).
- **In the app today:** portraits, Qwen voice, WAV import, talking clips (B1), technical validation, approvals, scene-image registration, production planning.
- **Not in the app:** scene-still generation, B-roll, storyboard/project, edit.
- **Installed models:**
  - Z-Image Turbo (cleared);
  - LTX-2.5 distilled int8 for i2v, flf2v and a2v (cleared);
  - Qwen-Image 2.1 + edit encoder (research-only);
  - MiniMax H3 (restricted);
  - no ControlNet, IP-Adapter or depth/pose weights; no custom nodes (VERIFIED on disk).
- **Outside the app or box-only:** listed with paths in [APP_AUDIT §5](APP_AUDIT.md). The critical items are the Gemini TTS client and the brand kit, which exist only in `/workspace`.

## 3. PlotParty findings

See [PLOTPARTY.md](PLOTPARTY.md).
- **Adopt:** project document, shot = image + audio + clip, review checkpoints, versions with "use this one", next-frame-as-end, timeline export.
- **Simplify:** Copilot → three per-shot buttons; 13 models → our licensed registry.
- **Defer:** series, dubbing, IP check.
- **Avoid:** canvas UI, credits, community.

## 4. Topview findings

See [TOPVIEW.md](TOPVIEW.md).

**Reproducible with installed models:**
- selective inpainting;
- location plates as backgrounds;
- planning data for blocking and the 180° rule;
- dialogue pauses through audio;
- reactions as separate shots;
- short controlled sequences;
- labelled prompts;
- draft → final (images now; video stage-1 drafts are a HYPOTHESIS).

**Not reproducible without a download:** generation conditioned on character, prop or location references.

## 5. Open-source repository findings

See [REPOSITORIES.md](REPOSITORIES.md).
- **RepoBrain:** queried through its 25-tool MCP server, read-only tools only. For a storyboard-driven pipeline with ffmpeg assembly its own verdict is "vault-lacks".
- **OpenMontage** has good ideas (shot-language prompt builder, variation and slideshow-risk checks) but is **AGPL**: concepts only.
- **MoneyPrinterTurbo** (MIT): single concat-encode pattern.
- **REA:** binary reverse engineering. Not useful and not appropriate here.
- **Best reuse is Oscar's own code:**
  - MarketMonth's zod YouTube Short draft schema (characters with identity/continuity prompts; scenes with narration, on-screen text, visual and motion prompts, duration);
  - MarketMonth's TypeScript Gemini TTS adapter;
  - YTS Prompt Director's structured-output gateway with repair.

## 6. Existing architecture audit

See [APP_AUDIT.md](APP_AUDIT.md).
- No monoliths and no duplicate approval systems.
- Two harmless type-only cycles and a minor ugc↔lipsync loop.
- Hardcoding is limited to env-overridable roots and dated incident constants in `history/preserve.ts`.
- Real problems:
  - a split orchestration path (app vs scripts);
  - workflow graphs in four places;
  - two orderings once projects exist;
  - documentation volume;
  - production data that never entered the library.

## 7. Red-team findings

**Challenging our own past recommendations:**
1. **My t55u plan turned `scene.json` into a "shot" (schema v2).** That migrates tested code for no gain. *Better:* shots inline in one `project.json`; scene and clip records stay as keyframe and clip assets.
2. **I proposed a generic references library and image-candidate lists as early work.** Premature. Masters can start as ids in `project.json` pointing at existing actor and scene records. Generalize only when a second asset kind (location, product) is actually generated.
3. **Five approval gates were treated as progress.** They are correct, but they guard a pipeline the app does not yet run. *Freeze* governance work until Stage 5 proves the path.
4. **"No shot over 3 s, 20 shots for 55 s"** is a pacing rule from the marketing material, not an engineering requirement.
   - It multiplies keyframes, takes and QC work by about 3× compared with 6–8 shots.
   - It makes lip-synced lines choppy.
   - *Proposal:* allow ≤ 3 s *cuts* in the edit while generating fewer, longer clips (talking ≤ 6 s, B-roll 3–5 s) and cutting them.
5. **The face-pixel-paste method kept being refined.** Its ceiling is structural (frozen pose and lighting). Further tuning has diminishing returns. Design shots around it or replace it after an approved model test.

**Challenging Oscar's assumptions:**
1. **"Three systems."** Right as a mental model. Wrong if it becomes three apps or services. They should be three folders in one app sharing one project file.
2. **"One intelligent Director."** Yes, but it is *optional for the first proof.* Oscar's master prompts already produce the plan in ChatGPT. Build the data model and engine first, and plug the Director in once the plan format is proven.
3. **"Project-centered five-section UI."** Right. But don't redesign: add one Project page with five tabs that link to the existing studio pages, and redesign later only if the links feel wrong.
4. **"Every shot regenerable and reproducible."** Yes, and we are already better at this than PlotParty (hash pins, recipe fingerprints, deterministic reruns verified bit-identical).
5. **"More models aren't better."** Agreed. But one licensed reference-edit model is a capability gap, not "more models". Without it, natural multi-angle character shots are not achievable locally.
6. **"The application should eventually own the process."** Agreed. Today it cannot finish a video (no stills, B-roll or edit). That, not intelligence, is the blocker to independence from Grok Bot and Cursor.

## 8. Proposed simplified architecture

```text
                    ┌──────────── Next.js app (one process) ─────────────┐
 Oscar ── UI ──►    │  Director (optional LLM)   Engine (deterministic)   Editor (ffmpeg) │
                    │   prompts/ + zod schemas    comfy/ recipes/ actors/  editor/: EDL,   │
                    │   validators (rules)        voices/ scenes/ ugc/     captions, gfx,  │
                    │   → writes project.json     quality/ (gates, QC)     music, export   │
                    └───────────────┬───────────────────┬───────────────────┬────────────┘
                                    ▼                   ▼                   ▼
                     D:\AI-Movie-Studio\_library\projects\<id>\project.json  +  assets
                     (actors, voices, scenes=keyframes, ugc=clips, brands, method, renders)
                                    ▲
                     ComfyUI :8188 (Z-Image, LTX-2.5) · Qwen3-TTS venv · Gemini via WAV import
```

- **Director (A):**
  - One LLM role. Steps: brief → script → storyboard → shot prompts. One structured output per step, each validated by code (word budget, durations, banned claims, CTA position, disclaimer, technique rules).
  - Research stays manual or cited.
  - No agents, no tool loops. OpenAI is optional (env-gated); a paste-in/paste-out fallback means it never blocks production.
- **Engine (B):** what exists, plus still/i2v/flf2v recipes and one `generateShot` dispatcher by technique.
  - Approvals, pins and per-shot regeneration are already built.
  - No LLM in the engine.
- **Editor (C):** ffmpeg only.
  - Hard cuts, still-motion, captions/on-screen text, disclaimer, brand end card, music bed with ducking, one encode.
  - Optional FCPXML/EDL export for Resolve or CapCut fine cuts.
  - Not a timeline editor UI.
- **Shared:** `project.json` + the library. File-based JSON with atomic writes (existing). No database.

**Project-centered UI (no redesign):**

| Tab | Minimum needed | Reuses |
|---|---|---|
| **Story** | Brief + script editor (form over `project.json`), word/duration counter, "import plan JSON" | New, small |
| **Assets** | Masters: characters (Actor Studio), voices (Voice Studio), location plates and products (scene records), style card | `/actors`, `/voices`, `/scenes` |
| **Storyboard** | Grid of shots: keyframe thumbnail, line, duration, technique, status badges; reorder; per-shot notes | New grid over existing records |
| **Generate** | Per shot: draft/regenerate keyframe, select take, generate clip, A/B takes, approve | `/scenes/[id]`, `/ugc/[id]`, `/lab` (A/B) |
| **Editor** | Timeline preview (concatenated low-res), captions toggle, music pick, render final, final approval | `/productions/[id]` |

**User flow:**
1. Enter a topic (or paste a plan) → review brief and script.
2. Pick or lock masters.
3. Review the storyboard.
4. Generate and approve keyframes.
5. Import and approve voice.
6. Generate and approve clips.
7. Render and approve the final.

The existing gates refuse anything unapproved at each step.

## 9. Production methodology

See [METHODOLOGY.md](METHODOLOGY.md):
- definitions: project / scene / shot / keyframe / clip / take / master;
- the `project.json` outline;
- choosing a technique per shot (talking, broll-i2v, keyframed flf2v, still-motion, graphic, packshot, optional previz);
- the per-shot continuity checklist.

## 10. Component reuse recommendations

Full table: [APP_AUDIT §6](APP_AUDIT.md).

| Class | Components |
|---|---|
| **Retain unchanged** | comfy, recipes, models registry, storage, approval core, health |
| **Reuse with minor adaptation** | actors, voices, ugc (as the talking technique), scenes (as keyframes), validator, openai stub |
| **Consolidate** | productions → project timeline; lab → Generate |
| **Replace** | external runners → recipes; ffmpeg scripts → editor module |
| **Defer** | history preserver refactor |
| **Remove after approval** | `/planned/[module]` |

## 11. Implementation roadmap

See [ROADMAP.md](ROADMAP.md): Stage 0 review → 1 rescue → 2 project → 3 recipes → 4 editor → **5 prove** → 6 QC → 7 Director → 8 model upgrade → 9 previz. Stages 1–5 are essential.

**Cursor independent reviews:** after Stage 0 (this report vs the code), after Stage 2 (schema), at Stage 5 (end-to-end on a clean checkout), and at Stage 8 (licence and recipe).

## 12. Risks and open questions

| Risk / question | Note |
|---|---|
| Identity in non-frontal shots | Not solvable locally without a reference model; the turnaround harvest is an untested HYPOTHESIS |
| LTX identity drift in clips | Mitigate with calm performance, short clips, start keyframes; measure with first/mid/last drift |
| Licences | LTX-2 Community: free under US$10M ARR; Oscar to confirm revenue status. Every download needs a licence record |
| Box loss | Gemini TTS and the brand kit are box-only until Stage 1 |
| Pacing rule vs generation cost | ≤ 3 s cuts × 20 shots triples QC work; owner to choose |
| Director cost | One call per step, about 4 per project; small. Optional |
| Scope creep (microdramas, 5-minute films) | Same schema; don't build for them before one short ships |
| Docs maintenance | Freeze; one report per checkpoint |
| Open: is `qwen3vl_8b` on disk usable as a local vision QC judge? | Present as a text encoder; whether ComfyUI can run it as a captioner, and under what licence, is unverified (HYPOTHESIS) |
| Open: does LTX stage-1-only give faithful drafts? | Test when GPU work is authorized |

## 13. Decisions requiring owner approval

| # | Decision | Recommendation |
|---|---|---|
| D1 | Adopt the single-app, three-module architecture with one `project.json` per production; no multi-agent system | Approve |
| D2 | Freeze new governance features (gates, promotion, docs) until Stage 5 ships a short | Approve |
| D3 | Shots live inline in `project.json`; `scene.json`/`clip.json` stay as asset records (supersedes the t55u schema-v2 proposal) | Approve |
| D4 | Pacing: allow ≤ 3 s *cuts* while generating fewer, longer clips (talking ≤ 6 s, B-roll 3–5 s) | Decide |
| D5 | Stage 1: copy box-only knowledge (Gemini TTS, brand kit, QA) to D: | Approve now (copies only) |
| D6 | First proof topic: #21 "The Vitamin D Guessing Game", 30–55 s, through the app | Approve or change |
| D7 | 3D Builder: study only; no install or integration now | Approve |
| D8 | After Stage 5, a licensed reference-edit model test (Qwen-Image-Edit-2511, licence verified first) | Decide later |
| D9 | Remove the `/planned/[module]` page and fold Production Lab into Generate | Approve (after Stage 2) |
| D10 | Director starts as paste-in JSON from Oscar's master prompt; OpenAI API wiring only after Stage 5 | Approve |
| D11 | Next GPU experiments, in order: talking clip (B1 + approved audio) → 2 B-roll i2v shots → turnaround harvest test | Authorize when ready |
