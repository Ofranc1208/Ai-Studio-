import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { createBenchmarkProject, dryRunReport, loadBriefs, REPORT_DIR, reportMarkdown } from "./harness";

vi.mock("@/lib/comfy/client", () => ({})); // dry runs must never reach ComfyUI

// The reports in docs/benchmark/reports are frozen: a change to the planner, compiler, references
// or recipes shows here as a diff. Re-freeze deliberately: UPDATE_BENCHMARK=1 npx vitest run src/lib/benchmark
const UPDATE = process.env.UPDATE_BENCHMARK === "1";

describe("benchmark readiness: frozen dry runs of every brief (no GPU, no paid calls)", () => {
  useTempLibrary();

  it("every brief parses, creates its project and plans every shot the same way twice", async () => {
    const briefs = await loadBriefs();
    expect(briefs.map((b) => b.benchmark.id)).toEqual(["doors-open", "wrong-car"]);
    for (const b of briefs) {
      for (const id of Object.keys(b.benchmark.standIns)) await seedActor(id, { approve: true });
      await createBenchmarkProject(b);
      const report = await dryRunReport(b);
      expect(await dryRunReport(b)).toEqual(report);
      for (const s of report.shots) {
        expect("blocked" in s.keyframe ? s.keyframe.blocked : "", `${b.benchmark.id}/${s.shotId}`).toBe("");
        expect(s.seedCheck, `${b.benchmark.id}/${s.shotId}`).toMatchObject({ onlySeedDiffers: true });
      }
      expect(report.cost.B.worstUsd).toBeLessThan(report.cost.targetUsd);
      expect(report.cost.A1.worstUsd).toBeLessThan(report.cost.maxUsd);
      const json = `${JSON.stringify(report, null, 2)}\n`;
      const md = reportMarkdown(report);
      const jsonFile = path.join(REPORT_DIR, `${b.benchmark.id}.dry-run.json`);
      const mdFile = path.join(REPORT_DIR, `${b.benchmark.id}.dry-run.md`);
      if (UPDATE) {
        await mkdir(REPORT_DIR, { recursive: true });
        await writeFile(jsonFile, json, "utf8");
        await writeFile(mdFile, md, "utf8");
      }
      expect(json, `${b.benchmark.id}: the frozen dry run changed`).toBe(await readFile(jsonFile, "utf8").catch(() => "(no frozen report yet)"));
      expect(md).toBe(await readFile(mdFile, "utf8").catch(() => "(no frozen report yet)"));
    }
  }, 60_000);
});
