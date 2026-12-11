import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { approvedPackTiles } from "./packs";
import { png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { actorReviewItems, decideReviewItem, reviewPackTile, reviewQueue } from "./review";
import { actorDir, readActor, writeActor } from "./store";
import { sha256FileOrMissing } from "@/lib/media/hash";

async function withTile(actorId: string, pack: "expression" | "performance", id: string, approval: Record<string, unknown> = { status: "pending_review", by: null, at: null }) {
  const a = await readActor(actorId);
  const file = `${pack}_${id}_v1.png`;
  const masterSha256 = await sha256FileOrMissing(path.join(actorDir(actorId), a.references.masterPortrait!));
  await writeFile(path.join(actorDir(actorId), file), png(720, 1280, `${actorId}-${id}`));
  await writeActor({ ...a, packs: { ...a.packs, [pack]: { ...a.packs[pack], [id]: { versions: [{ version: 1, file, sha256: "x", masterSha256, at: "t" }], current: 1, approval } } } } as never);
  return file;
}

describe("actor review queue", () => {
  useTempLibrary();

  it("lists a pending still, approves it as the owner, and the still leaves the queue and becomes usable", async () => {
    await seedActor("ann", { approve: true });
    await withTile("ann", "expression", "gentle-smile");
    expect((await actorReviewItems(await readActor("ann"))).map((i) => i.key)).toEqual(["ann:expression:gentle-smile"]);
    expect(await approvedPackTiles(await readActor("ann"))).toEqual([]);
    await decideReviewItem("ann", { kind: "pack", pack: "expression", id: "gentle-smile" }, { decision: "approve", by: "Owner" });
    const ann = await readActor("ann");
    expect(ann.packs.expression["gentle-smile"]!.approval).toMatchObject({ status: "approved", authority: "owner" });
    expect(await actorReviewItems(ann)).toEqual([]);
    expect((await approvedPackTiles(ann)).map((t) => t.id)).toEqual(["gentle-smile"]);
    expect(ann.productionHistory.at(-1)).toMatchObject({ event: "pack_approved" });
  });

  it("keeps delegated and automated decisions in the queue with the reason, and an automated approval is not usable", async () => {
    await seedActor("bob", { approve: true });
    await withTile("bob", "expression", "serious", { status: "approved", by: "Grok Bot", at: "t", authority: "delegated", delegation: "owner thread t116u", pins: {} });
    await withTile("bob", "performance", "talking", { status: "approved", by: "Studio auto-check", at: "t", pins: {} });
    const items = await actorReviewItems(await readActor("bob"));
    expect(items.find((i) => i.key === "bob:expression:serious")).toMatchObject({ authority: "delegated" });
    expect(items.find((i) => i.key === "bob:performance:talking")).toMatchObject({ authority: "automated", status: "pending_review" });
    expect(items.find((i) => i.key === "bob:performance:talking")!.reason).toMatch(/not approval/);
    expect((await approvedPackTiles(await readActor("bob"))).map((t) => t.id)).not.toContain("talking");
  });

  it("a delegated decision must name its delegation; an automated reviewer cannot decide; a decided owner record is final", async () => {
    await seedActor("cy", { approve: true });
    await withTile("cy", "expression", "laughter");
    await expect(reviewPackTile("cy", "expression", "laughter", { decision: "approve", by: "Agent", authority: "delegated" })).rejects.toThrow(/name the delegation/);
    await expect(reviewPackTile("cy", "expression", "laughter", { decision: "approve", by: "Studio auto-check" })).rejects.toThrow(/never approve/);
    await reviewPackTile("cy", "expression", "laughter", { decision: "reject", by: "Owner", notes: "teeth wrong" });
    await expect(reviewPackTile("cy", "expression", "laughter", { decision: "approve", by: "Owner" })).rejects.toThrow(/already decided/);
  });

  it("a replaced file after approval comes back to the queue as changed", async () => {
    await seedActor("di", { approve: true });
    const file = await withTile("di", "expression", "concerned");
    await reviewPackTile("di", "expression", "concerned", { decision: "approve", by: "Owner" });
    await writeFile(path.join(actorDir("di"), file), png(720, 1280, "swapped"));
    expect((await reviewQueue()).find((i) => i.key === "di:expression:concerned")).toMatchObject({ status: "invalidated" });
  });

  it("a still made from an earlier master cannot be approved and is not offered for review", async () => {
    await seedActor("fa", { approve: true });
    await withTile("fa", "expression", "surprised");
    const a = await readActor("fa");
    await writeFile(path.join(actorDir("fa"), a.references.masterPortrait!), png(720, 1280, "new master"));
    expect((await actorReviewItems(await readActor("fa"))).map((i) => i.key)).not.toContain("fa:expression:surprised");
    await expect(reviewPackTile("fa", "expression", "surprised", { decision: "approve", by: "Owner" })).rejects.toThrow(/earlier master/);
  });

  it("refuses a voice that is not linked to the actor", async () => {
    await seedActor("ed", { approve: true });
    await expect(decideReviewItem("ed", { kind: "voice", voiceId: "someone-else" }, { decision: "approve", by: "Owner" })).rejects.toThrow(/not linked/);
  });
});
