# Developer guide (for Cursor and other LLM agents)

Updated 2026-12-07. Read [AGENTS.md](../AGENTS.md) first for the standing rules (never approve for the owner, snapshot before touching D:, one GPU job at a time, no secrets, MarketMonth/RepoBrain read-only). This file says where the code is and how to change it. Everything here comes from the code, not from plans. For a non-technical walkthrough see [USER_GUIDE.md](USER_GUIDE.md).

## 1. Architecture map

One Next.js 16 app (App Router, TypeScript strict, Tailwind 3, Zod, vitest) on `127.0.0.1`. **Dev:** `npm run dev` → port **5000** (`.next-5000`). **After build:** `npm start` → port **3000**. Do not run two writers against D: at once ([ENGINEERING_BOARD](08-checkpoints/ENGINEERING_BOARD.md)). ComfyUI on `127.0.0.1:8188` runs workflows. All state is JSON/files under `STUDIO_LIBRARY_ROOT` (`D:\AI-Movie-Studio\_library`). No database.

| Folder | What it holds |
|---|---|
| `recipes/<id>/` | `manifest.json` + `workflow.api.json` for each ComfyUI recipe (section 5) |
| `src/lib/projects/` | The production model: `schema.ts`, `store.ts`, `shots.ts`, `refs.ts` (resolve/approve assets), `progress.ts` (step and shot status), `freshness.ts`/`baseline.ts` (stale/edited), `generate.ts` (keyframe/clip run), `storyboard.ts` + `clip-queue.ts` + `gpu-lock.ts` (batch queues), `review.ts` (approvals), `edit-shot.ts`, `attach.ts`, `story.ts`, `cast.ts`, `replace-image.ts`, `motion.ts` (b-roll recipe choice) |
| `src/lib/actors/` | Actors: `schema.ts`, `store.ts`, `reference.ts` (master import), `angles.ts` (reference set), `packs.ts` (optional expression, performance, interaction and outfit tiles), `sample.ts`, `cards.ts`, `approval.ts`, `generate-portrait.ts` |
| `src/lib/voices/`, `scenes/`, `ugc/` | Voice profiles + takes, approved scene images, UGC clips (each has its own approval) |
| `src/lib/production/` | The production contract and one path from plan to graph: `contract.ts` (story scenes, links, start/end states, owners), `resolve.ts` (one resolved shot with sources), `capabilities.ts` (per-recipe), `references.ts` (candidates, slots, roles), `compiler.ts` (image and motion prompts, capability-aware negative), `plan.ts` (`planKeyframe`, `planClip`), `record.ts` (generation records), `inspect.ts` (Generation Inspector), `plan-edit.ts` (scene plan edits) |
| `src/lib/intelligence/` | Mode B planning: `tasks.ts` (concept, story, scenes, shots, review: schemas, validation, owners, budgets), `models.ts` (one model per layer, verified against the key's model list), `orchestrator.ts` (run store, fresh/stale, repair, estimate, assemble and apply through the Director import) |
| `src/lib/knowledge/` | `cards.ts`: knowledge cards in `docs/knowledge/cards/`, selected per layer and task within a character budget, with a sha256 manifest |
| `src/lib/benchmark/` | `harness.ts`: benchmark briefs (`docs/benchmark/briefs`) to frozen dry-run reports; no story-specific code |
| `src/lib/director/` | `parse.ts` (paste format), `apply.ts` (import into project), `llm.ts` (optional OpenAI/Gemini writer, benchmark arm A1; `writerSystemPrompt`, `scoreSystem`), `profiles.ts` (production profile, MAX CUT, which PROFILES.md sections apply) |
| `src/lib/cost/` | `pricing.ts` (verified per-model prices, cached and output rates), `ledger.ts` (append-only AI usage ledger and budget guard: `guardedCall` estimate → reserve → reconcile), `providers.ts` (the only OpenAI/Gemini text and vision calls: `openAiResponse`, `openAiStructured`, `openAiModelIds`, `geminiGenerate`, `visionJpeg`) |
| `src/lib/editor/` | `edl.ts` (cut list; audio from `projects/shots.ts` `voicePlacements`, the one timeline rule the captions also use), `ffmpeg.ts` (args), `render.ts` (render + validation), `media.ts` (probe, `resolveFfmpeg`) |
| `src/lib/quality/` | `approval.ts` (decide, pins, gates), `gates.ts`, `validator.ts`, `promotion.ts` |
| `src/lib/comfy/`, `recipes/` | ComfyUI client/jobs; recipe `load`, `inputs` (keep compatible keys on a recipe switch; refuse unexpected leftovers), `validate` (`patchWorkflow`), `preflight`, `fingerprint` |
| `src/lib/media/` | `hash.ts`, `normalize.ts` (image sniff/size/fit via ffmpeg) |
| `src/app/projects/[id]/` | Pages: `cast`, `story`, `storyboard`, `shots/[shotId]`, `production`, `render` (`review` redirects), `shots/[shotId]/inspect` (Generation Inspector). `src/app/actors/` actor pages |
| `src/components/` | UI. Step screens: `story-editor`, `storyboard-board`, `shot-card`, `cast-picker`, `reference-set`, `replace-image`, `clip-queue`, `render-controls`; shared `ui.tsx` (`StepIntro`, `Panel`, `Chip`) |

### 1a. Task → code (subsystem map)

Use this table before grepping. Tests live beside `src/lib/<area>/` unless noted. HTTP evidence checkpoints may cite an older dev port — trust `package.json` and [AGENTS.md](../AGENTS.md) for ports.

| Subsystem | Primary lib | UI / routes | Tests | Handbook |
|---|---|---|---|---|
| **Projects (schema, store)** | `projects/schema.ts`, `store.ts` | `app/projects/`, `api/projects/` | `projects.test.ts`, `progress.test.ts`, `edit-shot.test.ts` | §2–4; [APPROVAL_GATES](06-production/APPROVAL_GATES.md) |
| **Cast step** | `projects/cast.ts` | `projects/[id]/cast`, `api/projects/[id]/cast` | `story-cast.test.ts` | §3 step 1; [USER_GUIDE](USER_GUIDE.md) |
| **Story step** | `projects/story.ts`, `director/*` | `story`, `api/projects/[id]/story`, `api/director/generate` | `parse.test.ts`, `apply.test.ts`, `llm.test.ts`, `profiles.test.ts` | §3 step 2; [DIRECTOR_PROMPT](06-production/DIRECTOR_PROMPT.md) |
| **Storyboard + keyframes** | `storyboard.ts`, `generate.ts`, `gpu-lock.ts` | `storyboard`, `api/.../shots/.../generate`, `storyboard` queue | `storyboard.test.ts`, `replace-image.test.ts` | §3 step 3; §5–6 |
| **Production + clips** | `clip-queue.ts`, `generate.ts`, `motion.ts` | `production`, `api/.../clips` | `clip-queue.test.ts` | §3 step 4; [LTX_BENCHMARK](06-production/LTX_BENCHMARK.md) |
| **Render / EDL** | `editor/edl.ts`, `render.ts`, `ffmpeg.ts` | `render`, `api/projects/[id]/render` | `editor.test.ts` | §3 step 5; §8 |
| **Approvals / gates** | `quality/approval.ts`, `gates.ts`, `refs.ts` | `api/.../review` on shots, actors, scenes, voices, ugc | `approval.test.ts`, `gates.test.ts`, module `*/approval.test.ts` | [APPROVAL_GATES](06-production/APPROVAL_GATES.md), [APPROVAL_UI](06-production/APPROVAL_UI.md) |
| **Actors + reference set** | `actors/*`, `reference-angles.ts` | `app/actors/`, `api/actors/` | `angles.test.ts`, `reference-angles.test.ts`, `reference.test.ts`, `schema.test.ts`, `approval.test.ts` | §6; [03-studios/actor-studio](03-studios/actor-studio.md) |
| **Voices** | `voices/*` | `app/voices/`, `api/voices/` | `voices/schema.test.ts`, `approval.test.ts`, `engine.test.ts` | [03-studios/voice-studio](03-studios/voice-studio.md) |
| **Scenes** | `scenes/*` | `app/scenes/`, `api/scenes/` | `scenes/approval.test.ts`, `promote.test.ts`, `regenerate.test.ts` | [03-studios/INDEX](03-studios/INDEX.md); [APPROVAL_UI](06-production/APPROVAL_UI.md) |
| **UGC / talking clips** | `ugc/*` | `app/ugc/`, `api/ugc/` | `ugc/*.test.ts` (gate, plan, recipe, frames, promote, movement, schema) | [03-studios/ugc-studio](03-studios/ugc-studio.md) |
| **Locations** | `locations/store.ts`, `schema.ts`, `brief.ts` | `app/scenes/`, `api/locations/` | `locations.test.ts` | Board §A if another agent owns paths |
| **Recipes / ComfyUI** | `recipes/*`, `comfy/*` | (via lib callers) | `fingerprint.test.ts`, `benchmark.test.ts`, `comfy/*.test.ts` | §5; [02-engines/](02-engines/INDEX.md) |
| **Finish (Kandinsky 2x)** | `finish/kandinsky.ts`, `scenes/finish.ts`, `scripts/kandinsky_finish.py` | `api/scenes/[id]/finish`, `components/finish-button.tsx` | `finish/kandinsky.test.ts` | Side venv only (never Comfy env); holds the GPU lock, refuses with a busy ComfyUI queue or <17 GB free VRAM; new `<name>_k2x.png` + `.json` provenance; `scene.finishes[]`. [UPSCALE research §12](07-research/UPSCALE_AND_CUTOUT_RESEARCH.md) |
| **Media utilities** | `media/*` | — | `width.test.ts`, `thumbnail.test.ts`, `wav.test.ts` | §6 replace-image |
| **Contract, references, compiler** | `production/*` | Scenes step (Story scenes), shot page (Scene & continuity), `shots/[shotId]/inspect` | `resolve.test.ts`, `references.test.ts`, `references-flow.test.ts`, `compiler.test.ts`, `inspect.test.ts`, `plan-edit.test.ts` | [ARCHITECTURE_REPORT](08-checkpoints/ARCHITECTURE_REPORT_2026-12-07.md) |
| **Intelligence (mode B)** | `intelligence/*`, `knowledge/cards.ts` | Story step "Plan in steps", `api/projects/[id]/intelligence`, `api/intelligence/models` | `orchestrator.test.ts`, `tasks.test.ts`, `cards.test.ts` | [knowledge README](knowledge/README.md) |
| **Benchmark** | `benchmark/harness.ts` | none (test-run) | `benchmark/harness.test.ts` (frozen reports) | [benchmark README](benchmark/README.md) |
| **Health / roots** | `storage/roots.ts`, `paths.ts` | `api/health` | `roots.test.ts`, `paths.test.ts` | [PATHS](05-engineering/PATHS.md) |
| **AI usage and budget** | `cost/ledger.ts`, `pricing.ts`, `providers.ts`; Gemini TTS in `voices/gemini-tts.ts` | `GET /api/projects/[id]/ai-usage` (totals by task and model, tokens, retries, latency) | `cost/ledger.test.ts`, `cost/paid-calls.test.ts` | §4a |
| **History preserve** | `history/preserve.ts` | CLI `npm run preserve-history` | `preserve.test.ts` | [02-engines/history](02-engines/INDEX.md) |

### API routes (`src/app/api/**/route.ts`)

- Projects: `POST /api/projects`, `GET/PATCH /api/projects/[id]`, `POST /api/projects/director` (create from paste), `/[id]/director` (re-import), `/[id]/story` (PATCH save, POST `{action:"write"|"shots"}`), `/[id]/cast` (GET, PUT), `/[id]/storyboard` (queue: start/cancel/status), `/[id]/clips` (clip queue), `/[id]/render`, `/[id]/media/[...path]`.
- Shots: `/[id]/shots/[shotId]` (PATCH prompt/fields), `/generate` (keyframe or clip, `dryRun`), `/image` (GET target+library; POST upload or library pick), `/review` (`{decision, by, target?: "image"|"media"}`), `/use` (select a version), `/attach`.
- Actors: `/api/actors`, `/[id]`, `/reference` (master upload), `/generate-portrait`, `/angles` (generate/use/review/upload), `/sample` (mp4), `/approve`, `/media/[file]`. Voices: `/api/voices` (+ `/generate`, `/import`, `/approve`, `/takes/[file]/review`). Scenes: `/api/scenes` (+ `/regenerate`, `/image`, `/review`, `/promote`, `/finish` `{creativity: 0|2}` → Kandinsky 2x). UGC: `/api/ugc`.
- Plan and inspect: `GET/PATCH /api/projects/[id]/plan` (story scenes, wardrobe items), `GET /api/projects/[id]/intelligence` (task states, review, estimate, usage; reads only) and `POST` (`{action:"run", task?, paid:true}` or `{action:"apply", dryRun}`), `GET /api/intelligence/models` (layer status) and `POST` (Check models: free GET /v1/models).
- `GET/POST /api/director/generate` (is the AI writer on? write a Director draft; optional `projectId`, `profile`, `brandId`), `POST /api/director/prompt` (the full assembled Director prompt for the manual ChatGPT workflow; no LLM call), `/api/health`.

## 2. `project.json` (`studio.project.v1`, `src/lib/projects/schema.ts`)

`D:\...\_library\projects\<id>\project.json`; shots live inline and only reference assets. Never hand-edit while the app runs; use `writeProject` (validates and writes atomically).

| Field | Meaning |
|---|---|
| `id`, `displayName`, `brandId`, `objective` | identity; `objective` holds the Story "notes" |
| `format` | `durationS, width, height, fps, maxCutS` (target frame, pacing rule) |
| `brief` | `topic, hook, hookOptions, claims[{id,text,source,verified}], disclaimer, cta, ...` |
| `script` | `lines[{id, speaker, narration, voiceDirection}]` and `approval` (reset whenever lines change) |
| `cast` | `[{actorId, voiceId, role}]`; the first is the lead. Empty means "derive from the shots' `refs.characterId`" |
| `masters` | locked character/voice/location/prop references |
| `shots[]` | see below |
| `edit` | `cuts[]`, `audio[]`, `maxZoom`, `fontFile`, `textStyle`, `videoFilter`, `encode` |
| `renders[]` | versioned render records (file, sha256, preview flag, EDL file, `inputs` stamp, validation) |
| `history[]` | audit trail of changes |

Shot: `id, order, beat, durationS, technique` (`talking` | `broll-i2v` | `still-motion` | `graphic`), `lineIds, claimIds, onScreenText, camera, refs{characterId, voiceId, masterIds}`, `imagePrompt, motionPrompt, negativePrompt`, `startImage` / `endImage` / `audio` (an `AssetRef`: kind `scene|ugc|voiceTake|file`, id or file, `sha256`, `version`), `recipe{id, inputs}` (keyframe recipe), `motionRecipeId`, `candidates[]` (image versions, a `Take`), `takes[]` (clip versions), `selectedTakeId`, `approval` (the selected clip/media), `imageApproval` (the start image when it is a project file), `director` (the importer's copy of its fields, for "edited" flags), `notes`. A `Take` may carry an optional `grade` (`by`, `at`, `marks{shots,lines,sync,same}` = hit/half/miss, `defects[]`, `next`, `note`): learning evidence only, never read by a gate and never an approval. `style.profile` (free-form record) picks the production profile.

`Take`: `takeId, recipeId, recipeFingerprint, promptId, seed, experimental, sourceHash` (hash of the inputs it was made from), `source` (`upload` | `library` | null = generated).

## 3. The five steps and the code behind each

Order in `lib/projects/progress.ts` (`STEPS`, `stepsFrom`); stepper in `components/project-stepper.tsx`.

1. **Cast** (`/projects/[id]/cast`, `lib/projects/cast.ts`, `components/cast-picker.tsx`). `setCast` validates actors/voices, stores `project.cast`, and `applyCast` fills EMPTY `characterId`/`voiceId` on talking shots from the lead. It never overrides a shot that already names an actor (its scene image was made for that actor). Keyframes with recipe `qwen-image-edit-2511-reference` use the shot actor's master as the image input (`actorMasterFor` in `generate.ts`).
2. **Story** (`/story`, `lib/projects/story.ts`, `components/story-editor.tsx`, `components/story-sheet.tsx`, `/api/projects/[id]/story`). The sheet (`storySheet`) is a read-only grouping of the saved script, beats and shots; edits stay in the script box and on each shot page. `saveStory` stores topic/hook/notes and the plain-text script (`linesFromText` keeps line ids stable). "Write the story" calls `directorLlm()` + `generateDirector` + `importDirector` (needs a key; otherwise a friendly message and the user can type or paste). An approved script is kept on apply: the plan may add scenes, shots and beats, and it does not rewrite the spoken lines. `importDirectorDoc` applies `paceProject` to `format.maxCutS` (about 3 s for Shorts, about 6 s for cinematic-short). Mode B apply and the writer use that same import; they do not pace again. The draft pipeline's pacing step still splits long spoken lines. `addMissingShots` adds a quick `still-motion` shot per uncovered line. The Director paste, claims, hook options and JSON editor sit under "Advanced" (`DirectorPaste`, `PlanEditor`).
3. **Storyboard** (`/storyboard`, `lib/projects/storyboard.ts`, `components/storyboard-board.tsx`, `shot-card.tsx`). "Create storyboard" = `POST story {action:"shots"}` then the storyboard queue (`startStoryboard`, sequential, claims the GPU lock). Each card: PATCH the prompt, then `POST generate {step:"keyframe"}` for that one shot (new candidate), version arrows (`/use`), Approve (`/review target:"image"` for file images; scene images use the scene's own review with checks), Replace image (section 6). Lock chips on the card (`lockTagsFromResolved`) use the same resolved shot as the Generation Inspector (scene wardrobe, set and light). Generate blockers still come from `lockIssues` / `shotLocks`.
4. **Production** (`/production`, `lib/projects/clip-queue.ts`, `generate.ts`, `motion.ts`). Voice takes are reviewed in the Voices module; clips run through `startClips` (sequential; talking = LTX-2.5 two-stage benchmark B1 `PROVEN_TALKING`; b-roll = `ltx-2.5-i2v` (default), `minimax-h3-i2v` (MiniMax H3, best local motion realism, 24 fps on a 17k+5 frame grid, minimum 124 frames, with its own soundscape) or the a2v recipe; per shot via `motionRecipeId`). Talking clips condition on the shot's start image: a scene still, or a project-file still (Replace image); they fall back to the actor portrait only when there is no start image. Splitting a long talking shot (`splitTalkingShots`) keeps that still on every part. Clips are refused unless the start image and audio are approved, unless `experimental` (those can never be approved).
5. **Render** (`/render`, `lib/editor/*`). `buildEdl` (cuts, audio, checks) -> `buildFfmpegArgs` -> one ffmpeg run -> probe/decode/loudness validation stored in `renders[]` with `inputs` = `renderInputsHash` (plan + selected image/clip versions + voice + captions + audio settings + encode + cuts). Media and freshness checks are listed once per shot (two cuts of one unapproved take are one row); distinct failures stay. Render stays "done" only while that stamp still matches and the same gates a new final would face still pass. Previews are marked `_preview` and never count as the final.

## 4. Versioning, stale and approval rules

- Nothing is overwritten. New image/clip/angle/sample = next version file (`writeBufferExclusive`); old ones stay and can be selected again.
- Approval is a record `{status, by, at, pins}` (`quality/approval.ts`). `decide` pins the sha256 of the approved file; `effectiveApproval` downgrades to pending if the file's hash differs. Pin names: `shot.image` (`IMAGE_PIN`), `SHOT_TAKE_PIN` (clip/media), `actor.angle` (`ANGLE_PIN`), `script.lines` (`SCRIPT_PIN`). Only a human decision through a review endpoint sets `approved`; replacing or switching a version resets it. `decide` refuses the automated reviewer name (`AUTOMATED_REVIEWER`), and `effectiveApproval` treats any older decision by it as awaiting review (D16).
- Automated checks report, never decide: identity (`Take.identity`), still (`Take.stillCheck`) and clip OCR (`Take.textCheck`) store `{ok, why, error, at}`; a check that could not run is `ok: false, error: true` ("not checked"). Nothing remakes, approves or rejects on a check result. Voice takes keep `pending_review` with the measured checks in the shot's audio note.
- `startImageApproved(p, shot)` (`refs.ts`) is the single question "is this shot's start image approved?": scene refs use the scene's approval and checks; file refs use `imageApproval` pinned to the hash (a legacy `shot.approval` counts only when the edit media is that same image).
- Stale (D13): each candidate and take stores `sourceHash` (`v2:` prefix), computed by `production/plan.ts` (`keyframeSource` / `clipSource` in `baseline.ts`) from what reaches the model: the compiled prompt, the negative when the recipe sends one, the routed recipe and its fingerprint, the inputs, and each reference slot's identity; clips add the motion prompt, movement, motion recipe, start-image and audio sha. Generation and `shotFreshness` use the same functions. Stale media in use fails the EDL gate (`freshnessChecks`) and is not "approved" on the dashboard. Hashes without `v2:` are "unknown" (or "stale" if their stored prompt differs), never "fresh"; owner-supplied images carry no hash.
- Step status (`progress.ts`, `components/step-status.tsx`): Not started / Generated or in progress / Awaiting review / Stale or blocked / Ready for final production / Approved, with a legend on the home page and the stepper. A file existing is not completion.
- Gates: `shotStatus` (`progress.ts`) gives per-shot `image`, `audio`, `clip`, `ready`; steps are `done` only from these.

### 4a. AI usage ledger and budget

- Every paid AI call (Director writer and scorer, topics, brand fill, cast/location suggestions, script polish, still and identity checks, Gemini TTS) goes through `guardedCall` in `src/lib/cost/ledger.ts`. `paid-calls.test.ts` fails if a provider endpoint appears anywhere else.
- Scope: a call made for a project is charged to `<project>/ai-ledger.jsonl` (one video), including the title call that starts that project. Calls with no project (brand fill, idea lists, a standalone Director draft) go to `_library/ai-ledger/studio.jsonl`.
- Budget per video: target **$0.50**, maximum **$1.00** (`DEFAULT_BUDGET`). Before a call the worst case (estimated input tokens × input rate + `max_output_tokens` × output rate, reasoning included) is reserved; if spent + in-flight + this reservation would pass the maximum, the call is refused before anything is sent. Past the target, `ledgerTotals(...).overTarget` is true.
- Conservative settling: exact cost from the reply's usage (cached input at the cached rate); no usage, a network failure or a 5xx is charged the full reservation (`unknownUsd`); a reservation with no settle line (crash, restart) stays counted; only a provider 4xx rejection settles at zero. A model with no entry in `pricing.ts` is refused.
- The ledger is append-only and never reset by retries or restarts. Raising a project's allowance is an owner decision and has no control yet.

## 5. ComfyUI recipe system

A recipe is `recipes/<id>/{manifest.json, workflow.api.json}`. The manifest has `id, version, status ("active"), fingerprint, requiredNodes, requiredModels, modelIds, outputNode, identityMethod, targets` (name -> `{node, input}`: the only inputs the app may change) and `source`. `patchWorkflow` (`recipes/validate.ts`) refuses any key not in `targets`, partner/API nodes, and a fingerprint mismatch (hash of the graph minus target values). `runWorkflow` queues it and waits. Every image and video entry claims the one in-process GPU lock (`holdGpu` in `projects/gpu-lock.ts`, the same lock as the storyboard, clip and voice queues) and `assertQueueIdle` then refuses when ComfyUI is busy or a finish job holds the lock. The lock is released when the job finishes or throws. `uploadUnique` puts inputs in ComfyUI's input folder.

- **Add a recipe**: export the workflow in API format, create the folder, write `manifest.json` (copy a sibling), set `targets` to the node inputs you will patch, compute the fingerprint with `computeWorkflowFingerprint` (`recipes/fingerprint.ts`; there is a test pattern in `fingerprint.test.ts`), list `requiredNodes`/`requiredModels`, then call it from a lib the way `generate.ts` or `actors/angles.ts` does. No new models, nodes or paid nodes without the owner.
- **Modify a recipe**: change the graph, recompute the fingerprint, bump `version`, run its tests and a dry run (`dryRun:true` returns the patched graph without touching ComfyUI).
- Recipes in use: `z-image-turbo-portrait` (images from text), `z-image-turbo-facelock-inpaint`, `qwen-image-edit-2511-reference` (identity from the actor master only; used for storyboard keyframes with an actor and for reference-set angles), `ltx-2.5-i2v`, `minimax-h3-i2v`, `ltx-2.5-a2v-two-stage`, `ltx-2.5-talking-clip`. Saved but not wired to a step yet: `minimax-h3-ref2va` (multi-shot reference-to-video with voice; one graded test, see reference/MODEL_EVIDENCE).

## 6. Replace image, reference sets and samples

- `lib/projects/replace-image.ts` `replaceShotImage(projectId, shotId, {kind:"upload"|"library", ...})`: sniffs PNG/JPG/WEBP (`media/normalize.ts`, 30 MB limit), fits to the shot's target size with ffmpeg (cover crop; `targetSize` = recipe width/height or the frame rounded up to 32, 1088x1920 for 1080x1920), then adds a NEW version. Scene shots go through `replaceSceneImage` (next scene version); file shots write `stills/uploads/<shot>-<stamp>-<hash6>.png`. The previous image is kept as a candidate, `Take.source` is `upload`/`library`, image approval resets, and clips made from the old image become stale on their own. Library picks copy bytes (no shared approval between shots). Route: `/api/projects/[id]/shots/[shotId]/image`; UI: `components/replace-image.tsx` (button, drag-drop, library picker) on the card and shot page.
- `lib/actors/angles.ts`: eight angles (`ANGLES` in `actors/schema.ts`: front, 3/4 left, 3/4 right, profile, back, full body, full body left side, full body right side; "left/right" = the side of the frame the face points to). `generateAngle` always uses the master only (no chaining) with `ANGLE_PROMPTS`; dry run returns the graph. Versioned per angle, approval pinned to the file; an angle is `stale` if the master changed.
- Supplemental tiles (`lib/actors/packs.ts`, `Actor.packs`, `Shot.supplement`): expression (6), performance (4; standing is the existing full-body angle), interaction (3), and outfit kits chosen by `casting.categories` (`fitness`, `everyday`). Defined and shown on the actor page. No generator and no files yet. A keyframe uses one approved tile only when `shot.supplement` names it. An explicit id wins over expression words. An empty expression id may match one phrase; a bare "smile", no match, or a contradiction such as "serious smile" selects nothing and the dry run reports `conflict` (a real run refuses before the GPU lock). The master stays image 1. If the master, that tile, a shown product and a wide-shot location plate need more slots than the recipe has, the conflict names them and nothing required is dropped quietly. Shots with `supplement: null` keep the previous selection, except a wide shot of a person now also selects an available location plate. `casting.profile` holds sheet facts (height, body, hair, eyes, skin, style, occupation). Older actor and shot files parse with empty packs, categories and profile, and `supplement: null`. A null supplement is left out of the contract hash, so existing renders stay current until a shot actually names a tile.
- Casting (`Actor.casting`, `CastingSchema`): `goodFor`, `tags`, `ethnicity`, `ageRange`, `gender`, `bio`, `vibe`, `bestFormats`, `voice` (recommended voice: provider, voice name, style). Edit with `PATCH /api/actors/[id] {casting, displayName?, appearance?, personality?}` (`updateCasting`, `updateActorText`; images and approvals untouched).
- Pickers (`components/media-picker.tsx`, modelled on HeyGen's avatar/background pickers): tabs, search, facet dropdowns, dense 9:16 tile grid (hover plays the sample), sticky detail panel. Used by the actor library and Cast step (`ActorLibraryGrid`, `CastPicker`, `ActorDetail` in `actor-card.tsx`; facets Gender/Age/Look/Use case/Format) and the Scenes library (`components/scene-picker.tsx`).
- Cast voice: picking an actor in the Cast step attaches their own voice at once (linked profile, else the first voice made for them); the panel's "Voice in this project" select changes it; `PUT /api/projects/[id]/cast` stores `voiceId` per member.
- Talking-shot movement (`Shot.movement`: calm / natural / expressive, default natural): one line from `MOVEMENT_LINES` (`lib/ugc/schema.ts`) is appended to the A2V prompt (`withMovement`, used in `ugc/plan.ts`). Edited in the shot editor (talking shots only). No new model.
- Mouth check (`lib/quality/mouth.ts` + `scripts/quality/mouth_motion.py`, PyAV + numpy in the ComfyUI Python, no face model): strongest 2-8 Hz brightness flicker of a 6x6 block in the face area. Calibrated: real LTX-2.5 A2V samples 36-110, frozen copies < 0.1; threshold 15. `generateTalking` runs it after each take, writes `mouth_check.json` beside the clip and puts the result in the take note; a flagged take is retried ONCE with a new seed (not when a seed was given). Both takes stay; nothing is approved automatically.
- Actor reference video (`Actor.referenceVideo`, `POST /api/actors/[id]/reference-video`, `setActorReferenceVideo`): optional MP4, versioned `reference_video_vN.mp4`, shown on the actor page. Stored only; not used to drive generation yet.
- Approved reference angles in keyframes (`lib/actors/reference-angles.ts`): for a shot on `qwen-image-edit-2511-reference` with an actor, `generateKeyframe` picks up to two APPROVED, current angles by framing (`anglePreference`: full body / side / back / close-up) and switches to `qwen-image-edit-2511-multiref` (same graph, plus image2/image3 on both TextEncodeQwenImageEditPlus nodes; the master is still image 1 and the canvas). No approved angles → unchanged single-reference recipe. The take's `settings.referenceAngles` records which were used. Video recipes (LTX-2.5 I2V/A2V) take one start image only, so identity reaches clips through the keyframe.
- `lib/actors/sample.ts`: one MP4 sample per actor (`sample_vN.mp4`) played on hover in the Cast grid.

## 7. Director paste format and parser

Spec: [06-production/DIRECTOR_PROMPT.md](06-production/DIRECTOR_PROMPT.md). `director/parse.ts` is pure: labelled sections (`SHOT n`, `UPPERCASE KEY: value`, headings as whole lines), also MarketMonth `SCENE n` blocks; unknown sections are reported and dropped; validation fails closed. `apply.ts` `planFromDirector`/`importDirector`/`importDirectorDoc` merge into a project (dry run first; keeps edits via `shot.director` baselines) and then pace to `format.maxCutS`. `llm.ts` `directorLlm()` reads the provider switches (names in section 9) and `generateDirector` drafts + self-scores + repairs.

**What the Director receives (runtime creative instructions).** `llm.ts` `writerSystemPrompt` builds the system prompt = DIRECTOR_PROMPT (PROMPT START…END) + [WRITER_PACK](reference/WRITER_PACK.md) (universal) + one `## PROFILE` from [PROFILES](reference/PROFILES.md) with its MAX CUT, `## RULES health-and-claims` only for health brands/topics, `## BRAND <id>` only for that brand (`profiles.ts` `directorContext`). The user message carries the subject and the project facts (`write-story.ts` `storyFacts`: owner notes, script, brand profile, cast, locations, continuity). The red-team scorer (`scoreSystem`) is brand-neutral and gets the same brand rules and MAX CUT. Idea suggestions (`start.ts` `ideaReference`) get chosen sections, not a character cut. The manual ChatGPT workflow gets the identical text from `POST /api/director/prompt` (button "Copy full Director prompt for ChatGPT" in `DirectorPaste`). Profile: `project.style.profile`, else the brand default; the project's `format.maxCutS` is set from it at start and from `MAX CUT` on import. Engineering instructions for coding agents (AGENTS.md, this guide) are never sent to the Director.

## 8. Edit and render pipeline

`edit.cuts` empty = one full-length cut per shot. `edit.audio[]` placements (`ref`, `startS`, `inS`, `gainDb`, optional `durationS`) override the default; a placement with `durationS` plays only that span with short fades, e.g. a B-roll clip's own ambience at about -18 dB under one cut (a `file` ref to `shots/<id>/<take>.mp4`). `buildEdl` (`editor/edl.ts`) resolves media (selected take, or still image + zoom/pan), checks `maxCutS`, audio placement (default: each shot's audio at its first cut so lips stay in sync). Gate rows are unique by label and reason, so two cuts of one shot do not hide a different shot's failure. `render.ts` refuses unapproved/changed inputs unless preview, runs ffmpeg once, then probes, decodes and measures loudness (target `edit.encode.loudnessI`), and stores the result, EDL file and `renderInputsHash` (`contract.ts`). `contractRevision` is the plan (including cuts); the render stamp also covers selected takes, start images, voice files, captions, audio placements and encode settings. An older final without a matching stamp is not current.

## 9. Environment variables (names only; never print or read values)

`STUDIO_LIBRARY_ROOT`, `STUDIO_APP_ROOT`, `STUDIO_COMFY_URL`, `STUDIO_COMFY_DESKTOP_ROOT`, `STUDIO_FFMPEG`, `STUDIO_BROLL_RECIPE`, `STUDIO_TTS_PYTHON`, `STUDIO_VALIDATOR_PYTHON`, `STUDIO_HISTORY_PRESERVE`, `STUDIO_GEMINI_ENABLED`, `STUDIO_OPENAI_ENABLED`, `STUDIO_DIRECTOR_MODEL`, `STUDIO_DIRECTOR_SCORE_MODEL`, `STUDIO_DIRECTOR_TOPICS_MODEL`, `STUDIO_DIRECTOR_BRAND_MODEL`, `STUDIO_DIRECTOR_ACTORS_MODEL`, `STUDIO_DIRECTOR_GEMINI_MODEL`, `STUDIO_GEMINI_TTS`, `STUDIO_GEMINI_TTS_MODEL`, `GEMINI_API_KEY`, `OPENAI_API_KEY`. Machine-specific values live in `.env.local` (gitignored). Roots are resolved in `src/lib/storage/roots.ts`.

## 10. Run and test

```bash
npm run dev          # 127.0.0.1:5000 (desktop shortcut)
npm start            # 127.0.0.1:3000 after build
npm run typecheck && npm run lint && npm test
```
Tests use a throwaway library (`lib/testing/library-fixture.ts`, `project-fixture.ts`) and mock the ComfyUI client; they never touch D:. On a non-Windows box set `STUDIO_APP_ROOT` to the repo; `roots.test.ts` has 2 Windows-path tests that only pass on Windows. Do not restart the dev server while a GPU job runs.

## 11. Common tasks

- **Add a field to a shot/project**: add it to `schema.ts` with a `.default(...)` (old files must still parse); if the Director import writes it, add it to `DIRECTOR_FIELDS`; update fixtures in `lib/testing/`, the page that shows it and its PATCH handler (`edit-shot.ts`); add a test.
- **Add a recipe**: section 5, then a lib function + route + dry-run test.
- **Change a page**: page files are server components that call `loadProject`/`loadProgress` and pass plain data to client components in `src/components/`. Put user-visible step text in a `StepIntro`; keep words plain (no env var names or JSON on first view). Reuse existing APIs.
- **Add an approval gate**: use `decide` with a new pin name and check it with `effectiveApproval`/`enforceGate`; never add code that approves on its own.

## 12. Known limitations

- Writing the story needs an LLM key; without it the user types or pastes. A typed script gets quick silent `still-motion` shots; talking presenter shots need the Director format (paste or "Write the story").
- Cast: one lead actor fills empty talking shots; a per-shot actor override has no UI (edit `refs.characterId` in the shot JSON/advanced editor). Existing shots that already name an actor keep it.
- Scene-based images need the scene's quality checks to approve; file images use the simple approve.
- Replace image: no EXIF orientation handling; no manual crop (centre cover-fit); one file per request.
- One GPU job at a time; storyboard/clip queues are in-memory (a dev-server restart drops the queue status, not the files).
- Reference-set quality depends on Qwen-Image-Edit-2511 (back/profile views may drift; approve per angle). Approved angles can augment keyframes via multiref (§6); LTX clip recipes still take one start image.
- Voices: Gemini audio is imported, not generated in-app; the local Qwen3-TTS engine is the only in-app voice.
- Mode B needs each layer's model verified (Check models) and the paid OpenAI switch; nothing substitutes another model.
- Benchmark reports are frozen: a planner, compiler, reference or recipe change fails `benchmark/harness.test.ts` until re-frozen with `UPDATE_BENCHMARK=1`.

## 13. Improvement backlog (priority order)

1. Per-shot actor override and a "use this reference angle" input for keyframes (3/4 and profile shots).
2. Talking shots without the Director paste: build them from the typed script plus the cast voice.
3. Manual crop/zoom in Replace image; EXIF orientation.
4. A faster side-by-side review queue (never a bulk auto-approve).
5. Persist queue state (storyboard/clips) so a restart can resume.
6. Voice generation in-app for the cast voice (when approved by the owner), and picking a voice in Cast without leaving the page.
7. Render page: per-cut editing UI (the schema already supports zoom, focus, pan).
8. Playwright smoke test of the five pages against a temp library.
