# Developer guide (for Cursor and other LLM agents)

Updated 2026-12-02. Read [AGENTS.md](../AGENTS.md) first for the standing rules (never approve for the owner, snapshot before touching D:, one GPU job at a time, no secrets, MarketMonth/RepoBrain read-only). This file says where the code is and how to change it. Everything here comes from the code, not from plans. For a non-technical walkthrough see [USER_GUIDE.md](USER_GUIDE.md).

## 1. Architecture map

One Next.js 16 app (App Router, TypeScript strict, Tailwind 3, Zod, vitest) on `127.0.0.1:3000`; ComfyUI on `127.0.0.1:8188` runs workflows. All state is JSON/files under `STUDIO_LIBRARY_ROOT` (`D:\AI-Movie-Studio\_library`). No database.

| Folder | What it holds |
|---|---|
| `recipes/<id>/` | `manifest.json` + `workflow.api.json` for each ComfyUI recipe (section 5) |
| `src/lib/projects/` | The production model: `schema.ts`, `store.ts`, `shots.ts`, `refs.ts` (resolve/approve assets), `progress.ts` (step and shot status), `freshness.ts`/`baseline.ts` (stale/edited), `generate.ts` (keyframe/clip run), `storyboard.ts` + `clip-queue.ts` + `gpu-lock.ts` (batch queues), `review.ts` (approvals), `edit-shot.ts`, `attach.ts`, `story.ts`, `cast.ts`, `replace-image.ts`, `motion.ts` (b-roll recipe choice) |
| `src/lib/actors/` | Actors: `schema.ts`, `store.ts`, `reference.ts` (master import), `angles.ts` (reference set), `sample.ts`, `cards.ts`, `approval.ts`, `generate-portrait.ts` |
| `src/lib/voices/`, `scenes/`, `ugc/` | Voice profiles + takes, approved scene images, UGC clips (each has its own approval) |
| `src/lib/director/` | `parse.ts` (paste format), `apply.ts` (import into project), `llm.ts` (optional OpenAI/Gemini writer) |
| `src/lib/editor/` | `edl.ts` (cut list), `ffmpeg.ts` (args), `render.ts` (render + validation), `media.ts` (probe, `resolveFfmpeg`) |
| `src/lib/quality/` | `approval.ts` (decide, pins, gates), `gates.ts`, `validator.ts`, `promotion.ts` |
| `src/lib/comfy/`, `recipes/` | ComfyUI client/jobs; recipe `load`, `validate` (`patchWorkflow`), `preflight`, `fingerprint` |
| `src/lib/media/` | `hash.ts`, `normalize.ts` (image sniff/size/fit via ffmpeg) |
| `src/app/projects/[id]/` | Pages: `cast`, `story`, `storyboard`, `shots/[shotId]`, `production`, `render` (`review` redirects). `src/app/actors/` actor pages. `/productions`, `/lab` are legacy |
| `src/components/` | UI. Step screens: `story-editor`, `storyboard-board`, `shot-card`, `cast-picker`, `reference-set`, `replace-image`, `clip-queue`, `render-controls`; shared `ui.tsx` (`StepIntro`, `Panel`, `Chip`) |

### API routes (`src/app/api/**/route.ts`)

- Projects: `POST /api/projects`, `GET/PATCH /api/projects/[id]`, `POST /api/projects/director` (create from paste), `/[id]/director` (re-import), `/[id]/story` (PATCH save, POST `{action:"write"|"shots"}`), `/[id]/cast` (GET, PUT), `/[id]/storyboard` (queue: start/cancel/status), `/[id]/clips` (clip queue), `/[id]/render`, `/[id]/media/[...path]`.
- Shots: `/[id]/shots/[shotId]` (PATCH prompt/fields), `/generate` (keyframe or clip, `dryRun`), `/image` (GET target+library; POST upload or library pick), `/review` (`{decision, by, target?: "image"|"media"}`), `/use` (select a version), `/attach`.
- Actors: `/api/actors`, `/[id]`, `/reference` (master upload), `/generate-portrait`, `/angles` (generate/use/review/upload), `/sample` (mp4), `/approve`, `/media/[file]`. Voices: `/api/voices` (+ `/generate`, `/import`, `/approve`, `/takes/[file]/review`). Scenes: `/api/scenes` (+ `/regenerate`, `/image`, `/review`, `/promote`). UGC: `/api/ugc`.
- `GET/POST /api/director/generate` (is the AI writer on? write a Director draft), `/api/health`.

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
| `renders[]` | versioned render records (file, sha256, preview flag, EDL file, validation) |
| `history[]` | audit trail of changes |

