# LTX-2.5 audio-to-video architecture

Upstream (VERIFIED FROM PRIMARY SOURCE): Lightricks `ComfyUI-LTXVideo` master, `example_workflows/2.5/LTX-2.5_A2V_Two_Stage_Distilled.json` (blob `f265ce431a4d…`), its README, and https://docs.ltx.io/open-source-model/usage-guides/audio-to-video. Local recipe: `recipes/ltx-2.5-a2v-two-stage/` v2.0.0. Core node code read from ComfyUI 0.46.2 (`comfy_extras/nodes_lt.py`, `nodes_lt_audio.py`, `nodes_audio.py`).

## Graph (node ids in the recipe)

1 LoadImage → 1b ImageScale 864×1536 lanczos → 4 LTXVPreprocess 18 → 13 LTXVImgToVideoInplace 0.7 (stage 1) / 32 at 1.0 (stage 2)
2 LoadAudio → 3 TrimAudioDuration (0, frames/fps) → 14 LTXVAudioVAEEncode → 16 / 34 SetLatentNoiseMask with 15 / 33 SolidMask 0 → 17 / 35 LTXVConcatAVLatent
Stage 1: 12 EmptyLTXVLatentVideo 544×960 → 22 SamplerCustomAdvanced (18 CFGGuider 1, 19 euler_ancestral, 20 ManualSigmas 8 steps, 21 seed) → 23 SeparateAV
Stage 2: 31 LTXVLatentUpsampler ×2 → 32 → 35 → 40 SamplerCustomAdvanced (36 CFGGuider 1, 37 euler, 38 sigmas `0.909375, 0.725, 0.421875, 0.0`, 39 seed) → 41 SeparateAV
Decode: 24 VAEDecodeTiled 512/64/128/32 (video only) → 25 CreateVideo fps 24, audio = node 3 (original trimmed waveform) → 26 SaveVideo

## Node-by-node comparison

| Step | Upstream | Local | CP3 rejected run (439eccd2) |
|---|---|---|---|
| Load + trim | TrimAudioDuration(start, duration) | same; duration = frames/fps (≤ take) | 7.0417 s trim on a 6.96 s take |
| Audio VAE encode | LTXVAudioVAEEncode | same. Core resamples to the VAE rate and expands mono to the encoder channels (VERIFIED in source) | same |
| Freeze | SolidMask 0 + SetLatentNoiseMask, **both stages** | same, stage 2 re-freezes the ORIGINAL tokens (node 14) | stage 1 only (no stage 2) |
| AV concat | LTXVConcatAVLatent (keeps the audio noise_mask as a NestedTensor) | same | same |
| First frame | optional; strength 0.7, then 1.0 in stage 2 | always on (actor portrait) | 0.7 only |
| Resolution | 960×544 base → ×2 | 544×960 → 1088×1920 (9:16) | single stage 704×1280 |
| Guider / sampler | CFGGuider 1; euler_ancestral (s1), euler (s2) | same | LTXVDualCFGGuider 1/1 + euler |
| Separate + decode | SeparateAV, VAEDecodeTiled video only | same | same |
| Audio out | original waveform muxed, no audio decode | same | same |
| Prompt | visual description, enhancer off by default | Oscar's visual template, no enhancer | "adult woman…" + quoted dialogue |

Local adaptations: int8-convrot transformer/text-encoder files instead of bf16; GemmaAPI/LtxApi branches removed (D-004); ImageScale replaces ResizeImageMaskNode for 9:16 inputs; negative prompt empty (upstream default).

## Timing

frames = 1 + floor(24·d/8)·8. Video can exceed audio by < 1 frame (the "+1"), and up to 7 frames of audio tail can be dropped (`repro.droppedTailS`). Takes must be 1–10 s; longer scripts are split, never clamped.
