# Current State

Updated: 2026-11-30 · Unless marked otherwise, facts here are `VERIFIED LOCALLY (Grok Bot read-only audit, 2026-11-30)`. Cursor has not yet re-validated them.

Updated paths: the workspace is now `C:\Projects\AI-Production-Studio` (D-012).

**Summary:** The engine works and has produced a four-scene cinematic pilot plus UGC-style tests, and all 93 jobs from today were exported with seeds. Nothing is automated, no local voice exists, no recipe is validated, Qwen-Image 2.1 is research-only, and MiniMax H3 cannot be used publicly until its authorization is filed (D-010).

## ▶ Current checkpoint and next action

| | |
|---|---|
| Checkpoint | **Checkpoint 1 application foundation is running.** Docs remain at `C:\Projects\AI-Production-Studio`. Option A preservation completed 2026-12-01 22:37 ET. A local Next.js studio UI is bound to 127.0.0.1:3000 (D-018). One Z-Image Turbo synthetic portrait was generated and saved as **pending review** |
| Next action | Owner reviews `D:\AI-Movie-Studio\_library\actors\zynava-presenter-01` (Avery Quinn) and approves or rejects the portrait in Actor Studio. Then: Qwen3-TTS (P2) after a separate install approval |
| Unrecoverable | In-memory ComfyUI `/history` was empty after the Desktop restart at 18:22 ET. Jobs after the 2026-11-30 21:30 ET export have no recoverable seeds/prompts from the API. Media files were preserved |
| Then | LTX-2.5 audio-to-video test before any InfiniteTalk download (N-001) |

## Hardware and software

| Item | Value |
|---|---|
| CPU / RAM | AMD Ryzen 9 9950X3D2 16-core / 125.4 GB usable (128 GB installed, inferred) |
| GPU | RTX 5090, 32,607 MiB; driver 621.24; ~29.8 GB held by ComfyUI at idle |
| C: | 2 TB NVMe, ~1.52 TB free |
| D: | 8 TB USB ("8TB"), ~5.65 TB free |
| ComfyUI | Desktop bundle v0.42.1-env1, core 0.46.2, frontend 1.59.6, templates 0.11.114, API `127.0.0.1:8188`, launch arg `--enable-manager`, **auto-update ON** (to be disabled by Cursor, D-011) |
| Custom nodes | None |
| Saved workflows / apps | None |
| Node.js / Python | v24.12 / 3.12 on PATH |
| ffmpeg, comfy-cli | Not on PATH |
| DaVinci Resolve | Not at the default install path |

## Installed models

