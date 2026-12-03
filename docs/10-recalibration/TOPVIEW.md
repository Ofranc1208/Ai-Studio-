# Topview Film Studio: techniques, and whether our installed models can reproduce them

Sources (read 2026-12-02):
- [Drama Studio](https://www.topview.ai/drama-studio)
- [How to make an AI drama video](https://www.topview.ai/how-to-make-ai-drama-video)
- [J2 industries "How to make an AI film" (Topview workflow guide)](https://www.j2industries.com/how-to-make-an-ai-film)
- No Film School articles ([1](https://nofilmschool.com/topview-ai-short-film), [2](https://nofilmschool.com/topview-cinematic-suite-tools))
- The [academy page](https://www.topview.ai/academy/spatial-control) renders client-side and returned no text to fetch or curl.

The demonstrated generation uses cloud models (Seedance 2.5, Kling, GPT Image, Nano Banana). **VERIFIED**

## Installed models (verified on disk, `…\Comfy-Desktop\ComfyUI-Shared\models`, 2026-12-02)

| Model | Use | Licence (registry) |
|---|---|---|
| Z-Image Turbo bf16 | t2i, img2img, masked inpaint | Apache-2.0, cleared |
| LTX-2.5 22B distilled int8 (+ ×2 latent upscaler, audio VAE, Gemma-4 12B encoder) | i2v, flf2v, a2v (one transformer; behaviour selected by conditioning nodes) | LTX-2 Community, cleared (under US$10M ARR) |
| Qwen-Image 2.1 int8 + `qwen3.5_9b…pe_i2i` encoder | t2i and **image editing with reference images** | **Cleared: personal and non-commercial use** (Qwen Research Licence; D-029). Not for business output (F-002) |
| MiniMax H3 fl2va / ref2va + turbo LoRAs | first/last-frame and reference-to-video with audio | **Cleared** for Smarter Payouts under written authorization (D-029, supersedes D-010) |
| Qwen3-TTS (app runtime) | local voice | Apache-2.0 |

- Also on disk: `qwen3vl_8b_int8_convrot`, `gemma4_e2b_it_int8_convrot` (text encoders).
- No ControlNet, depth, pose, IP-Adapter, PuLID, InstantID, Redux, CLIP-vision or Z-Image Omni weights, and **no custom nodes** (only `__pycache__` in `custom_nodes`). **VERIFIED**
- Node classes exist without weights: `ReferenceLatent`, `ZImageFunControlnet`, `TextEncodeZImageOmni`, `MediaPipeFaceLandmarker` (source: `rebuild\review\REFERENCE_CONDITIONING_FINDINGS.md`, from `/object_info`). **VERIFIED**

## Technique-by-technique

| Technique (vendor-neutral principle) | Reproducible with installed, cleared models? | How / limits |
|---|---|---|
| **Character reference sheet** (face angles, full body front/side/back, costume, palette; attach it instead of loose images) | **Partly** | Generating a *new* character as a multi-view sheet in one Z-Image image is possible (the views are consistent with each other because it is one generation). Untested: **HYPOTHESIS**. *Using* a sheet as conditioning for later shots is **not possible**: there is no reference/edit model (Qwen-Image edit is research-only). For an existing master (p4), extra angles would need an LTX i2v "turnaround" clip from the master, with frames extracted (**HYPOTHESIS**, no download needed) |
| **Prop sheet** (object alone, 4 views, scale figure; never shown in a location) | Generate: yes. Condition on it: no | For real products, use real packshots and deterministic compositing (more accurate than any model, and brand-safe). "Show objects alone" is still a good rule for any future reference model |
| **Location plate** (one empty establishing image; derive other angles from it) | Plate: yes. Re-angle from the plate: **no** (needs an edit model) | Workarounds with installed models: reuse the same plate as background and inpaint the person in (installed `SetLatentNoiseMask`). Or move the camera with LTX i2v from the plate and harvest frames (**HYPOTHESIS**) |
| **Selective editing** (inpaint / click-to-edit instead of regenerating) | **Yes** | Z-Image masked inpaint is used by the existing stills runners. A UI for drawing a mask is not in the app |
| **Consistent spatial layout, camera position, 180° rule, eyelines, screen direction** | **Yes, as planning data**; enforcement is weak | Record per shot: axis side, subject screen position, facing and gaze direction, camera height and lens. Write it into prompts and check it on the storyboard before video. No ControlNet, so layout cannot be forced from a sketch. Img2img from a layout render is possible but untested (**HYPOTHESIS**) |
| **Natural dialogue pauses** | **Yes** | Write pauses into the script (per-line WAVs + ffmpeg silence, or Gemini style direction). LTX A2V follows the audio, so pauses become pauses (A2V behaviour verified in B1) |
| **Actions, reactions, subtle activity during dialogue** | **Yes, via prompts**; quality unverified | One primary action per shot. Reaction shots are separate i2v shots of the listener. B1 learned that "relaxed, minimal head movement, stationary camera" beats expressive prompts for identity (`DIAGNOSIS.md`) |
| **Draft first, then final** | **Partly** | Images: Z-Image is 8 steps, so drafts are already cheap. Video: the LTX two-stage recipe has a 544×960 stage 1. A "draft = stage 1 only, final = same seed full run" mode is plausible because B1 reruns decode bit-identically (verified determinism). Whether stage 1 alone is a faithful preview is a **HYPOTHESIS** |
| **Shorter, controlled sequences** | **Yes** | 3–5 s shots; frames = 1 + floor(24·d/8)·8 |
| **Plan hard shots in 3D** | Optional | See TOPVIEW_3D_BUILDER.md. Works as a human/agent planning aid. Cannot condition our models directly |
| **Labelled prompt sections** (STYLE/WORLD, ACTION, SPEECH, PERFORMANCE, CAMERA, AUDIO; for locations: LOCATION, TIME/WEATHER, LIGHTING, CAMERA, STYLE, no people/text) | **Yes** | Directly adoptable as the shot prompt template. It matches the 30 prompt fields in Oscar's master prompt and OpenMontage's 5-layer builder |

**Lesson (INFERRED):** Topview's method is *assets first, then shots*: location → characters → props → hard shots in 3D → write each shot with attached references → draft → upgrade → edit. Every principle survives without their models. The one capability we lack is **conditioning a generation on a reference image** (characters, props, location re-angles). Locally, that requires one licensed download. It is the biggest single quality lever, and it is an owner decision (CONSISTENCY_AND_QC.md).
