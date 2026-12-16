import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { geminiSpeak } from "@/lib/voices/gemini-tts";
import { DEFAULT_BUDGET, guardedCall, ledgerPath, ledgerTotals, productionSpentUsd, ProviderRejected, readLedger } from "./ledger";
import { costOf, PRICES, worstCase } from "./pricing";
import { openAiResponse } from "./providers";

const scope = { projectId: "budget-test" };
const luna = { provider: "openai" as const, model: "gpt-6-luna" };
const usage = { inputTokens: 1_000, cachedInputTokens: 0, outputTokens: 500, reasoningTokens: 200 };

describe("AI usage ledger and budget guard", () => {
  useTempLibrary();

  it("reserves the worst case, then records the exact cost from usage", async () => {
    const out = await guardedCall({ scope, task: "scoring", ...luna, inputTokens: 2_000, maxOutputTokens: 6_000 }, async () => ({ value: "ok", usage }));
    expect(out).toBe("ok");
    const t = await ledgerTotals(scope);
    expect(t.spentUsd).toBeCloseTo(costOf(PRICES.openai["gpt-6-luna"]!, usage), 10);
    expect(t.outstandingUsd).toBe(0);
    expect(t.unknownUsd).toBe(0);
    expect(t.byTask.scoring?.calls).toBe(1);
    const entries = await readLedger(scope);
    expect(entries.find((e) => e.kind === "reserve")).toMatchObject({ reservedUsd: worstCase(PRICES.openai["gpt-6-luna"]!, 2_000, 6_000) });
  });

  it("totals by model, tokens (reasoning and cached as parts, never added again), retries, latency and missing usage", async () => {
    const sol = { provider: "openai" as const, model: "gpt-6.2-sol" };
    await guardedCall({ scope, task: "intelligence:story", ...sol, inputTokens: 100, maxOutputTokens: 100, attempt: 1, runId: "r1" }, async () => ({ value: 1, usage: { inputTokens: 1_000, cachedInputTokens: 400, outputTokens: 600, reasoningTokens: 250 } }));
    await guardedCall({ scope, task: "intelligence:story", ...sol, inputTokens: 100, maxOutputTokens: 100, attempt: 2, runId: "r1" }, async () => ({ value: 1, usage: null }));
    await guardedCall({ scope, task: "scoring", ...luna, inputTokens: 100, maxOutputTokens: 100 }, async () => ({ value: 1, usage }));
    const t = await ledgerTotals(scope);
    expect(t.tokens).toEqual({ input: 2_000, cachedInput: 400, output: 1_100, reasoning: 450 });
    expect(t.retries).toBe(1);
    expect(t.usageMissing).toBe(1);
    expect(t.byModel["openai:gpt-6.2-sol"]!.calls).toBe(2);
    expect(t.byModel["openai:gpt-6-luna"]!.usd).toBeCloseTo(costOf(PRICES.openai["gpt-6-luna"]!, usage), 10);
    expect(Object.values(t.byModel).reduce((a, b) => a + b.usd, 0)).toBeCloseTo(t.spentUsd, 10);
    expect(t.latencyMs.max).toBeLessThanOrEqual(t.latencyMs.total);
  });

  it("counts cached input at the cached rate and reasoning inside output", () => {
    const p = PRICES.openai["gpt-6.2-sol"]!;
    expect(costOf(p, { inputTokens: 1_000_000, cachedInputTokens: 600_000, outputTokens: 100_000, reasoningTokens: 80_000 })).toBeCloseTo(0.4 * 2 + 0.6 * 0.1 + 0.1 * 10, 10);
  });

  it("refuses a model with no known price and writes nothing", async () => {
    const run = vi.fn();
    await expect(guardedCall({ scope, task: "writer", provider: "openai", model: "gpt-unknown", inputTokens: 10, maxOutputTokens: 10 }, run)).rejects.toThrow(/No known price/);
    expect(run).not.toHaveBeenCalled();
    expect(await readLedger(scope)).toEqual([]);
  });

  it("still allows a production call after research spending", async () => {
    const file = ledgerPath({ projectId: "research-pool" });
    await mkdir(path.dirname(file), { recursive: true });
    const row = { id: "research-1", at: "2026-12-15T00:00:00Z", task: "briefSynth", provider: "openai", model: "gpt-6.2-sol" };
    await appendFile(file, `${JSON.stringify({ kind: "reserve", ...row, inputTokensEst: 1, maxOutputTokens: 1, reservedUsd: 0.87 })}\n${JSON.stringify({ kind: "settle", id: "research-1", at: "2026-12-15T00:00:01Z", ok: true, usage: null, chargedUsd: 0.87, costKnown: true, latencyMs: 1 })}\n`);
    const run = vi.fn(async () => ({ value: "writer", usage: { inputTokens: 100, cachedInputTokens: 0, outputTokens: 100, reasoningTokens: 0 } }));
    await expect(guardedCall({ scope: { projectId: "research-pool" }, task: "writer", provider: "openai", model: "gpt-6.2-sol", inputTokens: 1_000, maxOutputTokens: 40_000 }, run)).resolves.toBe("writer");
    expect(run).toHaveBeenCalled();
    expect(productionSpentUsd({ briefSynth: { usd: 0.87 }, writer: { usd: 0.1 } }, 0.97)).toBeCloseTo(0.1);
  });

  it("stops before calling when the project's spend plus this reservation would pass the maximum", async () => {
    // Sol with a 32k output cap reserves about $0.32 a call.
    const sol = { provider: "openai" as const, model: "gpt-6.2-sol", inputTokens: 1_000, maxOutputTokens: 32_000 };
    const full = { inputTokens: 1_000, cachedInputTokens: 0, outputTokens: 32_000, reasoningTokens: 20_000 };
    await guardedCall({ scope, task: "writer", ...sol }, async () => ({ value: 1, usage: full }));
    await guardedCall({ scope, task: "writer", ...sol }, async () => ({ value: 2, usage: full }));
    await guardedCall({ scope, task: "writer", ...sol }, async () => ({ value: 3, usage: full }));
    const run = vi.fn();
    await expect(guardedCall({ scope, task: "writer", ...sol }, run)).rejects.toThrow(/Stopped before calling/);
    expect(run).not.toHaveBeenCalled();
    const t = await ledgerTotals(scope);
    expect(t.spentUsd).toBeLessThanOrEqual(DEFAULT_BUDGET.maxUsd);
    expect(t.overTarget).toBe(true);
  });

  it("keeps an unsettled reservation counted after a restart (interrupted call)", async () => {
    const file = ledgerPath(scope);
    await mkdir(path.dirname(file), { recursive: true });
    await appendFile(file, `${JSON.stringify({ kind: "reserve", id: "x1", at: "2026-12-07T00:00:00Z", task: "writer", provider: "openai", model: "gpt-6.2-sol", inputTokensEst: 1, maxOutputTokens: 32_000, reservedUsd: 0.32 })}\n`);
    const t = await ledgerTotals(scope);
    expect(t.outstandingUsd).toBeCloseTo(0.32);
    expect(t.spentUsd).toBe(0);
  });

  it("charges the full reservation when the provider fails after the request or reports no usage", async () => {
    const req = { scope, task: "scoring", ...luna, inputTokens: 1_000, maxOutputTokens: 6_000 };
    const reserved = worstCase(PRICES.openai["gpt-6-luna"]!, 1_000, 6_000);
    await expect(guardedCall(req, async () => { throw new Error("socket hang up"); })).rejects.toThrow(/socket/);
    await guardedCall(req, async () => ({ value: "x", usage: null }));
    const t = await ledgerTotals(scope);
    expect(t.spentUsd).toBeCloseTo(2 * reserved, 10);
    expect(t.unknownUsd).toBeCloseTo(2 * reserved, 10);
    expect(t.failed).toBe(1);
  });

  it("settles a provider's own 4xx rejection at zero", async () => {
    await expect(guardedCall({ scope, task: "scoring", ...luna, inputTokens: 10, maxOutputTokens: 10 }, async () => { throw new ProviderRejected("OpenAI 401"); })).rejects.toThrow(/401/);
    const t = await ledgerTotals(scope);
    expect(t.spentUsd).toBe(0);
    expect(t.failed).toBe(1);
  });

  it("serialises concurrent reservations so two calls cannot both squeeze under the cap", async () => {
    const sol = { scope, task: "writer", provider: "openai" as const, model: "gpt-6.2-sol", inputTokens: 1_000, maxOutputTokens: 40_000 };
    let release!: () => void;
    const hold = new Promise<void>((r) => { release = r; });
    const a = guardedCall(sol, async () => { await hold; return { value: "a", usage: null }; });
    const b = guardedCall(sol, async () => { await hold; return { value: "b", usage: null }; });
    const c = guardedCall(sol, async () => { await hold; return { value: "c", usage: null }; });
    release();
    const results = await Promise.allSettled([a, b, c]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  });

  it("records OpenAI usage with cached and reasoning tokens through openAiResponse", async () => {
    const fetchStub = vi.fn(async () => new Response(JSON.stringify({ output_text: "{}", usage: { input_tokens: 3_000, output_tokens: 900, input_tokens_details: { cached_tokens: 2_000 }, output_tokens_details: { reasoning_tokens: 600 } } }), { status: 200 }));
    const r = await openAiResponse({ scope, task: "still-check", model: "gpt-6-luna", instructions: "x", text: "y", images: [Buffer.from("jpg")], maxOutputTokens: 2_000, effort: "low" }, fetchStub as unknown as typeof fetch);
    expect(r.usage).toEqual({ inputTokens: 3_000, cachedInputTokens: 2_000, outputTokens: 900, reasoningTokens: 600 });
    const t = await ledgerTotals(scope);
    expect(t.spentUsd).toBeCloseTo((1_000 * 0.1 + 2_000 * 0.01 + 900 * 0.5) / 1e6, 12);
  });

  it("puts Gemini TTS on the same ledger, charging the reservation when the reply has no usage", async () => {
    const prev = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "test-key";
    try {
      const pcm = Buffer.alloc(480).toString("base64");
      const fetchStub = vi.fn(async () => new Response(JSON.stringify({ outputs: [{ type: "audio", data: pcm }] }), { status: 200 }));
      const wav = await geminiSpeak("Nope. Nobody saw that.", "Kore", "embarrassed, quick", scope, fetchStub as unknown as typeof fetch);
      expect(wav.subarray(0, 4).toString("ascii")).toBe("RIFF");
      const t = await ledgerTotals(scope);
      expect(t.byTask["voice-take"]?.calls).toBe(1);
      expect(t.unknownUsd).toBeGreaterThan(0);
    } finally {
      if (prev === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prev;
    }
  });

  it("keeps studio-scope calls (no project yet) in the studio ledger", async () => {
    await guardedCall({ scope: { studio: "brand" }, task: "brand", ...luna, inputTokens: 10, maxOutputTokens: 10 }, async () => ({ value: 1, usage }));
    expect((await ledgerTotals({ studio: "brand" })).calls).toBe(1);
    expect((await ledgerTotals(scope)).calls).toBe(0);
  });
});
