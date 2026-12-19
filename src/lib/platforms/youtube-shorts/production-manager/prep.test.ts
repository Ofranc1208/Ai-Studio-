import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/lib/quality/approval";
import { sha256 } from "@/lib/media/hash";
import { plan } from "@/lib/testing/project-fixture";
import { png, useTempLibrary } from "@/lib/testing/library-fixture";
import { reviewProp } from "@/lib/library/asset-review";
import { propsRoot } from "@/lib/library/prop-refs";
import { createProject, projectFile, readProject, writeProject } from "@/lib/projects/store";
import { acceptResource } from "./resources";
import { createReference } from "./create-reference";
import { JOB_LIMITS, SHORTS_BRIEF_MODEL } from "@/lib/director/llm";
import { assertUnderCeiling, textReserveUsd } from "@/lib/cost/reserve";
import { estimateTokens } from "@/lib/cost/pricing";
import { applyPrepToShots, occurrencesFrom, overrideRole, preparationRequest, prepareProduction, readPrep, type Candidate, type Occurrence } from "./prep";
import { PREP_INSTRUCTIONS } from "./prep-instructions";
import { reviewPicture, generatePicture } from "./stills";
import type { PictureInput } from "./requirements";

function picture(over: Partial<PictureInput> = {}): PictureInput {
  return {
    beatId: "b1", shotIds: ["s01"], intent: "The chemist works.", framing: "Close, eye level.", stillOrMotion: "still", continuity: "",
    person: "", place: "", wardrobe: "", object: "", personNeed: "none", placeNeed: "none", wardrobeNeed: "none", objectNeed: "none", ...over,
  };
}

const first = "A fictional adult chemist in a laboratory";
const second = "The chemist leans over the bench";
const third = "That chemist lifts the jar";

function sameLink(libraryId: string | null, traits = ["laboratory"]) {
  return JSON.stringify({
    links: [{ roleId: "person-1", kind: "person", occurrenceIndexes: [0, 1, 2], confidence: "same" }],
    selections: [{ roleId: "person-1", libraryId, traits, reason: "One chemist." }],
    missing: [],
    unresolved: [],
  });
}

