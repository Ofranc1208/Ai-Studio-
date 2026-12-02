# Checkpoint t53u: gates verified, audit, approval UI (2026-12-02)

Verified on the Windows PC between 9:35 and 9:38 AM America/New_York against the running dev server http://127.0.0.1:3000. No stills, ComfyUI jobs or model downloads. One short Qwen3-TTS take was made (queue idle, see §1.4). Originals of the changed files: `D:\AI-Movie-Studio\_snapshots\2026-12-02-checkpoint-ui\` (`MANIFEST.json` lists the 35 modified and 28 new files).

## 1. Evidence

### 1.1 Static checks (PC, in place)
- `npx vitest run`: **136/136 passed** (29 files). This was 116 before the checkpoint; +20 new tests.
- `npx tsc --noEmit`: exit 0. `npx eslint .`: exit 0.
- `npm run build` (in place; Next 16 dev uses `.next/dev`, so the dev server kept running): exit 0. All routes, including the new pages and APIs, were built. 5 warnings, all known: whole-project NFT tracing from dynamic `spawn`/runtime paths (`roots.ts` ttsRuntimeRoot, `validator.ts`, `qwen3-engine.ts`). They are harmless for a local app.

### 1.2 HTTP verification (93/93 checks passed)
Script: `verify-gates.ps1` (kept in the checkpoint snapshot folder). It ran only with records prefixed `zz-gt-1202093654-*`, and deleted exactly those 10 folders afterwards; 0 leftovers. Fixtures were copies: a master portrait copy (with bytes salted per scene), the real B1 WAV `aiden_line_01.wav` (sha `7590811c…`), and a copy of `avery-quinn-talking-02-app/clip.mp4` in crafted clip records.

| Claim | How it was proven over HTTP |
|---|---|
| Unapproved actor/scene/profile/take → 400 | Real `POST /api/ugc` with an unapproved actor: 400 naming all four inputs, and no clip folder created (refused before GPU preflight). Then `POST /api/ugc/plan` after each approval: the 400 shrinks step by step from actor → profile + take + scene → take + scene → scene. Once everything was approved: 200, not experimental, with pins `actor.masterPortrait, scene.image, voice.profile, voice.take`. |
| Scene approval rules | Without evidence: 400. With a missing check: 400 listing the open checks. With evidence and all checks: 200. |
| Unapproved clip → 400 | Experimental clip approve: 400. Unpinned (pre-gate) clip approve: 400 "predates input pinning". Assembly plan and render registration with those clips: 400 naming both. |
| Pinned-file change invalidates downstream | Appending 3 bytes to the scene image → `GET /api/scenes/<id>` reports "changed since approval: scene.image" and the plan returns 400. Restoring the bytes → 200 again, so the check is hash-based. The same was shown for the take WAV ("changed since approval: voice.take"). Importing a new master → the scene reports "changed since approval: actor.masterPortrait" and the plan returns 400. |
| Experimental never approvable | Experimental scene, clip and preview-production approvals each returned 400. An experimental dry run with an unapproved scene returned 200 and listed it in `unapprovedInputs`. |
| WAV import end to end | Import-only profile; real WAV import 201; the take's sha equals the source sha and the copied file's sha; `source.kind=import`. A duplicate gets 400, a non-WAV gets 400, and generate on an import-only profile gets 400. |
| B1 benchmark | `POST /api/ugc/plan` with `benchmarkId=b1-cp3b-official-two-stage`, the B1 prompt and the B1 WAV. All 33 compared nodes are identical to `run.workflow.api.json`. Nodes 1, 2 and 26 are excluded: per-job image, audio and output names. Seed 42, 89 frames at 24 fps, 1088×1920, recipe 2.0.0. |
| Independence | t1 invalid → t2 still usable. A regeneration request on t2 → t1's plan still returns 200. |
| Regeneration request | t2 → rejected and slot v2 recorded. A second request gets 400. Uploading v2 fills the slot (pending_review), and v1 is kept. |
| Promotion | Restricted-licence scene (qwen-image-2.1): 400, stays experimental. No owner checks: 400. Cleared model, approved master, evidence and all checks: 200, provenance recorded (Apache-2.0). Legacy-style clip: GET lists 10 missing requirements and POST returns 400. |
| UI renders | 17 pages returned 200, including `/scenes`, `/scenes/<id>`, `/productions`, `/productions/<id>`, `/voices/<id>`, `/ugc/<id>` and `/actors/<id>`. HTML markers were found for the side-by-side master/still with full-resolution links, the review and regenerate forms, the audio player with take approval, and the clip player with promotion requirements. |

