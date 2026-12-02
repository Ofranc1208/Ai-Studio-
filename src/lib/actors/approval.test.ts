import { writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { actorReferenceCheck, actorReferencePins, reviewActorReference } from "./approval";
import { actorDir, readActor } from "./store";

describe("actor reference gate", () => {
  useTempLibrary();

  it("blocks a pending master portrait", async () => {
    const actor = await seedActor("a1");
    expect(actorReferenceCheck(actor, await actorReferencePins(actor))).toMatchObject({ ok: false, reason: "pending_review" });
  });

  it("approval pins the portrait hash; replacing the file invalidates it", async () => {
    const actor = await seedActor("a1", { approve: true });
    expect(actorReferenceCheck(actor, await actorReferencePins(actor)).ok).toBe(true);
    await writeFile(path.join(actorDir("a1"), actor.references.masterPortrait!), png(720, 1280, "changed"));
    const check = actorReferenceCheck(actor, await actorReferencePins(await readActor("a1")));
    expect(check).toMatchObject({ ok: false, reason: expect.stringContaining("actor.masterPortrait") });
  });

  it("refuses to approve a missing portrait and allows re-review of invalidated references", async () => {
    const actor = await seedActor("a1");
    await rm(path.join(actorDir("a1"), actor.references.masterPortrait!));
    await expect(reviewActorReference(actor, { decision: "approved", by: "Owner" })).rejects.toThrow(/missing/);
    const reReview = await reviewActorReference({ ...actor, approval: { status: "invalidated", by: null, at: null } }, { decision: "rejected", by: "Owner" });
    expect(reReview.approval.status).toBe("rejected");
  });
});
