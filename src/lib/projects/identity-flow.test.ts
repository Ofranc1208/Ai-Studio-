import { describe, expect, it, vi } from "vitest";
import { png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { plan } from "@/lib/testing/project-fixture";
import { generateShot } from "./generate";
import { glassesExpectation, identityAsk, parseIdentity, type IdentityJudge } from "./identity-check";
import { createProject, readProject } from "./store";

// No GPU and no ComfyUI: the render returns a fixed image; preflight is a no-op.
let runs = 0;
vi.mock("@/lib/comfy/client", () => ({}));
vi.mock("@/lib/comfy/jobs", async (orig) => ({
  ...(await orig<typeof import("@/lib/comfy/jobs")>()),
  uploadUnique: async (_b: Buffer, name: string) => ({ ref: `studio/projects/${name}` }),
  runWorkflow: async (_w: unknown, o: { filenamePrefix: string }) => {
    runs++;
    return { promptId: `p${runs}`, output: { filename: `${o.filenamePrefix.split("/").pop()}_00001_.png`, subfolder: o.filenamePrefix.split("/").slice(0, -1).join("/"), type: "output" }, bytes: png(64, 112, `still-${runs}`), elapsedMs: 1 };
  },
}));
vi.mock("@/lib/recipes/preflight", async (orig) => ({ ...(await orig<typeof import("@/lib/recipes/preflight")>()), assertModelFiles: async () => {}, assertQueueIdle: async () => {} }));

const shot = { id: "s1", order: 1, durationS: 3, technique: "broll-i2v" as const, refs: { characterId: "a1" }, imagePrompt: "She is asleep in bed at dawn", motionPrompt: "she breathes", continuity: { mustNotAppear: ["glasses"] }, recipe: { id: "qwen-image-edit-2511-reference", inputs: { image: { $file: "refs/a1.png" } } } };

describe("D4: the identity check reports; it never rejects, approves or remakes", () => {
  useTempLibrary();

  it("a failed verdict is saved on the candidate; the image stays pending and is not remade", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({ shots: [shot] }));
    runs = 0;
    const seen: Parameters<IdentityJudge>[2][] = [];
    const judge: IdentityJudge = async (_p, _s, expect) => { seen.push(expect); return { ok: false, why: "hair changed" }; };
    const { generateLockedKeyframe } = await import("./generate");
    const { enginePrompts, loadProductionContext } = await import("./context");
    const p = await readProject("demo");
    const r = await generateLockedKeyframe(p, p.shots[0]!, { step: "keyframe" }, enginePrompts(await loadProductionContext(p), p.shots[0]!), { identityJudge: judge });
    expect(runs).toBe(1);
    expect(r).toMatchObject({ identity: { ok: false, why: "hair changed" } });
    // judged against this shot: the shot says no glasses
    expect(seen[0]!.glasses).toBe("off");
    const s = (await readProject("demo")).shots[0]!;
    expect(s.candidates).toHaveLength(1);
    expect(s.candidates[0]!.identity).toMatchObject({ ok: false, error: false, why: "hair changed", actorId: "a1" });
    expect(s.imageApproval.status).toBe("pending_review");
  });

  it("a judge that fails to run is recorded as not checked, never as a pass", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({ shots: [shot] }));
    const { generateLockedKeyframe } = await import("./generate");
    const p = await readProject("demo");
    await generateLockedKeyframe(p, p.shots[0]!, { step: "keyframe" }, { image: "x", motion: "y" }, { identityJudge: async () => { throw new Error("OpenAI 500"); } });
    expect((await readProject("demo")).shots[0]!.candidates.at(-1)!.identity).toMatchObject({ ok: false, error: true, why: "not checked: OpenAI 500" });
  });

  it("dry runs never call the judge", async () => {
    await seedActor("a1", { approve: true });
    await createProject(plan({ shots: [shot] }));
    await expect(generateShot("demo", "s1", { step: "keyframe", dryRun: true })).resolves.toMatchObject({ dryRun: true });
  });
});

describe("identity verdict against the shot's own locks", () => {
  it("glasses are judged only when the shot names them", () => {
    expect(glassesExpectation({ mustKeep: [], mustNotAppear: ["glasses"], wardrobe: "" })).toBe("off");
    expect(glassesExpectation({ mustKeep: [], mustNotAppear: [], wardrobe: "denim shirt, black glasses" })).toBe("on");
    expect(glassesExpectation({ mustKeep: ["no glasses (she is asleep)"], mustNotAppear: [], wardrobe: "" })).toBe("off");
    expect(glassesExpectation({ mustKeep: [], mustNotAppear: [], wardrobe: "denim shirt" })).toBe("either");
    expect(identityAsk({ identity: "pixie cut", glasses: "either" })).not.toMatch(/asks for the person/);
    expect(identityAsk({ identity: "pixie cut", glasses: "off" })).toContain("WITHOUT glasses");
  });

  it("passes the same person; flags drift, a missing or repeated cast member, and glasses against the shot", () => {
    expect(parseIdentity('{"samePerson": true, "hairMatches": true, "wearsGlasses": false, "castAppearances": 1}').ok).toBe(true);
    // s02: asleep without glasses is correct; the old rule failed it for "glasses absent"
    expect(parseIdentity('{"samePerson": true, "hairMatches": true, "wearsGlasses": false, "castAppearances": 1}', "off").ok).toBe(true);
    expect(parseIdentity('{"samePerson": true, "hairMatches": true, "wearsGlasses": true, "castAppearances": 1}', "off").why).toMatch(/glasses worn/);
    const bad = parseIdentity('{"samePerson": false, "hairMatches": false, "castAppearances": 1, "note": "long wavy hair"}');
    expect(bad.why).toMatch(/a different person, hair changed: long wavy hair/);
    expect(parseIdentity('{"samePerson": true, "hairMatches": true, "castAppearances": 2}').why).toMatch(/appears 2 times/);
    expect(parseIdentity('{"samePerson": false, "castAppearances": 0}').why).toBe("the cast member is not in the still");
    // other people are not this check's business (the still check judges them against the description)
    expect(parseIdentity("no json")).toMatchObject({ ok: false, error: true });
  });
});
