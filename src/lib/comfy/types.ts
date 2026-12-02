export type ComfyApiNode = {
  class_type: string;
  inputs?: Record<string, unknown>;
  _meta?: Record<string, unknown>;
};

export type ComfyApiWorkflow = Record<string, ComfyApiNode>;

export type ComfySystemStats = {
  system?: {
    os?: string;
    ram_total?: number;
    ram_free?: number;
    comfyui_version?: string;
    required_frontend_version?: string;
    installed_templates_version?: string;
    python_version?: string;
    pytorch_version?: string;
    argv?: string[];
  };
  devices?: Array<{
    name?: string;
    type?: string;
    vram_total?: number;
    vram_free?: number;
  }>;
};

export type ComfyViewFile = {
  filename: string;
  subfolder?: string;
  type?: string;
};

export type ComfyHistoryEntry = {
  prompt?: unknown;
  outputs?: Record<string, Record<string, unknown>>;
  status?: {
    status_str?: string;
    completed?: boolean;
    messages?: unknown[];
  };
};

export type RecipePatchTarget = {
  node: string;
  input: string;
};

export type RecipeManifest = {
  id: string;
  version: string;
  title: string;
  description: string;
  fingerprint: string;
  requiredNodes: string[];
  requiredModels: string[];
  modelIds: string[];
  targets: Record<string, RecipePatchTarget>;
  /** "active" recipes may run; "superseded" ones are kept for reproduction only. */
  status?: "active" | "superseded";
  supersededBy?: string;
  /** Node id of the SaveImage/SaveVideo node whose output is the deliverable. */
  outputNode?: string;
  /** How a keyframe recipe preserves identity (copied to scene records), e.g. "exact-face-composite". */
  identityMethod?: string;
};
