/**
 * Typed ComfyUI HTTP client for the local Desktop API.
 *
 * Adapted from Market Month `src/brain/render/video-engines/comfy-h3/client.ts`
 * (working tree as of 2026-11-30; last commit 2026-08-03). Changes: default
 * base URL is loopback only (no RUNPOD_COMFY_URL), and partner/API workflows
 * are rejected upstream of this client.
 */
import { classifyComfyError, StudioError } from "./errors";
import type { ComfyApiWorkflow, ComfyHistoryEntry, ComfySystemStats, ComfyViewFile } from "./types";

const DEFAULT_URL = "http://127.0.0.1:8188";

export function resolveComfyBaseUrl(raw = process.env.STUDIO_COMFY_URL ?? DEFAULT_URL): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new StudioError("loopback", `Invalid STUDIO_COMFY_URL: ${raw}`);
  }
  const host = url.hostname;
  const loopback = host === "127.0.0.1" || host === "localhost" || host === "::1";
  if (!loopback) {
    throw new StudioError(
      "loopback",
      `Refusing ComfyUI host ${host}. The studio only talks to loopback (127.0.0.1).`,
    );
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new StudioError("loopback", `Unsupported ComfyUI protocol: ${url.protocol}`);
  }
  return url.origin;
}

async function comfyRequest(
  path: string,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<Response> {
  const base = resolveComfyBaseUrl();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${base}${path}`, { ...init, signal: controller.signal, cache: "no-store" });
  } catch (cause) {
    if (cause instanceof Error && cause.name === "AbortError") {
      throw new StudioError("timeout", `ComfyUI request timed out: ${path}`);
    }
    throw classifyComfyError({ cause, text: String(cause) });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSystemStats(): Promise<ComfySystemStats> {
  const res = await comfyRequest("/system_stats");
  if (!res.ok) throw classifyComfyError({ status: res.status, text: await res.text() });
  return (await res.json()) as ComfySystemStats;
}

export async function fetchObjectInfo(): Promise<Record<string, { class_type?: string }>> {
  const res = await comfyRequest("/object_info", {}, 30_000);
  if (!res.ok) throw classifyComfyError({ status: res.status, text: await res.text() });
  return (await res.json()) as Record<string, { class_type?: string }>;
}

export async function fetchQueue(): Promise<{ queue_running: unknown[]; queue_pending: unknown[] }> {
  const res = await comfyRequest("/queue");
  if (!res.ok) throw classifyComfyError({ status: res.status, text: await res.text() });
  return (await res.json()) as { queue_running: unknown[]; queue_pending: unknown[] };
}

export async function queuePrompt(workflow: ComfyApiWorkflow, clientId = "ai-production-studio"): Promise<string> {
  const res = await comfyRequest(
    "/prompt",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: workflow, client_id: clientId }),
    },
    30_000,
  );
  const text = await res.text();
  if (!res.ok) throw classifyComfyError({ status: res.status, text });
  const body = JSON.parse(text) as { prompt_id?: string };
  if (!body.prompt_id) {
    throw new StudioError("http", "ComfyUI /prompt returned no prompt_id");
  }
  return body.prompt_id;
}

export async function fetchAllHistory(): Promise<Record<string, unknown>> {
  const res = await comfyRequest("/history", {}, 30_000);
  if (!res.ok) throw classifyComfyError({ status: res.status, text: await res.text() });
  return (await res.json()) as Record<string, unknown>;
}

export async function fetchHistory(promptId: string): Promise<ComfyHistoryEntry | null> {
  const res = await comfyRequest(`/history/${encodeURIComponent(promptId)}`);
  if (!res.ok) throw classifyComfyError({ status: res.status, text: await res.text() });
  const body = (await res.json()) as Record<string, ComfyHistoryEntry>;
  return body[promptId] ?? null;
}

export async function uploadImage(file: File | Blob, filename: string, subfolder = "studio"): Promise<{ name: string; subfolder: string; type: string }> {
  return uploadInput(file, filename, subfolder);
}

/** Local ComfyUI accepts image and audio uploads on POST /upload/image (verified: /upload/audio returns 405). */
export async function uploadInput(
  file: File | Blob | Buffer | Uint8Array,
  filename: string,
  subfolder = "studio",
  mime = "application/octet-stream",
  overwrite = false,
): Promise<{ name: string; subfolder: string; type: string }> {
  const form = new FormData();
  const blob =
    file instanceof Blob
      ? file
      : new Blob([Uint8Array.from(file)], { type: mime });
  form.set("image", blob, filename);
  form.set("subfolder", subfolder);
  form.set("type", "input");
  form.set("overwrite", overwrite ? "true" : "false");
  const res = await comfyRequest("/upload/image", { method: "POST", body: form }, 60_000);
  if (!res.ok) throw classifyComfyError({ status: res.status, text: await res.text() });
  return (await res.json()) as { name: string; subfolder: string; type: string };
}

/** @deprecated Picks any node's first output. Use pickOutput() from ./jobs with an explicit node id. */
export function firstOutputImage(entry: ComfyHistoryEntry): ComfyViewFile | null {
  const outputs = entry.outputs ?? {};
  for (const node of Object.values(outputs)) {
    const images = node.images;
    if (Array.isArray(images) && images.length > 0) {
      const first = images[0] as ComfyViewFile;
      if (first?.filename) return first;
    }
  }
  return null;
}

export async function viewFile(file: ComfyViewFile): Promise<Buffer> {
  const params = new URLSearchParams({
    filename: file.filename,
    subfolder: file.subfolder ?? "",
    type: file.type ?? "output",
  });
  const res = await comfyRequest(`/view?${params.toString()}`, {}, 120_000);
  if (!res.ok) throw classifyComfyError({ status: res.status, text: await res.text() });
  return Buffer.from(await res.arrayBuffer());
}
