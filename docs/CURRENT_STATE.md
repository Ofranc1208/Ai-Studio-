# Current state

Updated: 2026-12-02, 12:00 PM America/New_York (project record, recipe-run stills/B-roll and FFmpeg assembly, D-027; earlier: CP3b, D-025, D-026).

## Current checkpoint and next action

| | |
|---|---|
| Checkpoint | **Checkpoint 3b (corrective).** CP3 = engineering integration passed provisionally, production quality failed (owner). CP3b replaced the single-stage recipe with the official LTX-2.5 two-stage A2V recipe, a male voice profile (Aiden) and quality gates. Owner reviewed EXP-B1 and called the lip sync "very, very good". |
| Production method | **Hybrid, scene by scene (D-025).** Five enforced approval gates: master reference → scene image → dialogue audio → clip → final ([APPROVAL_GATES](06-production/APPROVAL_GATES.md)). Unapproved inputs are refused; experiments are flagged and reach production only through [promotion](06-production/PROMOTION_POLICY.md). Review pages: [APPROVAL_UI](06-production/APPROVAL_UI.md) (`/actors`, `/scenes`, `/voices`, `/ugc`, `/productions`). Evidence: [CHECKPOINT_UI_VERIFICATION](08-checkpoints/CHECKPOINT_UI_VERIFICATION.md). |
| Next action | Owner confirms the master portrait and reviews scene stills against it at full resolution ([QC_PROCEDURE](06-production/QC_PROCEDURE.md)); then one short talking clip from [benchmark B1](06-production/LTX_BENCHMARK.md). Existing clips 02/03-app were made from pending sources, so they are experimental: reviewable, not approvable. |
| Unrecoverable | ComfyUI /history before the 2026-12-01 6:22 PM ET restart (see `D:\AI-Movie-Studio\03_Workflows\history_live\LOST_HISTORY.json`). |

## Verified now (VERIFIED LOCALLY)

- App http://127.0.0.1:3000 (dev). ComfyUI Desktop 1.2.3, core 0.46.2. 136/136 tests, `tsc`, `eslint` and `next build` clean on the PC; 93/93 HTTP gate checks (2026-12-02).
- Default lip-sync engine `ltx-2.5-a2v-two-stage`: 544×960 → ×2 → 1088×1920, 24 fps, frames = 1 + floor(24·d/8)·8.
- `avery-quinn-talking-01` (CP3): **production_rejected** by the owner; technical validation passed (audio was preserved — the defect was generation quality, not muxing).
- Male voice `avery-quinn-voice-02` (Qwen3-TTS Aiden, seed 1234): app takes are byte-identical to the standalone test WAVs.
- App run `avery-quinn-talking-02-app` decodes bit-identically (video and audio MD5) to standalone EXP-B1.
- D-013: duplicate Gemma encoder in `vae\` untouched; do not delete yet.

## Project record (D-027, NOT YET GPU-TESTED)

- One `project.json` per production: `D:\AI-Movie-Studio\_library\projects\<id>\project.json` (schema `studio.project.v1`, `src/lib/projects/`). Page `/projects/<id>`: Story, Assets, Storyboard, Generate, Editor.
- Shots reference existing scene, UGC, voice records or hashed files; existing records are not migrated. Generation runs through recipes: keyframes (any image recipe, saved as scene `<project>-<shot>`), talking clips (existing UGC service), B-roll (LTX A2V recipe with a silent WAV). New recipe `z-image-turbo-facelock-inpaint` (input composite and mask come from `D:\AI-Movie-Studio\_tools\stills\make_comps_v2.py`).
- Assembly: `src/lib/editor/` builds an EDL from approved takes and renders in one FFmpeg pass to `renders/render_vN.mp4` (never overwritten). FFmpeg binary: `STUDIO_FFMPEG`, otherwise `ffmpeg` on PATH. **FFmpeg is not installed on the PC yet.**
- Box-only scripts and brand assets were preserved to `D:\AI-Movie-Studio\_tools\` and `_library\brands\zynava\` (index: `_tools\PRESERVED_FROM_BOX.md`).

## Still deferred

Encoder cleanup (D-013), in-app Gemini engine (not planned: Google audio enters via WAV import), final-render approval and production registration from the project page, graphics generation (graphics enter as files), InfiniteTalk or other lip-sync engines (not needed now; adapter is ready), ASR-based dialogue check (no local Whisper), extra models/custom nodes, OneDrive folder removal.
