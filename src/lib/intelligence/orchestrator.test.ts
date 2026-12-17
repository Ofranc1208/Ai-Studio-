import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { guardedCall, readLedger } from "@/lib/cost/ledger";
import { createProject, projectFile, readProject, writeProject } from "@/lib/projects/store";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { layerStatus, modelForLayer, verifyModels } from "./models";
import { applyPlan, assemblePlan, estimatePlan, readRun, runPlan, runTask, taskStates } from "./orchestrator";
import type { Outputs, TaskId } from "./tasks";

// Every call here goes to a fake fetch: no request ever leaves the machine.

const ENV = ["STUDIO_OPENAI_ENABLED", "OPENAI_API_KEY"] as const;
const saved: Partial<Record<(typeof ENV)[number], string | undefined>> = {};
beforeEach(() => {
  for (const k of ENV) saved[k] = process.env[k];
  process.env.STUDIO_OPENAI_ENABLED = "true";
  process.env.OPENAI_API_KEY = "test-key-not-real";
});
afterEach(() => {
  for (const k of ENV) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

const state = (action: string) => ({ action, positions: "", expression: "", props: [] as Array<{ id: string; where: string }> });
const CANNED: Outputs = {
  concept: {
    topic: "The missing mug", audience: "night-shift workers", premise: "She makes coffee before the alarm; the mug disappears.", ending: "She finds it in the fridge.", takeaway: "Tired brains misplace things.",
    hooks: [{ type: "question", line: "Where did my mug go?", firstFrame: "An empty counter." }, { type: "contrast", line: "Coffee made. Mug gone.", firstFrame: "A full pot." }, { type: "stakes", line: "Six minutes until my shift.", firstFrame: "A clock." }],
    chosenHook: 2, claimsNeeded: [],
  },
  story: {
    claims: [],
    lines: [
      { id: "L1", speaker: "a1", narration: "I made coffee before the alarm went off.", voiceDirection: "warm, half awake", claimIds: [] },
      { id: "L2", speaker: null, narration: "Then the mug was simply gone.", voiceDirection: "dry", claimIds: [] },
    ],
    beats: [
      { id: "B1", purpose: "She starts the morning.", change: "The coffee is poured.", question: "Where is the mug?", reveal: "She made coffee.", withhold: "Where the mug went.", action: "She pours coffee at dawn.", lineIds: ["L1"] },
      { id: "B2", purpose: "The mug is missing.", change: "The counter is empty.", question: "", reveal: "The mug is gone.", withhold: "", action: "She turns: the mug is gone.", lineIds: ["L2"] },
    ],
  },
  scenes: {
    scenes: [{
      id: "kitchen", title: "Kitchen", purpose: "The mug goes missing.", locationId: null, setting: "a small kitchen", timeOfDay: "early morning", lighting: "cool window light", environment: "quiet",
      cast: [{ actorId: "a1", wardrobe: "grey sweater", position: "at the counter" }], props: ["mug"], blocking: "She turns from the pot to the counter.", lineIds: ["L1", "L2"],
    }],
  },
  shots: {
    shots: [
      { id: "s01-wide", sceneId: "kitchen", role: "scene-master", link: "new-scene", beat: "B1", technique: "still-motion", durationS: 3, clipS: null, lineIds: [], claimIds: [], character: "a1", props: ["mug"], camera: { size: "wide", angle: "eye level", move: "slow push" }, imagePrompt: "A woman at a kitchen counter at dawn.", motionPrompt: "", onScreenText: "", start: state("standing at the pot"), end: state("turning to the counter"), performance: "sleepy to puzzled", mustKeep: [], mustNotAppear: [] },
      { id: "s02-counter", sceneId: "kitchen", role: "shot", link: "same-scene", beat: "B2", technique: "broll-i2v", durationS: 3, clipS: 4, lineIds: ["L1", "L2"], claimIds: [], character: null, props: [], camera: { size: "close", angle: "high", move: "static" }, imagePrompt: "An empty spot on the counter.", motionPrompt: "Steam drifts.", onScreenText: "", start: state(""), end: state(""), performance: "", mustKeep: [], mustNotAppear: ["mug"] },
    ],
  },
  review: { scores: { facts: 25, hook: 12, story: 12, pacing: 12, visual: 12, narration: 8, brand: 5 }, criticalFailures: [], fixes: [] },
};

type Sent = { url: string; body: Record<string, unknown> | null };
/** A fake OpenAI: the model list, and Responses replies keyed by the schema name (a queue per task, then the canned output). */
function fakeOpenAi(opts: { models?: string[]; replies?: Partial<Record<TaskId, unknown[]>>; status?: Partial<Record<TaskId, number>> } = {}) {
  const sent: Sent[] = [];
  const queue = Object.fromEntries(Object.entries(opts.replies ?? {}).map(([k, v]) => [k, [...(v as unknown[])]])) as Partial<Record<TaskId, unknown[]>>;
  const doFetch = (async (url: string | URL, init?: RequestInit) => {
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
    sent.push({ url: String(url), body });
    if (String(url).endsWith("/v1/models")) return new Response(JSON.stringify({ data: (opts.models ?? ["gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna", "gpt-4o"]).map((id) => ({ id })) }), { status: 200 });
    const name = ((body!.text as { format: { name: TaskId } }).format.name);
    if (opts.status?.[name]) return new Response(JSON.stringify({ error: { message: "server error" } }), { status: opts.status[name] });
    const out = queue[name]?.length ? queue[name]!.shift() : CANNED[name];
    return new Response(JSON.stringify({ output_text: JSON.stringify(out), usage: { input_tokens: 1000, input_tokens_details: { cached_tokens: 200 }, output_tokens: 500, output_tokens_details: { reasoning_tokens: 100 } } }), { status: 200 });
  }) as typeof fetch;
  const calls = () => sent.filter((s) => s.url.endsWith("/v1/responses")).map((s) => (s.body!.text as { format: { name: string } }).format.name);
  return { doFetch, sent, calls };
}

async function setup() {
  await seedActor("a1", { approve: true });
  // 3 s: the scene master is left out of the edit, so the one edited shot fills the format
  await createProject(plan({ format: { durationS: 3, width: 1080, height: 1920, fps: 30, maxCutS: 3 }, cast: [{ actorId: "a1", voiceId: null, role: "lead" }], continuity: { props: [{ id: "mug", name: "Blue mug", note: "chipped rim", sheetFile: null }] } as never }));
}

describe("modular intelligence: models are verified, never substituted", () => {
  useTempLibrary();

  it("no layer runs before its model is checked; nothing is called or reserved", async () => {
    await setup();
    const f = fakeOpenAi();
    expect((await layerStatus()).map((s) => s.state)).toEqual(["unchecked", "unchecked", "unchecked"]);
    await expect(runTask("demo", "concept", { doFetch: f.doFetch })).rejects.toThrow(/has not been checked.*Check models/);
    expect(f.sent).toEqual([]);
    expect(await readLedger({ projectId: "demo" })).toEqual([]);
  });

  it("a model missing from the key's list blocks its layer with the reason; the other layers still run", async () => {
    await setup();
    const f = fakeOpenAi({ models: ["gpt-6.2-sol", "gpt-6-luna", "gpt-4o"] });
    await verifyModels(f.doFetch, "2026-12-07T09:00:00Z");
    expect((await layerStatus()).map((s) => [s.layer, s.state])).toEqual([["sol", "verified"], ["terra", "missing"], ["luna", "verified"]]);
    await expect(modelForLayer("terra")).rejects.toThrow(/gpt-6.1-terra is not in this key's model list/);
    expect(f.sent.map((s) => s.url)).toEqual(["https://api.openai.com/v1/models"]);
    expect((await runTask("demo", "concept", { doFetch: f.doFetch })).model).toBe("gpt-6.2-sol");
  });

  it("with OpenAI off every layer reads disabled and checking is refused", async () => {
    delete process.env.STUDIO_OPENAI_ENABLED;
    expect((await layerStatus()).every((s) => s.state === "disabled")).toBe(true);
    await expect(verifyModels(fakeOpenAi().doFetch)).rejects.toThrow(/not enabled/);
  });
});

describe("modular intelligence: runs, repair, budget, apply", () => {
  useTempLibrary();

  it("a full run calls each task once on its layer's model with a strict schema, and records runs and costs", async () => {
    await setup();
    const f = fakeOpenAi();
    await verifyModels(f.doFetch);
    const { ran, states } = await runPlan("demo", { doFetch: f.doFetch });
    expect(f.calls()).toEqual(["concept", "story", "scenes", "shots", "review"]);
    expect(ran.every((r) => r.status === "ok" && r.attempts.length === 1)).toBe(true);
    expect(states.map((s) => s.state)).toEqual(["fresh", "fresh", "fresh", "fresh", "fresh"]);
    const bodies = f.sent.filter((s) => s.url.endsWith("/v1/responses")).map((s) => s.body!);
    expect(bodies.map((b) => b.model)).toEqual(["gpt-6.2-sol", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-6.1-terra", "gpt-6-luna"]);
    for (const b of bodies) {
      expect((b.text as { format: Record<string, unknown> }).format).toMatchObject({ type: "json_schema", strict: true });
      expect(JSON.stringify(b)).not.toMatch(/test-key-not-real/);
    }
    expect(String(bodies[2]!.instructions)).toMatch(/# Knowledge\n## Hard rules/);
    const reserves = (await readLedger({ projectId: "demo" })).filter((e) => e.kind === "reserve");
    expect(reserves.map((e) => [e.task, e.attempt, e.runId])).toEqual(ran.map((r) => [`intelligence:${r.taskId}`, 1, r.runId]));
    // 800 uncached + 200 cached input and 500 output (reasoning is inside output, never added again) on sol
    expect(ran[0]!.costUsd).toBeCloseTo((800 * 2 + 200 * 0.1 + 500 * 10) / 1e6, 10);
  });

  it("an invalid reply is retried once with the problems fed back; both attempts are charged under one run", async () => {
    await setup();
    const twoHooks = { ...CANNED.concept, hooks: CANNED.concept.hooks.slice(0, 2) };
    const f = fakeOpenAi({ replies: { concept: [twoHooks] } });
    await verifyModels(f.doFetch);
    const r = await runTask("demo", "concept", { doFetch: f.doFetch });
    expect(r.status).toBe("ok");
    expect(r.attempts.map((a) => [a.attempt, a.ok])).toEqual([[1, false], [2, true]]);
    expect(r.attempts[0]!.problems).toContain("Give exactly 3 hooks (got 2).");
    expect(String(f.sent.at(-1)!.body!.input)).toMatch(/previous reply had these problems[\s\S]*Give exactly 3 hooks/);
    const reserves = (await readLedger({ projectId: "demo" })).filter((e) => e.kind === "reserve");
    expect(reserves.map((e) => [e.attempt, e.runId])).toEqual([[1, r.runId], [2, r.runId]]);
  });

  it("still invalid after the retry: the run is failed, recorded, and its dependents wait", async () => {
    await setup();
    const bad = { ...CANNED.concept, chosenHook: 9 };
    const f = fakeOpenAi({ replies: { concept: [bad, bad] } });
    await verifyModels(f.doFetch);
    const r = await runTask("demo", "concept", { doFetch: f.doFetch });
    expect(r.status).toBe("failed");
    expect(r.output).toBeNull();
    const states = await taskStates("demo");
    expect(states.map((s) => s.state)).toEqual(["failed", "waiting", "waiting", "waiting", "waiting"]);
    await expect(runTask("demo", "story", { doFetch: f.doFetch })).rejects.toThrow(/Run concept first/);
  });

  it("a provider error is not retried and stops the plan", async () => {
    await setup();
    const f = fakeOpenAi({ status: { story: 500 } });
    await verifyModels(f.doFetch);
    const { ran } = await runPlan("demo", { doFetch: f.doFetch });
    expect(ran.map((r) => [r.taskId, r.status, r.attempts.length])).toEqual([["concept", "ok", 1], ["story", "failed", 1]]);
    expect(f.calls()).toEqual(["concept", "story"]);
    await expect(readFile(projectFile("demo", "intelligence/run.lock"), "utf8")).rejects.toThrow();
    await runPlan("demo", { doFetch: f.doFetch });
    expect(f.calls().slice(2)).toEqual(["story"]);
  });

  it("clears an abandoned lock and keeps a lock whose process is still alive", async () => {
    await setup();
    const f = fakeOpenAi();
    await verifyModels(f.doFetch);
    const file = projectFile("demo", "intelligence/run.lock");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify({ pid: 4_000_000_000, at: new Date().toISOString() }));
    await runTask("demo", "concept", { doFetch: f.doFetch });
    await expect(readFile(file, "utf8")).rejects.toThrow();

    await writeFile(file, "{");
    await runTask("demo", "story", { doFetch: f.doFetch });
    await expect(readFile(file, "utf8")).rejects.toThrow();

    const heldSince = new Date(Date.now() - 21 * 60 * 1000).toISOString();
    await writeFile(file, JSON.stringify({ pid: process.pid, at: heldSince }));
    await expect(runTask("demo", "scenes", { doFetch: f.doFetch })).rejects.toMatchObject({ message: "A plan is already running for this project.", status: 409 });
    expect(JSON.parse(await readFile(file, "utf8"))).toMatchObject({ pid: process.pid, at: heldSince });
  });

  it("repairing one task re-runs only that task; its dependents read stale and only they run again", async () => {
    await setup();
    const f = fakeOpenAi({ replies: { story: [CANNED.story, { ...CANNED.story, lines: [CANNED.story.lines[0]!, { ...CANNED.story.lines[1]!, narration: "Then the mug was nowhere at all." }] }] } });
    await verifyModels(f.doFetch);
    await runPlan("demo", { doFetch: f.doFetch });
    const conceptRun = (await readRun("demo", "concept"))!.runId;
    await runTask("demo", "story", { doFetch: f.doFetch });
    const states = await taskStates("demo");
    expect(states.map((s) => [s.id, s.state])).toEqual([["concept", "fresh"], ["story", "fresh"], ["scenes", "stale"], ["shots", "waiting"], ["review", "waiting"]]);
    expect(states[2]!.why).toBe("story changed since this ran.");
    const before = f.calls().length;
    await runPlan("demo", { doFetch: f.doFetch });
    expect(f.calls().slice(before)).toEqual(["scenes", "shots", "review"]);
    expect((await readRun("demo", "concept"))!.runId).toBe(conceptRun);
  });

  it("a project fact a task reads makes that task stale; tasks that do not read it stay fresh", async () => {
    await setup();
    const f = fakeOpenAi();
    await verifyModels(f.doFetch);
    await runPlan("demo", { doFetch: f.doFetch });
    const p = await readProject("demo");
    await writeProject({ ...p, continuity: { ...p.continuity, props: [...p.continuity.props, { id: "kettle", name: "Kettle", note: "", purpose: "", generic: true, sheetFile: null, origin: "generated" }] } });
    expect((await taskStates("demo")).map((s) => s.state)).toEqual(["fresh", "fresh", "stale", "waiting", "waiting"]);
  });

  it("a plan that could pass the video's maximum is refused before any call", async () => {
    await setup();
    const f = fakeOpenAi();
    await verifyModels(f.doFetch);
    // $0.90 already spent on this video
    await guardedCall({ scope: { projectId: "demo" }, task: "earlier", provider: "openai", model: "gpt-6.2-sol", inputTokens: 10, maxOutputTokens: 10 }, async () => ({ value: null, usage: { inputTokens: 450_000, cachedInputTokens: 0, outputTokens: 0, reasoningTokens: 0 } }));
    const est = await estimatePlan("demo");
    expect(est.tasks.map((t) => t.id)).toEqual(["concept", "story", "scenes", "shots", "review"]);
    expect(est.spentUsd).toBeCloseTo(0.9, 6);
    await expect(runPlan("demo", { doFetch: f.doFetch })).rejects.toThrow(/once each could cost up to.*could pass the \$1\.00 maximum.*Nothing was called/);
    expect(f.calls()).toEqual([]);
    await expect(readFile(projectFile("demo", "intelligence/run.lock"), "utf8")).rejects.toThrow();
  });

  it("the estimate of a fresh project stays under the target and counts retries separately", async () => {
    await setup();
    const est = await estimatePlan("demo");
    expect(est.worstUsd).toBeLessThan(est.targetUsd);
    expect(est.worstWithRetriesUsd).toBeCloseTo(est.worstUsd * 2, 10);
    expect(est.tasks.filter((t) => t.inputKnown).map((t) => t.id)).toEqual(["concept"]);
  });

  it("apply previews first (nothing written), then writes the plan through the Director path", async () => {
    await setup();
    const f = fakeOpenAi();
    await verifyModels(f.doFetch);
    await expect(applyPlan("demo", { dryRun: true })).rejects.toThrow(/Run concept, story, scenes, shots first/);
    await runPlan("demo", { doFetch: f.doFetch });
    const before = await readProject("demo");
    const preview = await applyPlan("demo", { dryRun: true });
    expect(preview.ok, preview.doc.errors.join(" ")).toBe(true);
    expect(await readProject("demo")).toEqual(before);
    const done = await applyPlan("demo", { dryRun: false, at: "2026-12-07T12:00:00Z" });
    expect(done.ok, done.doc.errors.join(" ")).toBe(true);
    const p = await readProject("demo");
    // same rule as a paste: new shots are added, shots the plan does not name are kept (never deleted)
    expect(done.summary!.shots).toMatchObject({ added: ["s01-wide", "s02-counter"], keptNotInPaste: ["s1", "s2"] });
    expect(p.shots.map((s) => s.id)).toEqual(["s01-wide", "s02-counter", "s1", "s2"]);
    expect(p.storyScenes.map((s) => [s.id, s.masterShotId])).toEqual([["kitchen", "s01-wide"]]);
    expect(p.shots[1]!.sceneId).toBe("kitchen");
    expect(p.shots[1]!.clipS).toBe(4);
    expect(p.brief.hook).toBe("Coffee made. Mug gone.");
    expect(p.history.some((h) => h.event === "intelligence_applied" && h.at === "2026-12-07T12:00:00Z")).toBe(true);
    // The project's own shots are 4s. Mode B applies the format's cut length (3s here) after the plan lands.
    expect(p.shots.find((s) => s.id === "s1")!.durationS).toBe(3);
    expect(p.history.at(-1)!.event).toBe("paced");
  });

  it("a failed rerun keeps the last successful output and says the later attempt failed", async () => {
    await setup();
    const ok = fakeOpenAi();
    await verifyModels(ok.doFetch);
    await runTask("demo", "concept", { doFetch: ok.doFetch });
    const good = (await readRun("demo", "concept"))!;
    const bad = { ...CANNED.concept, chosenHook: 9 };
    const fail = fakeOpenAi({ replies: { concept: [bad, bad] } });
    const failed = await runTask("demo", "concept", { doFetch: fail.doFetch });
    expect(failed.status).toBe("failed");
    expect(failed.output).toBeNull();
    const kept = (await readRun("demo", "concept"))!;
    expect(kept.status).toBe("ok");
    expect(kept.output).toEqual(good.output);
    expect(kept.runId).toBe(good.runId);
    const state = (await taskStates("demo")).find((s) => s.id === "concept")!;
    expect(state.state).toBe("fresh");
    expect(state.why).toMatch(/later rerun failed/);
  });

  it("refuses a second plan while the first is calling the provider, and releases the lock afterward", async () => {
    await setup();
    const f = fakeOpenAi();
    await verifyModels(f.doFetch);
    let release = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let entered = 0;
    const slow = (async (url: string | URL, init?: RequestInit) => {
      if (String(url).endsWith("/v1/responses")) {
        entered += 1;
        if (entered === 1) await gate;
      }
      return f.doFetch(url, init);
    }) as typeof fetch;
    const first = runPlan("demo", { doFetch: slow });
    const began = Date.now();
    while (entered === 0 && Date.now() - began < 2000) await new Promise((resolve) => setTimeout(resolve, 10));
    await expect(runPlan("demo", { doFetch: f.doFetch })).rejects.toMatchObject({ message: expect.stringMatching(/already running/), status: 409 });
    release();
    const done = await first;
    expect(done.ran.map((r) => r.taskId)).toEqual(["concept", "story", "scenes", "shots", "review"]);
    expect(f.calls().filter((name) => name === "concept")).toHaveLength(1);
    await expect(runTask("demo", "concept", { doFetch: f.doFetch })).resolves.toMatchObject({ status: "ok" });
  });

  it("does not treat a corrupt or foreign run file as a missing run", async () => {
    await setup();
    const file = projectFile("demo", "intelligence/concept.json");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "{", "utf8");
    await expect(readRun("demo", "concept")).rejects.toThrow(/not readable JSON/);
    await writeFile(file, JSON.stringify({ schema: "other" }), "utf8");
    await expect(readRun("demo", "concept")).rejects.toThrow(/not a studio.task-run.v1/);
    expect(await readRun("demo", "story")).toBeNull();
  });

  it("assembly: one recipe rule for every shot, set lock from the scene location, contract fields carried", () => {
    const doc = assemblePlan({ ...CANNED, scenes: { scenes: [{ ...CANNED.scenes.scenes[0]!, locationId: "corner-cafe" }] } });
    expect(doc.errors).toEqual([]);
    expect(doc.shots.map((s) => s.recipeId)).toEqual(["z-image-turbo-portrait", "z-image-turbo-portrait"]);
    expect(doc.shots[0]!.lock).toEqual({ props: ["mug"], setId: "corner-cafe" });
    expect(doc.shots[0]!.contract).toMatchObject({ sceneId: "kitchen", link: "new-scene", start: { action: "standing at the pot" }, performance: "sleepy to puzzled" });
    expect(doc.storyScenes[0]!.masterShotId).toBe("s01-wide");
    expect(doc.beats.map((b) => b.id)).toEqual(["B1", "B2"]);
    expect(doc.shots.map((s) => s.beat)).toEqual(["B1", "B2"]);
  });
});
