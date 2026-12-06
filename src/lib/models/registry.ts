import path from "node:path";
import { comfyModelsRoot } from "@/lib/storage/roots";
export type LicenseStatus = "cleared" | "restricted" | "unknown";
export type ModelValidation = "installed" | "installed-unverified" | "missing";

export type ModelCapability =
  | "text-to-image"
  | "image-edit"
  | "image-to-video"
  | "first-last-frame-video"
  | "audio-to-video"
  | "reference-to-video"
  | "image-upscale";

export type ModelRecord = {
  id: string;
  family: string;
  version: string;
  capabilities: ModelCapability[];
  files: { role: string; relativePath: string }[];
  requiredNodes: string[];
  recipeId?: string;
  validation: ModelValidation;
  license: {
    name: string;
    status: LicenseStatus;
    territoryNotes: string;
    source: string;
  };
  lastSuccessfulExecution: string | null;
  notes: string;
};

export function modelsRoot(): string {
  return comfyModelsRoot();

}

export const MODEL_REGISTRY: ModelRecord[] = [
  {
    id: "z-image-turbo",
    family: "Z-Image-Turbo",
    version: "bf16",
    capabilities: ["text-to-image"],
    files: [
      { role: "unet", relativePath: "diffusion_models/z_image_turbo_bf16.safetensors" },
      { role: "clip", relativePath: "text_encoders/qwen_3_4b.safetensors" },
      { role: "vae", relativePath: "vae/ae.safetensors" },
    ],
    requiredNodes: ["UNETLoader", "CLIPLoader", "VAELoader", "CLIPTextEncode", "KSampler", "EmptySD3LatentImage", "VAEDecode", "SaveImage", "ModelSamplingAuraFlow", "ConditioningZeroOut"],
    recipeId: "z-image-turbo-portrait",
    validation: "installed",
    license: {
      name: "Apache-2.0",
      status: "cleared",
      territoryNotes: "No territorial exclusion recorded from the primary model card.",
      source: "https://huggingface.co/Tongyi-MAI/Z-Image-Turbo",
    },
    lastSuccessfulExecution: "2026-11-30 (jobs 2, 24, 25, 26 in history_export_2026-11-30). Not yet re-run in this application.",
    notes: "First portrait recipe for Actor Studio.",
  },
  {
    id: "qwen-image-2.1",
    family: "Qwen-Image",
    version: "2.1 int8",
    capabilities: ["text-to-image", "image-edit"],
    files: [
      { role: "unet", relativePath: "diffusion_models/qwen_image_2.1_int8_convrot.safetensors" },
      { role: "clip", relativePath: "text_encoders/qwen3.5_9b_qwen_image_2.1_pe_i2i.int8_convrot.safetensors" },
      { role: "vae", relativePath: "vae/qwen_image_2.1_vae_bf16.safetensors" },
    ],
    requiredNodes: ["TextEncodeQwenImageEditPlus"],
    validation: "installed",
    license: {
      name: "Qwen Research Licence",
      status: "cleared",
      territoryNotes: "Qwen Research Licence: personal and non-commercial use. Not cleared for business or published commercial work (F-002). See docs/licences/QWEN_IMAGE_2.1_SCOPE.md (D-029).",
      source: "https://huggingface.co/Comfy-Org/Qwen-Image-2.1",
    },
    lastSuccessfulExecution: "2026-11-30 (46 jobs in the export).",
    notes: "Cleared for personal and non-commercial use only (D-029). Do not use for business or published commercial work (F-002). Qwen-Image-Edit-2511 is the Apache-licensed replacement for business work.",
  },
  {
    id: "qwen-image-edit-2511",
    family: "Qwen-Image-Edit",
    version: "2511 fp8mixed",
    capabilities: ["image-edit"],
    files: [
      { role: "unet", relativePath: "diffusion_models/qwen_image_edit_2511_fp8mixed.safetensors" },
      { role: "clip", relativePath: "text_encoders/qwen_2.5_vl_7b_fp8_scaled.safetensors" },
      { role: "vae", relativePath: "vae/qwen_image_vae.safetensors" },
    ],
    requiredNodes: ["TextEncodeQwenImageEditPlus", "FluxKontextMultiReferenceLatentMethod", "FluxKontextImageScale", "CFGNorm"],
    recipeId: "qwen-image-edit-2511-reference",
    validation: "installed",
    license: {
      name: "Apache-2.0",
      status: "cleared",
      territoryNotes: "No territorial exclusion recorded from the primary model card.",
      source: "https://huggingface.co/Qwen/Qwen-Image-Edit-2511",
    },
    lastSuccessfulExecution: "2026-12-02 identity test (9 images, _experiments/qwen-edit-2511-identity).",
    notes: "Reference-based presenter stills: the actor master is the only identity input; no face compositing.",
  },
  {
    id: "ltx-2.5-i2v",
    family: "LTX-2.5",
    version: "22B distilled int8",
    capabilities: ["image-to-video"],
    files: [
      { role: "unet", relativePath: "diffusion_models/ltx-2.5-22b-distilled-transformer-comfy-int8-convrot.safetensors" },
      { role: "clip", relativePath: "text_encoders/gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors" },
      { role: "vae", relativePath: "vae/ltx-2.5-video-vae-bf16.safetensors" },
      { role: "audio-vae", relativePath: "vae/ltx-2.5-audio-vae-bf16.safetensors" },
      { role: "upscaler", relativePath: "latent_upscale_models/ltx-2.5-latent-spatial-upscaler-x2-bf16-1.0.safetensors" },
    ],
    requiredNodes: ["LTXVImgToVideoInplace", "CLIPLoader"],
    validation: "installed",
    license: {
      name: "LTX-2.x Community licence",
      status: "cleared",
      territoryNotes: "Free under US$10M ARR; owner to confirm revenue status.",
      source: "https://huggingface.co/Lightricks/LTX-2.5",
    },
    lastSuccessfulExecution: "2026-12-01 (I2V sessions). Talking clips moved to ltx-2.5-a2v in CP3b.",
    notes: "I2V used heavily in The Last Guardian and the Dec 1 session. Audio-to-video is the separate ltx-2.5-a2v record.",
  },
  {
    id: "ltx-2.5-flf2v",
    family: "LTX-2.5",
    version: "22B distilled int8",
    capabilities: ["first-last-frame-video"],
    files: [
      { role: "unet", relativePath: "diffusion_models/ltx-2.5-22b-distilled-transformer-comfy-int8-convrot.safetensors" },
    ],
    requiredNodes: [],
    validation: "installed",
    license: {
      name: "LTX-2.x Community licence",
      status: "cleared",
      territoryNotes: "Same as LTX-2.5 I2V.",
      source: "https://huggingface.co/Lightricks/LTX-2.5",
    },
    lastSuccessfulExecution: "2026-12-01 (ltx2.5_flf2v_00010_.mp4 preserved). Workflow/seeds unrecoverable after restart.",
    notes: "No validated recipe in this checkpoint.",
  },
  {
    id: "ltx-2.5-a2v",
    family: "LTX-2.5",
    version: "22B distilled int8 (two-stage A2V)",
    capabilities: ["audio-to-video"],
    files: [
      { role: "unet", relativePath: "diffusion_models/ltx-2.5-22b-distilled-transformer-comfy-int8-convrot.safetensors" },
      { role: "clip", relativePath: "text_encoders/gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors" },
      { role: "vae", relativePath: "vae/ltx-2.5-video-vae-bf16.safetensors" },
      { role: "audio-vae", relativePath: "vae/ltx-2.5-audio-vae-bf16.safetensors" },
      { role: "upscaler", relativePath: "latent_upscale_models/ltx-2.5-latent-spatial-upscaler-x2-bf16-1.0.safetensors" },
    ],
    requiredNodes: ["LoadAudio", "TrimAudioDuration", "LTXVAudioVAEEncode", "SetLatentNoiseMask", "SolidMask", "LTXVConcatAVLatent", "LTXVSeparateAVLatent", "LTXVLatentUpsampler", "LatentUpscaleModelLoader", "CFGGuider"],
    recipeId: "ltx-2.5-a2v-two-stage",
    validation: "installed",
    license: {
      name: "LTX-2.x Community licence",
      status: "cleared",
      territoryNotes: "Free under US$10M ARR; owner to confirm revenue status.",
      source: "https://huggingface.co/Lightricks/LTX-2.5",
    },
    lastSuccessfulExecution: "2026-12-01 EXP-B1 prompt_id ca5a2c78-4e43-4996-8099-da8c3b4396db (official two-stage; owner: lip sync very good, review pending).",
    notes: "Default lip-sync engine (lipsync/ltx-a2v.ts). Single-stage CP3 variant superseded.",
  },
  {
    id: "minimax-h3-fl2va",
    family: "MiniMax H3",
    version: "FL2VA int8 + 8-step turbo LoRA",
    capabilities: ["first-last-frame-video"],
    files: [
      { role: "unet", relativePath: "diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors" },
      { role: "lora", relativePath: "loras/minimax_h3_fl2v_turbo_8step_v1.0_comfyui_bf16.safetensors" },
      { role: "clip", relativePath: "text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors" },
      { role: "video-vae", relativePath: "vae/minimax_h3_video_vae_int8_convrot.safetensors" },
      { role: "audio-vae", relativePath: "vae/minimax_h3_audio_vae_fp32.safetensors" },
    ],
    requiredNodes: [],
    validation: "installed",
    license: {
      name: "MiniMax H3 Community Licence + written authorization (Smarter Payouts)",
      status: "cleared",
      territoryNotes: "USA use authorized for Smarter Payouts by MiniMax written authorization (email from API@minimax.io, subject MiniMax H3 License Authorization, to ofrancis@smarterpayouts.com), conditioned on continued compliance with the commitments and representations in Smarter Payouts's request email. Record: D:\\AI-Movie-Studio\\_licences\\minimax-h3\\ and docs/licences/MINIMAX_H3_AUTHORIZATION.md (D-029, supersedes D-010).",
      source: "https://huggingface.co/Comfy-Org/MiniMax-H3",
    },
    lastSuccessfulExecution: "2026-12-04 in this application: recipe minimax-h3-i2v (B-roll motion), 124 frames 704x1248 24 fps with audio, ~150 s per shot warm (first run incl. load 220 s). Earlier: 2026-11-30 export and 2026-12-01 media (MiniMax_H3_00011–00019).",
    notes: "Authorization filed (D-029). Recipes may be used subject to the written Smarter Payouts authorization.",
  },
  {
    id: "minimax-h3-ref2va",
    family: "MiniMax H3",
    version: "Ref2VA int8 + 4-step turbo LoRA",
    capabilities: ["reference-to-video"],
    files: [
      { role: "unet", relativePath: "diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors" },
      { role: "lora", relativePath: "loras/minimax_h3_ref2v_turbo_4step_v0.1_comfyui_bf16.safetensors" },
    ],
    requiredNodes: [],
    validation: "installed",
    license: {
      name: "MiniMax H3 Community Licence + written authorization (Smarter Payouts)",
      status: "cleared",
      territoryNotes: "Same written authorization as FL2VA (D-029). Record: D:\\AI-Movie-Studio\\_licences\\minimax-h3\\ and docs/licences/MINIMAX_H3_AUTHORIZATION.md.",
      source: "https://huggingface.co/Comfy-Org/MiniMax-H3",
    },
    lastSuccessfulExecution: "VERIFIED LOCALLY 2026-12-06: 15 s, 4-shot reference-to-video at 704x1248, 20 steps (no turbo LoRA), 1531 s; graded in docs/reference/MODEL_EVIDENCE.md (T1). Recipe: recipes/minimax-h3-ref2va.",
    notes: "Authorization filed (D-029). Recipes may be used subject to the written Smarter Payouts authorization.",
  },
];

MODEL_REGISTRY.push({
  id: "kandinsky-imagesr-2.0",
  family: "Kandinsky ImageSR 2.0",
  version: "BF16 (revision 44f95143)",
  capabilities: ["image-upscale"],
  // Lives outside ComfyUI's models folder, in the side venv bundle (src/lib/finish/kandinsky.ts).
  files: [],
  requiredNodes: [],
  validation: "installed",
  license: {
    name: "MIT",
    status: "cleared",
    territoryNotes: "MIT code and weights. Runs only in the side venv D:\\AI-Movie-Studio\\_experiments\\upscale-cutout-eval\\venv-imagesr, never in ComfyUI's env.",
    source: "https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0",
  },
  lastSuccessfulExecution: "2026-12-04 eval (UPSCALE_AND_CUTOUT_RESEARCH.md §12).",
  notes: "Owner-approved finishing step: x2, creativity 0 (2 for soft sources). Creativity 4 over-crunches skin; not offered.",
});

export function getModel(id: string): ModelRecord | undefined {
  return MODEL_REGISTRY.find((m) => m.id === id);
}

export function modelFilePath(relativePath: string): string {
  return path.join(modelsRoot(), ...relativePath.split("/"));

}
