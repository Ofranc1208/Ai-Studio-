export type ComfyErrorKind =
  | "unreachable"
  | "timeout"
  | "http"
  | "interrupted"
  | "oom"
  | "missing-node"
  | "missing-model"
  | "validation"
  | "license"
  | "loopback"
  | "unknown";

export class StudioError extends Error {
  readonly kind: ComfyErrorKind;
  readonly status?: number;

  constructor(kind: ComfyErrorKind, message: string, status?: number) {
    super(message);
    this.name = "StudioError";
    this.kind = kind;
    this.status = status;
  }
}

export function classifyComfyError(input: {
  status?: number;
  text?: string;
  cause?: unknown;
}): StudioError {
  const text = (input.text ?? "").toLowerCase();
  if (input.cause && String(input.cause).match(/fetch|econnrefused|enotfound|network/i)) {
    return new StudioError("unreachable", "ComfyUI is not reachable on the configured loopback URL.");
  }
  if (text.includes("interrupted")) {
    return new StudioError("interrupted", "The ComfyUI job was interrupted.");
  }
  if (text.includes("out of memory") || text.includes("cuda out of memory") || /\boomm?\b/.test(text)) {
    return new StudioError("oom", "ComfyUI reported a GPU out-of-memory error.");
  }
  if (text.includes("not in allowed nodes") || text.includes("unknown node") || text.includes("missing node")) {
    return new StudioError("missing-node", "ComfyUI is missing a required node type.");
  }
  if (text.includes("file not found") || text.includes("model not found") || text.includes("cannot find")) {
    return new StudioError("missing-model", "ComfyUI is missing a required model file.");
  }
  if (input.status && input.status >= 400) {
    return new StudioError("http", input.text?.slice(0, 400) || `ComfyUI HTTP ${input.status}`, input.status);
  }
  return new StudioError("unknown", input.text?.slice(0, 400) || "Unknown ComfyUI error.");
}
