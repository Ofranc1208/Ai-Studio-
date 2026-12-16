import { describe, expect, it } from "vitest";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { POST } from "@/app/api/projects/[id]/claims/route";
import { reviewClaim } from "../claims";
import { startProject } from "../start";
import { projectFile, readProject, writeProject } from "../store";
import type { MasterBrief } from "./contract";
import { alignClaimIds, incompleteBrief } from "./persist";

const PITTSBURGH = "The laboratory was in Pittsburgh.";
const PHILADELPHIA = "The laboratory was in Philadelphia.";

function claim(id: string, text: string, support: MasterBrief["claims"][number]["support"], conflictsWith?: string[]): MasterBrief["claims"][number] {
  return {
    id,
    text,
    sourceId: "S1",
    quote: "The laboratory note is long enough to match.",
    quoteMatched: true,
    support,
    ...(conflictsWith ? { conflictsWith } : {}),
  };
}

async function projectWith(claims: MasterBrief["claims"], decisions: { id: string; text: string; verified: boolean; provenance: "owner" | "proposed" }[]) {
  const started = await startProject("Where was the laboratory?", "zynava", "Zynava", { displayName: "Conflict", skipTitleLlm: true, decisionId: "decision-conflict" });
  const project = await readProject(started.project.id);
  const brief = { ...incompleteBrief(project, "fixture"), status: "pending_review" as const, claims };
  await writeJsonAtomic(projectFile(project.id, "master-brief.v1.json"), brief);
  await writeProject({
    ...project,
    brief: {
      ...project.brief,
      claims: decisions.map((row) => ({ id: row.id, text: row.text, source: "S1", verified: row.verified, provenance: row.provenance, note: `support:${claims.find((item) => item.id === row.id)?.support ?? "direct"}` })),
    },
  });
  return project.id;
}

describe("claim identity", () => {
  it("gives a changed quotation a new id and keeps the conflict link", () => {
    const owner = [{ id: "C2", text: "The old sentence.", source: "S1", verified: false, provenance: "owner" as const, note: "reject by Owner at 2026-12-01 support:direct" }];
    const prior = [claim("C1", PITTSBURGH, "direct", ["C2"]), claim("C2", "The old sentence.", "direct", ["C1"])];
    const brief = { claims: [claim("C1", PITTSBURGH, "direct", ["C2"]), { ...claim("C2", "The laboratory was in Philadelphia.", "direct", ["C1"]), quote: "A different quotation from the same page." }] } as MasterBrief;
    const aligned = alignClaimIds(owner, brief, prior);
    expect(aligned.claims.map((row) => row.id)).toEqual(["C1", "C2-b"]);
    expect(aligned.claims[0]?.conflictsWith).toEqual(["C2-b"]);
    expect(aligned.claims[1]?.conflictsWith).toEqual(["C1"]);
    expect(owner[0]?.id).toBe("C2");
  });
});

describe("server-side claim conflicts", () => {
  useTempLibrary();

  it("allows one side and refuses the incompatible fact through the route", async () => {
    const id = await projectWith(
      [claim("C1", PITTSBURGH, "direct", ["C2"]), claim("C2", PHILADELPHIA, "direct", ["C1"])],
      [
        { id: "C1", text: PITTSBURGH, verified: false, provenance: "proposed" },
        { id: "C2", text: PHILADELPHIA, verified: false, provenance: "proposed" },
      ],
    );
    await reviewClaim(id, "C1", { decision: "approve", by: "Owner" });
    const response = await POST(
      new Request("http://127.0.0.1/claims", { method: "POST", body: JSON.stringify({ claimId: "C2", decision: "approve", by: "Owner" }) }),
      { params: Promise.resolve({ id }) },
    );
    expect(response.status).toBe(400);
    const body = await response.json() as { error: string };
    expect(body.error).toMatch(/already allowed as a fact/);
  });

  it("allows the other side after a rejection, a missing link, a disagreement, and a compatible pair", async () => {
    const rejected = await projectWith(
      [claim("C1", PITTSBURGH, "direct", ["C2"]), claim("C2", PHILADELPHIA, "direct", ["C1"])],
      [
        { id: "C1", text: PITTSBURGH, verified: false, provenance: "proposed" },
        { id: "C2", text: PHILADELPHIA, verified: false, provenance: "proposed" },
      ],
    );
    await reviewClaim(rejected, "C1", { decision: "reject", by: "Owner" });
    const allowed = await reviewClaim(rejected, "C2", { decision: "approve", by: "Owner" });
    expect(allowed.brief.claims.find((row) => row.id === "C2")).toMatchObject({ verified: true, provenance: "owner" });

    const missing = await projectWith(
      [claim("C1", PITTSBURGH, "direct", ["C99"])],
      [{ id: "C1", text: PITTSBURGH, verified: false, provenance: "proposed" }],
    );
    await expect(reviewClaim(missing, "C1", { decision: "approve", by: "Owner" })).resolves.toBeTruthy();

    const dispute = "Accounts differ: one places the laboratory in Pittsburgh and another in Philadelphia.";
    const described = await projectWith(
      [claim("C1", PITTSBURGH, "direct", ["C2"]), claim("C2", dispute, "conflict", ["C1"])],
      [
        { id: "C1", text: PITTSBURGH, verified: true, provenance: "owner" },
        { id: "C2", text: dispute, verified: false, provenance: "proposed" },
      ],
    );
    await expect(reviewClaim(described, "C2", { decision: "approve", by: "Owner" })).resolves.toBeTruthy();

    const isolated = "He isolated the compound in 1928.";
    const tested = "He later tested the compound in animals.";
    const compatible = await projectWith(
      [claim("C1", isolated, "direct", ["C2"]), claim("C2", tested, "direct", ["C1"])],
      [
        { id: "C1", text: isolated, verified: true, provenance: "owner" },
        { id: "C2", text: tested, verified: false, provenance: "proposed" },
      ],
    );
    await expect(reviewClaim(compatible, "C2", { decision: "approve", by: "Owner" })).resolves.toBeTruthy();

    const byKing = "The paper was written by King.";
    const bySzent = "The paper was written by Szent-Gyorgyi.";
    const authors = await projectWith(
      [claim("C1", byKing, "direct", ["C2"]), claim("C2", bySzent, "direct", ["C1"])],
      [
        { id: "C1", text: byKing, verified: true, provenance: "owner" },
        { id: "C2", text: bySzent, verified: false, provenance: "proposed" },
      ],
    );
    await expect(reviewClaim(authors, "C2", { decision: "approve", by: "Owner", text: bySzent })).rejects.toThrow(/conflicts with C1/);
    await expect(reviewClaim(authors, "C2", { decision: "approve", by: "Owner", text: "A different sentence." })).rejects.toThrow(/not on this project/);
  });
});
