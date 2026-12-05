# Upscale and cutout research (Kandinsky ImageSR 2.0 and related tools)

**Status:** research only. No models were downloaded, no custom nodes were installed, and no GPU jobs were started for this work. Findings are presented for Oscar's approval before any installation.

**Date:** 3 December 2026, America/New_York  
**Requested in:** t172u  
**Local official source reviewed:** Great Repos snapshot of [kandinskylab/kandinsky-image-sr](https://github.com/kandinskylab/kandinsky-image-sr), added 3 December 2026, 10:42 PM ET, at `C:\Users\oscar\OneDrive\Desktop\Great Repos\RepoBrain\repositories\kandinsky-image-sr\snapshots\dd68166afa1e552d\source\kandinsky-image-sr-main\`. This snapshot is newer and more complete than the shorter Hugging Face model-card extract; official x1 support, Comfy Registry packaging, and quantized releases are documented there.

**Constraints honored:** the Wan Animate experiment and the Hannah image lab were left untouched. ComfyUI Desktop v0.46.2 is running. This document does not modify approved storyboard images or production workflows.

**How to read this document:** each fact is marked as **official**, **independent measurement**, **community**, or **presenter claim** (Winnougan transcript). Presenter claims are not treated as demonstrated results.

---

## 1. Recommendation (short)

1. **Kandinsky ImageSR 2.0 is the right next upscaler to test** as a possible alternative to SeedVR2. Official license is MIT (commercial use allowed). The Flux VAE it needs is already on disk. Official scales are **x1 (enhance), x2, and x4**, with a creativity dial 0–8. There is **no official quality bake-off** against SeedVR2, Topaz, or 4x-UltraSharp, so we should not claim it is better until we run the comparison below.
2. **Do not install anything until the Wan Animate test and the Hannah image lab have finished**, and until Oscar approves the install plan. The official ComfyUI node is real (`kandinsky-imagesr` on the Comfy Registry), but installing it into Desktop Python has a real dependency risk (see §2.6).
3. **Do not install Bria RMBG 3.0 weights** for this commercial studio without a separate Bria license. Official weights are **CC BY-NC 4.0**.
4. **BEN3's open generator is MIT** and is a better first cutout candidate than RMBG 3, with an important caveat: published DIS5K scores are for the full commercial MHFNet fusion model, not the open release, and DINOv3 third-party terms still need a license read-through.
5. **GPU Taskman is optional and not needed now.** If we ever want it, use Scott Hanselman's official standalone `uv tool install gputaskman`, not a ComfyUI port.
6. **MiniMax H3 2-step / 4-step adapters (pi-H3) are real**, but they are a video-speed tool, not a still-image finisher, and they are not in the locked set. Do not install them as part of this upscale experiment.
7. **4x-UltraSharp is already installed** (63.8 MB, 3 December 2026, 10:01 PM ET). The comparison can use it as soon as Kandinsky is approved and installed.

---

## 2. Kandinsky ImageSR 2.0 (priority)

### 2.1 What it is

**Official.** Kandinsky ImageSR 2.0 is a one-step diffusion super-resolution model from Kandinsky Lab. A single transformer enhances an image at its original size (`x1`) or upscales it `x2` or `x4`. It uses pre-baked zero-text conditioning: there is no prompt. Tiles are 1024 px at output size and are blended with boundary-aware Hanning windows.

Official code: https://github.com/kandinskylab/kandinsky-image-sr  
Official weights: https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0  
Official Comfy Registry package: `kandinsky-imagesr` (publisher `kandinskylab`)  
Live demo: https://huggingface.co/spaces/kandinskylab/Kandinsky-ImageSR-2.0-Demo

**Presenter claim, not official quality evidence.** Winnougan called it “the best upscale model in the world,” said it removes “plastic” and “rubbery” skin, and said he prefers it even to Topaz Labs. Those are his opinions from a demo zoom-in. Official docs do not publish a quality comparison against SeedVR2, Topaz, or UltraSharp.

### 2.2 Scale factors and the creativity parameter

**Official**, from the Great Repos README:

| Factor | Meaning | Default `t` | Calibrated creativity range |
|---|---|---:|---|
| x1 | Enhance at the original resolution | 0.05 | 0.005–0.118 |
| x2 | 2× upscale | 0.15 | 0.07–0.30 |
| x4 | 4× upscale | 0.244 | 0.17–0.38 |

- `creativity` levels are integers **0 through 8**. Level **4 is the official default** and uses the default `t` for that scale.
- Official guidance: “Choose lower levels for fine text and details you want to preserve.”
- The release accepts the defaults and the calibrated creativity values listed in its config. Arbitrary raw `one_step_t` values are not supported on baked bundles.
- The official ComfyUI workflow exposes x1, x2, and x4.

**Presenter claim, roughly consistent with official defaults.** Winnougan said 0 is most faithful, 4 is balanced, 8 is too strong, and to keep the setting between 2 and 4. He also correctly noted that a 1× pass exists because it “adds creativity” rather than enlarging the image. Some community ComfyUI nodes (for example visualbruno's pack) only expose x2 and x4; the official node is the one that documents x1.

### 2.3 Model files and sizes

Sizes below are from the Hugging Face file API (3 December 2026), except where noted.

| Release | File | Size | License | Notes |
|---|---|---:|---|---|
| Official BF16 transformer | `transformer/diffusion_pytorch_model.safetensors` on `kandinskylab/Kandinsky-ImageSR-2.0` | **7,929,931,224 bytes (7.93 GB / 7.39 GiB)** | MIT | Official quality reference |
| Official bundled VAE | `vae/diffusion_pytorch_model.safetensors` in the same repo | **167,666,902 bytes (160 MB)** | Apache-2.0 (FLUX.1-schnell) | BF16 packaging of the Flux VAE |
| Official GGUF Q8_0 | `Kandinsky-ImageSR-2.0-x1-Q8_0.gguf` | **4,243,504,000 bytes (4.24 GB)** | MIT | One file covers x1/x2/x4 despite the `x1` filename |
| Official INT8 ConvRot | `Kandinsky-ImageSR-2.0-INT8-ConvRot.safetensors` | **4,002,479,920 bytes (4.00 GB)** | MIT | Needs comfy-kitchen ≥ 0.2.42 |
| Official W4A8 ConvRot | `Kandinsky-ImageSR-2.0-W4A8-ConvRot.safetensors` | **2,282,267,860 bytes (2.28 GB)** | MIT | Smaller, packed 4-bit weights |

**Already on this PC (do not re-download):**

- Flux VAE: `C:\Users\oscar\AppData\Local\Comfy-Desktop\ComfyUI-Shared\models\vae\ae.safetensors`  
  **335,304,388 bytes (319.8 MB)**, dated 27 November 2026, 6:06 AM ET. This is the standard FLUX.1-schnell VAE (fp32). Official ImageSR nodes accept `ae.safetensors`.
- 4x-UltraSharp: `C:\Users\oscar\AppData\Local\Comfy-Desktop\ComfyUI-Shared\models\upscale_models\4x-UltraSharp.safetensors`  
  **66,864,028 bytes (63.8 MB)**, installed 3 December 2026, **10:01:12 PM ET** (another session installed it). Ready for the baseline comparison.

**Community, not official:** a pruned 2.7B distill (lvladikov / related packs) is reported around 4.0–4.45 GB. It is a separate checkpoint with its own loaders. Do not treat it as the official model, and do not install it for the first comparison.

### 2.4 License and commercial use

**Official.** The transformer and pipeline are MIT (copyright 2026 kandinskylab / gen-ai-team). The bundled VAE is from `black-forest-labs/FLUX.1-schnell` (Apache-2.0). Both allow commercial use, including selling copies of the software, subject to the usual notice requirements. This is a clear green light for studio still finishing, unlike Bria RMBG 3.0.

### 2.5 ComfyUI 0.46.2 support

**Official.** ImageSR 2.0 is **not a native built-in node** in ComfyUI 0.46.2. Kandinsky Lab publishes an official custom-node package:

- ComfyUI Manager / Registry: search **Kandinsky ImageSR 2.0**, package ID `kandinsky-imagesr`, publisher `kandinskylab`.
- Install command: `comfy node registry-install kandinsky-imagesr`.
- **Do not install the nightly.** Official README: nightly clones the whole repository, the extension lives in `comfyui/`, and ComfyUI then finds no `__init__.py` and skips the node.
- Official example workflow is in the repo at `comfyui/example_workflows/`.

This is a different package from **kandinsky6-sr**, which is the official **video** super-resolution pack, not the still-image model.

**Community nodes** also exist (visualbruno, T8star, filliptm, NidAll, and others). Several reimplement the tiled pipeline and do not require Diffusers. Many of those only expose x2 and x4. They are useful fallbacks if the official node cannot be installed safely.

Current Desktop environment (read-only check of the live venv used by the running ComfyUI process, 3 December 2026, 10:49 PM ET):

| Item | Value |
|---|---|
| Runtime | `C:\Users\oscar\AppData\Local\Comfy-Desktop\ComfyUI-Installs\ComfyUI\ComfyUI\.venv\Scripts\python.exe` |
| Python | 3.13.12 |
| torch | 2.12.1+cu130 (CUDA available, RTX 5090) |
| transformers | 5.20.2 |
| huggingface-hub | **2.2.0** |
| comfy-kitchen | 0.2.41 |
| diffusers | **not installed** |
| accelerate | **not installed** |
| gguf / torchao | not installed |
| custom_nodes | stock examples only (`example_node.py.example`, `websocket_image_save.py`) |

### 2.6 Compatibility risk to the Desktop Python environment

This is the main reason not to click Install yet.

The official node's `comfyui/pyproject.toml` (version 0.1.2 in the snapshot) depends on:

```
kandinsky-image-sr @ git+https://github.com/kandinskylab/kandinsky-image-sr.git
```

The ImageSR package (version 1.1.3 in the snapshot) declares, among other pins:

- `diffusers>=0.41.0` (not currently installed — would be added)
- `accelerate>=0.31.0` (not currently installed — would be added)
- `transformers>=5.20,<6` (already satisfied by 5.20.2)
- `huggingface-hub>=1.32,<2` — **conflicts with the installed huggingface-hub 2.2.0**
- `torch>=2.6` (already satisfied)
- optional `convrot` extra: `comfy-kitchen>=0.2.42,<1` — Desktop currently has **0.2.41**

If ComfyUI Manager follows those pins, it may try to **downgrade huggingface-hub from 2.2.0 to 1.x**, which can break ComfyUI 0.46.2 and any job already using that venv (including Wan Animate). Upgrading comfy-kitchen from 0.2.41 to 0.2.42 is a smaller change, but it should still wait until the current GPU jobs finish, and it is only required for official INT8/W4A8 ConvRot, not for the BF16 first test.

**Safer install options, for approval (do none of these yet):**

A. Snapshot the Desktop venv, then install the official Registry node with a constraint that keeps `huggingface-hub==2.2.0`. Abort and restore the snapshot if the node will not start without the downgrade.  
B. Run the first comparison from a **separate Python venv** using the official Diffusers pipeline, leaving Desktop Python untouched. Results would still be valid; they would just not live inside a ComfyUI workflow yet.  
C. If A fails, fall back to a community node that does not pip-install the Diffusers package (for x2), and run official x1 from the separate venv.

Do not install FlashAttention extras, and do not use `--force-reinstall` on torch.

### 2.7 VRAM, speed, and published benchmarks

**Official, H100 80 GB**, 1024×1024 input, 25% overlap, one tile per call. Compiled columns use compiled DiT and VAE decoder plus FlashAttention-3. Timing excludes PNG export.

| Scale | Output | BF16 eager (baked modulation) | BF16 compiled | GGUF Q8_0 compiled | Official ×4 peak PyTorch VRAM |
|---|---|---:|---:|---:|---:|
| ×1 | 1024×1024 | 0.327 s | 0.172 s | 0.178 s | — |
| ×2 | 2048×2048 | 2.86 s | 1.46 s | 1.52 s | — |
| ×4 | 4096×4096 | 7.96 s | 4.04 s | 4.25 s | **9.35 GiB BF16 / 5.92 GiB GGUF** |

Official also reports 2048→8192 at ×4: 19.56 s on one H100, 11.88 s on two H100s (BF16 compiled).

**Independent / community timings (not official, different GPUs):**

- filliptm's ComfyUI pack, RTX PRO 6000 Blackwell, bf16, torch_compile: 1024→4096 (×4) in about 10 s; peak VRAM about 13 GB at `tile_batch_size` 1.
- visualbruno, RTX 3080 laptop 16 GB: 1024→2048 (×2) about 26 s fp8 / 33 s bf16; fp8 still ran when VRAM was capped around 6 GB.
- A YouTube 8 GB cap test (not official) reported the small community model peaking under 8 GB and the full model going over 8 GB.

**On the studio RTX 5090 32 GB:** official BF16 (≈9.4–13 GB class, plus ComfyUI overhead) should fit with comfortable headroom. We should still measure peak VRAM here; H100 numbers will not match Desktop.

**Official gap:** Kandinsky Lab has not published PSNR/SSIM/LPIPS or a side-by-side against SeedVR2, Topaz, or UltraSharp. Community PSNR figures found in this research compare quantizations to the BF16 reference, not to other upscalers.

---

## 3. Bria RMBG 3.0

**Official, https://huggingface.co/briaai/RMBG-3.0.**

RMBG 3.0 is a 4-step generative background-removal model fine-tuned from Fibo 2.0 (8B). It outputs a soft 8-bit alpha matte. Bria reports it ranked first on 234 hard images in Bria's own benchmark (average rank 1.51), and also reports that Photoroom still wins 55% of transparent-object head-to-heads. Those scores are **vendor-reported**, not independently replicated here.

| Item | Official fact |
|---|---|
| Open-weight license | **CC BY-NC 4.0** (non-commercial only) |
| Commercial use | Requires a **separate agreement with Bria**, or the commercially licensed Bria API / fal endpoint |
| VRAM | Official peak **28.5 GiB** on one L40S, bf16; “32 GB or more” recommended for the full pipeline |
| Speed | About **6 s per ~1 MP image** on one L40S |
| Disk / stack | The HF repo is the fine-tuned transformer only; the rest comes from gated **Fibo 2.0 Edit Turbo** (text encoder, VAE, fonts). Community single-file packs are reported around 5.83 GB (NVFP4) / 8.13 GB (FP8) / 16.3 GB (BF16) |
| ComfyUI | Official model card points to **Bria API nodes** (`Bria-AI/ComfyUI-BRIA-API`), not a first-party local-weight node. Community local loaders exist (including 1038lab / ComfyUI-RMBG). Those still inherit CC BY-NC unless a Bria commercial license is in place |

**Recommendation:** do not download or install RMBG 3.0 weights into the studio. They are the wrong license for commercial UGC ads unless Oscar buys a Bria agreement. If we later want a commercial API trial, that is a separate approval.

**Presenter claim.** Winnougan said Bria 3 is faster and better than Photoshop's remover, and recommended folder batching. He did not discuss the non-commercial license. That omission matters.

---

## 4. BEN3 (Prama LLC / BackgroundErase)

**Official, https://huggingface.co/PramaLLC/BEN3 and https://github.com/PramaLLC/BEN3.**

BEN3 is a background-removal model built on a DINOv3 ViT-B/16 encoder and a DPT-style decoder. It produces an RGBA foreground plus an 8-bit alpha mask, and the same checkpoint can process images or video frames.

There are two products:

- **Open “hypothesis generator”** in the public repo: MIT license, subject to third-party terms. Weights file is `ben3.pth`. Secondary write-ups report **464 MB**. The fusion network is **not** included.
- **Full commercial model** with the proprietary multi-hypothesis fusion network: API, web demo, or a paid on-device license (`sales@backgrounderase.com`).

**Important official disclaimer:** the DIS5K / MHFNet numbers on the model card (weighted F 0.905, MAE 0.026, and so on) “correspond to the MHFNet research framework, **not** the standalone BEN3 generator released in this repository.” Do not advertise the open weights as matching those scores.

**Third-party license flag:** the open release is MIT “subject to applicable third-party licensing terms.” The encoder is built on Meta DINOv3. Community ComfyUI ports (for example [yebisu0529-ship-it/ComfyUI-BEN3](https://github.com/yebisu0529-ship-it/ComfyUI-BEN3)) also call out the DINOv3 license. This needs a dedicated license read before commercial production use, even though BEN3 itself is MIT.

**ComfyUI:** no official Prama BEN3 node was found. Community nodes exist. Prama does publish `BEN2_ComfyUI` for the previous version. Winnougan said he “ported the nodes over” and claimed 0.43-second runs; that timing is a **presenter claim** and was not independently measured here. His install path was not an official Prama package.

**Presenter claim.** He said BEN3 may lose to Bria 3 on quality but is extremely fast. That is his impression, not a published bake-off.

**Recommendation:** BEN3 is the better first cutout experiment than RMBG 3, after a DINOv3 license check and after GPU jobs finish. Download size is small (~464 MB plus a small node pack). Do not treat it as equivalent to Bria 3 or to Prama's paid fusion model.

---

## 5. GPU Taskman

**Official tool:** [shanselman/gputaskman](https://github.com/shanselman/gputaskman) by Scott Hanselman. MIT license. Described by the author as early, experimental software. It is a terminal “htop for the GPU”: per-process VRAM, engine activity, and (for some LLM runtimes) estimated weight / KV-cache splits.

**Official install (isolated, does not touch ComfyUI Python):**

```
uv tool install gputaskman
gputaskman
```

Upgrade with `uv tool upgrade gputaskman`. Alternative: `pipx install gputaskman`, or an unsigned Windows portable ZIP from GitHub Releases. Python 3.11+ is required for the uv/pipx path. Windows portable builds are **unsigned** (SmartScreen may warn). The README says it does not dump VRAM or send telemetry; JSON output can still include file paths and command lines, so do not share raw dumps casually.

**Is it needed here?** Only as a convenience. This PC already has:

- Windows Task Manager (per-process GPU / VRAM)
- `nvidia-smi` (device-wide and some per-process VRAM)

GPU Taskman adds a nicer per-process breakdown and JSON recording (`gputaskman record`, `diff`, `summary`). That is useful for the comparison's peak-VRAM column, but it is not required. `nvidia-smi dmon` or a short before/after `nvidia-smi` log is enough.

**ComfyUI port:** Winnougan said he ported GPU Taskman into ComfyUI, with install instructions in a **Patreon post** (`uv tool upgrade gputaskman` plus unpacking a RAR into `custom_nodes`). That port is not Hanselman's official project. It would add a custom node to Desktop, which we should not do while other jobs are running, and it is unnecessary if we can run the official standalone tool in a terminal.

**Recommendation:** skip for now. If Oscar wants it later, install only the official standalone `uv` tool, after current GPU jobs finish. Do not install a Patreon ComfyUI wrapper.

---

## 6. Character LoRA dataset diversification (anti-twinning)

**This section is almost entirely a presenter technique**, not a paper or official guide. It should be filed as a method to try later, not as a demonstrated result.

Winnougan described “twinning” / identity bleed: a character LoRA trained only on solo portraits of one person can, at inference time, stamp that face (or clothing details) onto other people in the same frame. His fix, used in his last two months of LoRAs:

1. Build or generate a slightly out-of-focus background that already contains other people of varied hair, height, and clothing.
2. Cut the hero character out (he used Bria 3 or BEN3) and composite them onto that background.
3. Caption the hero in detail, and caption background people only as generic “people,” without naming faces or outfits.
4. Mix these composite shots into the dataset so the model learns that other faces can exist in the frame.

The underlying failure mode (a character LoRA over-generalizing its identity to other subjects) is a known practical problem in community LoRA training. The “blurred background people” recipe is Winnougan's mitigation, not a controlled study. He also noted that lowering LoRA strength can hide the problem but does not fix a weak dataset.

**How this applies if we later train a Hannah LoRA:**

- Do **not** train a Hannah LoRA yet. The current priority is reference-driven consistency with Qwen 2511, not a new LoRA.
- If we do train one later, the dataset should include: approved face/body/wardrobe angles; natural expressions; and a subset of scenes that contain other, slightly defocused people so Hannah does not become the only face the adapter knows.
- Use **commercially licensed** cutout and compositing tools (not RMBG 3 weights). BEN3 (after the license check) or a non-Bria MIT/Apache matte model would be the path.
- Do not scrape celebrity or red-carpet photos for this dataset. Hannah is an original studio character; her library should stay inside approved stills and legally cleared backgrounds.
- Captioning should name Hannah's locked traits on the hero and keep background people generic.

Until a Hannah LoRA is actually proposed, this is documentation only.

---

## 7. MiniMax H3 adapter updates and memory tips

**What is real (official / project sources):**

- **pi-H3** (Lakonik / Hansheng Chen, Shengqu Cai, Jiaming Song, Gordon Wetzstein, Xinchen Yan, Leonidas Guibas; November 2026) is a 2-step and 4-step distill adapter family for MiniMax H3, with optional **DWD** (“Decoding Without a Decoder”) variants that predict pixels on the last step and skip the video VAE decoder.
- Weights: https://huggingface.co/Lakonik/pi-H3  
- ComfyUI: [ComfyUI-piFlow](https://github.com/Lakonik/ComfyUI-piFlow), needs ComfyUI 0.45.0 or newer. Official workflows are `pi-H3.json` and `pi-H3-DWD.json`.
- License: **MiniMax H3 Community License Agreement** (the adapters are model derivatives of MiniMax H3). This is **not** MIT. Commercial use must be checked against that agreement before any install.
- Official vendor-style timing: 5-second 768p clip with stereo audio in 3.8 s on one NVIDIA B200 (authors' blog). That is not an RTX 5090 number.

**Already on this PC, and what they are not:**

These MiniMax H3 files are already in `ComfyUI-Shared\models`, and they are **not** the new pi-H3 adapters, and they are **not** in the locked production set:

| File | Size | What it is |
|---|---:|---|
| `diffusion_models\minimax_h3_fl2va_pruned_int8_convrot.safetensors` | 20.0 GB | Pruned INT8 first/last-frame base |
| `diffusion_models\minimax_h3_ref2va_pruned_int8_convrot.safetensors` | 20.0 GB | Pruned INT8 reference-to-video base |
| `loras\minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors` | 1.87 GB | Older turbo 8-step LoRA |
| `loras\minimax_h3_ref2v_turbo_4step_v0.1_comfyui_bf16.safetensors` | 1.87 GB | Older turbo 4-step LoRA |
| `text_encoders\qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` | 15.0 GB | H3 text encoder |
| `vae\minimax_h3_audio_vae_fp32.safetensors` | 577 MB | Audio VAE |
| `vae\minimax_h3_video_vae_int8_convrot.safetensors` | 2.68 GB | Video VAE |

No `pi_h3_*` adapter files were found.

**Presenter claims (Winnougan), not used as facts:**

- Laikon “updated the two and four step DWD adapters” so the picture is “slightly better.” The 1.0 release notes do describe a DWD refiner change (convolutional net → lighter windowed-attention transformer) and claim better 2-step coherence; that is an author claim, not our test.
- “H3 Mod” / MoE “was stabilizing VRAM and RAM a little bit better than native ComfyUI dynamic VRAM.” **Presenter only.** No official metric was found for a toggle named “H3 Mod.”
- Text-encoder / “Plato's keys” experiments, and “a bigger encoder on Anima did nothing,” are his own tests.
- First-frame/last-frame cannot outpaint, and odd aspect ratios will stretch: this matches common MiniMax H3 workflow advice (keep the first frame's aspect ratio), but we did not re-test it here.

**Independent tester notes (secondary, not our GPU):** Kijai called pi-H3 a strong 2-step distill but found DWD worse than VAE decode on quality, with under one second saved on a 5 s 768p clip with the INT8 Sol VAE. Another tester (JohnDopamine) preferred DWD at 2 steps and VAE decode from 4 steps up. These are community reports, not official benches.

**Relevance to this studio:** pi-H3 is a **video speed** tool. Oscar's current priority is photoreal stills, identity, and product accuracy, not faster H3 video. Do not install pi-H3, Spark-Attn, or an “H3 Mod” as part of the upscale experiment. Revisit only after still quality and Wan Animate results are approved, and only after a MiniMax Community License review.

---

## 8. Winnougan claims versus demonstrated sources

| Claim from the transcript | How this research treats it |
|---|---|
| Kandinsky ImageSR 2.0 exists, is new, uses a Flux VAE, and has a creativity dial | **Confirmed official** |
| Scales are 2× and 4×; 1× exists to add detail | **Confirmed official** (official docs now list x1, x2, and x4) |
| Creativity 0 = faithful, 4 = balanced, 8 = too strong; stay around 2–4 | **Roughly consistent** with official “4 is default; lower preserves text” |
| “Best upscaler in the world”; “as real as it gets”; no more plastic skin | **Presenter opinion only.** No official or independent bake-off vs SeedVR2 / Topaz / UltraSharp |
| SeedVR2 is slow, old, and should never be used | **Presenter opinion.** SeedVR2 remains a deferred finishing option in earlier studio plans; we will compare rather than ban it |
| Official Comfy Kitchen backend | **Partly true for official INT8/W4A8 ConvRot** (comfy-kitchen ≥ 0.2.42). The BF16 official node is a Diffusers-based Registry package, not “Comfy Kitchen only” |
| Bria RMBG 3 is a fine-tune of Fibo and is excellent | Architecture is **official**. Quality vs Photoshop is **his impression**. **He omitted the CC BY-NC license**, which blocks commercial self-hosting |
| BEN3 is extremely fast (~0.43 s) and maybe slightly worse than Bria 3 | **Presenter timing and quality impression.** Official open model is MIT; official quality scores belong to the unpaid fusion model |
| GPU Taskman is Scott Hanselman's tool; install with `uv tool upgrade gputaskman` | **Official tool and uv install confirmed.** The ComfyUI port and Patreon RAR steps are **his wrapper**, not official |
| Put other people in LoRA backgrounds to stop twinning / identity bleed | **Plausible practitioner technique, not a study.** Useful later if we train a Hannah LoRA |
| pi-H3 2-step / 4-step adapters were updated and look better; H3 Mod stabilizes VRAM | Adapters **exist officially**. “Slightly better picture” and VRAM-stability of “H3 Mod” are **presenter claims** |
| ArtCraft / PhotoCraft as a free Photoshop | **Out of scope** for this research; not evaluated. Not required for the upscale comparison |
| Flux 3 for watermark / text removal | **Out of scope** for this research; not installed or tested |

---

## 9. Proposed comparison plan (not run)

No upscales were generated for this document. The plan is written so it can be run only after Oscar approves the install and after current GPU jobs finish.

### 9.1 Input images

Three existing Hannah stills, chosen after visually checking the actor library, the magnesium storyboard, and tonight's Hannah lab folder. `portrait_00001_.png` in the Hannah folder is a **different person** (bob hair, no glasses, green shirt) and must not be used.

| # | Role | Path | Why this one |
|---|---|---|---|
| 1 | Facial portrait | `C:\Users\oscar\AppData\Local\Comfy-Desktop\ComfyUI-Shared\output\studio\actors\cast-hannah-schmidt\portrait_00002_.png` | Locked Hannah identity: pixie cut, black glasses, mustard sweater, mole, visible skin texture, flat gray backdrop. Library still, not a mid-experiment output. |
| 2 | Waist-up UGC presenter | `C:\Users\oscar\AppData\Local\Comfy-Desktop\ComfyUI-Shared\output\hannah-lab\s6_00003_.png` | Waist-up, facing camera, kitchen UGC lighting, no product in hand, identity matches the lock. Written 3 December 2026, 10:31 PM ET by the still-running Hannah lab. **Experimental, not a production-approved still.** If Oscar prefers a storyboard frame instead, use the s01 opening shot listed below. |
| 3 | Holding a supplement bottle | `C:\Users\oscar\AppData\Local\Comfy-Desktop\ComfyUI-Shared\output\studio\projects\zynava-magnesium-v6\t1-aisle\zynava-magnesium-v6-t1-aisle-mx8389ue_00001_.png` | Waist-up Hannah holding an amber bottle whose label is actually readable as “MAGNESIUM,” with shelves behind her. Good test of hands, glasses, identity, and label fidelity. Dated 3 December 2026, 4:50 PM ET. |

**Optional fourth stress-test** (only if the first three are approved): `hannah-lab\s6_00006_.png` (10:42 PM ET), two-handed hold of an amber bottle with a garbled back label. This checks whether an upscaler invents or “corrects” unreadable text.

**Rejected or not used as primary:**

- `portrait_00001_.png` — wrong identity.
- `is-cheap-magnesium-really-better-value` s02 latest — product-only bottles, no Hannah.
- s01 opening (`...-s01-opening-question-mx7z93ue_00001_.png`) — good waist-up UGC, but the held label is misspelled “MAGESIUM,” which would confound the label metric. Keep as an alternate for shot 2 if the lab file should not be used.
- `hannah-lab\prod_00003_.png` — bottle only, heavily broken typography, no Hannah.

Do not overwrite these files. Copy them into a new experiment folder, for example `ComfyUI-Shared\output\upscale-cutout-eval\inputs\`.

### 9.2 Conditions

For each of the three inputs, generate and keep:

1. **Original** (copied, untouched).
2. **4x-UltraSharp** with the built-in ComfyUI upscale node, no extra sharpening pass, default model settings. Record the exact node and scale (4×). If the output is too sharp or waxy, note it; do not add a second sharpening node in this first pass.
3. **Kandinsky ImageSR 2.0** at **x1** with creativity **0, 2, and 4**.
4. **Kandinsky ImageSR 2.0** at **x2** with creativity **0, 2, and 4**.

That is **8 outputs per image, 24 images plus the 3 originals** (originals are stored but not “generated”). Use official BF16 weights if the Desktop install is approved; otherwise the official pipeline in a side venv. Do not introduce the pruned 2.7B, GGUF, or INT8 in this first pass, so quality differences are not mixed with quantization differences.

Fixed settings to record in the results table: model revision or file hash, creativity, scale, tile size (official default 1024), overlap (official default 0.25), tile batch size (1), precision (bf16), compile on/off (off for the first pass, so the number is honest), and the exact ComfyUI / Python versions.

Because official ImageSR is deterministic (no seed, no noise), a seed field is not applicable to Kandinsky. UltraSharp is also typically deterministic.

### 9.3 Metrics and 1–5 rubric

Score each output independently, then write a short “what changed” note. Do not convert the scores into a “percent of Botika” figure. Two reviewers would be better; if only one scores, say so.

| Score | Facial identity | Skin texture | Hair | Glasses | Hands | Product label accuracy |
|---:|---|---|---|---|---|---|
| 5 | Same person as the lock; no drift | Natural pores and small imperfections; not waxy, not over-sharpened | Individual strands preserved; no melted or invented hairline | Frames and lenses match; no warping, no extra glare artifacts that change the face | Correct finger count and anatomy; no melted or extra fingers | Text, layout, color, and bottle shape match the source; no invented letters |
| 4 | Clearly Hannah, tiny softening only | Mostly natural, slight smoothing or crispness | Mostly preserved | Slight reflection or edge change, still wearable | Minor oddness, still usable | Label mostly readable and correct, slight softness |
| 3 | Recognizable but slightly “off” | Plastic, crunchy, or uneven | Clumping or frizz artifacts | Distorted temples or lenses | Noticeable anatomy issues | Some characters wrong or warped |
| 2 | Drift toward a different woman | Heavy wax or heavy sharpening halo | Serious hair changes | Frames broken or floating | Clear hand failure | Label rewritten or illegible in a new way |
| 1 | Different person | Unusable texture | Unusable hair | Glasses lost or destroyed | Hands unusable | Label hallucinated or destroyed |

Also record, for every generated output:

- **Processing time** (seconds, wall clock, after a stated warm-up; first run vs later run).
- **Peak VRAM** (MiB), from `nvidia-smi` sampled during the run, or from official GPU Taskman if Oscar later approves that standalone tool. Note other jobs must be idle so the number is clean.
- **Output resolution** and file size.
- A yes/no for “usable as a production still” and a one-line reason.

Compare x1 mainly as a texture/identity finisher (resolution stays the same). Compare x2 and UltraSharp 4× as enlargements; when resolutions differ, score crops at 100% on face, glasses, hair, hands, and label, not only the downscaled contact sheet.

### 9.4 Proposed install steps (approval required; do not run yet)

Wait until Wan Animate and the Hannah lab are idle. Snapshot the Desktop venv first.

**Option A — official ComfyUI node, if the huggingface-hub pin can be avoided**

1. Snapshot `ComfyUI-Installs\ComfyUI\ComfyUI\.venv` (copy or a requirements freeze).
2. In ComfyUI Manager, install **Kandinsky ImageSR 2.0** (`kandinsky-imagesr`), **not nightly**.
3. Before any pip downgrade of `huggingface-hub`, stop and restore the snapshot.
4. Download only the official BF16 transformer (7.93 GB) into a local Diffusers bundle or `models/diffusion_models` as the official workflow specifies. Reuse the existing `vae\ae.safetensors`. If the official loader insists on the bundled 160 MB BF16 VAE, that adds 0.16 GB.
5. Restart ComfyUI, load the official example workflow, and run one leftover non-Hannah test image first.
6. Then run the 3×7 generated conditions (UltraSharp + six Kandinsky settings).

**Option B — safer side venv (recommended if Option A would downgrade huggingface-hub)**

1. Create a new venv that is not the Desktop one.
2. Install `kandinsky-image-sr` and official BF16 weights there (~7.93 GB + 0.16 GB VAE if not reused).
3. Run the same comparison from a small script that writes into `output\upscale-cutout-eval\`.
4. Run UltraSharp from current ComfyUI, which already has the model and needs no new nodes.

**Total new download for the first comparison:** about **7.93 GB** (BF16 transformer) + **0–0.16 GB** (VAE only if we cannot reuse `ae.safetensors`) + a small official node package (megabytes). UltraSharp is already present. Do not add GGUF (4.24 GB), INT8 (4.00 GB), W4A8 (2.28 GB), SeedVR2, RMBG 3, or BEN3 for this first pass.

If the first pass is approved and we later want a lower-VRAM variant, add official GGUF or INT8 in a second, separate comparison, after a comfy-kitchen 0.2.42 review.

---

## 10. What needs Oscar's approval

Nothing in this list has been installed or run.

1. **After current GPU jobs finish**, permission to snapshot the ComfyUI Desktop venv and attempt Option A, aborting if `huggingface-hub` would be downgraded.
2. **Or** permission to use Option B (separate venv) so Desktop Python stays untouched.
3. Permission to download the official **BF16 ImageSR 2.0 transformer (~7.93 GB, MIT)** and, if needed, the **160 MB Apache-2.0 BF16 VAE**. Commercial-use licenses are acceptable for both.
4. Confirmation of the **three input images** in §9.1, especially whether `hannah-lab\s6_00003_.png` may be used (it is from the in-progress lab, not a production-approved still).
5. Permission to run the 24-generation comparison, including 4x-UltraSharp, on the 5090 only when the Wan Animate test is idle, and to write results into a new `upscale-cutout-eval` output folder **without** changing approved storyboard or production workflows.
6. **Do not approve, for now:** Bria RMBG 3.0 weights; BEN3 install (pending DINOv3 license read and a later proposal); GPU Taskman ComfyUI port; official GPU Taskman unless Oscar wants it; pi-H3 / DWD / “H3 Mod”; SeedVR2; speed LoRAs; pruned 2.7B ImageSR; comfy-kitchen upgrade to 0.2.42.

---

## 11. Sources

Official or primary:

- https://github.com/kandinskylab/kandinsky-image-sr (and the 3 December 2026 Great Repos snapshot of the same repo)
- https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0 and the Hugging Face tree/size API
- https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0-GGUF
- https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0-INT8-ConvRot
- https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0-W4A8-ConvRot
- https://registry.comfy.org/nodes/kandinsky-imagesr
- https://huggingface.co/briaai/RMBG-3.0
- https://huggingface.co/PramaLLC/BEN3 and https://github.com/PramaLLC/BEN3
- https://github.com/shanselman/gputaskman
- https://huggingface.co/Lakonik/pi-H3

Community / secondary (used only where labeled):

- visualbruno, filliptm, NidAll, and T8star ComfyUI ImageSR packs (compatibility, some VRAM timings)
- https://github.com/yebisu0529-ship-it/ComfyUI-BEN3 (community node and DINOv3 notice)
- ComfyUI Wiki and other write-ups on pi-H3 and BEN3

Presenter (not treated as evidence of quality, speed, or license):

- Winnougan video transcript attached to t172u

Local machine facts (3 December 2026, America/New_York): ComfyUI Desktop 0.46.2 live venv package versions; `ae.safetensors` and `4x-UltraSharp.safetensors` paths and sizes; MiniMax H3 files on disk; Hannah stills listed in §9.1; `custom_nodes` contents; Great Repos kandinsky-image-sr snapshot.

## 12. Demonstrated results (4 December 2026, America/New_York)

Single-reviewer scores, graded strictly (Oscar grades harder). These are not Botika percentages and are not official vendor scores. Crops were judged at 100% on face, skin, hair, glasses, hands, and label. The UltraSharp column is the Hannah-lab 75/25 blend (4x-UltraSharp, Lanczos down to 2x, then `Image.blend(us, plain, 0.25)` = 75% UltraSharp + 25% plain Lanczos 2x), not raw 4x.

### 12.1 Install method

Official Registry node `kandinsky-imagesr` was **not** installed into ComfyUI Desktop. A dry-run of official `kandinsky-image-sr` 1.1.3 against the live Desktop venv planned `huggingface_hub-1.33.0` over the installed `huggingface-hub 2.2.0`, plus new `accelerate` and `diffusers`. That would have violated the no-downgrade rule.

**Used: side venv only**, Comfy env untouched.

- Desktop venv snapshot (pip freeze + `pyvenv.cfg` + dist-info metadata): `D:\AI-Movie-Studio\_experiments\upscale-cutout-eval\venv-backup\20261204-004611`
- Side venv: `D:\AI-Movie-Studio\_experiments\upscale-cutout-eval\venv-imagesr` (Python 3.13.12 from Comfy `standalone-env`)
- Reuses Desktop packages via a `.pth` into `ComfyUI\.venv\Lib\site-packages`: `torch 2.12.1+cu130`, `transformers 5.20.2`, `huggingface-hub 2.2.0`, `comfy-kitchen 0.2.41`, `spandrel 0.4.2`. None of these were upgraded or downgraded.
- Installed only into the side venv: `kandinsky-image-sr 1.1.3` from the local official source (`--no-deps`), plus `diffusers 0.43.0`, `accelerate 1.16.0`, `loguru`, `omegaconf`, and small helpers. After the run, the Desktop venv still had no `diffusers` / `kandinsky-image-sr`, and `huggingface-hub` was still 2.2.0.
- No comfy-kitchen upgrade, no INT8 / GGUF / W4A8, no RMBG3, BEN3, pi-H3, or SeedVR2.
- `gpu.lock` owner `upscale-cutout-eval` was claimed at 00:51:27 and released at 00:53:00. Queue was empty; CU-41 and CU-42 were idle.

**VAE:** Comfy's existing `ae.safetensors` (335,304,388 bytes, FLUX.1-schnell fp32) is the same model family but **not compatible** with the official Diffusers pipeline: it uses original Flux keys (`decoder.mid.attn_1.k.weight`) rather than Diffusers keys (`decoder.mid_block.attentions.0.to_k.weight`). Loading it left the VAE on meta tensors. The official 160 MB Diffusers-format VAE (`vae/diffusion_pytorch_model.safetensors`, 167,666,902 bytes, revision `44f95143faaac940723baba66e82ad01e8f0cba7`) was downloaded into the eval bundle only. The studio `ae.safetensors` was not moved or deleted. The incompatible copy was set aside as `vae/ae-comfy-flux-original-keys.safetensors`.

Transformer used: official BF16 `transformer/diffusion_pytorch_model.safetensors` (7,929,931,224 bytes, same revision). Settings: `tile_size=1024`, `overlap=0.25`, `tile_batch_size=1`, `dtype=bfloat16`, `compile` off, `local_files_only=True`. Deterministic (no seed).

### 12.2 Times and peak VRAM (nvidia-smi, 0.25 s sample)

Successful comparison run: **00:51:27–00:53:01 America/New_York**, RTX 5090 32607 MiB, baseline ~2000–2020 MiB with ComfyUI idle. First Kandinsky inference includes CUDA warmup; later runs are the steady times.

| Image | Method | Output size | Seconds | Peak VRAM (MiB) | First run? |
|---|---|---|---:|---:|---|
| 01-portrait 720x1280 | UltraSharp 75/25 @2x | 1440x2560 | 1.474 | 23143 | yes (US) |
| 01-portrait | Kandinsky x1 c0 | 720x1280 | 2.592 | 15031 | yes (ImageSR) |
| 01-portrait | Kandinsky x1 c2 | 720x1280 | 1.111 | 14734 | no |
| 01-portrait | Kandinsky x1 c4 | 720x1280 | 1.112 | 14736 | no |
| 01-portrait | Kandinsky x2 c0 | 1440x2560 | 3.305 | 14736 | no |
| 01-portrait | Kandinsky x2 c2 | 1440x2560 | 3.291 | 14734 | no |
| 01-portrait | Kandinsky x2 c4 | 1440x2560 | 3.294 | 14734 | no |
| 02-waistup 928x1664 | UltraSharp 75/25 @2x | 1856x3328 | 11.798 | 30848 | no |
| 02-waistup | Kandinsky x1 c0 / c2 / c4 | 928x1664 | 1.123 / 1.117 / 1.117 | 14731–14735 | no |
| 02-waistup | Kandinsky x2 c0 / c2 / c4 | 1856x3328 | 6.573 / 6.586 / 6.563 | 14736 | no |
| 03-bottle 752x1392 | UltraSharp 75/25 @2x | 1504x2784 | 1.411 | 25923 | no |
| 03-bottle | Kandinsky x1 c0 / c2 / c4 | 752x1392 | 1.118 / 1.117 / 1.118 | 14733–14736 | no |
| 03-bottle | Kandinsky x2 c0 / c2 / c4 | 1504x2784 | 4.401 / 4.396 / 4.404 | 14735–14736 | no |

UltraSharp load 0.209 s. Kandinsky load 3.753 s. Raw 4x-UltraSharp intermediates were also saved; the 4x pass on 02-waistup nearly filled the 5090 (30848 MiB). After ImageSR load, peak stayed at ~14.7 GiB for every remaining job. Lock released; VRAM returned to ~2001 MiB.

### 12.3 Scores (1–5, strict, one reviewer)

N/A where the still has no hands or no product label (portrait: no hands/label; waist-up UGC: no product, no useful hands in frame).

**01-portrait** (locked Hannah, flat gray)

| Method | Identity | Skin | Hair | Glasses | Hands | Label | Usable as a production still? |
|---|---:|---:|---:|---:|---|---|---|
| Original (baseline) | 5 | 4 | 4 | 5 | n/a | n/a | Baseline. Slight source softness, not waxy. |
| UltraSharp 75/25 @2x | 4 | 4 | 4 | 4 | n/a | n/a | Yes. Safe 2x; slight edge crispness, identity intact. |
| Kandinsky x1 c0 | 5 | 4 | 4 | 5 | n/a | n/a | Yes, as a same-res finisher only. Very close to the source. |
| Kandinsky x1 c2 | 4 | 4 | 4 | 4 | n/a | n/a | Yes, same-res. Subtle extra definition. |
| Kandinsky x1 c4 | 4 | 3 | 4 | 4 | n/a | n/a | Borderline. Skin starts to look contrasty / crunchy. |
| Kandinsky x2 c0 | 4 | 4 | 4 | 4 | n/a | n/a | Yes. Best ImageSR 2x on this still: pores and strands without going leathery. |
| Kandinsky x2 c2 | 4 | 4 | 4 | 4 | n/a | n/a | Yes. Slightly more aggressive than c0, still usable. |
| Kandinsky x2 c4 | 4 | 3 | 4 | 4 | n/a | n/a | No. Over-detailed, slightly leathery / invented-looking pores. |

**02-waistup** (kitchen UGC, experimental still, no product)

| Method | Identity | Skin | Hair | Glasses | Hands | Label | Usable as a production still? |
|---|---:|---:|---:|---:|---|---|---|
| Original (baseline) | 5 | 3 | 4 | 4 | n/a | n/a | Baseline. Typical gen softness on cheek and under-eye. |
| UltraSharp 75/25 @2x | 4 | 4 | 3 | 4 | n/a | n/a | Yes, with a caveat: bangs look a bit mushy vs ImageSR x2. Skin is the most natural of the non-c4 options. |
| Kandinsky x1 c0 | 5 | 3 | 4 | 4 | n/a | n/a | Limited value. Almost a reprint of the soft source. |
| Kandinsky x1 c2 | 4 | 4 | 4 | 4 | n/a | n/a | Modest same-res cleanup. |
| Kandinsky x1 c4 | 4 | 3 | 4 | 4 | n/a | n/a | Borderline. Extra contrast, not more realism. |
| Kandinsky x2 c0 | 4 | 4 | 4 | 4 | n/a | n/a | Yes. Better bang/strand separation than the UltraSharp blend. |
| Kandinsky x2 c2 | 4 | 4 | 4 | 4 | n/a | n/a | Yes. Close to c0. |
| Kandinsky x2 c4 | 4 | 3 | 4 | 4 | n/a | n/a | No. Speckled / over-enhanced cheek texture. |

**03-bottle** (Hannah holding a readable MAGNESIUM bottle)

| Method | Identity | Skin | Hair | Glasses | Hands | Label | Usable as a production still? |
|---|---:|---:|---:|---:|---:|---:|---|
| Original (baseline) | 5 | 4 | 4 | 4 | 4 | 4 | Baseline. MAGNESIUM already readable; grip is slightly awkward in the source and is not “fixed” by any method. |
| UltraSharp 75/25 @2x | 4 | 4 | 4 | 4 | 4 | 4 | Yes. Sharp label, anatomy preserved, slight edge crunch. |
| Kandinsky x1 c0 | 5 | 4 | 4 | 4 | 4 | 4 | Yes as same-res. Label unchanged and still correct. |
| Kandinsky x1 c2 | 4 | 4 | 4 | 4 | 4 | 4 | Yes, same-res. |
| Kandinsky x1 c4 | 4 | 3 | 4 | 4 | 4 | 4 | Borderline. Skin contrast up; label still MAGNESIUM. |
| Kandinsky x2 c0 | 4 | 4 | 4 | 4 | 4 | 4 | Yes. Best ImageSR 2x here: palm texture and hair flyaways, label still correct. |
| Kandinsky x2 c2 | 4 | 4 | 4 | 4 | 4 | 4 | Yes. |
| Kandinsky x2 c4 | 4 | 3 | 4 | 4 | 4 | 4 | Not preferred. Label still correct, but facial skin is too gritty. |

What changed, in short: no method drifted Hannah into a different person, broke the glasses, melted hands, or rewrote MAGNESIUM. UltraSharp 75/25 is a reliable, slightly crisp 2x. Kandinsky x1 is a same-resolution texture pass (useful at c0/c2, too processed at c4). Kandinsky x2 at c0/c2 adds more believable pores and hair strands than the UltraSharp blend, especially on bangs and the bottle-hand still. Creativity 4 is too hot for this lock.

### 12.4 Sheet paths

On the studio machine:

- `D:\AI-Movie-Studio\_experiments\upscale-cutout-eval\sheets\01-portrait-sheet.png`
- `D:\AI-Movie-Studio\_experiments\upscale-cutout-eval\sheets\02-waistup-sheet.png`
- `D:\AI-Movie-Studio\_experiments\upscale-cutout-eval\sheets\03-bottle-sheet.png`
- `D:\AI-Movie-Studio\_experiments\upscale-cutout-eval\sheets\overview-all-three.png`
- 100% crop strips, including tighter label/hand strips: `D:\AI-Movie-Studio\_experiments\upscale-cutout-eval\sheets\crops-100pct\`

Copied to the box (do not treat as production assets):

- `/workspace/upscale-cutout-eval/01-portrait-sheet.png`
- `/workspace/upscale-cutout-eval/02-waistup-sheet.png`
- `/workspace/upscale-cutout-eval/03-bottle-sheet.png`
- `/workspace/upscale-cutout-eval/overview-all-three.png`
- `/workspace/upscale-cutout-eval/crops-100pct/`

Per-image outputs (24 generated + 3 originals + raw 4x UltraSharp intermediates) live under `D:\AI-Movie-Studio\_experiments\upscale-cutout-eval\outputs\`. Approved storyboard and production files were not modified.

### 12.5 Recommendation

Keep the official Comfy Registry node **out** of the Desktop venv until `huggingface-hub` can stay on 2.2.0. The side venv is the right install for now.

For 2x production stills: keep **UltraSharp 75/25** as the default (already in the Comfy path, predictable, identity-safe). When a still needs more natural pore and hair-strand detail, run **Kandinsky ImageSR 2.0 BF16 at x2, creativity 0 or 2** from the side venv (tile 1024, overlap 0.25, no compile). Prefer c0 as the conservative default; use c2 if the source is soft. Do not use creativity 4 on Hannah stills. Use x1 only as a same-res finisher (c0/c2), not as an enlarger.

Kandinsky x2 is also kinder to the 5090 (~14.7 GiB vs 23–31 GiB for the raw 4x UltraSharp pass). It does not replace a later SeedVR2 test; this pass only compared official BF16 ImageSR to the lab’s UltraSharp blend. No production or storyboard change until Oscar signs off.

