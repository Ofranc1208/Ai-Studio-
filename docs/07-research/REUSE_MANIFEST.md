# Reuse Manifest

Updated: 2026-12-01 · Patterns verified against the actual source files (read-only). Suggested reuse is PROPOSED as implemented in Checkpoint 1 unless noted. Never import a whole repository.

**Summary:** The studio client, fingerprint, and fail-closed patching are adapted from Market Month's `comfy-h3` engine. YTS Prompt Director and RepoBrain inform later prompt and retrieval work; they were not copied into this checkpoint. No Great Repos code was modified.

| Repository | Source path | Function / module | Pattern | Licence | Appropriate? | Adaptations |
|---|---|---|---|---|---|---|
| MarketMonth | `src/brain/render/video-engines/comfy-h3/client.ts` | `comfyRequest`, `fetchSystemStats`, `uploadImage`, `queuePrompt`, `fetchHistory`, `viewFile`, `firstOutputFile` | Typed local HTTP client for ComfyUI | Market Month is Oscar's project (not redistributed) | Yes | Default to `http://127.0.0.1:8188`; refuse non-loopback hosts; drop `RUNPOD_COMFY_URL` |
| MarketMonth | `src/brain/render/video-engines/comfy-h3/workflow-manifest.ts` | `computeWorkflowFingerprint`, `FINGERPRINT_INPUT_KEYS` | SHA-256 over node ids, class types, pinned model/sampler inputs | Same | Yes | Same algorithm; fingerprint is computed in Node (do not pre-hash with Python `json.dumps`, which does not match `JSON.stringify`) |
| MarketMonth | `src/brain/render/video-engines/comfy-h3/patch-workflow.ts` | `patchH3Workflow` | Fail-closed patch of declared targets only | Same | Yes | Generic allow-listed targets; abort if a target or the fingerprint is missing; also block partner/API node classes |
| MarketMonth | `src/brain/render/video-engines/comfy-h3/classify-error.ts` | Error classification | Map ComfyUI failures to kinds (OOM, interrupted, HTTP) | Same | Yes | Local `StudioError` kinds including `license` and `loopback` |
| MarketMonth | `src/brain/render/adapters/ffmpeg-*.ts`, `build-title-ass.ts`, `media-preflight/*` | FFmpeg compose, concat, ffprobe | Assembly and captions | Same | Later | Not used in Checkpoint 1. `ffmpeg-concat-scenes.ts` forces 30 fps — make fps a parameter if reused |
| YTS Prompt Director | `src/features/social-media/youtube-shorts/brain/*.md`, `prompts/*`, `contracts/storyboard-lifecycle.ts` | Story doctrine, storyboard, repair prompts | Script/storyboard input to UGC | YTS is Oscar's project | Later | Do not import the Next.js app or OpenAI wiring. Use as prompt doctrine when UGC Studio is built |
| YTS Prompt Director | `src/features/research-prompt-builder/validation/`, `src/ai/structured-output/` | Fact / assumption / unknown labels | Evidence discipline | Same | Indirect | Already reflected in our evidence tags |
| RepoBrain / `comfyui-ltxvideo` | `example_workflows/2.5/LTX-2.5_A2V_Two_Stage_Distilled.json` (snapshot `508788f7947c52d8`) | Official LTX A2V example | Future P3 recipe | Lightricks example (install pack separately if needed) | Later | Query via RepoBrain `find_reference_solution`; do not edit the vault |
| RepoBrain / `openmontage`, `moneyprinterturbo` | Comfy adapters, short-video assembly | Reference only | AGPL / MIT | Later | Cite slug + snapshot + path if borrowed |

Rules: copy a pattern into this workspace with a header comment naming the source path. Never import Market Month, YTS or RepoBrain as a dependency. Never call `import_*` or write RepoBrain state without owner approval.
