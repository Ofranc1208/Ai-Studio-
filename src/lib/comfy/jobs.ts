/**
 * Job manager for ComfyUI prompts: unique uploads, polling, and output
 * retrieval. Replaces the copy-pasted poll loops in actors/generate-portrait
 * and ugc/generate (CP3b audit A-03/A-04/A-05).
 */
import { randomBytes } from "node:crypto";
import { fetchHistory, fetchQueue, queuePrompt, uploadInput, viewFile } from "./client";
import { sha256 } from "@/lib/media/hash";
import { kindFromPrefix } from "@/lib/provenance/graph";
import { recordCompletion, recordSubmission, type RecordMeta } from "@/lib/provenance/store";
import { StudioError } from "./errors";
import type { ComfyApiWorkflow, ComfyHistoryEntry, ComfyViewFile } from "./types";

const SAFE = /[^A-Za-z0-9._-]+/g;

/** Per-job unique file name: never collides with an earlier upload, so ComfyUI cannot serve stale input. */
export function uniqueUploadName(jobTag: string, role: string, ext: string): string {
  const tag = jobTag.replace(SAFE, "-").slice(0, 60);
  const cleanExt = ext.replace(/^\./, "").replace(SAFE, "").toLowerCase() || "bin";
  return `${tag}_${role.replace(SAFE, "-")}_${randomBytes(4).toString("hex")}.${cleanExt}`;
}

export function inputRef(upload: { name: string; subfolder: string }): string {
  return upload.subfolder ? `${upload.subfolder}/${upload.name}` : upload.name;
}

/** Upload without overwrite and fail if ComfyUI renamed the file (a collision). */
export async function uploadUnique(
  bytes: Buffer,
  name: string,
  subfolder: string,
  mime: string,
): Promise<{ ref: string; name: string; subfolder: string }> {
  const res = await uploadInput(bytes, name, subfolder, mime, false);
  if (res.name !== name) {
    throw new StudioError("validation", `ComfyUI renamed upload ${name} → ${res.name}; refusing to run on a possibly stale input.`);
  }
  return { ref: inputRef(res), name: res.name, subfolder: res.subfolder };
}

export type WaitOptions = {
  label: string;
  timeoutMs: number;
  pollMs?: number;
  /** Consecutive polls where the prompt is neither in history nor in the queue before giving up. */
  vanishedPolls?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  history?: (id: string) => Promise<ComfyHistoryEntry | null>;
  queue?: () => Promise<{ queue_running: unknown[]; queue_pending: unknown[] }>;
};

function queueHas(q: { queue_running: unknown[]; queue_pending: unknown[] }, promptId: string): boolean {
  return [...q.queue_running, ...q.queue_pending].some((item) => Array.isArray(item) && item[1] === promptId);
}

export async function waitForPrompt(promptId: string, opts: WaitOptions): Promise<ComfyHistoryEntry> {
  const pollMs = opts.pollMs ?? 3_000;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = opts.now ?? Date.now;
  const history = opts.history ?? fetchHistory;
  const queue = opts.queue ?? fetchQueue;
  const started = now();
  let missing = 0;
  for (;;) {
    const entry = await history(promptId);
    if (entry?.status?.status_str === "error") {
      const msg = JSON.stringify(entry.status.messages ?? []).slice(0, 600);
      throw new StudioError("unknown", `ComfyUI reported an error for the ${opts.label} job: ${msg}`);
    }
    if (entry?.status?.completed === true) return entry;
    if (!entry) {
      const q = await queue();
      missing = queueHas(q, promptId) ? 0 : missing + 1;
      if (missing >= (opts.vanishedPolls ?? 5)) {
        throw new StudioError("unknown", `The ${opts.label} job ${promptId} is no longer queued and has no history (ComfyUI restarted?).`);
      }
    }
    if (now() - started > opts.timeoutMs) throw new StudioError("timeout", `${opts.label} generation timed out.`);
    await sleep(pollMs);
  }
}

/**
 * Retrieve the deliverable from one explicit output node, and check it belongs
 * to this job (filename prefix), so a stale or foreign file is never imported.
 */
export function pickOutput(entry: ComfyHistoryEntry, nodeId: string, expectedPrefix: string): ComfyViewFile & { metadata?: Record<string, unknown> } {
  const node = entry.outputs?.[nodeId];
  if (!node) throw new StudioError("unknown", `ComfyUI returned no output for node ${nodeId}.`);
  const files = (node.images ?? node.videos ?? node.gifs) as Array<ComfyViewFile & { metadata?: Record<string, unknown> }> | undefined;
  const first = Array.isArray(files) ? files[0] : undefined;
  if (!first?.filename) throw new StudioError("unknown", `Output node ${nodeId} has no file.`);
  const sub = (first.subfolder ?? "").replace(/\\/g, "/");
  const full = sub ? `${sub}/${first.filename}` : first.filename;
  if (!full.startsWith(expectedPrefix)) {
    throw new StudioError("unknown", `Output ${full} does not match this job's prefix ${expectedPrefix}; refusing to import.`);
  }
  return first;
}

export type WorkflowRun = {
  promptId: string;
  output: ComfyViewFile & { metadata?: Record<string, unknown> };
  bytes: Buffer;
  elapsedMs: number;
};

/**
 * Queue a patched workflow, wait for it, and fetch the deliverable of one output node. Shared by every recipe runner.
 * The exact graph and its reference files are recorded the moment ComfyUI accepts the job (see lib/provenance), so
 * "Open in ComfyUI" and "How this was made" work for every take, whatever ComfyUI's history later holds.
 */
export async function runWorkflow(
  workflow: ComfyApiWorkflow,
  opts: { label: string; outputNode: string; filenamePrefix: string; timeoutMs: number; pollMs?: number; clientTag?: string; record?: Partial<RecordMeta> },
): Promise<WorkflowRun> {
  const started = Date.now();
  const promptId = await queuePrompt(workflow, opts.clientTag);
  await recordSubmission(promptId, workflow, { kind: kindFromPrefix(opts.filenamePrefix), label: opts.label, clientTag: opts.clientTag, ...opts.record });
  const entry = await waitForPrompt(promptId, { label: opts.label, timeoutMs: opts.timeoutMs, pollMs: opts.pollMs });
  const output = pickOutput(entry, opts.outputNode, opts.filenamePrefix);
  const bytes = await viewFile(output);
  const elapsedMs = Date.now() - started;
  await recordCompletion(promptId, { nodeId: opts.outputNode, file: output.filename, subfolder: output.subfolder, type: output.type, sha256: sha256(bytes) }, elapsedMs);
  return { promptId, output, bytes, elapsedMs };
}
