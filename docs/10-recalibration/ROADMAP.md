# Roadmap (RECOMMENDATION): smallest end-to-end storyboard-driven short first

Principles:
- Prove the method by hand, then put it in the app, then automate.
- Each stage leaves a working app.
- No new language, database, queue framework, cloud service or engine.
- GPU stages run one job at a time and only when Oscar authorizes them.

| # | Stage | Essential? | Size |
|---|---|---|---|
| 0 | Review this report; Cursor independent review | Essential | — |
| 1 | Rescue outside knowledge to D: (no code) | Essential | S |
| 2 | Project document + Project page | Essential | M |
| 3 | Shot generation through recipes (still, i2v, flf2v) | Essential (flf2v optional) | M |
| 4 | Editor: ffmpeg assembly from the project timeline | Essential | M |
| 5 | **Prove:** one 30–55 s Zynava short entirely through the app | Essential | — |
| 6 | QC helpers (review sheets, drift and flicker metrics) | High value | S–M |
| 7 | Director: structured-output plan from topic | Optional until after 5 | M |
| 8 | Consistency upgrade: one approved reference-edit model | Optional, owner decision | S (install) + experiment |
| 9 | Previz (3D Builder standalone) | Optional, later | S |

In parallel and unchanged: Oscar's current creative priority. Correct the crossed-arm stills, keep the approved food scene, then one talking clip with B1 and approved audio. These are experiments in `_experiments` and are later imported into the first project in Stage 2.

---

### Stage 0: review
- **Objective:** Oscar approves or edits the decisions in §13 of the report.
- **Cursor review #1 (independent):** check APP_AUDIT and the proposed `project.json` against the code.
- **Acceptance:** written decisions in `01-foundation/DECISIONS.md`.

### Stage 1: rescue outside knowledge (no code)
- **Objective:** nothing critical lives only on the box or in a chat.
- **Reuse:** existing files.
- **Changes:** copy (new files only) to D:
  - Gemini TTS script + voice designs → `D:\AI-Movie-Studio\_tools\gemini-tts\`;
  - brand kit + research atoms → `_library\brands\zynava\`;
  - promo diagnosis + QA JSON → next to the experiment;
  - Oscar's method files (master prompts, 100 Topics, Marketing) → `_library\method\`.
- **Risk:** none (copies).
- **Validation:** SHA-256 manifest.
- **Acceptance:** the box could be wiped without losing any production knowledge.

### Stage 2: project document + Project page
- **Objective:** one file holds the whole plan; one page shows it.
- **Reuse:** storage roots/paths/atomic writes, zod, the approval core, existing pages for assets.
- **Missing:**
  - the `project.json` schema (METHODOLOGY §2);
  - a store;
  - list/create API;
  - a **Project page with five tabs (Story, Assets, Storyboard, Generate, Editor)** that links to existing pages rather than replacing them;
  - an importer that creates the first project from the existing Zynava D3 experiment (script.json, stills, approved food scene).
- **Changes:**
  - `src/lib/projects/*`;
  - `/projects/[id]`;
  - `productions` becomes the project's timeline (keep the old route working until it is consolidated).
- **Complexity:** medium (about 600–900 lines + tests).
- **Risks:** a second ordering source → mitigate by deriving production segments from `project.shots`.
- **Validation:** unit tests (schema, ordering, references resolve, pins); HTTP checks.
- **Acceptance:** the Zynava D3 storyboard (about 8–20 shots) is visible with each shot's keyframe, audio and clip status, and nothing is hardcoded.

### Stage 3: shot generation through recipes
- **Objective:** every generation step runs from the app through `comfy/jobs.ts`.
- **Reuse:** the recipe loader/fingerprint/benchmark, `ugc/plan.ts`'s plan → gate → run split, the scenes register/approval.
- **Missing:**
  - recipe `z-image-turbo-scene-identity` (from `run_scene_v2.py` as Oscar approves it);
  - recipe `z-image-turbo-still` (plain t2i/inpaint for B-roll keyframes);
  - recipe `ltx-2.5-i2v` (B-roll);
  - recipe `ltx-2.5-flf2v` (optional);
  - a single `generateShot(shot)` dispatcher by `technique` that writes takes and lets the owner select one.
- **Dependencies:** Stage 2.
- **Complexity:** medium.
- **Risks:** GPU contention → one job at a time (existing queue checks).
- **Validation:**
  - dry-run plan tests for each recipe;
  - **one** authorized GPU benchmark per new recipe, recorded like B1.
- **Acceptance:** a B-roll shot and a talking shot are generated, approved and regenerated independently from the Project page.

### Stage 4: Editor
- **Objective:** a finished video from the app.
- **Reuse:**
  - `productions/assembly.ts` (approved-only planning, pins);
  - the logic of `edl.py`, `make_gfx.py`, `build.py`;
  - the MoneyPrinterTurbo pattern of a single concat-demuxer encode (MIT, ideas).
- **Missing:**
  - `src/lib/editor/*`: EDL from `project.timeline` + shots;
  - still-motion (push/pan) for `still-motion` shots;
  - captions/on-screen text and the disclaimer footer (drawtext/ASS), brand end card, music bed with ducking;
  - one final encode (no double re-encode);
  - registration through the existing `/render` + final gate;
  - an optional FCPXML/EDL export for Resolve/CapCut.
- **Complexity:** medium.
- **Risks:** ffmpeg filter complexity → keep effects few; prefer hard cuts.
- **Validation:** golden tests on a tiny synthetic project (colour bars + sine tone); `validate_final.py` logic ported.
- **Acceptance:** an approved-only final renders; an unapproved shot blocks the render.

### Stage 5: prove
- **Objective:** one excellent short, **#21 "The Vitamin D Guessing Game"**, 30–55 s, made entirely through the app by Oscar, with Grok Bot only as an advisor.
- **Measure:** time per shot, takes per approved shot, QC rejections by cause.
- **Cursor review #2:** full end-to-end run on a clean checkout.
- **Acceptance:** Oscar approves the final, and every file in it traces to an approved keyframe, take and recipe.

### Stage 6: QC helpers
- Review-sheet generator (1:1 crops), face-crop SSIM vs master, first/mid/last drift, flicker/freeze, mouth-audio correlation (port from the box script).
- Display only; humans approve. CONSISTENCY_AND_QC §4.

### Stage 7: Director (after the method is proven)
- **Objective:** topic → `project.json` draft in one structured-output call per step (brief → script → storyboard). Oscar's master prompts are the instructions; validators enforce the rules (shot ≤ max duration, word budget, banned claims, CTA only in the last beat, disclaimer).
- **Reuse:**
  - the YTS Prompt Director structured-output gateway pattern;
  - MarketMonth short-draft fields;
  - `lib/openai.ts` env gate.
- **Fallback:** paste the master prompt into ChatGPT and import the JSON. No API needed.
- **Not:** multiple agents.
- **Acceptance:** a valid project draft that Oscar edits rather than rewrites.

### Stage 8: consistency upgrade (owner decision)
- **Objective:** natural poses and angles of the same person, location re-angles, prop sheets.
- **Candidate:** Qwen-Image-Edit-2511 (Apache-2.0, to verify).
- **Experiment:** fixed test set (master + 6 target poses/scenes), blind comparison against the current method, using the QC method.
- **Acceptance:** better owner scores on naturalness with identity passing.
- **Cursor review #3:** recipe and licence record.

### Stage 9: previz (optional)
- Run the 3D Builder standalone for hard multi-character shots. Store renders as shot references.
- Integrate only if a control model makes the renders steer generation.
