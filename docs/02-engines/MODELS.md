# Models

Updated: 2026-12-02 (D-029) · Single source of truth for model choice and licences. Licence facts are VERIFIED FROM PRIMARY SOURCE (model cards/licence files read 2026-11-30) unless marked. Installed status is VERIFIED LOCALLY (Grok Bot, 2026-11-30). **Nothing here is legal advice**; the owner decides on licence risk.

**Summary:** Business-usable installed families are Z-Image-Turbo, LTX-2.5, and MiniMax H3 for Smarter Payouts under the filed written authorization (D-029). Qwen-Image 2.1 is cleared only for personal and non-commercial use (F-002 still bars business output). The proposed business stack adds Qwen-Image-Edit-2511, one local TTS (Qwen3-TTS or Chatterbox) and InfiniteTalk, all permissive licences.

## 1. Installed

| Model | Use | Licence | Business OK? |
|---|---|---|---|
| [Z-Image-Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) (bf16) | Text→image, actor/product stills; 8 steps, 720×1280 in our jobs | Apache-2.0 | **Yes** |
| [LTX-2.5](https://huggingface.co/Lightricks/LTX-2.5) 22B distilled (int8) | I2V, FLF2V, T2V with native audio; audio-to-video | LTX-2.x Community licence: free for entities under US$10M annual revenue; above that a commercial licence is needed (code: Apache-2.0) | **Yes** while under the threshold (owner to confirm revenue status) |
| [Qwen-Image 2.1](https://huggingface.co/Comfy-Org/Qwen-Image-2.1) (int8) | Image generation/edit; 46 of 93 jobs | Qwen Research Licence: **personal and non-commercial use** (D-029; [scope note](../licences/QWEN_IMAGE_2.1_SCOPE.md)) | **Personal / non-commercial only** — not for business or published commercial work (F-002) |
| [MiniMax H3](https://huggingface.co/Comfy-Org/MiniMax-H3) FL2VA + Ref2VA (int8) + turbo LoRAs | One-pass audiovisual video; Scene 4 | MiniMax H3 Community Licence + written authorization (Smarter Payouts). The published Community Licence still lists the USA as an Excluded Territory; MiniMax's written authorization to Smarter Payouts (filed at `docs/licences/MINIMAX_H3_AUTHORIZATION.md` and `D:\AI-Movie-Studio\_licences\minimax-h3\`) clears use, subject to continued compliance with the request-email commitments (D-029) | **Yes for Smarter Payouts** under the filed written authorization (D-029) |

## 2. Candidate additions (not installed; each download needs shown necessity and owner approval, D-009)

| Model | Purpose | Licence | Notes |
|---|---|---|---|
| [Qwen-Image-Edit-2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511) | Product-in-hand, actor variations, label fixes | Apache-2.0 | **INSTALLED 2026-12-02 (3 core files, see §6; identity test pending).** Official ComfyUI templates `image_qwen_image_edit_2511` (+ int8). Replaces Qwen-Image 2.1 for business work (P-006) |
| [Qwen3-TTS 12Hz 1.7B](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) (Base + [VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign)) | **First voice engine (P-005).** Local voice: VoiceDesign creates a voice from a text description; Base clones from a short reference | Apache-2.0 | 10 languages incl. English/Spanish; instruction-controlled emotion. Pattern: design once → save reference WAV → clone for every line (consistency). No native ComfyUI node; community node [1038lab/ComfyUI-QwenTTS](https://github.com/1038lab/ComfyUI-QwenTTS) is GPL-3.0, last push 2026-01-30 |
| [Chatterbox](https://huggingface.co/ResembleAI/chatterbox) / [Chatterbox-Turbo](https://huggingface.co/ResembleAI/chatterbox-turbo) | Alternative only if Qwen3-TTS is insufficient (N-002). Local voice, zero-shot cloning, emotion exaggeration; Turbo adds paralinguistic tags (`[laugh]`, `[cough]`…); Multilingual V3 also released | MIT | Official ComfyUI template `audio-chatterbox_tts` exists but uses custom node `FL_ChatterboxTTS` (not native). Outputs carry Resemble's Perth watermark (VERIFIED FROM PRIMARY SOURCE, chatterbox README) |
| [InfiniteTalk](https://huggingface.co/MeiGen-AI/InfiniteTalk) | Audio-driven talking video from a still (Wan 2.1 base). Download only after LTX-2.5 A2V is tested (N-001) | Apache-2.0 | Native node `WanInfiniteTalkToVideo` present (VERIFIED LOCALLY) and official template `video_wan2_1_infinitetalk`. Needs Wan 2.1 14B weights + InfiniteTalk + audio encoder (sizes UNVERIFIED) |

## 3. Deferred candidates (F-003)

| Model | Why deferred |
|---|---|
| [LongCat-Video-Avatar 1.6](https://huggingface.co/meituan-longcat/LongCat-Video-Avatar-1.6) (MIT, 2026-11-13) | Strong in vendor preference study; reference scripts use 2 GPUs (`torchrun --nproc_per_node=2`); third-party report: ~1 h per finished minute on an H100, 32 GB VRAM + 60 GB RAM. Single-5090 feasibility UNVERIFIED |
| [Wan2.2-Animate-2-14B](https://huggingface.co/Wan-AI/Wan2.2-Animate-2-14B) (Apache-2.0) | Motion transfer from a driving video; native `WanAnimate2ToVideo`. Useful for body gestures, not needed for P3 |
| [Wan2.2-S2V-14B](https://huggingface.co/Wan-AI/Wan2.2-S2V-14B) (Apache-2.0), HuMo | Native nodes present; older generation; revisit only if P3 candidates fail |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0) | Tiny fast TTS, fixed voices, no cloning; fallback for drafts |
| [FLUX.2-klein-4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) (Apache-2.0) | Alternative image model; Z-Image already covers the need |

## 4. Rejected for business use

| Model | Reason |
|---|---|
| FLUX.2-dev | Non-commercial licence |
| [VibeVoice-1.5B](https://huggingface.co/microsoft/VibeVoice-1.5B) | Card says MIT, but states it is "intended for research and development purposes only" and does not recommend commercial use; avoid |
| F5-TTS weights, Fish S2, XTTS-v2, IndexTTS | Non-commercial, research or custom restrictive licences (per yaps.ai summary 2026-10-10 — re-check primary licence before any reconsideration) |
| ElevenLabs, HeyGen, Breeze/Fish API nodes | Paid APIs (D-004) |

## 5. VRAM and speed notes (all UNVERIFIED on this PC unless stated)

- Qwen-Image 2.1: 52.5–142.8 s/image, 18.6–24.4 GB peak on a 5090 (third party, zexea, 2026-10-01).
- InfiniteTalk: ~20 min for 23 s on a 5090 (same source).
- LTX-2.5 talking bust: ~9 min per finished minute on a 5090 (estimate, tenitsky 2026-11-01). Sweet spot ~0.9 MP.
- One family loaded at a time; 128 GB RAM handles encoder offload.

## 6. Qwen-Image-Edit-2511 install record (2026-12-02, owner-approved; EXPERIMENTAL until the identity test passes)

Base: `C:\Users\oscar\AppData\Local\Comfy-Desktop\ComfyUI-Shared\models\`. Downloaded with curl.exe (resumable), size and SHA-256 verified against Hugging Face LFS metadata. Core nodes only; no custom nodes; ComfyUI 0.46.2 unchanged. Workflow: bundled template `image_qwen_image_edit_2511` (Lightning off).

| File | Folder | Size (bytes) | SHA-256 | Source | Licence |
|---|---|---|---|---|---|
| `qwen_image_edit_2511_fp8mixed.safetensors` | `diffusion_models\` | 20,533,762,817 | `c9fdc158e46d3b61ef75f21ae866ca2fe808bf4a53643120d1c1e87c19280a4e` | https://huggingface.co/Comfy-Org/Qwen-Image-Edit_ComfyUI (base Qwen/Qwen-Image-Edit-2511) | Apache-2.0 |
| `qwen_2.5_vl_7b_fp8_scaled.safetensors` | `text_encoders\` | 9,384,670,680 | `cb5636d852a0ea6a9075ab1bef496c0db7aef13c02350571e388aea959c5c0b4` | https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI (not the Hunyuan repo, which carries the Tencent Hunyuan Community licence; identical file hash) | Apache-2.0 (Qwen2.5-VL-7B-Instruct) |
| `qwen_image_vae.safetensors` | `vae\` | 253,806,246 | `a70580f0213e67967ee9c95f05bb400e8fb08307e017a924bf3441223e023d1f` | https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI | Apache-2.0 |

Licence tags are the repackagers' declarations plus the upstream Qwen cards. Not installed: Lightning LoRA, int8_convrot and bf16 variants. Test evidence: `D:\AI-Movie-Studio\_experiments\qwen-edit-2511-identity\`.
