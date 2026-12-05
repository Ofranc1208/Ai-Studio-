# Storyboard pipeline plan (55-second Zynava short)

Updated: 2026-12-02, 10:45 AM ET · Status: PLAN (t55u). Read-only review; no code or GPU work was done for this plan. **Not implementation truth** — for current dev URL and ports see [AGENTS.md](../../AGENTS.md). Sources copied for reference to the box at `/workspace/project-setup/`.

## A. Source material and the techniques it teaches

The files Oscar named sit on his OneDrive Desktop, next to `Project SetUp`:
- `100Topic.txt`
- `Master Prompt Template short video.txt`: the 52-second Short director prompt.
- `MarketMonth Five-Minute YouTube Video Master Prompt.txt`

Files inside `Project SetUp\Marketing\`:
- `Marketing Hook.txt`: a hook-teardown transcript.
- `StoryTelling .txt` and `Stroy telling part 2 .txt`: the 11 story elements and 6 short-form techniques.
- `Short Video Work Flow .txt`
- `Line of dicovery conecpt .txt`: the seven-scene preview system.
- `_hooked_principles_extract.txt`: Nir Eyal, *Hooked*. Product-habit theory (trigger → action → variable reward → investment), not video craft. It shapes the series' role as a repeat habit, not single scripts.

There is no separate styles folder. The style system lives in the master prompt (Global Visual Style, Character Bible) and in `Project SetUp\Video\Scence 1refrecen only .txt`, a full scene-package example.

**Hook formulas** (master prompt, "Marketing Hook"):
- Allowed angles:
  - belief challenge ("lean at 45 and I eat carbs every day");
  - surprising contrast;
  - overlooked context;
  - failed assumption;
  - specific question;
  - visual contradiction;
  - expectation vs reality;
  - "the product changed, the context didn't";
  - "the label says X, the decision needs Y".
- Banned: "wait till you see this", "you won't believe", "watch till the end", "who can relate?", "nobody talks about this".
- Every hook must name the subject at once, plant one question, match the first frame, and be resolved by the end.
- First-frame test:
  - the subject is readable in about 1 s;
  - one focal point;
  - uncluttered;
  - text-safe negative space clear of platform UI;
  - it creates a question without giving away the answer.
- Use the text hook to deepen the loop, not to answer it (blur the giveaway, as in the "this coffee should not taste good" example).

**Retention devices:**
- Open a loop and close it only when a new one opens.
- Keep one primary question and at most two secondary ones.
- Connect beats with "but / therefore / because / until / the missing part was", never "and then".
- Every scene has one job: open, deepen, contrast, challenge, context, answer, next question, climax, or takeaway. Delete repeats.
- A micro-payoff or reset every 20–45 s in long form; in a Short, every beat.
- Midpoint reset: "the obvious answer is incomplete".
- Write the ending first, and loop the last line back to the hook.
- Use a story lens, a unique angle ("category of one").

**Pacing and voice:**
- Shorts: up to 52 s, narration 45–48 s, 95–108 words (planned at 135 wpm), 6–8 scenes, at most 3 video scenes. Oscar's new rule overrides scene length: shots of 3 s or less.
- Rhythm: mix short, medium and one long sentence, one sentence per line.
- Tone: one intelligent friend, contractions, no corporate language.
- The TTS duration is the timing authority. Trim by removing repetition, never by speeding up the voice.
- Emotional movement (curiosity → confusion → discovery → relief) and ebb and flow of intensity.

**Layers:** visual shows, narration explains, on-screen text highlights. On-screen text is 3–10 words, added as an editable layer, never baked into images.

**Story structures:**
- A: problem → reframe.
- B: discovery journey.
- C: myth → clarification.
- D: decision guide.
- E: expectation vs context.
- The seven-scene roles: hook, curiosity, discovery, mistake, reframe, framework, payoff.

**Style options:**
- Premium photorealistic lifestyle advertising, described by real photographic conditions rather than "8K masterpiece".
- A recurring character anchor repeated in every prompt.
- Varied distance, angle, pose and location across shots.
- Arijon geometry and the 180° rule; subject on a third, with a text safe-zone.
- Image-to-video prompts as BASE FRAME + one MOTION DIRECTION, with stability constraints (no identity, wardrobe or label drift; no extra fingers; no sudden zooms).

**CTA and safety patterns:**
- Educational wording: "people commonly use", "researchers have studied".
- Footer: "Educational only • not medical advice". A disclaimer does not license stronger claims.
- Zynava brand kit (currently only on the box, `/workspace/zynava-d3/brand/zynava-brand.md`):
  - Zynava is a price search, never a seller or recommender;
  - Zynava appears only in the final beat;
  - no disease claims, no "take/stop", no "best product".
- Oscar's CTA "find the best price at Zynava" ranks prices, not products, so it is compatible.

## B. Architecture facts (evidence)

| Question | Answer | Evidence |
|---|---|---|
| Where workflow JSONs live | **App recipes:** `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio\recipes\<id>\workflow.api.json` + `manifest.json` (fingerprint, allow-listed patch points, models, nodes). **Benchmark:** `recipes\ltx-2.5-a2v-two-stage\benchmarks\b1-…\run.workflow.api.json`. **Per run:** `_library\ugc\<clip>\workflow.api.json` and `_library\scenes\<id>\scene_vN.workflow.api.json` (when supplied). **ComfyUI history exports:** `D:\AI-Movie-Studio\03_Workflows\history_export_*`, `history_live`. **Experiment graphs:** embedded inside Python scripts under `D:\AI-Movie-Studio\_experiments\…` | `src/lib/recipes/load.ts`, `roots.ts recipesRoot()` |
| Registered recipes | `z-image-turbo-portrait` 1.0.0 active; `ltx-2.5-a2v-two-stage` 2.0.0 active (+ benchmark B1); `ltx-2.5-talking-clip` 1.0.0 superseded (refuses to run). Registry models without a recipe: `ltx-2.5-i2v`, `ltx-2.5-flf2v`, `qwen-image-2.1` (restricted), MiniMax (restricted) | `recipes/*/manifest.json`, `src/lib/models/registry.ts` |
| Run through the app's ComfyUI client | Actor master portrait (`actors/generate-portrait.ts`) and talking clip (`ugc/generate.ts` → `ugc/plan.ts`), both via `comfy/jobs.ts runWorkflow`. Qwen3-TTS runs in-app through its own venv (`voices/qwen3-engine.ts`), not ComfyUI | `loadRecipe(` call sites |
| Run by outside scripts (Python calling ComfyUI's API at :8188 directly) | **D3 stills:** `_experiments\promos\zynava-d3-p4\work\stills_runner.py`, `rebuild\work\stills_runner_rb.py`, `rebuild\work_v2\run_scene_v2.py` + `driver_a.ps1` (the current crossed-arms redo). Face-preserving Z-Image inpaint with the graph inline. **B1:** `_experiments\baselines\B1-…\cp3b_run_experiment.py`. **Presenter portraits and clips:** `_experiments\presenters\_work\portraits.py`, `clip_runner.py`, `clips_driver.py`; promo clips: `clip_runner_promo.py`. **Gemini TTS:** box only, `/workspace/presenters/_work/tts.py` + `/workspace/promos/zynava-d3-p4/work/gen_tts.py` (output WAVs and sidecars copied to D:). **ffmpeg assembly:** `work\edl.py`, `make_gfx.py`, `build.py`, `validate_final.py` (run on the PC) | file listings 2026-12-02 |
| Where prompts, seeds, settings and assets persist | **Permanent:** `D:\AI-Movie-Studio\_library\{actors,voices,scenes,ugc,productions}\<id>\*.json` + media (prompts, seeds, recipe version/fingerprint, input hashes, pins, approvals). **Recipe settings:** app `recipes\`. **Experiments:** `_experiments\…` (JSON sidecars next to stills, e.g. `stills\*_s1101.json`). **Snapshots:** `_snapshots\` | `ugc/generate.ts buildClipRecord`, `scenes/schema.ts` |
| Can the app run validated workflows without Grok Bot or Cursor? | **Partly.** A human can, from the UI at 127.0.0.1:3000: generate portraits, Qwen takes and talking clips, import WAVs, review and approve everything. It **cannot** generate scene stills (no registered still recipe; done by scripts), B-roll or start/end-keyframe video (no i2v/flf2v recipe), Gemini audio (script on the box), or the final edit (ffmpeg scripts). The dev server is started by hand (`npm run dev`) | §F table |
| Knowledge that lives only on the box or in agent scripts | (1) Gemini TTS client and voice designs (`/workspace/presenters/_work/tts.py`, `voices*.json`, `voice_design_*.json`); (2) Zynava brand kit (`/workspace/zynava-d3/brand/zynava-brand.md`) and research atoms (`zynava-d3/meta/*.json`); (3) promo QA/diagnosis (`/workspace/promos/zynava-d3-p4/diag/DIAGNOSIS.md`, `qa/*.json`); (4) CP3b scripts and reports (`/workspace/aps-cp3b/`); (5) the box repo mirror `/workspace/aps-gates/repo` (identical to the PC). Items (1)–(3) must move to `D:\AI-Movie-Studio\_tools\` / the app handbook. Graphs that are proven inside scripts (face-lock still, B-roll) must become app recipes | box listing |

## C. Gap analysis: Oscar's shot model vs the current scene and production code

Current: `scene.json` (`src/lib/scenes/schema.ts`) is one independent still per scene, versioned, with approval and pins. `production.json` holds ordered `segments` (clip or scene). `clip.json` holds `sceneId`, take, recipe and pins.

| Shot field | Status | Where / what is missing |
|---|---|---|
| Shot ID | Done | `scene.id` |
| Storyboard position | Partial | Only implied by the production `segments` order; no storyboard record (`projectsRoot` exists but is unused) |
| Intended duration | Missing | |
| Actor/character refs | Done (actor only) | `actorId` + `actorRef` sha pin |
| Environment / clothing / product / style master refs | Missing | Only actors have masters. Needs the same versioned, approved, pinned reference record |
| Image prompt | Done | `generation.prompt/negative/seed/settings` |
| Motion prompt, camera direction | Missing | Clip `prompt` exists per take, not per shot |
| Start image | Done | `image` (versioned) |
| Optional end image | Missing | |
| Dialogue/audio ref | Done | `dialogue {text, voiceId, takeFile}`. Needs `onScreenText` and a narration vs on-camera flag |
| Recipe | Partial | Still recipe recorded as metadata; no video recipe selection per shot |
| Image candidates | Partial | Old versions are kept as files; no candidate list or "select" |
| Video takes | Partial | Clips carry `sceneId`; no take list or selected take on the shot |
| Approval | Done | Scene gate, clip gate, final gate, promotion, regeneration request |
| Continuity | Partial | Pins catch changed refs; no continuity notes, must-keep or must-not-appear lists, or neighbour links |
| Independence | Done | Proven (unit + HTTP) |

**Minimal additions** (extend, no new engines or services):
1. **`storyboard.json`** in `_library/projects/<id>/`:
   - topic, brief (audience, lens, hook + alternates, takeaway, claims with sources, disclaimer, CTA);
   - global style ref id, character refs, duration budget;
   - ordered `shots: [sceneId]` with beat labels.
   - `createProduction` derives segments from it, so there is one order, not two.
2. **Scene → shot** (schema v2; defaults keep v1 records readable). Add:
   - `storyboardId`, `position`, `beat`, `durationS`;
   - `onScreenText`, `narration` vs `dialogue`;
   - `motionPrompt`, `camera`;
   - `refs {actors[], wardrobe, environment, product, style}`, hash-pinned like `actorRef`;
   - `endImage` (versioned, approved with the start image);
   - `candidates[]` (file, sha, seed, status) with a select that becomes the next image version;
   - `videoRecipeId`, `selectedClipId`;
   - `continuity {notes, mustKeep[], mustNotAppear[]}`.
3. **References library** `_library/references/<id>/` (kinds: wardrobe, location, product, style). Reuse `importMasterReference` versioning, approval and pins, generalised from actors.
4. **Recipes to register** (once proven, through the existing client and `runWorkflow`):
   - the face-lock scene still (now in `run_scene_v2.py`);
   - LTX i2v (start frame) and flf2v (start+end) for B-roll, as a second adapter beside `lipsync/engine.ts`, reusing `ugc/plan.ts`'s plan/gate/run split.
5. **Assembly service:** port `edl.py` / `build.py` into the app, fed only by `planAssembly`, with per-shot `onScreenText` overlays and the disclaimer footer; the result registers through `/render`.
6. **Move** the Gemini TTS script to `D:\AI-Movie-Studio\_tools\tts\` as an offline tool whose WAVs enter through the import route (D-022 unchanged).

## D. 55-second story system (Zynava)

**Rules:**
- No shot longer than 3.0 s, and every shot moves: a talking take, B-roll i2v, or a still with a slow push or parallax.
- Education about the vitamin only; Zynava appears only in the last beat.
- CTA: "…find the best price at Zynava."
- Persistent footer: "Educational only • not medical advice".
- About 115–125 spoken words (Oscar's 55 s is above the template's 52 s cap; keep 52–55 s).

**Shot count:** 55 s at 3 s or less per shot means **at least 19 shots**; 18 shots × 3 s = 54 s. Plan 20 shots of about 2.75 s. Talking lines longer than 3 s are rendered once (LTX, B1) and cut into 3 s-or-shorter pieces with B-roll inserts, keeping the audio continuous.

| Beat | Time | Shots | Job | Device |
|---|---|---|---|---|
| 1 Hook | 0.0–5.5 | S1 visual contradiction (still + motion), S2 presenter hook line | Name the vitamin, plant one question | First-frame test; text hook deepens, never answers |
| 2 Open loop | 5.5–11 | S3 insert, S4 presenter "but…" | Why it matters to the viewer | "but"; scale change |
| 3 Familiar belief | 11–19 | S5–S7 | What everyone assumes | Relatable detail; ebb |
| 4 Missing variable | 19–27.5 | S8–S10 | First discovery, micro-payoff | "therefore"; new location |
| 5 Midpoint reset | 27.5–33 | S11–S12 | "Here's the part most people miss" | Reveals that the obvious answer is incomplete |
| 6 Evidence / context | 33–41 | S13–S15 | One sourced fact, one practical context | Comparison composition |
| 7 Practical frame | 41–46.5 | S16–S17 | What to check, and when to ask a clinician | Hands and action shot |
| 8 Climax + loop | 46.5–50.5 | S18–S19 | "Now I understand" line that echoes the hook | Loop back |
| 9 CTA | 50.5–55 | S20 presenter or end card | "If you're shopping for it, find the best price at Zynava." + disclaimer | Single CTA, calm energy |

Writing order: ending first → beats → narration (check length against real TTS) → on-screen text → shot prompts (image, motion, camera, refs) → which shots are talking vs B-roll.

## E. Topic

**#21 "The Vitamin D Guessing Game."** It teaches one vitamin in general with no selling, has a strong belief-challenge hook ("you get it from the sun, so why are so many people low?"), and reuses the approved D3 food scene, the p4 master and the sourced fat-with-meal fact. Alternative: #45 "Fat-Soluble Vitamins Need Context".

## F. End-to-end execution plan

| Step | Output | App today | Missing |
|---|---|---|---|
| 1 Topic | Topic + lens | — (handbook) | Storyboard record |
| 2 Brief | Audience, hook + 2 alternates, claims with sources, takeaway, CTA, disclaimer | — | `storyboard.brief` |
| 3 Script | 115–125 words, beats, TTS-checked | — | Script on the storyboard |
| 4 Storyboard | About 20 shots (D) | Scenes exist individually | Shot fields, position, duration, refs |
| 5 Shot images | Stills against the master and refs | Register + version + evidence (`/api/scenes`) | Still recipe in-app (scripts today); candidates; wardrobe/location/product/style refs |
| 6 Image approval | Approved start (and end) frames | **Done:** `/scenes/<id>` side by side, review, regenerate | End-image approval |
| 7 Voice | Gemini lines → WAV import, take approval | **Done:** import + take review (`/voices/<id>`) | Gemini tool moved off the box to D: |
| 8 Clips | Talking: LTX B1; B-roll: i2v; keyframed: flf2v | **Talking done** (gated, dry run, B1) | i2v/flf2v recipes + adapter; per-shot take list |
| 9 Clip approval | Approved take per shot | **Done:** `/ugc/<id>` review, gate, promotion | Take selection on the shot |
| 10 Assembly | EDL, overlays, footer, CTA, encode | **Gate done:** `planAssembly`, `/render` | In-app ffmpeg assembler (scripts today) |
| 11 Final approval | Approved final | **Done:** `/productions/<id>` | — |

Order of work stays as Oscar set it: finish the crossed-arms stills (separate job) and keep the approved food scene → one talking clip from B1 and approved audio → validate single shots → then build steps 1–4 data and the missing recipes.

## Can the system detect AI flaws?

**Automated today:**
- Hash pins: changed files invalidate approvals.
- Technical clip checks: frames, fps, size, one audio track, A/V duration, audio correlation r ≥ 0.96, lag and drift, peak and clipping (`quality/validator.ts`, `gates.ts`).
- Experiment-side only (box scripts): face-region mean absolute pixel difference vs the master composite (`diag.py`; it found the harmonize drift, 2.7 → 9.2/10.4), and mouth-motion vs audio-envelope correlation (`validate_clip.py`).

**Not automated:**
- Hands, finger count, readable text or labels, face identity and realism, compositing seams, age or proportion drift, lip articulation.
- These are owner visual checks at full resolution (`QC_PROCEDURE.md`, the scene check list).
- Grok Bot can view images and point out visible defects. It is not a reliable detector, and thumbnail-size viewing is how the D3 problems were missed. Treat its notes as a pre-screen, not approval.

**Could be added locally without model downloads** (numpy/PIL/ffmpeg already present; OpenCV ships its own Haar face cascade):
- Automatic full-resolution QC sheets: face and hand crops at 1:1 next to the master.
- Face-crop SSIM / pixel-difference against the master at matched scale.
- Blur and sharpness (Laplacian variance) and banding/noise checks.
- Text-safe-zone clutter score.
- Frame-to-frame face-crop drift and flicker across a clip.
- The mouth-motion/audio correlation moved into the app validator.

These flag problems; they cannot certify identity or anatomy. Face-identity embeddings, hand detection and OCR would need models or OCR engines (approval required).
