# Checkpoint 3b — experiments, failures and lessons

Times America/New_York, 2026-12-01/02. All runs sequential on the RTX 5090, fixed portrait `master_portrait_pending.png` (sha `bde99978…`). Raw evidence: `D:\AI-Movie-Studio\_experiments\cp3b\<exp>\` (workflow, history, metadata) and `D:\AI-Movie-Studio\_snapshots\app-checkpoint-3-rejected_2026-12-01_2339ET\`.

| Exp | Route | Topology | Voice | prompt_id | Output | Owner |
|---|---|---|---|---|---|---|
| A0 `avery-quinn-talking-01` | CP3 script | single stage 704×1280, DualCFG + euler | Serena take_01 6.96 s | 439eccd2… | 169 f, 7.04 s | **rejected** |
| EXP-B1 | ComfyUI direct | official two-stage 544×960→1088×1920 | Aiden line 1 3.84 s | ca5a2c78… | 89 f, 3.71 s, 48 s | "very, very good" |
| EXP-C1 (control) | ComfyUI direct | CP3 single stage 704×1280, official samplers | same as B1 | e41b740e… | 89 f, 21 s | not reviewed |
| `avery-quinn-talking-02-app` | app | = B1 | app take (same SHA) | 9bd7bcb4… | **bit-identical to B1** (video+audio MD5) | pending |
| `avery-quinn-talking-03-app` | app | = B1 | Aiden line 2 5.04 s | cd047d16… | 121 f, 5.04 s, 58 s | pending |

Seeds 42 (both stages), prompt = owner template, negative empty.

## Measurements (box ffmpeg/numpy; app validator agrees)

| Clip | Frames / fps | Audio | Final vs source NCC | Offset / drift | Mouth-motion vs envelope r @0 (best, lag) |
|---|---|---|---|---|---|
| A0 | 169 / 24 | AAC 24 kHz mono 7.00 s (video 7.04) | 0.998 | 0 ms / none | −0.01 (0.20 @ −7 edge) |
| C1 | 89 / 24 | 3.71 s | 0.999 | 0 / none | −0.12 (no peak) |
| B1 = 02-app | 89 / 24 | 3.71 s | 0.999 | 0 / none | 0.40 (0.45 @ −1 f) |
| 03-app | 121 / 24 | 5.04 s | 0.999 | 0 / none | 0.24 (0.40 @ −2 f) |

The mouth indicator is crude (inter-frame motion in a fixed crop); use it to spot "no relationship", not to score sync. Strips: `/workspace/aps-cp3b/strips/` on the review box.

## Root causes of the CP3 rejection

1. **Wrong topology (primary).** CP3 ran only stage 1, at full output resolution, with the I2V guider/sampler. The official A2V refines on a ×2 upscaled latent with audio re-frozen. C1 (same inputs as B1, single stage) shows no audio-correlated mouth motion; B1 does.
2. **Prompt conflicts.** "adult woman…" on a male-presenting portrait, plus the dialogue quoted in the prompt.
3. **Wrong voice.** Female Serena on a male-presenting actor (identity defect, independent of sync).
4. **Frame math.** round() and a 5–8 s clamp made the video longer than the audio (0.08 s in A0; short takes would have gained up to 1.2 s of unconditioned video).
Not a cause: audio routing and muxing. The original audio was encoded, frozen and muxed correctly in every run.

## Lessons

- Port the official graph first, then adapt; never "stage 1 only" a distilled two-stage model.
- Keep A/V measurements and articulation review separate; the CP3 clip passed every audio check and was still bad.
- Fix seeds for both TTS and video; then app vs standalone can be compared bit-for-bit.
