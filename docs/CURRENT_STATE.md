# Current state

Updated: 2026-12-02, 9:45 AM America/New_York (Checkpoint 3b + approval gates D-025, verified over HTTP; approval UI; promotion policy D-026).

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

## Still deferred

Encoder cleanup (D-013), in-app Gemini engine (not planned: Google audio enters via WAV import), in-app FFmpeg assembler (renders are registered via API), scene-identity ComfyUI recipe (register once validated), InfiniteTalk or other lip-sync engines (not needed now; adapter is ready), ASR-based dialogue check (no local Whisper), extra models/custom nodes, OneDrive folder removal.
