/**
 * Benchmark readiness (no paid calls, no GPU). A benchmark is data: a brief file in
 * docs/benchmark/briefs (the project to create, its frozen reference plan, the seeds to compare
 * and the acceptance criteria). This module has no story-specific code: it creates the project,
 * dry-runs every shot through the real planner (the Inspector's planned stage), checks that only
 * the seed changes between seeds, and estimates the AI cost of each planning arm.
 *
 * Arms:
 *  - A0, the frozen original: the Director prompt and engine at the Phase 0 baseline commit, single
 *    pass. Reproduced by checking out that commit; nothing here regenerates it.
 *  - A1, the corrected single pass: director/llm.ts (writer, scoring, at most one revision).
 *  - B, the modular tasks: intelligence/orchestrator.ts.
 * Every arm's plan goes through the same Director import, compiler, references and ComfyUI recipes,
 * with the same seeds, so a later comparison isolates the planning.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { estimateTokens, priceOf, worstCase } from "@/lib/cost/pricing";
import { JOB_LIMITS, modelForJob, scoreSystem, writerSystemPrompt } from "@/lib/director/llm";
import { directorContext } from "@/lib/director/profiles";
import { estimatePlan } from "@/lib/intelligence/orchestrator";
import { inspectShot } from "@/lib/production/inspect";
import type { GenerationRecord } from "@/lib/production/record";
import { generateShot } from "@/lib/projects/generate";
import type { ProjectInput } from "@/lib/projects/schema";
import { orderedShots } from "@/lib/projects/shots";
import { createProject, readProject } from "@/lib/projects/store";

export const BASELINE_COMMIT = "1aaad50";
export const ARMS = {
  A0: `Frozen original: the Director prompt and engine at commit ${BASELINE_COMMIT} (Phase 0 baseline), one writer pass. Reproduced by checking out that commit.`,
  A1: "Corrected single pass: director/llm.ts, writer then scoring, at most one revision, applied through the Director import.",
  B: "Modular tasks: concept and story (Sol), scenes and shots (Terra), review (Luna), applied through the same Director import.",
} as const;

export const BenchmarkMetaSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(1),
  genre: z.string().min(1),
  /** Cast ids the brief uses and who should play them (the owner casts approved actors). */
  standIns: z.record(z.string()),
  /** Seeds every arm is run with, so pictures are compared seed for seed. */
  seeds: z.array(z.number().int().nonnegative()).min(1),
  acceptance: z.array(z.string().min(1)).min(1),
});
export type BenchmarkBrief = { benchmark: z.infer<typeof BenchmarkMetaSchema>; project: ProjectInput };

export const BRIEF_DIR = path.join(process.cwd(), "docs", "benchmark", "briefs");
export const REPORT_DIR = path.join(process.cwd(), "docs", "benchmark", "reports");

export async function loadBriefs(dir = BRIEF_DIR): Promise<BenchmarkBrief[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(files.map(async (f) => {
    const raw = JSON.parse(await readFile(path.join(dir, f), "utf8")) as { benchmark: unknown; project: ProjectInput };
    const benchmark = BenchmarkMetaSchema.parse(raw.benchmark);
    if (raw.project.id !== benchmark.id) throw new Error(`${f}: project id ${raw.project.id} must equal the benchmark id ${benchmark.id}.`);
    return { benchmark, project: raw.project };
  }));
}

/** Create the brief's project in the current library (the tests' temp library; the owner's library only when they choose to). */
export const createBenchmarkProject = (b: BenchmarkBrief) => createProject(b.project);

export type ShotReport = {
  shotId: string;
  sceneId: string | null;
  role: string;
  link: string;
  technique: string;
  durationS: number;
  clipS: number;
  keyframe:
    | { blocked: string }
    | { recipe: string; route: string; seed: number; slots: Array<{ key: string; source: string; label: string; why: string }>; image: string; negative: string; negativeUse: string; sampler: string | null; steps: number | null; cfg: number | null; notes: string[] };
  clip: { recipe: string; motion: string; negativeUse: string; blocked: string | null } | null;
  /** Dry runs at every benchmark seed: does anything but the seed change in the graph? */
  seedCheck: { seeds: number[]; onlySeedDiffers: boolean; differing: string[] } | null;
};
export type CostEstimate = { model: string; worstUsd: number; note: string };
export type BenchmarkReport = {
  id: string;
  title: string;
  genre: string;
  contract: string;
  shots: ShotReport[];
  cost: { A0: { note: string }; A1: CostEstimate; B: CostEstimate & { worstWithRetriesUsd: number }; targetUsd: number; maxUsd: number };
  acceptance: string[];
};

