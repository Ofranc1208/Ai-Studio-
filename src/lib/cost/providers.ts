/**
 * The only code that calls paid AI providers for text and vision. Each call is
 * wrapped in the budget guard (ledger.ts), so reservations, retries, failures
 * and reasoning tokens are all recorded against the same project allowance.
 * Keys are read from the environment and never logged.
 */
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { resolveFfmpeg } from "@/lib/editor/media";
import { guardedCall, ProviderRejected, type Scope } from "./ledger";
import { estimateTokens, IMAGE_INPUT_TOKENS, type Usage } from "./pricing";

export type Effort = "low" | "medium" | "high";
export type OpenAiRequest = {
  scope: Scope;
  task: string;
  model: string;
  instructions: string;
  text: string;
  /** JPEG bytes sent as input images, in order. */
  images?: Buffer[];
  maxOutputTokens: number;
  effort: Effort;
};

type OpenAiReply = {
  output_text?: string;
  output?: { type?: string; content?: { type?: string; text?: string }[] }[];
  error?: { message?: string };
  usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { cached_tokens?: number }; output_tokens_details?: { reasoning_tokens?: number } };
};

export function openAiText(j: OpenAiReply): string {
  if (j.output_text?.trim()) return j.output_text;
  return (j.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []).map((c) => c.text ?? "").join("\n");
}

export function openAiUsage(j: OpenAiReply): Usage | null {
  const u = j.usage;
  if (!u || typeof u.input_tokens !== "number" || typeof u.output_tokens !== "number") return null;
  return { inputTokens: u.input_tokens, cachedInputTokens: u.input_tokens_details?.cached_tokens ?? 0, outputTokens: u.output_tokens, reasoningTokens: u.output_tokens_details?.reasoning_tokens ?? 0 };
}

async function rejectOrThrow(provider: string, status: number, message: string | undefined): Promise<never> {
  const msg = `${provider} ${status}: ${message ?? "request failed"}`;
  // A 4xx is the provider refusing the request before any generation; it is not billed.
  if (status >= 400 && status < 500) throw new ProviderRejected(msg);
  throw new StudioError("validation", msg);
}

export type Reply = { text: string; usage: Usage | null };

/** One OpenAI Responses call (text, optionally with images), returning its text and usage and recording its cost. */
export async function openAiResponse(r: OpenAiRequest, doFetch: typeof fetch = fetch): Promise<Reply> {
  const inputTokens = estimateTokens(r.instructions) + estimateTokens(r.text) + (r.images?.length ?? 0) * IMAGE_INPUT_TOKENS;
  return guardedCall({ scope: r.scope, task: r.task, provider: "openai", model: r.model, inputTokens, maxOutputTokens: r.maxOutputTokens }, async () => {
    const input = r.images?.length
      ? [{ role: "user", content: [{ type: "input_text", text: r.text }, ...r.images.map((b) => ({ type: "input_image", image_url: `data:image/jpeg;base64,${b.toString("base64")}` }))] }]
      : r.text;
    const res = await doFetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: AbortSignal.timeout(300_000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: r.model, instructions: r.instructions, input, max_output_tokens: r.maxOutputTokens, reasoning: { effort: r.effort } }),
    });
    const j = (await res.json().catch(() => ({}))) as OpenAiReply;
    if (!res.ok) await rejectOrThrow("OpenAI", res.status, j.error?.message);
    const usage = openAiUsage(j);
    return { value: { text: openAiText(j), usage }, usage };
  });
}

export type GeminiRequest = { scope: Scope; task: string; model: string; system: string; user: string; maxOutputTokens: number };

type GeminiReply = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  error?: { message?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; cachedContentTokenCount?: number };
};

/** Gemini usage with thinking folded into output (Google bills thinking as output). */
export function geminiUsage(j: GeminiReply): Usage | null {
  const u = j.usageMetadata;
  if (!u || typeof u.promptTokenCount !== "number") return null;
  const thoughts = u.thoughtsTokenCount ?? 0;
  return { inputTokens: u.promptTokenCount, cachedInputTokens: u.cachedContentTokenCount ?? 0, outputTokens: (u.candidatesTokenCount ?? 0) + thoughts, reasoningTokens: thoughts };
}

export async function geminiGenerate(r: GeminiRequest, doFetch: typeof fetch = fetch): Promise<Reply> {
  const inputTokens = estimateTokens(r.system) + estimateTokens(r.user);
  return guardedCall({ scope: r.scope, task: r.task, provider: "gemini", model: r.model, inputTokens, maxOutputTokens: r.maxOutputTokens }, async () => {
    const res = await doFetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(r.model)}:generateContent`, {
      method: "POST",
      signal: AbortSignal.timeout(300_000),
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: r.system }] }, contents: [{ role: "user", parts: [{ text: r.user }] }], generationConfig: { maxOutputTokens: r.maxOutputTokens } }),
    });
    const j = (await res.json().catch(() => ({}))) as GeminiReply;
    if (!res.ok) await rejectOrThrow("Gemini", res.status, j.error?.message);
    const text = (j.candidates?.[0]?.content?.parts ?? []).filter((x) => !x.thought).map((x) => x.text ?? "").join("");
    const usage = geminiUsage(j);
    return { value: { text, usage }, usage };
  });
}

/** A 768-px-tall JPEG of an image file, the size the vision checks send. */
export async function visionJpeg(file: string): Promise<Buffer> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "studio-vision-"));
  const out = path.join(dir, "v.jpg");
  try {
    await new Promise<void>((resolve, reject) => {
      const c = spawn(resolveFfmpeg().path, ["-v", "error", "-y", "-i", file, "-vf", "scale=-2:768", "-q:v", "4", out], { windowsHide: true });
      c.on("error", reject);
      c.on("close", (code) => (code === 0 ? resolve() : reject(new Error("could not shrink the image"))));
    });
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
