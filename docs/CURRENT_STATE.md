# Current state

Updated: 2026-12-08 (overnight wardrobe and generation-path corrections). Product snapshot still reflects 2026-12-02 owner checkpoint unless noted below.

**Workspace (2026-12-02, t74u):** open `C:\Users\oscar\OneDrive\Desktop\Projects\AI-Production-Studio` (a junction). The real files are at `%LOCALAPPDATA%\AI-Production-Studio\`. `C:\Projects\AI-Production-Studio` is a second junction to the same folder. The desktop **AI Production Studio** shortcut starts the app. The old desktop docs folder was outdated and was deleted (t73u).

## Active development (agents)

Before editing code, read [ENGINEERING_BOARD.md](08-checkpoints/ENGINEERING_BOARD.md) **§A** (who holds **production writer** for D: + GPU) and path claims. Only one dev server may be writer; ports **5000** (dev) and **3000** (`npm start`) use different `.next` caches; see board. Open debt: board **§B**. Current audit: [ARCHITECTURE_AUDIT_2026-12-07.md](08-checkpoints/ARCHITECTURE_AUDIT_2026-12-07.md). Sections below the 2026-12-07 architecture block are dated history.

## Architecture, Phases 2 to 7 (2026-12-07, VERIFIED LOCALLY by tests and dry runs; visual quality untested)

Full report: [ARCHITECTURE_REPORT_2026-12-07](08-checkpoints/ARCHITECTURE_REPORT_2026-12-07.md).

- **Contract:**
  - Story scenes (place, time, light, cast wardrobe, props, blocking) and scene masters.
  - Each shot's link to the one before, with start and end states.
  - Clip length is kept apart from cut length.
  - The Director paste carries all of it (`STORY SCENE`, `LINK`, `START STATE`, `END STATE`).
- **One path from plan to graph:** one resolver, one reference planner (wardrobe photos, approved location plates, scene masters; each slot's role recorded) and one compiler. Negatives are sent only where the recipe uses them.
- **Generation Inspector** (shot page, then Inspect): what the next run would send against what each version recorded. It never reconstructs history.
- **Knowledge cards** (`docs/knowledge/cards`): chosen per layer and task, recorded by hash.
- **Plan in steps (mode B, Story step):** concept and story on Sol, scenes and shots on Terra, review on Luna. A layer runs only after its model is verified (Check models). Re-running one step makes only later steps stale. Every call is budget-guarded. The single-pass Director stays as arm A1.
- **Ledger and timeline:**
  - The ledger reports totals by model, tokens, retries and latency.
  - The render and the captions use one voice timeline. Before, captions skipped projects with no cut list, and skipped voice-over shots.
- **Benchmark ready, not run:** [docs/benchmark](benchmark/README.md) has The Wrong Car and Before the Doors Open as briefs, with frozen dry runs, seeds, cost estimates and acceptance criteria.
- **Removed:** `/productions`, `/lab` and `lib/productions`. No data was affected: the folder on D: was empty.
- **Data:** all 15 `project.json` files match the Phase 0 SHA256SUMS.
- **Next:** owner watches `little-things` `renders/render_v1_preview.mp4` (21.083 s, 1080×1920, 24 fps, validation passed) and the new clips. The preview is not a final: the new clips and the script are not approved. Opening talking clip mouth check passed and is driven by the Gemini take. Ending talking clip mouth check flagged (11.72). A retry was not run because the GPU stayed on Wrong Car. The approved park-walk file is reused. Formal 3-seed benchmark stays unused.
- **2026-12-07 reconciliation (code, VERIFIED LOCALLY by tests; no footage):** a render re-reads the project before it saves and will not register a changed encode as the current final. Direct image and video jobs use the same GPU lock as the queues. Reference slots are filled in slot order, so a non-canvas reference cannot leave image 1 empty or be written into image 2 twice. A failed intelligence rerun keeps the last successful output. Reapplying a plan keeps an unchanged wardrobe photo, a new scene list no longer rejects the project, and a scene's location follows shots that were using it. Mode B paces to the project's own `format.maxCutS` (about 3 s for Shorts, about 6 s for a cinematic short); that is the editorial cut, and `clipS` stays the source length. The title call that starts a project is charged to that project. Recipe graphs were not changed. The Wrong Car retry estimate moved by $0.0001 because the shots instruction is one sentence longer.
- **2026-12-07 Grok-finding corrections (code, VERIFIED LOCALLY by tests; no footage):** switching keyframe recipes keeps compatible inputs (seed, and frame size on Z-Image) and refuses unexpected leftovers. A later connected shot with its own start action no longer inherits the scene opening pose in the compiled prompt. A stored final is current only while `renderInputsHash` still matches (plan plus selected image/clip versions, voice, captions, audio settings and cuts). Director paste, Mode B apply and Write the story all pace through `importDirectorDoc`; Mode B and write-story do not pace again. The dead Production Lab link on the clip page is gone. Gemini TTS aborts after 120 s. Desktop `.lnk` files are gitignored. Cinematic 6 s cuts and the $0.50/$1.00 project budget are unchanged.
- **2026-12-07 production handoff (code, VERIFIED LOCALLY by tests; no footage):** storyboard lock chips read the resolved shot (same wardrobe, set and light as the Generation Inspector). A talking clip uses the shot's approved start image when it is a project file, and a split talking shot keeps that still on every part. EDL media checks list each distinct failure once. Cinematic 6 s cuts and the $0.50/$1.00 project budget are unchanged.
- **2026-12-08 wardrobe correction (VERIFIED LOCALLY):** pregenerated actor wardrobe pictures were snapshotted and removed from the active library. Wardrobe is an independent department. A fitted look is made for one actor and one outfit. Nothing was approved. The reference planner was not changed.
- **2026-12-08 overnight (pending review, nothing approved):** thirty outfit boards, twelve masculine, twelve feminine and six unisex. The board prompt is counted from the garment fields. Forty generation attempts, three seeds per outfit. Contact sheet: `D:\AI-Movie-Studio\_library\wardrobe\contact-sheet.png`. Four boards still fail after three seeds: `everyday-masculine` lost its belt, `fitness-masculine` still shows a Nike mark, `professional-masculine` has two pairs of shoes, and `formal-tuxedo` has two pairs of shoes. Use `professional-masculine-charcoal` and `formal-evening-suit` instead. The two evening dresses are midi, not floor-length. Three fitted looks are pending and each shows one person: Arjun in the charcoal suit, Amara in the ivory blouse and black trousers, and Arjun in the white tee and jeans. Editorial must-keep notes are left out of image and motion prompts. A scene master is not footage, and a shot list may run shorter than the format without a paid retry. It may not run longer, and the cut limit still applies. Contract revisions stayed `c2:2440828744370249` and `c2:50cd88c410ea62c9`. The shots instruction is longer, so the Mode B worst-case estimate moved by $0.0001. One 9:16 Blender living-room still no longer has a black window. A text-only room plate was the better photograph. The plate edited from the blockout kept the wall opening as a doorway and added a second sofa, so no further Blender rooms were built. Project props were not given new sheets: the missing pictures are cars and branded bottles, and `sheetFile` would enter the planner before review. The plain mug, bottle and phone already exist as interaction tiles.
- **2026-12-07 production correction (code, VERIFIED LOCALLY by tests; no paid calls, no GPU):** an approved screenplay is kept on apply. People-free prompts keep the set the camera is on and drop inherited people, paths and blocking. CFG-1 recipes no longer hear bans in the positive prompt. "Beside" no longer selects a side-profile reference. A speaking direction survives motion compilation. An ambience placement keeps the dialogue take. Narrative beats are stored on `project.json` and shown on the Story sheet from the saved project. Review findings are listed above the scores, and a human edit makes that review stale. Architectural development is frozen. The next job is one human-reviewed screenplay made into a finished video.

## Phase 0 and Phase 1 correction (2026-12-07, VERIFIED LOCALLY by tests and dry runs)

- Director instructions (MUST KEEP, MUST NOT APPEAR, cast, wardrobe, props, set, camera) reach the prompts; each shot gets only its own references; no hardcoded product, gender, glasses or framing rewrites.
- Automated checks report and never approve, reject or remake; older automated approvals count as awaiting review. Voice takes use the lines' direction and wait for the owner.
- Freshness covers every input (locks, references, recipe); stale media blocks the final render. Final render also needs the owner's script approval, verified claims and a usable text font.
- Dashboard: six statuses with a legend. AI usage ledger and budget guard ($0.50 target is a warning; $1.00 maximum refuses the next call).
- Phases 2 to 7 are in the section above. Remaining debt is on the board (PH1-005, ARCH-001…004). PH1-004: a stored final no longer reads as done once script, claims or shot readiness would block a new final, and the render itself is not registered as that final if the project changed while it was encoding.

## Director intelligence and first H3 reference-to-video take (2026-12-06)

- **VERIFIED LOCALLY (tests):** the Director now gets DIRECTOR_PROMPT + the brand-neutral [WRITER_PACK](reference/WRITER_PACK.md) + one production profile from [PROFILES](reference/PROFILES.md) (educational, ugc-ad, business-commercial, cinematic-short, product-demo, story-ad) + health rules only for health brands/topics + brand rules only for that brand. No Zynava text reaches Biznuvita or cinematic prompts (`profiles.test.ts`). The scorer is brand-neutral. Idea suggestions use chosen sections instead of a 3,500-character cut. The manual ChatGPT workflow gets the identical prompt ("Copy full Director prompt for ChatGPT", `POST /api/director/prompt`). The Director LLM stays off by default.
- **Cut limit per format:** MAX CUT 3 s for every Shorts profile; 6 s for cinematic-short. It applies to EDIT cuts, not to scenes, source clips or narration (terms in WRITER_PACK §1). Shorts default 30–45 s.
- **Take grade:** optional `take.grade` (marks shots/lines/sync/same, defects, next). Learning evidence only; not approval.
- **H3 ref2va T1 (VERIFIED LOCALLY, experimental, not approved):** 15 s, 4 timed shots of Hannah from two portraits, a tablet image and the Sulafat voice; cuts within 0.5 s of plan, full line heard, identity held; slow delivery and glasses-in-bed defects. 25.5 min at 20 steps. Clip: `vitamin-morning-story/experiments/h3ref_act1_t1.mp4`. Grade and next correction: [MODEL_EVIDENCE](reference/MODEL_EVIDENCE.md). Recipe `minimax-h3-ref2va` saved and fingerprinted (not yet wired to a UI step).
- **Next:** owner watches T1; then the three benchmark productions (Zynava educational, Biznuvita commercial, cinematic short), comparing plans and stills before rendering video.

## Realistic look and H3 B-roll (2026-12-04, VERIFIED LOCALLY)

- Style rules for film-like shorts: [reference/08-realistic-short-look.md](reference/08-realistic-short-look.md). Image prompts end with the film-still sentence; every shot moves.
- B-roll recipe `minimax-h3-i2v` (MiniMax H3, licence D-029) runs through the app's clip queue: 704×1248, 24 fps, own sound, ~4.3 min per shot. Talking shots stay on LTX-2.5 A2V.
- Edit: `edit.videoFilter` grade + grain; audio placements accept `durationS` (H3 sound under a single cut). Two-line captions now size by the longest line.
- Preview `multivitamin-working-against-you/renders/render_v8_preview.mp4` (50.6 s, all render checks pass) plus the 5-second hook `hook_v8_preview_5s.mp4`. Pending owner review; nothing approved. See board §D.

## Simplified five-step UI, Replace image, Cast and reference sets (2026-12-02, t77u–t79u)

- Steps are **Cast → Story → Storyboard → Production → Render** (`lib/projects/progress.ts`). Each step page starts with a plain-language `StepIntro`. Developer map: [DEVELOPER_GUIDE](DEVELOPER_GUIDE.md); owner how-to: [USER_GUIDE](USER_GUIDE.md).
- Story: one "What do you want to make?" box, Write the story (LLM, optional), editable plain-text script, hook, notes; Director paste/claims/JSON are under Advanced. Storyboard: "Create storyboard", cards with prompt, Regenerate, version arrows, Approve and Replace image.
- Start images that are project files have their own `imageApproval` (pinned to the file hash); the old per-shot `approval` only covers the clip/media. Replacing an image adds a new version (`source: upload|library`), keeps the old, resets approval and makes clips from the old image stale.
- Cast is stored in `project.cast`; talking shots with no actor take the lead's actor and voice. Actors have a six-angle reference set (Qwen-Image-Edit-2511 from the master only, versioned, approvable per angle) and a hover sample clip. Actors registered 2026-12-02 from the owner's Desktop clips and `_experiments/presenters`: `zynava-p1-presenter`, `-p2-`, `-p3-` (voices `zynava-p1-voice` etc., takes imported as pending_review) plus the existing `zynava-p4-presenter`. Snapshot before: `D:\AI-Movie-Studio\_snapshots\2026-12-02-pre-cast`.

## Current checkpoint and next action

| | |
|---|---|
| Checkpoint | **Architectural development frozen after the 2026-12-07 production correction.** Talking clips still use the LTX-2.5 two-stage recipe from Checkpoint 3b. Picture, motion and voice quality of a new film are untested. |
| Production method | **Hybrid, scene by scene (D-025).** Five gates: master → scene image → dialogue audio → clip → project Render ([APPROVAL_GATES](06-production/APPROVAL_GATES.md)). Review pages: [APPROVAL_UI](06-production/APPROVAL_UI.md) (`/actors`, `/scenes`, `/voices`, `/ugc`, `/projects/<id>/render`). |
| Next action | **One human-reviewed screenplay, then one finished video.** Approve the script on the Story step, preview the plan, apply it, then use the existing image, voice, talking-clip, B-roll and render gates. No further architecture work. Mode B is paid and waits for authorisation. No push until the owner confirms privacy and authorises sync. |
| Unrecoverable | ComfyUI /history before the 2026-12-01 6:22 PM ET restart (see `D:\AI-Movie-Studio\03_Workflows\history_live\LOST_HISTORY.json`). |

## Verified now (VERIFIED LOCALLY)

- App dev: `http://127.0.0.1:5000` via `npm run dev` (package.json) and desktop shortcut; `http://127.0.0.1:3000` for `npm start`; no other port (4000 retired 2026-12-06). ComfyUI Desktop 1.2.3, core 0.46.2. **502/502 tests passed** (`npm test`, 2026-12-07, production correction); `tsc`, lint and `next build` clean the same day. Earlier: 487/487; 485/485 (Grok-finding corrections); 372/372 (2026-12-06); 214/214 (2026-12-03). **Lint:** clean (DEBT-005 closed 2026-12-04). Prior: 136/136 tests and `next build` clean (2026-12-02); **93/93 HTTP gate checks** (2026-12-02). **Docs:** agent quick nav and task→code map in [AGENTS.md](../AGENTS.md) / [DEVELOPER_GUIDE](DEVELOPER_GUIDE.md) (2026-12-03 governance pass).
- Default lip-sync engine `ltx-2.5-a2v-two-stage`: 544×960 → ×2 → 1088×1920, 24 fps, frames = 1 + floor(24·d/8)·8.
- `avery-quinn-talking-01` (CP3): **production_rejected** by the owner; technical validation passed (audio was preserved — the defect was generation quality, not muxing).
- Male voice `avery-quinn-voice-02` (Qwen3-TTS Aiden, seed 1234): app takes are byte-identical to the standalone test WAVs.
- App run `avery-quinn-talking-02-app` decodes bit-identically (video and audio MD5) to standalone EXP-B1.
- D-013: duplicate Gemma encoder in `vae\` untouched; do not delete yet.
- Licences (D-029, 2026-12-02): MiniMax H3 FL2VA and Ref2VA are cleared under the Community Licence plus MiniMax's written authorization to Smarter Payouts (record: `D:\AI-Movie-Studio\_licences\minimax-h3\` and `docs/licences/MINIMAX_H3_AUTHORIZATION.md`). Qwen-Image 2.1 is cleared for personal and non-commercial use only (Qwen Research Licence; F-002 still bars business output).

## Project record (D-027, VERIFIED LOCALLY 2026-12-02)

- One `project.json` per production: `D:\AI-Movie-Studio\_library\projects\<id>\project.json` (schema `studio.project.v1`, `src/lib/projects/`). Page `/projects/<id>`: Story, Assets, Storyboard, Generate, Editor.
- Shots reference existing scene, UGC, voice records or hashed files; existing records are not migrated. Generation runs through recipes: keyframes (any image recipe, saved as scene `<project>-<shot>`), talking clips (existing UGC service), B-roll (LTX A2V recipe with a silent WAV). New recipe `z-image-turbo-facelock-inpaint` (input composite and mask come from `D:\AI-Movie-Studio\_tools\stills\make_comps_v2.py`).
- Assembly: `src/lib/editor/` builds an EDL from approved takes and renders in one FFmpeg pass to `renders/render_vN.mp4` (never overwritten). FFmpeg 9.1 full build (winget `Gyan.FFmpeg`) set via `STUDIO_FFMPEG`/`STUDIO_FFPROBE` in `.env.local`. Each render is probed, decoded and loudness-measured; results are stored with the render.
- Test project `test-e2e-2026-12-02` (`/projects/test-e2e-2026-12-02`): app still (Z-Image Turbo, 15 s), app B-roll (LTX A2V with silent track, 61 s), preview export 9.04 s 1080×1920@24, all output checks passed, plays in Edge. B-roll: default recipe is now native `ltx-2.5-i2v` (ComfyUI template `video_ltx2_5_i2v`, installed models only); `ltx-2.5-a2v-two-stage` with a silent track stays selectable per request, per shot (`motionRecipeId`) or via `STUDIO_BROLL_RECIPE`. Prompt matters more than recipe: ask for a locked-off camera and no hands/people.
- Actor `zynava-p4-presenter` (P4 presenter, master hash `251d2058…`) is registered and **pending owner approval**.
- **Image-first (owner, t60u): no video generation or assembly for now.** Project `vitamin-d-guessing-game` (`/projects/vitamin-d-guessing-game`): 18 shots, 29 cuts, 51.5 s; every shot has a thumbnail (5 talking shots use the 3 existing presenter stills, 6 brand-kit graphics with a zynava.com placeholder, 7 new Z-Image stills at 1088×1920). Talking shots carry recipe `qwen-image-edit-2511-reference` (p4 master as the only identity input; dry-run checked, not run yet). Stationary B-roll is now still + FFmpeg camera move (push, pull, pan via cut `focusTo`); LTX is for presenter performance only.
- Per-shot page `/projects/<id>/shots/<shotId>`: edit prompt/camera/duration/motion (PATCH), regenerate only that image, compare versions side by side, "Use this one" (an older scene version is re-registered as the next version; approval resets; nothing is overwritten).
- Box-only scripts and brand assets were preserved to `D:\AI-Movie-Studio\_tools\` and `_library\brands\zynava\` (index: `_tools\PRESERVED_FROM_BOX.md`).

## Director import (D-028, 2026-12-02)

- **Projects is the home.** `/productions` and `/lab` were removed on 2026-12-07. `/scenes` and `/ugc` stay as libraries.
- **Story tab paste.** Paste the `BEGIN/END STUDIO BLOCKS` output of [DIRECTOR_PROMPT](06-production/DIRECTOR_PROMPT.md), Preview it, then Apply.
  - The paste fills brief, hook options, claims with ids and sources, script lines and shots with the full spec, plus the edit cuts.
  - The parser (`src/lib/director/`) is ported from MarketMonth's labelled-scene parser and makes no LLM call.
  - Preview flags errors (nothing is written) and craft warnings: fewer than 3 hooks, unverified claims, a presenter cut over 3 s, lip in-point drift, adjacent same setups, cut length.
- **Generated vs edited.** Each shot keeps the Director's values (`shot.director`). Edited fields are badged, each has "reset to Director", and a re-import refreshes only untouched fields.
- **Stale media.** Keyframes and takes store the hash of the prompt and inputs they came from (`sourceHash`). When those change, the Storyboard and shot pages mark the media stale.
- **Not built (needs the owner's OK):** an LLM "Generate storyboard" button and animated graphic clips.

## Still deferred

Encoder cleanup (D-013), in-app Gemini engine (not planned: Google audio enters via WAV import), final-render approval and production registration from the project page, graphics generation (graphics enter as files), InfiniteTalk or other lip-sync engines (not needed now; adapter is ready), ASR-based dialogue check (no local Whisper), extra models/custom nodes, OneDrive folder removal.
