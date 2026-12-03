# Production Pipelines

Updated: 2026-11-30 · All pipelines are PROPOSED; none has been run end-to-end. Model choices follow [research/MODELS.md](../02-engines/MODELS.md); evidence behind them is in [research/UGC_RESEARCH.md](../07-research/UGC_RESEARCH.md). Prompt and camera language: `D:\AI-Movie-Studio\VISUAL_PROMPTING.md` and `CINEMATOGRAPHY.md`. Experiment discipline: `PRODUCTION_LESSONS.md`.

**Summary:** Build every ad in layers: approved stills → approved voice → talking clips cut at natural pauses → B-roll and product shots → captions, music and mix → export. Each layer has an owner gate. Nothing is regenerated once approved; failures are fixed at the layer where they occur.

## 1. Shared rules

- Layered production and the two-failure stop rule from `PRODUCTION_LESSONS.md` apply.
- Every take gets a sidecar ([ASSET_MANAGEMENT.md](ASSET_MANAGEMENT.md) §4). A take without one cannot be promoted.
- Only models marked "business OK" in MODELS.md appear in anything published (D-004, D-029, F-002).
- Generate talking clips in chunks of roughly 3–8 s cut at sentence pauses; never one long take.
- Delivery: 1080×1920, H.264 yuv420p, AAC; frame rate fixed per project (Market Month's concat code forces 30 fps — if reused, set it to the source fps instead of resampling LTX output).

## 2. UGC ad (15–20 s) — primary pipeline (Approach B, P-004; first brand Zynava D-015, presenter D-016)

| Step | Output | Tool | Gate |
|---|---|---|---|
| 1 Brief + script | Hook (0–3 s), problem, product moment, proof, CTA; ~40–55 words | Owner + LLM, using YTS Prompt Director's Shorts doctrine (GITHUB_REPOSITORIES §4.2) | Owner approves script |
| 2 Actor still | 9:16 portrait, neutral mouth, hands visible if product is held | Z-Image-Turbo (or actor library) | Owner approves face |
| 3 Product-in-hand still | Same actor holding the product | Qwen-Image-Edit-2511 with product photo (after P1 validation) | Packaging check (§5) |
| 4 Voice | WAV per sentence, 24 kHz+ mono, consistent voice | Qwen3-TTS (Chatterbox only if needed, P-005), saved voice reference | Owner approves read |
| 5 Talking clips | One clip per sentence/pause chunk | LTX-2.5 A2V (InfiniteTalk only if A2V fails and the owner approves, N-001), conditioned on step 2/3 still + step 4 WAV | Lip-sync + face check |
| 6 B-roll / product motion | 2–4 s inserts | LTX-2.5 I2V from product stills | Packaging check |
| 7 Assembly | Timeline, cuts on pauses, inserts cover seams | FFmpeg (studio CLI) or DaVinci Resolve | — |
| 8 Captions | Word-timed burned captions | Transcribe the **final WAV** (local Whisper — UNVERIFIED which build) then ASS overlay | Spelling check |
| 9 Mix + export | Integrated loudness around −14 to −16 LUFS (common social guidance, UNVERIFIED per platform); music ducked under voice | FFmpeg `loudnorm` | Owner final approval |

Always mux the **original TTS WAV** onto the final video, not the model's re-decoded audio (recommended in the LTX-2.5 A2V recipe; see UGC_RESEARCH.md).

## 3. UGC Approach A (integrated audiovisual) — comparison only

One pass generates face and voice together. Options:

| Model | Status |
|---|---|
| LTX-2.5 with native audio (prompted speech) | Allowed (community licence, under $10M ARR). Voice is not consistent across clips; use as P3 baseline only |
| MiniMax H3 Ref2VA / FL2VA | Installed, technically strongest one-pass option. Cleared for Smarter Payouts under MiniMax's written authorization (D-029, supersedes D-010); use remains subject to that authorization's conditions |

## 4. Honest-advertising rules (P-009)

- Present actors as presenters/spokespeople, not as named real customers with invented experiences.
- No fabricated reviews, ratings or results claims. Health/financial claims (Zynava, Smart Repayouts) need substantiation the owner supplies.
- Apply each platform's AI-content disclosure label when posting (requirements: UNVERIFIED, check per platform at P4).

## 5. Product fidelity check (every frame with the product)

1. Compare against the approved product photo: logo, label text, colours, cap/shape, proportions.
2. Text on the pack must be legible and correct; if the model garbles text, composite the real label in post (2D overlay or tracked paste) rather than regenerate repeatedly.
3. Hands: count fingers, check grip, no product clipping through fingers.
4. Record pass/fail through the asset's review (UI or API); approval is stored in the asset record, not the sidecar.

## 6. Cinematic pipeline (The Last Guardian, P8)

Follows `D:\AI-Movie-Studio\AGENTS.md` (Z-Image → image edit → LTX → audio/edit) and `PRODUCTION_LESSONS.md`.

| Step | Tool |
|---|---|
| Character and location masters (768×1344 used so far) | Z-Image-Turbo; edits with Qwen-Image-Edit-2511 once validated (Qwen-Image 2.1 was used in the pilot — research licence only) |
| Shot stills per storyboard | Same |
| Motion | LTX-2.5 I2V / FLF2V (first+last frame keeps continuity) |
| Sound | LTX native audio for ambience, plus layered SFX/music/dialogue in post |
| Edit | FFmpeg or Resolve |

Reproducing existing scenes is DEFERRED (F-006). For later: Scene 1–3 = jobs 74, 92, 75 (LTX); Scene 4 = job 93 (MiniMax H3 — now usable under the filed Smarter Payouts authorization, D-029).

## 7. Failure recovery

| Symptom | First response |
|---|---|
| Lip-sync drift late in a clip | Shorten the chunk; cut at a pause |
| Identity drift | Use the approved still as first (and last) frame; lower motion prompt |
| Random zoom or framing change | Add static-camera wording; try a different seed; stop after two failures |
| Garbled packaging | Composite the real label |
| VRAM out of memory | Close other GPU apps; lower resolution to ~0.9 MP; run families one at a time |
| Can't reproduce a take | Check sidecar: ComfyUI version, model hashes, seed, sampler; ancestral samplers are less repeatable |