### 1.3 Unit and integration tests added (temp library, ComfyUI client mocked)
- `ugc/promote.test.ts` (7). Stays experimental while inputs are unapproved; promotes with provenance once approved; blocked by incomplete metadata, an unknown engine or a changed recipe, a changed input, missing technical/owner approval (a refused promotion changes nothing); normal review still refuses experimental clips.
- `scenes/promote.test.ts` (5). Promotes when every requirement is met; restricted and unregistered models are blocked; missing seed or recipe is blocked; a changed master is blocked; owner checks are still required.
- `scenes/regenerate.test.ts` (2). Covers the request semantics and v2 filling the slot.
- `productions/independence.test.ts` (2). Replacing t2 invalidates only t2 and clip c2; t1, t3, c1 and a production using c1/t3 are unaffected.
- `actors/reference.test.ts` (2). Imports are versioned and never overwrite; approval resets and downstream approvals are invalidated; input is validated.
- `ugc/plan.test.ts` (2). The dry run refuses like a real run and writes nothing; the B1 plan graph equals the registered graph.

### 1.4 Qwen3-TTS
GPU state before running: ComfyUI queue 0 running / 0 pending, with 11.7 GB VRAM free. The 0.6B TTS model is small, so one take was generated on a temporary profile.
- Invalid speaker: 400.
- Profile created (engine `qwen3-tts-0.6b-customvoice`).
- `POST /generate`: 200 in 15 s. Take of 2.64 s at 24 kHz, seed 1234, `source=engine`, pending_review, sha matches the file.
- The temporary profile was then deleted.

## 2. Coverage gaps (not proven)
- No real talking clip was rendered from approved inputs, so the GPU path after the gate (upload → run → save → validate) was not exercised. It was refactored into `ugc/plan.ts` + `comfy/jobs.ts runWorkflow`; the dry run proves the graph, and the portrait runner shares the same helper.
- The clip "promote succeeds" path is proven only in unit tests. Over HTTP only the refusal was shown: no real pinned experimental clip exists yet.
- The UI was checked by server-rendered HTML markers, not clicked in a browser. Button flows use the same endpoints the script exercised.
- An approved, non-experimental clip passing the final gate over HTTP was not run (it needs a real pinned clip). It is covered by unit tests.
- The FFmpeg assembler does not exist in-app; render registration was tested with a copied MP4.

## 3. Audit (verified findings → action)

| Finding | Action |
|---|---|
| Duplicated approval logic: owner-check merge + "all required pass" repeated in clip, scene and final review | Fixed: `applyOwnerChecks` / `openChecks` in `quality/approval.ts`, used by all three |
| Duplicated workflow execution: queue → wait → pick output → fetch in the portrait and talking-clip runners | Fixed: `runWorkflow` in `comfy/jobs.ts` |
| Monolith/orchestrator: `ugc/generate.ts` mixed planning, gating and running | Fixed: `ugc/plan.ts` (recipe, benchmark, inputs, gate, graph; dry run) + `generate.ts` (GPU run, save) |
| Fat API route: voice PATCH business logic in the route | Fixed: `updateVoice` in `voices/store.ts` |
| Inconsistent error mapping in voice/actor routes; the actor media route lacked Range support | Fixed: `errorResponse` / `fileResponse` (the `generate-portrait` route keeps its 403 licence mapping) |
| Redundant metadata store: sidecars carried a `review` field the app never updates | Fixed: new sidecars omit it; approval lives only in asset records ([ASSET_MANAGEMENT](../06-production/ASSET_MANAGEMENT.md)) |
| Hardcoded actors: voice form defaults (`avery-quinn-voice-01`, "Avery Quinn", `zynava-presenter-01`), actor form placeholders, reviewer `"Oscar"`/`"owner"` in buttons | Fixed: neutral placeholders; the reviewer is entered and remembered per browser |
| Re-approval deadlock: an actor stored as approved but with a changed portrait could not be re-reviewed | Fixed: review uses the effective (live) status |
| Inline `createHash` in voice generation | Fixed: `media/hash.ts` |
| Competing services / second approval system | None found; promotion reuses the same review rules |
| Tight image/voice/video coupling | None found: engines sit behind adapters, and voice import is provider-neutral |
| Noted, not changed | Store boilerplate repeated per store; legacy `clip.approval` mirrors `quality.production`; `sourcePending` overlaps `experimental` (kept for old records); `roots.ts` defaults contain user paths (env-overridable); portrait runner constants; legacy `ugc-actions`/Lab still create clips through the same gated service |
