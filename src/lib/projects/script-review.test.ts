import { describe, expect, it } from "vitest";
import { AUTOMATED_REVIEWER } from "@/lib/quality/approval";
import { ProjectSchema } from "./schema";
import { plan } from "@/lib/testing/project-fixture";
import { claimChecks, reviewScript, scriptChecks } from "./script-review";
import { stepsFrom } from "./progress";

const project = (over: Record<string, unknown> = {}) => ProjectSchema.parse({ schema: "studio.project.v1", createdAt: "t", updatedAt: "t", ...plan(), ...over });

describe("D15: script approval and claims gate the final render", () => {
  it("the script needs the owner's approval of its current words", () => {
    const p = project();
    expect(scriptChecks(p)[0]).toMatchObject({ ok: false, reason: "pending_review" });
    const ok = reviewScript(p, { decision: "approve", by: "Owner" }, "t1");
    expect(scriptChecks(ok)).toEqual([{ label: "script", ok: true }]);
    expect(ok.history.at(-1)).toMatchObject({ event: "script_review", detail: "approved by Owner" });
    const reworded = { ...ok, script: { ...ok.script, lines: [{ ...ok.script.lines[0]!, narration: "Hello there." }] } };
    expect(scriptChecks(reworded)[0]).toMatchObject({ ok: false, reason: expect.stringMatching(/changed since approval/) });
    expect(() => reviewScript(p, { decision: "approve", by: AUTOMATED_REVIEWER })).toThrow(/never approve/);
    expect(scriptChecks(project({ script: { lines: [] } }))).toEqual([]);
  });

  it("claims stated by shots in the edit must exist and be verified", () => {
    const p = project({
      brief: { claims: [{ id: "C1", text: "Magnesium supports sleep", source: "NIH", verified: true }, { id: "C2", text: "Doubles energy", note: "UNVERIFIED" }] },
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "still-motion", claimIds: ["C1", "C2"] }, { id: "s2", order: 2, durationS: 3, technique: "still-motion", claimIds: ["C9"] }, { id: "s3", order: 3, durationS: 3, technique: "still-motion", claimIds: ["C2"] }],
    });
    expect(claimChecks(p, ["s1", "s2"])).toEqual([
      { label: "claim C1", ok: false, reason: "verified without owner approval" },
      { label: "claim C2", ok: false, reason: "not verified (UNVERIFIED); no source" },
      { label: "claim C9", ok: false, reason: "shot s2 states a claim that is not in the brief" },
    ]);
    const owned = project({
      brief: { claims: [{ id: "C1", text: "Magnesium supports sleep", source: "NIH", verified: true, provenance: "owner", authorizationId: "bind-1" }] },
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "still-motion", claimIds: ["C1"] }],
    });
    expect(claimChecks(owned, ["s1"])).toEqual([{ label: "claim C1", ok: true }]);
    const unnamed = project({
      brief: { claims: [{ id: "C1", text: "Magnesium supports sleep", source: "NIH", verified: true, provenance: "owner" }] },
      shots: [{ id: "s1", order: 1, durationS: 3, technique: "still-motion", claimIds: ["C1"] }],
    });
    expect(claimChecks(unnamed, ["s1"])).toEqual([{ label: "claim C1", ok: false, reason: "allowed before an authorization identity; allow this claim again" }]);
    expect(claimChecks(p, ["s1"]).filter((c) => !c.ok)).toHaveLength(2);
    // the dashboard's Render step says what blocks the final render
    const render = stepsFrom(p, []).find((s) => s.id === "render")!;
    expect(render.blockers).toContain("Approve the script (Story step)");
  });
});

describe("H: ready for final production", () => {
  it("every shot ready, script approved and claims verified: the render step is ready; a validated final makes it done", () => {
    const p = reviewScript(project({ shots: [{ id: "s1", order: 1, durationS: 3, technique: "still-motion" }] }), { decision: "approve", by: "Owner" }, "t");
    const row = { id: "s1", order: 1, technique: "still-motion" as const, durationS: 3, beat: "", thumb: null, image: "approved" as const, audio: "n/a" as const, clip: "n/a" as const, ready: true, stale: false, edited: false, versions: 1, canGenerateImage: true, blockers: [] };
    expect(stepsFrom(p, [row]).find((s) => s.id === "render")).toMatchObject({ state: "ready", blockers: [] });
    expect(stepsFrom(p, [{ ...row, ready: false }]).find((s) => s.id === "render")!.state).toBe("todo");
  });
});