Shot: `id, order, beat, durationS, technique` (`talking` | `broll-i2v` | `still-motion` | `graphic`), `lineIds, claimIds, onScreenText, camera, refs{characterId, voiceId, masterIds}`, `imagePrompt, motionPrompt, negativePrompt`, `startImage` / `endImage` / `audio` (an `AssetRef`: kind `scene|ugc|voiceTake|file`, id or file, `sha256`, `version`), `recipe{id, inputs}` (keyframe recipe), `motionRecipeId`, `candidates[]` (image versions, a `Take`), `takes[]` (clip versions), `selectedTakeId`, `approval` (the selected clip/media), `imageApproval` (the start image when it is a project file), `director` (the importer's copy of its fields, for "edited" flags), `notes`.

`Take`: `takeId, recipeId, recipeFingerprint, promptId, seed, experimental, sourceHash` (hash of the inputs it was made from), `source` (`upload` | `library` | null = generated).

## 3. The five steps and the code behind each

Order in `lib/projects/progress.ts` (`STEPS`, `stepsFrom`); stepper in `components/project-stepper.tsx`.

1. **Cast** (`/projects/[id]/cast`, `lib/projects/cast.ts`, `components/cast-picker.tsx`). `setCast` validates actors/voices, stores `project.cast`, and `applyCast` fills EMPTY `characterId`/`voiceId` on talking shots from the lead. It never overrides a shot that already names an actor (its scene image was made for that actor). Keyframes with recipe `qwen-image-edit-2511-reference` use the shot actor's master as the image input (`actorMasterFor` in `generate.ts`).
2. **Story** (`/story`, `lib/projects/story.ts`, `components/story-editor.tsx`, `/api/projects/[id]/story`). `saveStory` stores topic/hook/notes and the plain-text script (`linesFromText` keeps line ids stable). "Write the story" calls `directorLlm()` + `generateDirector` + `importDirector` (needs a key; otherwise a friendly message and the user can type or paste). `addMissingShots` adds a quick `still-motion` shot per uncovered line. The Director paste, claims, hook options and JSON editor sit under "Advanced" (`DirectorPaste`, `PlanEditor`).
3. **Storyboard** (`/storyboard`, `lib/projects/storyboard.ts`, `components/storyboard-board.tsx`, `shot-card.tsx`). "Create storyboard" = `POST story {action:"shots"}` then the storyboard queue (`startStoryboard`, sequential, claims the GPU lock). Each card: PATCH the prompt, then `POST generate {step:"keyframe"}` for that one shot (new candidate), version arrows (`/use`), Approve (`/review target:"image"` for file images; scene images use the scene's own review with checks), Replace image (section 6).
4. **Production** (`/production`, `lib/projects/clip-queue.ts`, `generate.ts`, `motion.ts`). Voice takes are reviewed in the Voices module; clips run through `startClips` (sequential; talking = LTX-2.5 two-stage benchmark B1 `PROVEN_TALKING`; b-roll = `ltx-2.5-i2v` or the a2v recipe). Clips are refused unless the start image and audio are approved, unless `experimental` (those can never be approved).
5. **Render** (`/render`, `lib/editor/*`). `buildEdl` (cuts, audio, checks) -> `buildFfmpegArgs` -> one ffmpeg run -> probe/decode/loudness validation stored in `renders[]`. Final renders require every shot approved and current (`enforceGate`); previews are marked `_preview`.

## 4. Versioning, stale and approval rules

- Nothing is overwritten. New image/clip/angle/sample = next version file (`writeBufferExclusive`); old ones stay and can be selected again.
- Approval is a record `{status, by, at, pins}` (`quality/approval.ts`). `decide` pins the sha256 of the approved file; `effectiveApproval` downgrades to pending if the file's hash differs. Pin names: `shot.image` (`IMAGE_PIN`), `SHOT_TAKE_PIN` (clip/media), `actor.angle` (`ANGLE_PIN`). Only a human decision through a review endpoint sets `approved`; replacing or switching a version resets it.
- `startImageApproved(p, shot)` (`refs.ts`) is the single question "is this shot's start image approved?": scene refs use the scene's approval and checks; file refs use `imageApproval` pinned to the hash (a legacy `shot.approval` counts only when the edit media is that same image).
- Stale: each take stores `sourceHash` (`clipSource` in `baseline.ts`) of prompt, recipe, start-image sha and (talking) audio sha. `shotFreshness` recomputes it, so a clip made from an older image shows "out of date" automatically; candidates go stale when the prompt changed.
- Gates: `shotStatus` (`progress.ts`) gives per-shot `image`, `audio`, `clip`, `ready`; steps are `done` only from these.

## 5. ComfyUI recipe system

A recipe is `recipes/<id>/{manifest.json, workflow.api.json}`. The manifest has `id, version, status ("active"), fingerprint, requiredNodes, requiredModels, modelIds, outputNode, identityMethod, targets` (name -> `{node, input}`: the only inputs the app may change) and `source`. `patchWorkflow` (`recipes/validate.ts`) refuses any key not in `targets`, partner/API nodes, and a fingerprint mismatch (hash of the graph minus target values). `runWorkflow` queues it and waits; `assertQueueIdle` refuses to start when ComfyUI is busy; `uploadUnique` puts inputs in ComfyUI's input folder.

- **Add a recipe**: export the workflow in API format, create the folder, write `manifest.json` (copy a sibling), set `targets` to the node inputs you will patch, compute the fingerprint with `computeWorkflowFingerprint` (`recipes/fingerprint.ts`; there is a test pattern in `fingerprint.test.ts`), list `requiredNodes`/`requiredModels`, then call it from a lib the way `generate.ts` or `actors/angles.ts` does. No new models, nodes or paid nodes without the owner.
- **Modify a recipe**: change the graph, recompute the fingerprint, bump `version`, run its tests and a dry run (`dryRun:true` returns the patched graph without touching ComfyUI).
- Recipes in use: `z-image-turbo-portrait` (images from text), `z-image-turbo-facelock-inpaint`, `qwen-image-edit-2511-reference` (identity from the actor master only; used for storyboard keyframes with an actor and for reference-set angles), `ltx-2.5-i2v`, `ltx-2.5-a2v-two-stage`, `ltx-2.5-talking-clip`.

## 6. Replace image, reference sets and samples

- `lib/projects/replace-image.ts` `replaceShotImage(projectId, shotId, {kind:"upload"|"library", ...})`: sniffs PNG/JPG/WEBP (`media/normalize.ts`, 30 MB limit), fits to the shot's target size with ffmpeg (cover crop; `targetSize` = recipe width/height or the frame rounded up to 32, 1088x1920 for 1080x1920), then adds a NEW version. Scene shots go through `replaceSceneImage` (next scene version); file shots write `stills/uploads/<shot>-<stamp>-<hash6>.png`. The previous image is kept as a candidate, `Take.source` is `upload`/`library`, image approval resets, and clips made from the old image become stale on their own. Library picks copy bytes (no shared approval between shots). Route: `/api/projects/[id]/shots/[shotId]/image`; UI: `components/replace-image.tsx` (button, drag-drop, library picker) on the card and shot page.
- `lib/actors/angles.ts`: eight angles (`ANGLES` in `actors/schema.ts`: front, 3/4 left, 3/4 right, profile, back, full body, full body left side, full body right side; "left/right" = the side of the frame the face points to). `generateAngle` always uses the master only (no chaining) with `ANGLE_PROMPTS`; dry run returns the graph. Versioned per angle, approval pinned to the file; an angle is `stale` if the master changed.
- Casting (`Actor.casting`, `CastingSchema`): `goodFor`, `tags`, `ethnicity`, `ageRange`, `gender`, `bio`, `vibe`, `bestFormats`, `voice` (recommended voice: provider, voice name, style). Edit with `PATCH /api/actors/[id] {casting, displayName?, appearance?, personality?}` (`updateCasting`, `updateActorText`; images and approvals untouched).
- Pickers (`components/media-picker.tsx`, modelled on HeyGen's avatar/background pickers): tabs, search, facet dropdowns, dense 9:16 tile grid (hover plays the sample), sticky detail panel. Used by the actor library and Cast step (`ActorLibraryGrid`, `CastPicker`, `ActorDetail` in `actor-card.tsx`; facets Gender/Age/Look/Use case/Format) and the Scenes library (`components/scene-picker.tsx`).
- Cast voice: picking an actor in the Cast step attaches their own voice at once (linked profile, else the first voice made for them); the panel's "Voice in this project" select changes it; `PUT /api/projects/[id]/cast` stores `voiceId` per member.
- Talking-shot movement (`Shot.movement`: calm / natural / expressive, default natural): one line from `MOVEMENT_LINES` (`lib/ugc/schema.ts`) is appended to the A2V prompt (`withMovement`, used in `ugc/plan.ts`). Edited in the shot editor (talking shots only). No new model.
- Mouth check (`lib/quality/mouth.ts` + `scripts/quality/mouth_motion.py`, PyAV + numpy in the ComfyUI Python, no face model): strongest 2-8 Hz brightness flicker of a 6x6 block in the face area. Calibrated: real LTX-2.5 A2V samples 36-110, frozen copies < 0.1; threshold 15. `generateTalking` runs it after each take, writes `mouth_check.json` beside the clip and puts the result in the take note; a flagged take is retried ONCE with a new seed (not when a seed was given). Both takes stay; nothing is approved automatically.
- Actor reference video (`Actor.referenceVideo`, `POST /api/actors/[id]/reference-video`, `setActorReferenceVideo`): optional MP4, versioned `reference_video_vN.mp4`, shown on the actor page. Stored only; not used to drive generation yet.
- Approved reference angles in keyframes (`lib/actors/reference-angles.ts`): for a shot on `qwen-image-edit-2511-reference` with an actor, `generateKeyframe` picks up to two APPROVED, current angles by framing (`anglePreference`: full body / side / back / close-up) and switches to `qwen-image-edit-2511-multiref` (same graph, plus image2/image3 on both TextEncodeQwenImageEditPlus nodes; the master is still image 1 and the canvas). No approved angles → unchanged single-reference recipe. The take's `settings.referenceAngles` records which were used. Video recipes (LTX-2.5 I2V/A2V) take one start image only, so identity reaches clips through the keyframe.
- `lib/actors/sample.ts`: one MP4 sample per actor (`sample_vN.mp4`) played on hover in the Cast grid.

## 7. Director paste format and parser

Spec: [06-production/DIRECTOR_PROMPT.md](06-production/DIRECTOR_PROMPT.md). `director/parse.ts` is pure: labelled sections (`SHOT n`, `UPPERCASE KEY: value`, headings as whole lines), also MarketMonth `SCENE n` blocks; unknown sections are reported and dropped; validation fails closed. `apply.ts` `planFromDirector`/`importDirector` merge into a project (dry run first; keeps edits via `shot.director` baselines). `llm.ts` `directorLlm()` reads the provider switches (names in section 9) and `generateDirector` drafts + self-scores + repairs.

## 8. Edit and render pipeline

`edit.cuts` empty = one full-length cut per shot. `buildEdl` (`editor/edl.ts`) resolves media (selected take, or still image + zoom/pan), checks `maxCutS`, audio placement (default: each shot's audio at its first cut so lips stay in sync). `render.ts` refuses unapproved/changed inputs unless preview, runs ffmpeg once, then probes, decodes and measures loudness (target `edit.encode.loudnessI`), and stores the result and EDL file; renders are versioned.

## 9. Environment variables (names only; never print or read values)

`STUDIO_LIBRARY_ROOT`, `STUDIO_APP_ROOT`, `STUDIO_COMFY_URL`, `STUDIO_COMFY_DESKTOP_ROOT`, `STUDIO_FFMPEG`, `STUDIO_BROLL_RECIPE`, `STUDIO_TTS_PYTHON`, `STUDIO_VALIDATOR_PYTHON`, `STUDIO_HISTORY_PRESERVE`, `STUDIO_GEMINI_ENABLED`, `STUDIO_OPENAI_ENABLED`, `STUDIO_DIRECTOR_MODEL`, `STUDIO_DIRECTOR_GEMINI_MODEL`, `GEMINI_API_KEY`, `OPENAI_API_KEY`. Machine-specific values live in `.env.local` (gitignored). Roots are resolved in `src/lib/storage/roots.ts`.

## 10. Run and test

```bash
npm run dev          # 127.0.0.1:3000 (the desktop shortcut starts it with ComfyUI)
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
- Reference-set quality depends on Qwen-Image-Edit-2511 (back/profile views may drift; approve per angle). Reference sets are not yet fed to keyframe generation (only the master is).
- Voices: Gemini audio is imported, not generated in-app; the local Qwen3-TTS engine is the only in-app voice.
- Legacy `/productions` and `/lab` remain for data only.

## 13. Improvement backlog (priority order)

1. Per-shot actor override and a "use this reference angle" input for keyframes (3/4 and profile shots).
2. Talking shots without the Director paste: build them from the typed script plus the cast voice.
3. Manual crop/zoom in Replace image; EXIF orientation.
4. A faster side-by-side review queue (never a bulk auto-approve).
5. Persist queue state (storyboard/clips) so a restart can resume.
6. Voice generation in-app for the cast voice (when approved by the owner), and picking a voice in Cast without leaving the page.
7. Render page: per-cut editing UI (the schema already supports zoom, focus, pan).
8. Playwright smoke test of the five pages against a temp library.
