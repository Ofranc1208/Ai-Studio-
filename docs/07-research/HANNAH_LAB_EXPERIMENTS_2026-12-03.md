# Hannah lab experiments, 2026-12-03 (INTERIM, GPU work paused for CU-42)

Status: experimental only. No approved storyboard image, production recipe or ComfyUI workflow was modified. Nothing committed or pushed.

## 0. Snapshot (before any change)
`D:\AI-Movie-Studio\_snapshots\2026-12-03-pre-hannah-lab\` (27 files): studio git HEAD `2b25ea8fa1c0925d85de9193ae7360172746e3ea` plus uncommitted status/diff, recipes copy, ComfyUI user settings + studio workflows, install manifest, custom_nodes list (stock only), models.csv (24 files), system_stats.

## Installed (exactly two files, no custom nodes, no speed LoRA, no SeedVR2)
| File | Folder | Bytes | SHA256 | License |
|---|---|---:|---|---|
| qwen-image-edit-2511-multiple-angles-lora.safetensors | ComfyUI-Shared\models\loras | 295,140,688 | 42426ded4e25fd22879d9e198b857556445ef4ca56e8da3246d0345155bb6765 | Apache-2.0 (fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA); commercial use OK |
| 4x-UltraSharp.safetensors | ComfyUI-Shared\models\upscale_models | 66,864,028 | 36a340b5509b699d2c06cb445ddc1d3d39199ac734d889ed6d7915f60e05bcbc | CC BY-NC-SA 4.0 (Kim2091): NON-commercial only; fine for educational use, must not ship in commercial work |
Compatibility: ComfyUI 0.46.2 bundles the official template `template_qwen_multiangle.app.json` (templates 0.11.114), which uses this LoRA filename with native `CameraAngle` + `LoraLoaderModelOnly`. Both files appear in the native loader lists.
Measurement aid (box only, never in production): insightface buffalo_l ArcFace (non-commercial research license).

## Common settings
Qwen-Image-Edit-2511 fp8mixed + qwen_2.5_vl_7b_fp8_scaled + qwen_image_vae; ModelSamplingAuraFlow shift 3.1; CFGNorm 1.0; euler/simple; FluxKontextMultiReferenceLatentMethod index_timestep_zero; empty negative; denoise 1.0. RTX 5090: 1 ref 40 steps 752x1392 ~2.2 s/it (~88 s); 3 refs 30 steps ~5.4 s/it (~160 s).

## Rubric (1-5 per criterion)
- Facial identity: 5 same person unmistakably (ArcFace cos vs master >=0.65 for frontal/3-4 views, and visual match of face shape, moles, glasses, hair); 4 same person, minor drift (0.55-0.65); 3 resembles, noticeable drift (0.45-0.55); 2 different-looking (0.35-0.45); 1 different person (<0.35). ArcFace drops on profiles, so those are scored visually.
- Anatomical accuracy: 5 hands/fingers/limbs fully correct at 100% crop; 4 one minor oddity; 3 visible but small error; 2 obvious error (extra/merged finger); 1 broken anatomy.
- Product fidelity: 5 bottle shape, cap, colour and label text exactly the reference; 4 small deviation; 3 right type of bottle, wrong details; 2 generic; 1 wrong product or garbled text.
- Lighting: 5 coherent single motivated light, matched on subject and scene; 3 plausible with inconsistencies; 1 contradictory.
- Skin texture: 5 natural pores and variation, no wax; 3 slightly smoothed or over-sharpened; 1 plastic.
- Composition: 5 matches the brief framing and reads at 9:16; 3 acceptable but off-brief; 1 wrong framing.
- Photographic realism: 5 indistinguishable from a photo at full size; 3 AI-looking at 100%; 1 obviously synthetic.

## S2: built-in viewpoint vs MultiAngle LoRA (master only ref, seed 7101, 40 steps, cfg 4, template canvas)
Built-in = natural-language camera instruction; LoRA = `<sks> [azimuth] [elevation] [distance]` at 0.9. Sheets: s2_angles_builtin_vs_lora_a/b.jpg.
| View | Built-in ArcFace | LoRA ArcFace | Finding |
|---|---:|---:|---|
| 45 right | 0.762 | 0.734 | both correct; tie |
| 90 right | 0.468 | 0.553 | built-in ignored framing (full body); LoRA correct |
| 270 left | 0.495 | 0.638 | built-in rotates but face drifts heavier; LoRA keeps identity |
| 180 back | n/a | n/a | both correct |
| 315 elevated close-up | 0.653 | 0.665 | built-in failed elevation (head tilts down only); LoRA correct camera |
Verdict: LoRA used for the reference library. 2511 alone is fine for small turns (<=45 deg) and back views.

## S4: product library: NO real bottle photos exist
`_library\brands\zynava` holds brand-kit files and reference videos only; kf01-kf08 are earlier AI renders with garbled text. A clearly labelled stand-in was built in `library\product\PROVISIONAL-standin-NOT-a-real-photo\`: Z-Image packshot (seed 5101, 1024x1024, blank label) + deterministic PIL label (MAGNESIUM / GLYCINATE / 120 CAPSULES / Dietary Supplement, Source Sans 3, arcsin cylinder wrap). Attempt 1 failed (gray background detected as label; moved to attempt1-failed\); attempt 2 correct. LoRA 3/4 and side views of the fixed label: pending. Replace with Oscar's real photos (front, back, both sides, label close-up, in hand).

## S6: settings (refs master + angle_front_v1 + angle_threeQuarterRight_v1)
| Config | kitchen s | ArcFace | hands s | ArcFace |
|---|---:|---:|---:|---:|
| A current: 30 steps cfg 4, 752x1392 | 162 | 0.856 | 166 | 0.770 |
| B official non-turbo: 40 steps cfg 4, 752x1392 | 206 | 0.774 | 196 | 0.761 |
| C 50 steps cfg 4, 928x1664 (1.5 MP) | 291 | 0.694 | 296 | 0.786 |
A and B are visually almost identical (same composition; no visible detail gain from 40 steps at +25% time). C changes framing and gives ~1.5x face pixels (more natural skin detail at full size), at +80% time. The current recipe is already non-accelerated; no "higher-quality Qwen workflow" exists beyond the step count and canvas. AFTER set uses 30 steps, cfg 4, 928x1664.

## S8 BEFORE (current pipeline): sheet s8_before_current_pipeline.jpg
multiref recipe, master + approved angles, 30 steps cfg 4, 752x1392, long studio prompts, blank-label bottle. ArcFace: s1 0.736, s2 0.626, s3 0.908, s4 0.739, s5 0.733.

## Pending (GPU): library (15 of 17 left), product angles, AFTER shots, masked fixes (s5_fix.py), UltraSharp (s7_upscale.py), rubric scoring.
Scripts: `%TEMP%\mm-decision\hannah-lab\code\`; resume with `resume2.ps1` after CU-42 exits.

---
# FINAL RESULTS (added 2026-12-04 00:45 ET; supersedes the "Pending" section above)

## S3 Hannah reference library (complete): `D:\AI-Movie-Studio\_experiments\hannah-lab\library\hannah\`
LoRA 0.9 for angles, 2511 plain edit for re-light / wardrobe / expressions; seed 7301, 40 steps, cfg 4, flat gray light. Sheet: s3_hannah_reference_library.jpg.
ArcFace vs master: face_front_flat 0.963, face_closeup_front 0.966, face_34_right 0.772, face_34_left 0.804, face_profile_right 0.517, face_profile_left 0.546, body_34_right 0.478, body_side_left 0.370, wardrobe navy 0.726 / denim 0.778 / trench 0.701, expr smile 0.820 / laugh 0.637 / curious 0.759 / talking 0.895.
Finding: at seed 7301 every LoRA "left" prompt rendered right-facing (same prompt was correct at seed 7101 in S2) -> LoRA azimuth direction is seed-dependent. Attempt 2 at seed 7101 (`*_a2.png`, sheet s3b_s4b_retries.jpg): face_34_left_a2 0.804, face_profile_left_a2 0.615, body_side_left_a2 0.346. Always check facing direction before accepting a library angle.

## S4b product angles (attempt 2, fixed label)
LoRA 3/4 and side views of the PIL-labelled stand-in: geometry is plausible but rotated label text is regenerated, not preserved, so generated angles cannot serve as product truth. Real photos of all sides are required.

## S8 AFTER settings
30 steps, cfg 4, euler/simple, shift 3.1, CFGNorm 1, canvas EmptySD3LatentImage 928x1664; refs image1 master, image2 library angle/expression, image3 labelled bottle stand-in (s2-s5); short structured prompts. ~174 s per image (3 refs). BEFORE ~150-190 s (3 refs, 752x1392).
ArcFace before -> after: s1 0.736 -> 0.889, s2 0.626 -> 0.623, s3 0.908 -> 0.883, s4 0.739 -> 0.689, s5 0.733 -> 0.763.

## S5 masked corrections (native nodes only: LoadImageMask, GrowMask, FeatherMask, SetLatentNoiseMask, ImageCompositeMasked)
Method: crop context around mask, upscale crop to ~1 MP, Qwen-2511 40 steps cfg 4 sampling inside the mask only, feathered composite, paste back. Verified pixels outside the grown mask are byte-identical (face untouched).
| Test | Denoise | Changed px | Result |
|---|---:|---:|---|
| AFTER s4 label correction (product ref) | 0.75 | 2.1% | FAIL: still "MAGNESIUN", garbled 2nd line |
| BEFORE s5 blank-label insertion (product ref) | 0.80 | 4.4% | PARTIAL: MAGNESIUM/GLYCINATE readable, band layout wrong |
| BEFORE s5 hand refinement | 0.60 | 15.6% | WORKS mechanically; subtle improvement (hand was already acceptable); face unchanged |
Conclusion: masked edits are suitable for hands/fingers; generative label text is not reliable. Labels must be applied deterministically (real artwork composited / tracked in Remotion), not generated. Second attempts skipped: the deterministic route is clearly better and GPU was handed to the Kandinsky comparison.

## S7 4x-UltraSharp vs plain Lanczos vs blend (0.25 plain), final 2x
| Image | Variant | Face Laplacian var | Cheek HF energy |
|---|---|---:|---:|
| s1_facing (before) | plain 2x | 7.5 | 1.84 |
| | UltraSharp 2x | 88.9 | 2.69 |
| | blend 0.25 | 53.9 | 2.37 |
| s3_holding (before) | plain 2x | 12.8 | 2.41 |
| | UltraSharp 2x | 160.8 | 3.41 |
| | blend 0.25 | 98.2 | 3.06 |
Visual (s7_upscale_plain_vs_ultrasharp_vs_blend.jpg): UltraSharp gives crisper eyes/hair/glasses, no plastic skin, but amplifies the generator's faint mesh/grid texture on flat skin; blend 0.25 keeps most of the detail with less artifacting. Model is ~3-5 s per image. License CC BY-NC-SA 4.0 = non-commercial only.

## Strict rubric scores (1-5, anchors above). n/a = not visible in frame
| Shot | Set | Identity | Anatomy | Product | Lighting | Skin | Composition | Realism | Mean |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| s1 facing | before | 4 | n/a | n/a | 4 | 3 | 4 | 4 | 3.8 |
| s1 facing | after | 5 | n/a | n/a | 4 | 4 | 4 | 4 | 4.2 |
| s2 shelf | before | 3 | n/a | 2 | 4 | 3 | 4 | 3 | 3.2 |
| s2 shelf | after | 3 | n/a | 2 | 4 | 3 | 4 | 3 | 3.2 |
| s3 holding | before | 5 | 4 | 2 | 4 | 3 | 4 | 4 | 3.7 |
| s3 holding | after | 5 | 4 | 3 | 4 | 3 | 4 | 4 | 3.9 |
| s4 label | before | 4 | 4 | 2 | 4 | 3 | 4 | 4 | 3.6 |
| s4 label | after | 4 | 4 | 2 | 4 | 3 | 4 | 3 | 3.4 |
| s5 hand | before | 4 | 3 | 2 | 4 | 3 | 3 | 3 | 3.1 |
| s5 hand | after | 4 | 4 | 3 | 4 | 4 | 4 | 4 | 3.9 |
Scoring notes: identity band from ArcFace then capped by visual check (s2 both sets read thinner/older than master -> 3; s4/s5 partially occluded or soft faces -> 4). Product: before = generic blank bottle (2); after = big MAGNESIUM text mostly right but small text garbled (3), s4 "MAGNESIUN" (2), s2 shelf bottles generic (2). No image reaches 5 on product or realism. Product scores are against a PROVISIONAL stand-in, not the real bottle.
Averages over scored criteria: BEFORE 3.47 (111/32), AFTER 3.69 (118/32).

## Recommendation
1. Adopt the MultiAngle LoRA (Apache-2.0) for building the character library; verify facing direction per image (seed-dependent).
2. Use the library (front_flat / expressions) as image2 and keep prompts short: identity improved on s1 (+0.15 ArcFace) and stayed equal elsewhere.
3. Move scene canvas to 928x1664 (1.5 MP) at 30 steps; 40-50 steps gave no visible gain. ~174 s vs 150-190 s before at 3 refs (no meaningful time cost).
4. Do not rely on generation for label text. Composite real label artwork deterministically (Remotion/PIL) after generation; use masked Qwen edits only for hands/fingers.
5. 4x-UltraSharp: use only as a blended (0.25) finishing pass for educational output; not for commercial work (CC BY-NC-SA). Evaluate SeedVR2 later as planned.
6. Blocker: real photos of the Magnesium bottle (front, back, sides, label close-up, in hand) before any product-fidelity claim.
No production recipe, workflow or approved image was modified. Nothing committed or pushed.

