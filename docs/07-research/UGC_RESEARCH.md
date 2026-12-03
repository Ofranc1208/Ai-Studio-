# UGC Research

Updated: 2026-11-30 · External evidence only: none of this has been reproduced on our PC. Third-party tests are tagged with source and date; treat speed and quality numbers as UNVERIFIED for us. Model licences: [MODELS.md](../02-engines/MODELS.md). Pipeline: [../PRODUCTION_PIPELINES.md](../06-production/PIPELINES.md).

**Summary:** For a US business, the only licensed paths are local TTS plus an audio-driven video model (Approach B), with LTX-2.5 A2V (already installed) and InfiniteTalk (native node, weights needed) as the two finalists. One-pass audiovisual generation (Approach A) is strongest in MiniMax H3. The published Community Licence excludes the USA; a written authorization for Smarter Payouts is now filed (D-029). LTX-2.5 native audio remains the licensed baseline used in the current UGC path. Short chunks cut at pauses, a fixed first frame, and the original WAV in the final mux are the consistent advice across sources.

## 1. What "realistic UGC" needs

| Requirement | Hardest part | Approach |
|---|---|---|
| Believable face over 15–20 s | Identity drift | Approved still as first frame; 3–8 s chunks; cut on pauses |
| Lip-sync | Drift late in a clip, mouth on silence | Audio-driven model; trim silences; original WAV in mux |
| Natural voice | Robotic prosody | Qwen3-TTS instructions or Chatterbox exaggeration; per-sentence takes |
| Gestures | Static "talking head" look | Prompt light hand movement; B-roll inserts; DEFERRED: Wan Animate 2 motion transfer |
| Product in hand | Garbled labels, wrong shape | Qwen-Image-Edit-2511 still; composite real label in post |
| Phone-camera look | Too-clean "AI" look | Prompt handheld, natural light, slight grain (see VISUAL_PROMPTING.md) |

## 2. Approach A vs B

| | A: integrated audiovisual | B: local TTS → audio-driven video |
|---|---|---|
| Licensed options for us | LTX-2.5 native audio (prompted speech) | Qwen3-TTS / Chatterbox → LTX-2.5 A2V or InfiniteTalk |
| Best technical option | MiniMax H3 Ref2VA (published licence excludes the USA; written authorization for Smarter Payouts filed, D-029) | InfiniteTalk (best sync in Everypixel test) |
| Voice consistency across clips | Poor (voice regenerated every clip) | Good (same reference voice) |
| Script control | Prompt-level; words may change | Exact words |
| Verdict | Baseline in P3 only | **Primary (P-004)** |

## 3. Evidence

| Source (date) | Finding | Caveat |
|---|---|---|
| Everypixel blind test (2026-11-03) | Overall: H3 Turbo 65%, InfiniteTalk 57% (best lip-sync, 58%), H3 49%, LTX 2.3 28% | 3 reviewers; vendor; LTX 2.3 not 2.5 |
| tenitsky renders (2026-11-01, RunPod) | LTX-2.5 bust ~9 min per finished minute on a 5090 (estimate); H3 ~6.6 min/min but poor adherence and random zooms — "skip for avatars"; LongCat ~1 h/min on H100, 32 GB VRAM + 60 GB RAM; FlashHead Pro 512 px face-only | Single creator; cloud GPUs |
| tenitsky LTX-2.5 guide (2026-10-13) | ~0.9 MP sweet spot; 3–12 s chunks cut at pauses; portrait as first and last frame; stitching required | Files carry no licence |
| [LTX-2.5 HF discussion #44](https://huggingface.co/Lightricks/LTX-2.5/discussions/44) | A2V lip-sync recipe: freeze the audio latent, euler (not ancestral), CFG 1, no modality guidance, re-attach original WAV, seed-sensitive | Community thread |
| zexea (2026-10-01, 5090) | InfiniteTalk ~20 min for 23 s; 15 s H3 clip 18–19 min | Single source |
| yaps.ai TTS licence roundup (2026-10-10) | Chatterbox MIT, Qwen3-TTS Apache, Kokoro Apache; F5 weights CC BY-NC; Fish S2 research; IndexTTS bilibili licence; XTTS non-commercial | Secondary; primary-checked for Chatterbox and Qwen3-TTS only |
| [LongCat-Video-Avatar 1.6 card](https://huggingface.co/meituan-longcat/LongCat-Video-Avatar-1.6) (2026-11-13) | Vendor study: preferred over OmniHuman, HeyGen, Kling Avatar 2.0; >10 min videos | Vendor; multi-GPU scripts |

## 4. What we already have locally (VERIFIED LOCALLY, Grok Bot 2026-11-30)

- Native nodes: `WanInfiniteTalkToVideo`, `WanAnimate2ToVideo`, `WanSoundImageToVideo`, `WanHuMoImageToVideo`, MiniMax H3 nodes, LTX audio nodes (`LTXVReferenceAudio`, `LTXVAudioVAEEncode`, `LTXVConcatAVLatent`).
- No local TTS node; the voice nodes in the node list (ElevenLabs, Fish, Breeze, HeyGen) are paid API nodes.
- Whether native LTX nodes alone can freeze the audio latent as recipe #44 requires: **UNVERIFIED** (first task in P3; else use the Lightricks example workflow, which may require the ComfyUI-LTXVideo node pack).

## 5. Open research questions

1. Does LTX-2.5 A2V at ~0.9 MP 9:16 hold identity for 6–8 s on our 5090, and how long does it take? (P3)
2. Only if LTX-2.5 A2V fails: InfiniteTalk vs LTX-2.5 A2V, same input, blind owner rating (needs N-001 lifted).
3. Does Qwen3-TTS give a natural American-English casual UGC read? Chatterbox only if not (P-005).
4. Can LongCat-Video-Avatar 1.6 run on one 32 GB GPU at all? (Deferred)
5. Platform AI-disclosure rules for Meta, TikTok, YouTube as of P4.

Checkpoint 3 follow-up (2026-12-01): validated local LTX-2.5 freeze-and-mux path. Sources and the official A2V mapping are in [LTX_A2V_SOURCES.md](LTX_A2V_SOURCES.md). Implementation status is in [../03-studios/ugc-studio.md](../03-studios/ugc-studio.md).
