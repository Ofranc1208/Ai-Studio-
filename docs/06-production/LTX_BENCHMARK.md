# LTX benchmark B1 (versioned recipe benchmark)

Updated: 2026-12-02 · Status: APPROVED by the owner ("very, very good", CP3b) · Data: `recipes/ltx-2.5-a2v-two-stage/benchmarks/b1-cp3b-official-two-stage/` (`benchmark.json` v1.0.0 + `run.workflow.api.json`, the exact submitted graph, sha256 `d3d287d8…`). Evidence: `D:\AI-Movie-Studio\_experiments\baselines\B1-cp3b-official-two-stage\`.

| Item | Value |
|---|---|
| Recipe | `ltx-2.5-a2v-two-stage` v2.0.0, fingerprint `3fa53f85…f427` |
| Output | 1088×1920, 24 fps, 89 frames (3.84 s take → trim 3.708 s), H.264 + original audio |
| Seed | 42 (both stages) · negative empty |
| Stage 1 | 544×960, img strength 0.7, euler_ancestral, CFG 1.0, 8 distilled sigmas |
| Stage 2 | latent ×2 upscale, first frame re-applied 1.0, original audio re-frozen, euler, CFG 1.0, 3 sigmas |
| Conditioning | lanczos 864×1536, LTXVPreprocess compression 18; neutral frontal head-and-shoulders, even light, face ≈ ⅓ frame width |
| Prompt | visual only, actor default (`defaultTalkingPrompt`): stationary camera, natural blinking, minimal head movement, subtle lips and jaw |
| Voice | Qwen3-TTS 0.6B CustomVoice, Aiden, English, no instruct, seed 1234, 24 kHz mono |
| Run | ComfyUI 0.46.2, prompt_id `ca5a2c78…`, 48.1 s on RTX 5090 |

Use: `POST /api/ugc` with `benchmarkId: "b1-cp3b-official-two-stage"` applies seed 42 and the empty negative unless overridden, records the benchmark in `repro.benchmark`, and refuses if the recipe version or fingerprint no longer matches (re-validate first). Unit test `src/lib/recipes/benchmark.test.ts` proves the app's plan reproduces the submitted B1 graph node for node.

Change one variable at a time against B1. The rejected D3 promo changed several at once (see [D3 face drift](../08-checkpoints/D3_FACE_DRIFT.md)). A new benchmark is a new folder or a new `version`; never edit an approved one in place.
