/**
 * Read-only baseline of every project in the library: shots, stills and clips
 * generated, remakes, automatic check results, who approved what, manual edits,
 * renders and the generation times that were recorded. Writes nothing to the
 * library.
 *
 *   npx tsx scripts/baseline-metrics.ts [out.json]
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { projectsRoot } from "../src/lib/storage/roots";

type Approval = { status?: string; decidedBy?: string | null; by?: string | null };
type Shot = {
  id: string;
  technique: string;
  candidates?: { version?: number | null; identity?: { ok: boolean } }[];
  takes?: { experimental?: boolean; recipeId?: string | null }[];
  approval?: Approval;
  imageApproval?: Approval;
};
type Project = { id: string; shots?: Shot[]; history?: { at: string; event: string; detail?: string }[]; script?: { approval?: Approval } };

const who = (a?: Approval) => (a?.decidedBy ?? a?.by ?? "") || "";
const isAuto = (a?: Approval) => /auto|studio .*check|identity check/i.test(who(a));

async function elapsed(dir: string): Promise<number[]> {
  const out: number[] = [];
  const shots = path.join(dir, "shots");
  for (const s of await readdir(shots).catch(() => [] as string[])) {
    for (const f of await readdir(path.join(shots, s)).catch(() => [] as string[])) {
      if (!/^take-\d+\.json$/.test(f)) continue;
      const j = JSON.parse(await readFile(path.join(shots, s, f), "utf8").catch(() => "{}")) as { elapsedMs?: number };
      if (typeof j.elapsedMs === "number") out.push(j.elapsedMs);
    }
  }
  return out;
}

async function main() {
  const root = projectsRoot();
  const rows = [];
  for (const id of (await readdir(root)).sort()) {
    const raw = await readFile(path.join(root, id, "project.json"), "utf8").catch(() => null);
    if (!raw) continue;
    const p = JSON.parse(raw) as Project;
    const shots = p.shots ?? [];
    const events = (p.history ?? []).map((h) => h.event);
    const count = (re: RegExp) => events.filter((e) => re.test(e)).length;
    const approvals = shots.flatMap((s) => [s.approval, s.imageApproval]).filter((a) => a?.status === "approved" || a?.status === "rejected");
    const clipMs = await elapsed(path.join(root, id));
    rows.push({
      id,
      shots: shots.length,
      byTechnique: shots.reduce<Record<string, number>>((m, s) => ({ ...m, [s.technique]: (m[s.technique] ?? 0) + 1 }), {}),
      stillCandidates: shots.reduce((n, s) => n + (s.candidates?.length ?? 0), 0),
      stillRemakes: shots.reduce((n, s) => n + Math.max(0, (s.candidates?.length ?? 0) - 1), 0),
      identityFailed: shots.reduce((n, s) => n + (s.candidates ?? []).filter((c) => c.identity && !c.identity.ok).length, 0),
      clipTakes: shots.reduce((n, s) => n + (s.takes?.length ?? 0), 0),
      experimentalTakes: shots.reduce((n, s) => n + (s.takes ?? []).filter((t) => t.experimental).length, 0),
      approved: approvals.filter((a) => a?.status === "approved").length,
      approvedByAutomation: approvals.filter((a) => a?.status === "approved" && isAuto(a)).length,
      rejectedByAutomation: approvals.filter((a) => a?.status === "rejected" && isAuto(a)).length,
      scriptApproved: p.script?.approval?.status === "approved",
      stillCheckRuns: count(/^still_check$/),
      identityChecks: count(/^identity_check/),
      manualShotEdits: count(/^shot_edited/),
      continuityEdits: count(/^continuity_edited$/),
      directorImports: count(/^director_import$/),
      draftRuns: count(/^draft_run$/),
      renders: count(/^rendered$/),
      voiceTakes: count(/^voice_take$/),
      clipSecondsRecorded: clipMs.length,
      clipMinutesMedian: clipMs.length ? Math.round((clipMs.sort((a, b) => a - b)[Math.floor(clipMs.length / 2)]! / 60_000) * 10) / 10 : null,
    });
  }
  const out = JSON.stringify({ generatedAt: new Date().toISOString(), projectsRoot: root, projects: rows }, null, 2);
  const file = process.argv[2];
  if (file) await writeFile(file, out, "utf8");
  else process.stdout.write(out);
}

void main();
