import { describe, expect, it } from "vitest";
import { importDirector } from "@/lib/director/apply";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { AUTOMATED_REVIEWER } from "@/lib/quality/approval";
import { reviewClaim } from "./claims";
import { readProject } from "./store";

const PASTE = `PROJECT
ID: claim-test
TITLE: Claim test
DURATION: 5

CLAIM C1
STATUS: VERIFIED
SOURCE: NIH ODS
TEXT: UVB does not pass through glass.
`;

describe("owner claim review", () => {
  useTempLibrary();

  it("lets the owner allow a claim and refuses a model or the studio as the reviewer", async () => {
    await importDirector(null, PASTE);
    const imported = await readProject("claim-test");
    expect(imported.brief.claims[0]).toMatchObject({ verified: false, provenance: "proposed", note: "model-status:VERIFIED" });
    await expect(reviewClaim("claim-test", "C1", { decision: "approve", by: AUTOMATED_REVIEWER })).rejects.toThrow(/never approves/);
    const approved = await reviewClaim("claim-test", "C1", { decision: "approve", by: "Owner" }, "2026-12-09T00:00:00Z");
    expect(approved.brief.claims[0]).toMatchObject({ verified: true, provenance: "owner" });
    expect(approved.brief.claims[0]!.note).toContain("model-status:VERIFIED");
    expect(approved.brief.claims[0]!.note).toContain("approve by Owner");
    expect(approved.history.at(-1)).toMatchObject({ event: "claim_review" });
  });
});
