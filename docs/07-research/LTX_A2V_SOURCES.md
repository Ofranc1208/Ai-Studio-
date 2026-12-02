# LTX-2.x audio-to-video sources (Checkpoint 3, updated 3b)

Updated: 2026-12-02, 12:20 AM America/New_York.

> **CP3b update.** The active recipe is now the full official two-stage graph, `recipes/ltx-2.5-a2v-two-stage/` (D-023). The stage-1-only recipe `ltx-2.5-talking-clip` is SUPERSEDED: it was the primary cause of the rejected CP3 clip. See [../02-engines/A2V_ARCHITECTURE.md](../02-engines/A2V_ARCHITECTURE.md) for the node-by-node comparison.
>
> Added sources (VERIFIED FROM PRIMARY SOURCE): https://docs.ltx.io/open-source-model/usage-guides/audio-to-video (two-stage; audio frozen in both stages; only video decoded; original audio attached; CFG 1; frames 1 + 8n). ComfyUI 0.46.2 core code read locally (VERIFIED LOCALLY): `LTXVAudioVAEEncode` resamples and expands mono; `LTXVConcatAVLatent` keeps the audio `noise_mask`; `LTXVImgToVideoInplace` sets the first-frame mask to 1 − strength; `EmptyLTXVLatentVideo` latent shape [B,128,(L−1)/8+1,H/32,W/32].

Status of the checked-in recipe: **VERIFIED LOCALLY** for the freeze-and-mux path (first test 2026-12-01). The checked-in graph follows official Lightricks 2.5 A2V stage-1 settings (`CFGGuider` cfg=1, `euler_ancestral`). The first local test used `LTXVDualCFGGuider` 1/1 and `euler` from the official 2.5 I2V template; both are core nodes.

Do not paste full workflow JSON here. Authoritative graphs live in the linked repositories and in `recipes/ltx-2.5-talking-clip/`.

## Sources consulted

### Context7

- `/lightricks/comfyui-ltxvideo` — `LTXVSetAudioRefTokens` freezes an encoded audio latent with `noise_mask=0` and can also attach speaker-identity reference tokens. That node is a **ComfyUI-LTXVideo custom node**, which we are not allowed to install in this checkpoint. Official 2.5 A2V does not require it.
- `/comfy-org/docs` — local server routes in `comms_routes`: `POST /upload/image`, `POST /prompt`, `GET /history/{prompt_id}`, `GET /queue`, `GET /object_info`, `GET /view`. Cloud examples use `/api/prompt` and API keys; this studio uses the **local loopback** routes only (already verified: `/upload/audio` returns 405, audio uploads succeed on `/upload/image`).
- `/vercel/next.js` (docs served as **16.4.5**, closest to the app's 16.4.6) — App Router route handlers: `params` is a `Promise` and must be awaited; `request.json()` for POST bodies; return a `Response` / `NextResponse` with an explicit `Content-Type` when serving a file.

### Primary GitHub and official docs

- [Lightricks/ComfyUI-LTXVideo README](https://github.com/Lightricks/ComfyUI-LTXVideo/blob/master/README.md) — LTX-2 is in ComfyUI core; this repo adds extra nodes and example workflows. Dub-It IC-LoRA and other IC-LoRAs need extra weights (not approved).
- [example_workflows/2.5/README.md](https://github.com/Lightricks/ComfyUI-LTXVideo/blob/master/example_workflows/2.5/README.md) — **Frame count must be `1 + a multiple of 8`**. `LTX-2.5_A2V_Two_Stage_Distilled.json` “encodes an input clip (with start + duration trim), **freezes** those tokens in both stages, and muxes the original waveform into the output (no audio decode). Optional first-frame image.”
- [LTX-2.5_A2V_Two_Stage_Distilled.json](https://github.com/Lightricks/ComfyUI-LTXVideo/blob/master/example_workflows/2.5/LTX-2.5_A2V_Two_Stage_Distilled.json) — core-node preprocess: `TrimAudioDuration` → `LTXVAudioVAEEncode` → `SetLatentNoiseMask` (title: “Freeze audio (no noise)”) + `SolidMask` value 0, 1024×1024 → `LTXVConcatAVLatent` with `LTXVImgToVideoInplace` (strength 0.7). Sampler: `CFGGuider` cfg=1, `KSamplerSelect` `euler_ancestral`, `ManualSigmas` `1.0, 0.99375, 0.9875, 0.98125, 0.975, 0.909375, 0.725, 0.421875, 0.0`. Stage 2 repeats the freeze, uses strength 1.0, 3-step sigmas `0.909375, 0.725, 0.421875, 0.0`, and the installed spatial upscaler. Graph also contains optional `TextGenerateLTX2Prompt` and **`GemmaAPITextEncode` (API — blocked)**. Example weights in the README are bf16; this machine uses the installed int8-convrot equivalents.
- [Comfy-Org/workflow_templates](https://github.com/Comfy-Org/workflow_templates): `templates/video_ltx2_3_ia2v.json` (official 2.3 image+audio-to-video freeze path, also `SetLatentNoiseMask`/`SolidMask`), `templates/video_ltx2_5_i2v.json` (official 2.5 I2V: empty audio, `LTXVDualCFGGuider`, installed 2.5 weights). There is **no** `video_ltx2_5_ia2v` / `video_ltx2_5_a2v` template. `templates/video_ltx_2_audio_to_video.json` is an older/community-heavy A2V graph with custom KJ / VHS nodes — **not** used.
- Installed Desktop copies of those Comfy-Org templates (same graphs, mapped via `/object_info`) were used to confirm every node in the checked-in recipe is already installed.
- [docs.ltx.io ComfyUI setup](https://docs.ltx.io/open-source-model/integration-tools/comfy-ui) is linked from the Lightricks 2.5 workflow README.

## What we will not use

- `LtxApi25AudioToVideo` and other partner/API nodes (D-004).
- `GemmaAPITextEncode` (requires an API key).
- Installing `ComfyUI-LTXVideo` custom nodes or downloading 2.3 weights, Dub-It LoRAs, or InfiniteTalk (N-001) without owner approval.
- `LTXVReferenceAudio` for this clip — ID-LoRA speaker identity, not lip sync.

## Fallbacks (if core-node A2V had failed)

- (a) Official LTX-2.5 I2V + ffmpeg mux of the TTS WAV — words would be accurate, **lips would not be audio-conditioned**.
- (b) InfiniteTalk / Wan (`WanInfiniteTalkToVideo` exists as a node). Weights were not found installed. **Do not download** without approval. Report only: check the current Wan-AI/InfiniteTalk model card for license and size before any later request.

## First local test (evidence, not the final recipe defaults)

- prompt_id `439eccd2-67f1-49e2-8267-ce9e940d8cd5`
- 704×1280, 7.04s, 169 frames, ~65s elapsed, original take_01 muxed (AAC 24 kHz)
- D-013: Comfy log loaded `ComfyUI-Shared\models\text_encoders\gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors`. The `vae\` copy was not used and was not moved or deleted.