describe("production preparation", () => {
  useTempLibrary();
  it("stores the permanent instruction and links three wordings only when the model says they are the same", async () => {
    expect(PREP_INSTRUCTIONS).toMatch(/Word similarity never overrides a failed trait/);
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion" },
      { id: "s03", order: 3, durationS: 2, technique: "still-motion" },
    ] }));
    const pictures = [
      picture({ person: first, personNeed: "create" }),
      picture({ beatId: "b2", shotIds: ["s02"], person: second, personNeed: "reuse" }),
      picture({ beatId: "b3", shotIds: ["s03"], person: third, personNeed: "adapt" }),
    ];
    expect(occurrencesFrom(pictures).filter((item) => item.kind === "person")).toHaveLength(3);
    let calls = 0;
    const candidates = async (occurrence: Occurrence): Promise<Candidate[]> => occurrence.kind === "person" ? [{ id: "ada", line: "laboratory chemist" }] : [];
    const prepared = await prepareProduction("demo", {
      revision: "rev-a",
      pictures,
      candidates,
      chat: async () => { calls += 1; return sameLink("ada"); },
    });
    expect(calls).toBe(1);
    expect(prepared.modelId).toBe("gpt-6.3-astra");
    expect(prepared.roles.filter((role) => role.kind === "person")).toHaveLength(1);
    expect(prepared.roles[0]?.selection?.libraryId).toBe("ada");
    expect((await readProject("demo")).shots.map((shot) => shot.refs.characterId)).toEqual(["ada", "ada", "ada"]);
    await prepareProduction("demo", { revision: "rev-a", pictures, candidates, chat: async () => { calls += 1; return sameLink("ada"); } });
    expect(calls).toBe(1);
  });

  it("discards an unknown id, abstains when two candidates fit, and keeps an owner override", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }, { id: "s02", order: 2, durationS: 2, technique: "still-motion" }, { id: "s03", order: 3, durationS: 2, technique: "still-motion" }] }));
    const pictures = [
      picture({ person: first, personNeed: "create" }),
      picture({ beatId: "b2", shotIds: ["s02"], person: second, personNeed: "reuse" }),
      picture({ beatId: "b3", shotIds: ["s03"], person: third, personNeed: "adapt" }),
    ];
    const bad = await prepareProduction("demo", {
      revision: "rev-a",
      pictures,
      candidates: async () => [{ id: "ada", line: "laboratory chemist" }],
      chat: async () => sameLink("nobody"),
    });
    expect(bad.modelId).toBeNull();
    expect(bad.roles.every((role) => role.selection === null)).toBe(true);
    const ambiguous = await prepareProduction("demo", {
      revision: "rev-a",
      pictures,
      candidates: async () => [{ id: "ada", line: "laboratory chemist" }, { id: "bea", line: "laboratory assistant" }],
      chat: async () => sameLink("ada"),
    });
    expect(ambiguous.roles.find((role) => role.kind === "person")?.standing).toBe("ambiguous");
    const chosen = await prepareProduction("demo", {
      revision: "rev-a",
      pictures,
      candidates: async () => [{ id: "ada", line: "laboratory chemist" }],
      chat: async () => sameLink("ada"),
    });
    await overrideRole("demo", chosen.roles[0]!.id, "bea");
    const kept = await prepareProduction("demo", {
      revision: "rev-a",
      pictures,
      candidates: async () => [{ id: "ada", line: "laboratory chemist" }, { id: "cio", line: "other" }],
      chat: async () => sameLink("ada", []),
    });
    expect(kept.roles.find((role) => role.ownerOverride)?.selection).toMatchObject({ libraryId: "bea", by: "owner" });
  });

  it("keeps an approved picture's still when preparation chooses again", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }, { id: "s02", order: 2, durationS: 2, technique: "still-motion" }] }));
    const pictures = [
      picture({ shotIds: ["s01"], person: first, personNeed: "create" }),
      picture({ beatId: "b2", shotIds: ["s02"], person: second, personNeed: "reuse" }),
    ];
    await prepareProduction("demo", {
      revision: "rev-a",
      pictures,
      candidates: async () => [{ id: "ada", line: "laboratory chemist" }],
      chat: async () => JSON.stringify({
        links: [{ roleId: "person-1", kind: "person", occurrenceIndexes: [0, 1], confidence: "same" }],
        selections: [{ roleId: "person-1", libraryId: "ada", traits: ["laboratory"], reason: "One chemist." }],
        missing: [],
        unresolved: [],
      }),
    });
    const approved = await readProject("demo");
    await writeProject({
      ...approved,
      shots: approved.shots.map((shot) => shot.id === "s01" ? {
        ...shot,
        startImage: { kind: "file" as const, id: null, file: "stills/kept.png", sha256: "abc", version: 1, note: "visual:rev-a" },
        imageApproval: decide({ decision: "approve", by: "Owner", pins: { "shot.image": "abc" }, at: "2026-12-18T00:00:00.000Z" }),
      } : shot),
    });
    await prepareProduction("demo", {
      revision: "rev-a",
      pictures,
      candidates: async () => [{ id: "bea", line: "laboratory chemist bea" }],
      chat: async () => JSON.stringify({
        links: [{ roleId: "person-1", kind: "person", occurrenceIndexes: [0, 1], confidence: "same" }],
        selections: [{ roleId: "person-1", libraryId: "bea", traits: ["laboratory"], reason: "A different chemist." }],
        missing: [],
        unresolved: [],
      }),
    });
    const saved = await readProject("demo");
    expect(saved.shots[0]?.startImage?.file).toBe("stills/kept.png");
    expect(saved.shots[0]?.refs.characterId).toBe("ada");
    expect((await readPrep("demo"))?.pictures.some((picture) => picture.stale)).toBe(true);
  });

  it("creates a pending reference without turning that action into picture generation", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }] }));
    await prepareProduction("demo", { revision: "rev-a", pictures: [picture({ object: "A plain glass jar", objectNeed: "create" })], chat: null });
    const role = (await readPrep("demo"))?.roles.find((item) => item.kind === "object");
    const made = await createReference("demo", role!.id, async () => ({ id: "glass-jar", prompt: "A plain glass jar", workflowId: "z-image-turbo-portrait", file: "ref_v1.png" }));
    expect(made.status).toBe("pending_review");
    expect((await readPrep("demo"))?.roles.find((item) => item.id === role!.id)?.standing).toBe("pending-review");
    expect((await readProject("demo")).shots[0]?.startImage).toBeNull();
  });

  it("stores two people as two roles and writes no picture", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }] }));
    const pictures = [picture({ person: "The research chemist and the visiting colleague", personNeed: "create" })];
    const prepared = await prepareProduction("demo", { revision: "rev-a", pictures, chat: null });
    expect(prepared.roles.filter((role) => role.kind === "person")).toHaveLength(2);
    const { generatePicture } = await import("./stills");
    await expect(generatePicture("demo", { shotIds: ["s01"], revision: "rev-a", pictures })).rejects.toThrow(/keeps one person/);
    expect((await readProject("demo")).shots[0]?.startImage).toBeNull();
  });

  it("prepares, links, creates and approves a reference, then shares one mocked picture for review", async () => {
    await createProject(plan({ shots: [
      { id: "s01", order: 1, durationS: 2, technique: "still-motion" },
      { id: "s02", order: 2, durationS: 2, technique: "still-motion" },
    ] }));
    const pictures = [picture({ shotIds: ["s01", "s02"], object: "A plain glass jar", objectNeed: "create" })];
    const prepared = await prepareProduction("demo", { revision: "rev-a", pictures, chat: null });
    const role = prepared.roles.find((item) => item.kind === "object");
    expect(role?.standing).toBe("abstain");
    const propDir = path.join(propsRoot(), "glass-jar");
    await mkdir(propDir, { recursive: true });
    await createReference("demo", role!.id, async () => {
      await writeFile(path.join(propDir, "ref_v1.png"), png());
      await writeFile(path.join(propDir, "prop.json"), JSON.stringify({ name: "Glass jar", file: "ref_v1.png", approval: { status: "pending_review", by: null, at: null, notes: "" } }));
      return { id: "glass-jar", prompt: "A plain glass jar", workflowId: "z-image-turbo-portrait", file: "ref_v1.png" };
    });
    expect((await readPrep("demo"))?.roles.find((item) => item.id === role!.id)?.standing).toBe("pending-review");
    expect((await reviewProp("glass-jar", { decision: "approved", by: "Owner" })).status).toBe("approved");
    await acceptResource("demo", { kind: "prop", id: "glass-jar", shotIds: ["s01", "s02"], visualRevision: "rev-a" });
    await overrideRole("demo", role!.id, "glass-jar");
    await applyPrepToShots("demo", "rev-a");
    const bytes = png(720, 1280, "shared");
    const hash = sha256(bytes);
    await generatePicture("demo", {
      shotIds: ["s01", "s02"],
      revision: "rev-a",
      pictures,
      createMissing: true,
      produce: async () => {
        await mkdir(path.dirname(projectFile("demo", "stills/shared.png")), { recursive: true });
        await writeFile(projectFile("demo", "stills/shared.png"), bytes);
        return { file: "stills/shared.png", sha256: hash };
      },
    });
    const shared = await readProject("demo");
    expect(shared.shots.map((shot) => shot.startImage?.file)).toEqual(["stills/shared.png", "stills/shared.png"]);
    expect(shared.shots.every((shot) => shot.imageApproval.status === "pending_review")).toBe(true);
    const reviewed = await reviewPicture("demo", ["s01", "s02"], pictures, { decision: "approve", by: "Owner" });
    expect(reviewed.shots.every((shot) => shot.imageApproval.status === "approved")).toBe(true);
    expect(reviewed.shots.every((shot) => shot.startImage?.file === "stills/shared.png")).toBe(true);
  });

  it("keeps the preparation file and the shot locks when a later reply is invalid", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }, { id: "s02", order: 2, durationS: 2, technique: "still-motion" }, { id: "s03", order: 3, durationS: 2, technique: "still-motion" }] }));
    const pictures = [
      picture({ person: first, personNeed: "create" }),
      picture({ beatId: "b2", shotIds: ["s02"], person: second, personNeed: "reuse" }),
      picture({ beatId: "b3", shotIds: ["s03"], person: third, personNeed: "adapt" }),
    ];
    const candidates = async () => [{ id: "ada", line: "laboratory chemist" }];
    await prepareProduction("demo", { revision: "rev-a", pictures, candidates, chat: async () => sameLink("ada") });
    const before = await readPrep("demo");
    const locks = (await readProject("demo")).shots.map((shot) => shot.refs.characterId);
    await expect(prepareProduction("demo", {
      revision: "rev-b",
      pictures,
      candidates: async () => [{ id: "ada", line: "laboratory chemist" }, { id: "bea", line: "other" }],
      chat: async () => "not json",
    })).rejects.toThrow(/last preparation was kept/);
    expect(await readPrep("demo")).toEqual(before);
    expect((await readProject("demo")).shots.map((shot) => shot.refs.characterId)).toEqual(locks);
  });

  it("records a waiting reference as pending review and keeps that standing", async () => {
    await createProject(plan({ shots: [{ id: "s01", order: 1, durationS: 2, technique: "still-motion" }] }));
    const pictures = [picture({ object: "A plain glass jar", objectNeed: "create" })];
    const waiting = async (): Promise<Candidate[]> => [{ id: "glass-jar", line: "A plain glass jar", standing: "pending" }];
    const firstPass = await prepareProduction("demo", {
      revision: "rev-a",
      pictures,
      candidates: waiting,
      chat: async () => JSON.stringify({ links: [{ roleId: "jar", kind: "object", occurrenceIndexes: [0], confidence: "unsure" }], selections: [], missing: [{ roleId: "jar", kind: "object", why: "No file.", prompt: "Make a jar." }], unresolved: [] }),
    });
    expect(firstPass.roles.find((role) => role.kind === "object")).toMatchObject({ standing: "pending-review", selection: null });
    const second = await prepareProduction("demo", { revision: "rev-a", pictures, candidates: waiting, chat: null });
    expect(second.roles.find((role) => role.kind === "object")?.standing).toBe("pending-review");
  });

  it("prices the serialized preparation context and fits an eleven-picture reply under the ceiling", async () => {
    const shots = Array.from({ length: 11 }, (_, index) => ({ id: `s${index + 1}`, order: index + 1, durationS: 2, technique: "still-motion" as const }));
    await createProject(plan({ shots }));
    const pictures = shots.map((shot, index) => picture({
      beatId: `b${index + 1}`,
      shotIds: [shot.id],
      person: `A fictional adult chemist number ${index + 1} in a laboratory`,
      place: "A laboratory bench",
      object: `A glass jar labeled “Label ${index + 1}”`,
      personNeed: "create",
      placeNeed: "create",
      objectNeed: "create",
    }));
    const request = await preparationRequest("demo", "rev-a", pictures, async () => [{ id: "ada", line: "laboratory chemist", standing: "approved" }]);
    expect(request.user).toContain("\"occurrences\"");
    expect(request.user).toContain("laboratory chemist");
    const reserve = textReserveUsd("openai", SHORTS_BRIEF_MODEL, PREP_INSTRUCTIONS, request.user, JOB_LIMITS.shortsProduction.maxOutputTokens);
    assertUnderCeiling(reserve, 0.5, "preparation");
    const reply = JSON.stringify({
      links: request.occurrences.map((occurrence, index) => ({ roleId: `role-${index}`, kind: occurrence.kind, occurrenceIndexes: [index], confidence: "unsure" })),
      selections: [],
      missing: request.occurrences.filter((occurrence) => occurrence.kind !== "lettering").map((occurrence) => ({ roleId: occurrence.kind, kind: occurrence.kind, why: "No eligible candidate meets the required traits.", prompt: occurrence.text })),
      unresolved: ["Which jar is the opening jar?"],
    });
    expect(estimateTokens(reply) + 2_000).toBeLessThanOrEqual(JOB_LIMITS.shortsProduction.maxOutputTokens);
  });
});
