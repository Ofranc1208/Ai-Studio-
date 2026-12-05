# Claude Code Handoff: AI Production Studio (Oscar Francis)

Read this whole file first, then the docs listed in section 6, before touching anything.

## 1. What we're building
A reusable, professional **local AI video production studio** on Oscar's Windows 11 PC. It makes short-form social videos and ads (YouTube Shorts, Reels, TikTok) for his brands, with **reusable digital actors** (Hannah, Mei Chen) who stay the same person across every shot and video.

- **Brands:**
  - **Zynava:** price comparison only. Never make health claims.
  - **Biznuvita**
  - **Smart Repayouts**
  - **The Last Guardian**
- **The quality bar** is "Botika-level" realism. Oscar grades harder than an AI self-grade, so score work against his original shorts, not your own checklist.

## 2. Machine and setup
- **Hardware:** Windows 11 Pro, user `oscar`. RTX 5090 (32 GB VRAM), Ryzen 9 9950X3D2, 128 GB RAM, 2 TB NVMe, 8 TB external drive.
- **Studio app:** Next.js at `%LOCALAPPDATA%\AI-Production-Studio`, served at http://127.0.0.1:4000. It also has Remotion for editing and overlays, plus `recipes/`, `runtimes/` and `scripts/`.
- **ComfyUI Desktop** v0.46.2 at http://127.0.0.1:8188. Its shared models are in `ComfyUI-Shared\models`.
- **Experiments:** `D:\AI-Movie-Studio\_experiments\` (`upscale-cutout-eval`, `wan-animate-eval`).
- **GitHub:** Ofranc1208. **Commit locally only. Never push.**
- **Secrets:** they live in `.env.local`. Never print them.

## 3. Model stack (keep these; don't switch models between iterations)
- **Stills:** Z-Image Turbo.
- **People and identity edits:** Qwen-Image-Edit-2511, with the reference pack from the continuity bible. The MultiAngle LoRA (Apache-2.0) is used for actor angle libraries. Its facing direction depends on the seed, so check every image.
- **Video:** LTX-2.5.
- **Performance transfer (experimental):** Wan Animate 2. It uses the native `WanAnimate2ToVideo` nodes and the `wan_animate_2_int8_convrot` model.
- **Voice:** Gemini TTS has been used in recent iterations. However, `DECISIONS.md` (D-021, D-022) and `TROUBLESHOOTING.md` say Qwen3-TTS is the default and Gemini is a deferred fallback only. **Ask Oscar which is current before changing voice code.**
- **Upscale:** Kandinsky ImageSR 2.0 (MIT), x2 at creativity 0, is approved as the final finishing step.
  - It runs in a **separate venv**: `D:\AI-Movie-Studio\_experiments\upscale-cutout-eval\venv-imagesr`, with the model in `...\models\Kandinsky-ImageSR-2.0`.
  - Never install it into the ComfyUI env, because it would downgrade huggingface-hub.
  - 4x-UltraSharp is CC BY-NC (non-commercial), so it's for educational content only, as a 25% blend at most.

## 4. Oscar's rules (non-negotiable)
1. **GPU jobs:**
   - Run them sequentially, one at a time.
   - Check the ComfyUI queue and VRAM before starting a job.
2. **Max two controlled attempts** per unresolved hypothesis. After that, stop and report.
3. **Never delete existing assets.** Write new versioned files instead of overwriting.
4. **Don't change ComfyUI without separate approval.** That means no installing large models or custom nodes, and no changes to the working ComfyUI environment. Don't delete the duplicate text encoder.
5. **Protect approved work.** Don't modify approved storyboard images or production workflows until Oscar approves experimental results.
6. **New tools:** before installing anything, investigate commercial licensing, dependency compatibility and download size. Present the findings for approval. Separate demonstrated results from marketing claims.
7. **Practical production over planning:** build, look, review, correct, regenerate. No major architectural changes unless testing proves the need.
8. **Cheapest model that performs close to the best.** Quality over speed: no speed LoRAs unless he asks.
9. **Pacing:** videos must be captivating and always moving, with **no scene longer than 3 seconds**. Apply the hooks and retention docs in `docs/reference/` (including the Hooked model).
10. **On-screen text** must be added cleanly in the edit (Remotion), never painted by image or video models. Bottles get the real label artwork overlaid, e.g. a clean "Magnesium". Generated labels come out as "MAGNESIUN" or worse.
11. **No percentages or scores** without a defined evaluation method.
12. **Oscar is token- and usage-conscious.** Be efficient: no redundant exploration and no giant logs.

## 5. Current state (Dec 4, 2026)
- **Continuity bible:** done (commit `345edb6`). It locks cast, wardrobe, props and sets. People route through Qwen-Image-Edit-2511 with a reference pack, followed by an identity check. See `docs/06-production/CONTINUITY_BIBLE.md`.
- **Hannah lab experiments:** finished. The improved pipeline scored 3.69 against 3.47 for the old one. Recommendations still waiting on Oscar's approval:
  - Use the MultiAngle LoRA for the actor library.
  - Render at 928×1664, 30 steps, CFG 4.
  - Overlay real label art.
  - Use masked Qwen edits for hands only.
  - **Blocked:** Oscar needs to supply real Magnesium bottle photos (front, back, sides, label close-up, in hand).
  - Details: `docs/07-research/HANNAH_LAB_EXPERIMENTS_2026-12-03.md`.
- **Wan Animate test (Mei Chen, 5 s):** works. Run details:
  - 480×832, 125 frames, 40 steps, CFG 3.
  - About 16 minutes to render, peaking at 30 GB VRAM.
  - Strict score is about 3.6/5.
  - Flaws: gibberish, shimmering label; soft fingers around 1 s; slight skin beautification; tighter framing than the driver.
  - It's waiting on Oscar's review and is **not** in production yet. Files: `D:\AI-Movie-Studio\_experiments\wan-animate-eval\` (see `EXPERIMENT_NOTES.md`).
- **Kandinsky comparison:** done. x2 at creativity 0 won (natural pores and hair, 3–7 s per image, about 15 GB VRAM). Creativity 2 is OK for soft sources; creativity 4 over-crunches skin. Details are in section 12 of `docs/07-research/UPSCALE_AND_CUTOUT_RESEARCH.md`.
- **Decided against:**
  - Bria RMBG 3 (non-commercial license).
  - BEN3 (on hold).
  - GPU Taskman port (not needed).
  - MiniMax pi-H3 speed adapters.
- **Note:** the research docs above may be uncommitted. Run `git status` first and commit them if they're clean.

## 6. Your first task: Kandinsky finishing step (approved, not started)
Add an optional **"Finish: Kandinsky 2x"** step to the studio:
1. **Backend route or worker:** shell out to the side venv's Python and reuse the eval script in `D:\AI-Movie-Studio\_experiments\upscale-cutout-eval\`.
   - Input image goes in; a **new** file `<name>_k2x.png` comes out. Never overwrite.
   - Defaults: x2, creativity 0. Offer creativity 2 as an option.
   - The model folder already includes the official 160 MB VAE. Comfy's `ae.safetensors` is incompatible.
2. **Queueing:** jobs must never run alongside ComfyUI GPU jobs.
3. **Provenance:** record the model, MIT license, settings and source file in the studio's asset metadata.
4. **UI:** a button or toggle wherever image assets and storyboard frames are shown, following existing patterns.
5. **Test:** run one Hannah image end to end. Confirm the resolution doubled and report the time and VRAM used.
6. **Finish:** run the repo's typecheck, tests and build, commit locally, and report back to Oscar.

Other open items, which wait on Oscar:
- Approve the Hannah lab recommendations.
- Bottle photos.
- Review of the Wan clip.
- Shot 02 v8 approval.
- The MiniMax H3 version of the Zynava D3 promo (queued).

## 7. Reference documents (read in this order)
**Start here**
- `AGENTS.md`, `README.md`
- `docs/INDEX.md`, `docs/CURRENT_STATE.md`
- `docs/DEVELOPER_GUIDE.md`, `docs/USER_GUIDE.md`
- `docs/08-checkpoints/CURSOR_HANDOVER.md`, `docs/08-checkpoints/ENGINEERING_BOARD.md`

**Foundation**
- `docs/01-foundation/`: VISION, ARCHITECTURE, DECISIONS, ROADMAP

**Engines and models**
- `docs/02-engines/`: COMFYUI, MODELS, A2V_ARCHITECTURE, HISTORY
- `docs/reference/MODEL_CHOICE.md`

**Production**
- `docs/06-production/`:
  - CONTINUITY_BIBLE, PIPELINES, APPROVAL_GATES, APPROVAL_UI, PROMOTION_POLICY
  - QC_PROCEDURE, ASSET_MANAGEMENT, DIRECTOR_PROMPT, LIP_SYNC
  - STORYBOARD_PIPELINE_PLAN, STORYBOARD_REDO_VITAMIN_D, LTX_BENCHMARK

**Studios**
- `docs/03-studios/`: actor-studio, ugc-studio, voice-studio, VOICE_IDENTITY, planned

**Engineering**
- `docs/05-engineering/`: STANDARDS, TESTING, PATHS, QUALITY_VALIDATION

**Creative craft (scripts and edits)**
- `docs/reference/`:
  - 01-hooks, 02-story-structure, 03-retention-pacing, 04-hooked-model, 05-topic-selection
  - 06-cinematography, 07-brand-and-claims, 08-checklists, 09-cinematic-backgrounds
  - WRITER_PACK, BACKGROUND_REFERENCES

**Research**
- `docs/07-research/`: HANNAH_LAB_EXPERIMENTS_2026-12-03, UPSCALE_AND_CUTOUT_RESEARCH, REPOSITORIES, REUSE_MANIFEST, UGC_RESEARCH, DEFERRED

**Audits and checkpoints**
- `docs/08-checkpoints/`: ARCHITECTURE_AUDIT_2026-12-03, PRODUCT_MATURITY_AUDIT, DEV_PORTS_AND_STABILITY_REPORT_2026-12-03, D3_FACE_DRIFT

**Runbooks (when something breaks)**
- `docs/09-runbooks/`: STARTUP, RECOVERY, TROUBLESHOOTING

**Strategy**
- `docs/10-recalibration/`: RECALIBRATION_REPORT, ROADMAP, METHODOLOGY, CONSISTENCY_AND_QC

**Licences**
- `docs/licences/`: MINIMAX_H3_AUTHORIZATION, QWEN_IMAGE_2.1_SCOPE

**Ignore:** `docs/archive/` (historical only).

## 9. Issues already solved (don't repeat these)
Each entry gives the problem, its cause and the fix that is now in place.

### Identity and image quality
1. **D3 promo face drift** (full write-up: `docs/08-checkpoints/D3_FACE_DRIFT.md`; the rejected output is kept for comparison).
   - **Whole-image harmonize pass:** pasting the master face and then running a whole-image harmonize/blend pass (denoise about 0.3) re-rendered the face. Fix: the blend step is gone. Any identity method must leave the face unchanged.
   - **Thumbnail-only QC** hid the drift until the final edit. Fix: full-resolution comparisons of master, still, raw first/middle/last frames and the edited clip (`QC_PROCEDURE.md`).
   - **Expressive prompts and TTS styles** (warm expression, push-ins, golden hour, "enthusiastic" voice) exaggerated face motion. Fix: calm, visual-only, stationary prompts and a calm voice approved per take.
   - **Post punch-ins** up to 1.48×, plus grain and two encodes, magnified artifacts. Fix: native framing, a `noAggressiveZoom` final check and a single encode.
   - **Several variables changed at once,** so the failure couldn't be pinned down. Fix: change one variable at a time against `LTX_BENCHMARK.md`.
   - **Unapproved stills and voices could drive clips.** Fix: approval gates (D-025, `APPROVAL_GATES.md`) and promotion only (D-026).
2. **People drifting between shots.** Fix: the continuity bible (commit `345edb6`). Every person routes through Qwen-Image-Edit-2511 with a reference pack and gets an identity check after rendering.
3. **"Standing" read as full body.** A prompt saying "standing" in a medium or close shot produced full-body frames, and the clothed identity phrase locked wardrobe. Fix: commit `2b25ea8`.
4. **Garbled product labels.** Models paint "MAGNESIUN", "MAGESIUM" or blanks, and Wan makes labels shimmer. Fix: never trust generated text. Overlay the real label art in the edit (LabelStill, with optional blur for out-of-focus labels, commit `e91ee5f`).
5. **Pacing overrode composition.** Framing and staging rules were overriding compositions already written in the prompt. Fix: commit `0494950`.
6. **Voice word check failed on numbers.** It now reads digits, money, cents and percentages as spoken words (commit `29cf38a`).
7. **MultiAngle LoRA faced the wrong way.** The facing direction depends on the seed. Fix: check direction on every output and reroll if it's wrong.

### Infrastructure and ops
8. **App wouldn't load, or ran on the wrong port.** `npm run dev` serves on **4000** (`.next-4000`); `npm start` serves on 3000. The docs were corrected. Run only **one dev server** (one writer to the D: library); see `DEV_PORTS_AND_STABILITY_REPORT_2026-12-03.md`.
9. **ESLint scanned `.next-4000`.** Fix: an ignore pattern was added (DEBT-005).
10. **ComfyUI history was lost.** An auto-update of Comfy Desktop (1.2.2 to 1.2.3, Dec 1) wiped `/history`. Fix: incremental history preservation (D-020, `preserve-history:watch`). Media from that period was preserved by SHA copy. **Never invent the lost seeds or prompts.**
11. **App couldn't see actors.** `STUDIO_LIBRARY_ROOT` must be `D:\AI-Movie-Studio` (`D:\AI-Movie-Studio\_library\actors`).
12. **Recipe fingerprint mismatch.** Compute it with Node `computeWorkflowFingerprint`, not Python `json.dumps`.
13. **Next.js rewrote AGENTS.md.** Fix: `agentRules: false` in `next.config.ts`.
14. **Lip sync didn't follow the audio.** Only the two-stage LTX-2.5 A2V recipe (`ltx-2.5-a2v-two-stage`, D-023) is allowed; superseded single-stage recipes refuse to run. Prompts must contain no dialogue.
15. **GPU deadlock (Dec 4).** Two GPU jobs each waited for the other's process. On top of that, a `Get-CimInstance` process check matched its own command line. Fix: a strict single GPU queue, and process checks must exclude their own PID and command line.
16. **Kandinsky dependency conflict.** Its Registry node would downgrade huggingface-hub from 2.2.0 to 1.33.0 inside ComfyUI. Fix: it runs from a separate venv. Comfy's `ae.safetensors` doesn't load in Diffusers, so the official 160 MB VAE was downloaded into the eval bundle.
17. **VRAM not freed between experiments** (29.7 GB held). Fix: free ComfyUI memory (`/free`) or confirm VRAM is low before the next job.
18. **Licensing traps** (already checked, don't re-research):
    - 4x-UltraSharp and Bria RMBG 3 are non-commercial.
    - Qwen-Image 2.1 is personal/non-commercial (D-029).
    - MiniMax H3 authorization is on file.
    - Kandinsky SR 2.0 (MIT) and the MultiAngle LoRA (Apache-2.0) are commercial-safe.
19. **Unauthorized services.** `TROUBLESHOOTING.md` says ElevenLabs and Gemini are not authorized by default (see `DEFERRED.md`). Check `DECISIONS.md` before using any paid API.
20. **Render time expectations.** A 5-second Wan Animate clip at 480×832 and 40 steps takes about 16 minutes and up to 30 GB of VRAM. That's normal, not a bug. A LoRA improves identity consistency but doesn't speed up rendering.

### Known open debt
- **DEBT-001/002:** cross-process `project.json` and GPU contention, mitigated only by the single-writer rule.
- **QA-001/002:** product readiness (`PRODUCT_MATURITY_AUDIT.md`).
- See `docs/08-checkpoints/ENGINEERING_BOARD.md` for the live list.

## 8. How to work with Oscar
- Show results (images, videos, side-by-sides), not plans. Keep reports short and plain.
- Ask before anything destructive, any install, or any change to approved assets or workflows.
- Grade strictly and name the flaws honestly.
