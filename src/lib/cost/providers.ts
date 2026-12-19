/**
 * The only code that calls paid providers: OpenAI and Gemini for text and vision, and Tavily for search and extract.
 * Each call is wrapped in the budget guard (ledger.ts). Keys are read from the environment and never logged.
 * Tavily pay-as-you-go is not turned on here. A missing TAVILY_API_KEY throws before any request.
 */
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { StudioError } from "@/lib/comfy/errors";
import { resolveFfmpeg } from "@/lib/editor/media";
import { guardedCall, ProviderRejected, type Scope } from "./ledger";
import { estimateTokens, IMAGE_INPUT_TOKENS, type Usage } from "./pricing";
import { capProviderText } from "./retrieval-cap";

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

export type StructuredRequest = Omit<OpenAiRequest, "images"> & {
  /** JSON Schema of the reply (strict: every property required, no extra properties). */
  schema: Record<string, unknown>;
  /** Schema name (letters, digits, _ and -). */
  name: string;
  /** OpenAI processing tier. Omit to leave the account default. "default" is standard. */
  serviceTier?: "default";
  attempt?: number;
  runId?: string;
};

/**
 * One OpenAI Responses call whose reply must match a JSON Schema (structured outputs, strict).
 * Returns the parsed JSON (the caller validates it with its own schema) and the usage; the cost is
 * recorded by the budget guard like every other call. A reply that is not JSON is charged and thrown.
 */
export async function openAiStructured(r: StructuredRequest, doFetch: typeof fetch = fetch): Promise<{ json: unknown; usage: Usage | null }> {
  const inputTokens = estimateTokens(r.instructions) + estimateTokens(r.text) + estimateTokens(JSON.stringify(r.schema));
  return guardedCall({ scope: r.scope, task: r.task, provider: "openai", model: r.model, inputTokens, maxOutputTokens: r.maxOutputTokens, attempt: r.attempt, runId: r.runId }, async () => {
    const res = await doFetch("https://api.openai.com/v1/responses", {
      method: "POST",
      signal: AbortSignal.timeout(300_000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: r.model, instructions: r.instructions, input: r.text, max_output_tokens: r.maxOutputTokens, reasoning: { effort: r.effort }, ...(r.serviceTier ? { service_tier: r.serviceTier } : {}), text: { format: { type: "json_schema", name: r.name, schema: r.schema, strict: true } } }),
    });
    const j = (await res.json().catch(() => ({}))) as OpenAiReply;
    if (!res.ok) await rejectOrThrow("OpenAI", res.status, j.error?.message);
    const usage = openAiUsage(j);
    const text = openAiText(j);
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new StudioError("validation", `OpenAI returned text that is not JSON for ${r.task} (${text.slice(0, 120)}).`);
    }
    return { value: { json, usage }, usage };
  });
}

/**
 * The model ids this API key can use (GET /v1/models). This endpoint is not billed, so it is not
 * budget-guarded; it sends only the key. Used to verify a layer's model before any task calls it.
 */
export async function openAiModelIds(doFetch: typeof fetch = fetch): Promise<string[]> {
  const res = await doFetch("https://api.openai.com/v1/models", { method: "GET", signal: AbortSignal.timeout(30_000), headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` } });
  const j = (await res.json().catch(() => ({}))) as { data?: Array<{ id?: string }>; error?: { message?: string } };
  if (!res.ok) throw new StudioError("validation", `OpenAI ${res.status}: ${j.error?.message ?? "could not list models"}`);
  return (j.data ?? []).map((m) => m.id ?? "").filter(Boolean);
}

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

export type TavilyHit = { url: string; title: string; content: string; publishedAt: string | null };

type TavilySearchJson = { results?: { url?: string; title?: string; content?: string; published_date?: string }[]; detail?: { error?: string }; error?: string };
type TavilyExtractJson = { results?: { url?: string; raw_content?: string }[]; failed_results?: { url?: string }[]; detail?: { error?: string }; error?: string };

/** One basic Tavily search. One credit. The key is not logged. Pay-as-you-go is not enabled here. */
export async function tavilySearch(scope: Scope, query: string, doFetch: typeof fetch = fetch): Promise<TavilyHit[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new StudioError("validation", "Tavily is not configured.");
  return guardedCall({ scope, task: "research-search", provider: "tavily", model: "search-basic", inputTokens: 0, maxOutputTokens: 1 }, async () => {
    const res = await doFetch("https://api.tavily.com/search", {
      method: "POST",
      signal: AbortSignal.timeout(20_000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ query, search_depth: "basic", max_results: 5, include_answer: false }),
    });
    const j = (await res.json().catch(() => ({}))) as TavilySearchJson;
    if (!res.ok) await rejectOrThrow("Tavily", res.status, j.detail?.error ?? j.error);
    const hits = (j.results ?? []).flatMap((r) => {
      const url = r.url?.trim() ?? "";
      const content = r.content?.trim() ?? "";
      if (!url || !content) return [];
      return [{ url, title: r.title?.trim() || url, content: capProviderText(content), publishedAt: r.published_date?.trim() || null }];
    });
    return { value: hits, usage: { inputTokens: 0, cachedInputTokens: 0, outputTokens: 1, reasoningTokens: 0 } };
  });
}

/** Basic extract of up to five public URLs. One credit for the batch. Failed URLs are omitted. */
export async function tavilyExtract(scope: Scope, urls: string[], doFetch: typeof fetch = fetch): Promise<{ url: string; text: string }[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new StudioError("validation", "Tavily is not configured.");
  if (!urls.length) return [];
  return guardedCall({ scope, task: "research-extract", provider: "tavily", model: "extract-basic", inputTokens: 0, maxOutputTokens: 1 }, async () => {
    const res = await doFetch("https://api.tavily.com/extract", {
      method: "POST",
      signal: AbortSignal.timeout(30_000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ urls: urls.slice(0, 5), extract_depth: "basic", format: "text" }),
    });
    const j = (await res.json().catch(() => ({}))) as TavilyExtractJson;
    if (!res.ok) await rejectOrThrow("Tavily", res.status, j.detail?.error ?? j.error);
    const pages = (j.results ?? []).flatMap((r) => {
      const url = r.url?.trim() ?? "";
      const text = r.raw_content?.trim() ?? "";
      if (!url || !text) return [];
      return [{ url, text: capProviderText(text) }];
    });
    return { value: pages, usage: { inputTokens: 0, cachedInputTokens: 0, outputTokens: 1, reasoningTokens: 0 } };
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