const round = (n: number) => Math.round(n * 10_000) / 10_000;

/** The graph with seeds and output names blanked: two dry runs that differ only by seed are equal here. */
function withoutSeed(g: GenerationRecord["graph"]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(g).map(([id, n]) => [id, { ...n, inputs: Object.fromEntries(Object.entries(n.inputs ?? {}).map(([k, v]) => [k, /seed/i.test(k) || k === "filename_prefix" ? 0 : v])) }]));
}

async function seedCheck(projectId: string, shotId: string, seeds: number[]): Promise<ShotReport["seedCheck"]> {
  const graphs: Array<Record<string, unknown>> = [];
  for (const seed of seeds) {
    const r = (await generateShot(projectId, shotId, { step: "keyframe", dryRun: true, seed })) as { record?: GenerationRecord };
    if (!r.record) return null;
    graphs.push(withoutSeed(r.record.graph));
  }
  const base = JSON.stringify(graphs[0]);
  const differing = seeds.filter((_, i) => JSON.stringify(graphs[i]) !== base).map(String);
  return { seeds, onlySeedDiffers: differing.length === 0, differing };
}

function keyframeOf(rec: GenerationRecord | null, blocked: string | null): ShotReport["keyframe"] {
  if (!rec) return { blocked: blocked ?? "No graph preview for this recipe." };
  return {
    recipe: rec.recipe.id, route: rec.route?.why ?? "", seed: rec.seed,
    slots: (rec.references?.plan.slots ?? []).map((s) => ({ key: s.key, source: s.source, label: s.label, why: s.why })),
    image: rec.compiled.image, negative: rec.compiled.negative, negativeUse: String(rec.compiled.negativeUse.image),
    sampler: rec.settings.sampler, steps: rec.settings.steps, cfg: rec.settings.cfg, notes: rec.compiled.notes,
  };
}

/** Worst case of the corrected single pass: two writer calls (the second carries the first draft) and two scoring calls. */
async function singlePassWorstCase(p: { brandId: string | null; brief: { topic: string }; style: Record<string, string> }): Promise<CostEstimate> {
  const ctx = await directorContext({ brandId: p.brandId, topic: p.brief.topic, profile: p.style.profile ?? null });
  const writer = modelForJob("writer");
  const scorer = modelForJob("scoring");
  const wp = priceOf("openai", writer);
  const sp = priceOf("openai", scorer);
  if (!wp || !sp) return { model: `${writer} + ${scorer}`, worstUsd: Number.NaN, note: "No known price; not estimated." };
  const sys = estimateTokens(await writerSystemPrompt({}, ctx)) + 400;
  const draft = JOB_LIMITS.writer.maxOutputTokens;
  const score = estimateTokens(scoreSystem(ctx)) + draft;
  const usd = worstCase(wp, sys, draft) + worstCase(wp, sys + draft, draft) + 2 * worstCase(sp, score, JOB_LIMITS.scoring.maxOutputTokens);
  return { model: `${writer} (writer) + ${scorer} (scoring)`, worstUsd: round(usd), note: "Two writer calls (draft and one revision, the revision carrying the draft) and two scoring calls, every output at its cap." };
}