See [research/MODELS.md](research/MODELS.md) for licences. Paths are under `...\ComfyUI-Shared\models\`.

| Family | Files | Size |
|---|---|---|
| LTX-2.5 22B distilled (int8) | transformer, video VAE, audio VAE, x2 spatial upscaler, Gemma 4 12B encoder | ~37 GB |
| MiniMax H3 (int8) | FL2VA + Ref2VA transformers, turbo LoRAs (FL2V 8-step, Ref2V 4-step), Qwen3-VL 32B nvfp4 encoder, VAEs | ~60 GB |
| Qwen-Image 2.1 (int8) | transformer, Qwen3.5 9B encoder, VAE | ~16 GB |
| Z-Image-Turbo (bf16) | transformer, Qwen 3 4B encoder, `ae` VAE | ~19 GB |
| Other encoders | `gemma4_e2b_it`, `qwen3vl_8b` (purpose UNVERIFIED) | ~13.6 GB |

Anomaly: the Gemma 4 12B LTX encoder (14.32 GB) exists in both `text_encoders\` and `vae\`. Handling is approved conditionally (D-013); Cursor runs the checks. Grok Bot has not touched it.

Not installed: any TTS model, InfiniteTalk, Wan Animate, LongCat, Qwen-Image-Edit-2511, and a MiniMax H3 plain I2V model.

## Production evidence

| Item | Location | Evidence |
|---|---|---|
| History export (93 jobs, seeds for 93/93) | `D:\AI-Movie-Studio\03_Workflows\history_export_2026-11-30\` (`INDEX.md`, `index.csv`, `jobs\`, `history_raw.json`) | VERIFIED LOCALLY. Exported by **Grok Bot** (not Cursor) on 2026-11-30 with owner approval, read-only against ComfyUI |
| Job mix | 46 Qwen-Image 2.1, 35 LTX-2.5, 8 MiniMax H3 FL2VA, 4 Z-Image; all run 2026-11-30 08:57–19:08 ET; 1 interrupted (job 30) | VERIFIED LOCALLY |
| The Last Guardian | `D:\AI-Movie-Studio\The_Last_Guardian\` — 7 references, 4 masters (768×1344), 4 scene stills, Scene 1–4 MP4 | VERIFIED LOCALLY |
| Scene → job map | Scene 1 = job 74 (LTX, seed 772570522939986); Scene 2 = job 92 (LTX, 903089230424774); Scene 3 = job 75 (LTX, 812222833837277); Scene 4 = job 93 (H3, noise seed 757358688076805) | VERIFIED LOCALLY via filename match |
| Output folder | 99 files | VERIFIED LOCALLY |
| ComfyUI history | In memory only; **lost on restart** (hence the export) | VERIFIED FROM PRIMARY SOURCE |

Limitation: LTX and H3 output resolution is not in the index (set by resize nodes); read it from the job JSON or ffprobe.

## Existing knowledge (do not duplicate; link)

| File | Content |
|---|---|
| `D:\AI-Movie-Studio\AGENTS.md` | Project folder layout, naming/versioning, review gates. Its pipeline names "Qwen Image Edit" for step 2: for business work read that as Qwen-Image-Edit-2511 once validated (see P-006) |
| `D:\AI-Movie-Studio\CINEMATOGRAPHY.md` | Shot, lens, lighting, movement language |
| `D:\AI-Movie-Studio\VISUAL_PROMPTING.md` | Prompt structure, Zynava/Biznuvita examples |
| `C:\Users\oscar\OneDrive\Desktop\PRODUCTION_LESSONS.md` (current) → `C:\Projects\AI-Production-Studio\docs\PRODUCTION_LESSONS.md` (planned single copy, D-014; Cursor moves it) | LTX pilot V1–V10 lessons, two-failure stop rule, layered production |
| `...\Desktop\VIdeo Creation\Cinematic AI.txt` | Course transcript (not reviewed in depth) |

## Capabilities

| Capability | State |
|---|---|
| Text→image, image editing, I2V, FLF2V with audio | Works manually (evidence above) |
| Reproducing a past job | Possible in principle from exported `.api.json`; **not yet tested** |
| Local voice | Missing |
| Talking-head lip-sync from our own audio | Missing (native nodes exist: `WanInfiniteTalkToVideo`, LTX audio nodes; weights not installed) |
| Product-fidelity checks | Missing |
| Captions, assembly, loudness | Missing (Market Month has reusable FFmpeg code) |
| Metadata sidecars, promotion to D: | Missing |
| App Mode screens | Missing |
| Agent-driven runs | Missing (comfy-mcp not installed) |

## Related systems (read-only)

| System | Relevance |
|---|---|
| Market Month (`...\Great Repos\MarketMonth`) | Source of reusable patterns only. Last commit 2026-08-03; **184 uncommitted working-tree changes** (VERIFIED LOCALLY), not to be committed without a separate review (N-005). Copy patterns from what is on disk and name the source file. Not the production host (S-001) |
| RepoBrain | Engineering-memory vault, 48 slugs; `comfyui-ltxvideo` was imported 2026-11-30 21:44 ET (analysis pending), the only ComfyUI repo. Use per [research/GITHUB_REPOSITORIES.md §5](research/GITHUB_REPOSITORIES.md#5-repobrain--how-cursor-should-use-it); do not modify |
| YTS Prompt Director | Research-prompt app with a YouTube Shorts storyboard module; patterns mapped in GITHUB_REPOSITORIES §4.2 |
| Comfy Cloud entry in Desktop installs | Present; not used by this project |