/** The benchmark's dry-run report: deterministic for the same brief, library and code. Writes nothing. */
export async function dryRunReport(b: BenchmarkBrief): Promise<BenchmarkReport> {
  const p = await readProject(b.benchmark.id);
  const shots: ShotReport[] = [];
  let contract = "";
  for (const s of orderedShots(p)) {
    const v = await inspectShot(p.id, s.id);
    contract = v.contract;
    const rec = v.planned.keyframe.record;
    const clip = v.planned.clip;
    shots.push({
      shotId: s.id, sceneId: s.sceneId, role: s.role, link: s.link, technique: s.technique, durationS: s.durationS, clipS: s.clipS ?? s.durationS,
      keyframe: keyframeOf(rec, v.planned.keyframe.blocked),
      clip: clip?.clip ? { recipe: clip.clip.recipeId, motion: clip.clip.motion, negativeUse: String(clip.clip.negativeUse), blocked: clip.blocked } : null,
      seedCheck: rec ? await seedCheck(p.id, s.id, b.benchmark.seeds) : null,
    });
  }
  const est = await estimatePlan(p.id);
  return {
    id: b.benchmark.id, title: b.benchmark.title, genre: b.benchmark.genre, contract, shots,
    cost: {
      A0: { note: `Not estimated: the baseline recorded no AI cost (no ledger existed at ${BASELINE_COMMIT}).` },
      A1: await singlePassWorstCase(p),
      B: { model: est.tasks.map((t) => `${t.id}: ${t.model}`).join(", "), worstUsd: round(est.worstUsd), worstWithRetriesUsd: round(2 * round(est.worstUsd)), note: "One attempt each, every output at its cap. The second figure is the maximum if every task uses its one retry at the cap. That retry figure is reported and not reserved. The ledger refuses any call, including a retry, that would pass the production maximum." },
      targetUsd: est.targetUsd, maxUsd: est.maxUsd,
    },
    acceptance: b.benchmark.acceptance,
  };
}

/** The report as a page for the owner. */
export function reportMarkdown(r: BenchmarkReport): string {
  const usd = (n: number) => `$${n.toFixed(2)}`;
  const bare = (t: string) => t.replace(/\.+$/, "");
  const out = [
    `# ${r.title} (${r.genre}): dry-run report`,
    "",
    "Generated by `src/lib/benchmark/harness.test.ts` in the test library (stand-in actors, no GPU, no paid calls). Re-freeze with `UPDATE_BENCHMARK=1 npx vitest run src/lib/benchmark` after a deliberate change.",
    "",
    `Contract revision: \`${r.contract}\``,
    "",
    "## Planning cost (before any call)",
    "",
    "| Arm | Models | Estimate | Note |",
    "|---|---|---|---|",
    `| A0 | baseline | n/a | ${r.cost.A0.note} |`,
    `| A1 | ${r.cost.A1.model} | ${usd(r.cost.A1.worstUsd)} | ${r.cost.A1.note} |`,
    `| B | ${r.cost.B.model} | ${usd(r.cost.B.worstUsd)} one attempt (up to ${usd(r.cost.B.worstWithRetriesUsd)} if every task retries once) | ${r.cost.B.note} |`,
    "",
    `Budget per video: target ${usd(r.cost.targetUsd)}, maximum ${usd(r.cost.maxUsd)}.`,
    "",
    "## Shots",
  ];
  for (const s of r.shots) {
    out.push("", `### ${s.shotId} · ${s.technique}${s.role === "scene-master" ? " · scene master" : ""}`, "", `Scene \`${s.sceneId ?? "-"}\`, link ${s.link}, cut ${s.durationS} s, source clip ${s.clipS} s.`, "");
    if ("blocked" in s.keyframe) out.push(`Keyframe: refused now: ${bare(s.keyframe.blocked)}.`);
    else {
      const k = s.keyframe;
      out.push(`Keyframe: \`${k.recipe}\` (${k.route}), seed ${k.seed}, ${k.sampler ?? "?"} ${k.steps ?? "?"} steps, cfg ${k.cfg ?? "?"}; negative ${k.negativeUse}.`, "");
      if (k.slots.length) out.push(...k.slots.map((x) => `- ${x.key}: ${x.label} (${x.source}): ${x.why}`), "");
      out.push("```text", k.image, "```");
    }
    if (s.clip) out.push("", `Clip: \`${s.clip.recipe}\`, negative ${s.clip.negativeUse}${s.clip.blocked ? `; refused now: ${bare(s.clip.blocked)}` : ""}.`, "", "```text", s.clip.motion, "```");
    if (s.seedCheck) out.push("", `Seeds ${s.seedCheck.seeds.join(", ")}: ${s.seedCheck.onlySeedDiffers ? "only the seed changes in the graph" : `the graph also changes at ${s.seedCheck.differing.join(", ")}`}.`);
  }
  out.push("", "## Acceptance criteria (judged by the owner on the pictures)", "", ...r.acceptance.map((a) => `- ${a}`), "");
  return out.join("\n");
}
