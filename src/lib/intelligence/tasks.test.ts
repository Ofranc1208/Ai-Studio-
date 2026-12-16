import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { LAYER_MODEL } from "./models";
import { dependentsOf, outputJsonSchema, TASK_IDS, TASKS, taskOrder, type PlanContext } from "./tasks";

type Node = { type?: string; properties?: Record<string, Node>; required?: string[]; additionalProperties?: unknown; items?: Node; anyOf?: Node[] };
function objects(n: Node, out: Node[] = []): Node[] {
  if (n.type === "object") out.push(n);
  for (const c of [...Object.values(n.properties ?? {}), ...(n.items ? [n.items] : []), ...(n.anyOf ?? [])]) objects(c, out);
  return out;
}

describe("intelligence task definitions", () => {
  it("every output schema is strict: closed objects, every key required, no $schema or safe-integer noise", () => {
    for (const id of TASK_IDS) {
      const schema = outputJsonSchema(id);
      expect(schema.$schema).toBeUndefined();
      expect(JSON.stringify(schema)).not.toMatch(/9007199254740991/);
      for (const o of objects(schema as Node)) {
        expect(o.additionalProperties, id).toBe(false);
        expect([...(o.required ?? [])].sort(), id).toEqual(Object.keys(o.properties ?? {}).sort());
      }
    }
  });

  it("order puts every task after its dependencies; dependents are transitive and exclude unrelated tasks", () => {
    const order = taskOrder();
    for (const id of order) for (const d of TASKS[id].deps) expect(order.indexOf(d)).toBeLessThan(order.indexOf(id));
    expect(dependentsOf("concept")).toEqual(["story", "scenes", "shots", "review"]);
    expect(dependentsOf("scenes")).toEqual(["shots", "review"]);
    expect(dependentsOf("review")).toEqual([]);
  });

  it("keeps instructions, effort, output cap, and model tied to the task version", () => {
    const fingerprint = TASK_IDS.map((id) => {
      const task = TASKS[id];
      return {
        id,
        version: task.version,
        model: LAYER_MODEL[task.layer],
        effort: task.effort,
        maxOutputTokens: task.maxOutputTokens,
        instructionsSha256: createHash("sha256").update(task.instructions).digest("hex"),
      };
    });
    expect(fingerprint).toEqual([
      { id: "concept", version: "4", model: "gpt-6.2-sol", effort: "medium", maxOutputTokens: 6000, instructionsSha256: "eaca1d2e12b58b566fc6a9d2b7b15d42b781dc153964f76fd68062ee4ac2010f" },
      { id: "story", version: "7", model: "gpt-6.2-sol", effort: "medium", maxOutputTokens: 10000, instructionsSha256: "b9966762877c3c25dee788c788718964311845dd67628db9f6f18b98651911ab" },
      { id: "scenes", version: "4", model: "gpt-6.1-terra", effort: "medium", maxOutputTokens: 8000, instructionsSha256: "21242e9c3c6787a901ea0928134de5e48cb6024d117ac5ad6b1e2671119d717c" },
      { id: "shots", version: "6", model: "gpt-6.1-terra", effort: "medium", maxOutputTokens: 16000, instructionsSha256: "2bc8f952f35f24255a2c1aaf5cee348ed7c172a7c0852f3aa8aed876a8a57cb0" },
      { id: "review", version: "4", model: "gpt-6-luna", effort: "low", maxOutputTokens: 6000, instructionsSha256: "48ce6ab35dc542fb969515dca4940fa9f755da7352ef6685da146f50040bd9f6" },
    ]);
  });

  it("each task names its layer, version, budget and retries; one owner per contract field", () => {
    const owned = TASK_IDS.flatMap((id) => TASKS[id].owns);
    expect(new Set(owned).size).toBe(owned.length);
    expect(TASK_IDS.map((id) => TASKS[id].layer)).toEqual(["sol", "sol", "terra", "terra", "luna"]);
    for (const id of TASK_IDS) expect(TASKS[id]).toMatchObject({ version: expect.any(String), maxOutputTokens: expect.any(Number), retries: 1 });
  });

  it("the story carries the visible plot as beats; every line is heard in exactly one beat", () => {
    const ctx = { cast: [], props: [], locations: [], brief: { facts: [] } } as unknown as PlanContext;
    const line = (id: string) => ({ id, speaker: null, narration: "x", voiceDirection: "", claimIds: [] });
    const beat = (id: string, action: string, lineIds: string[]) => ({ id, purpose: action, change: action, question: "", reveal: "", withhold: "", action, lineIds });
    const ok = { claims: [], lines: [line("L1"), line("L2")], beats: [beat("B1", "She tugs the handle.", ["L1"]), beat("B2", "The lights blink one space over.", []), beat("B3", "She laughs.", ["L2"])] };
    expect(TASKS.story.validate(ok, ctx, {})).toEqual([]);
    expect(TASKS.story.validate({ ...ok, beats: [] }, ctx, {})).toEqual(["There are no beats.", "Line L1 must be in exactly one beat.", "Line L2 must be in exactly one beat."]);
    expect(TASKS.story.validate({ ...ok, beats: [beat("B1", "x", ["L1", "L9"]), beat("B2", "y", ["L1", "L2"])] }, ctx, {})).toEqual(["Beat B1 names unknown line L9.", "Line L1 must be in exactly one beat."]);
    const locked = { ...ctx, lockedLines: [{ id: "L1", speaker: null, narration: "Keep this sentence exactly.", voiceDirection: "" }, { id: "L2", speaker: null, narration: "And this one.", voiceDirection: "" }] };
    expect(TASKS.story.validate({ ...ok, lines: locked.lockedLines.map((l) => ({ ...l, claimIds: [] })) }, locked, {})).toEqual([]);
    expect(TASKS.story.validate(ok, locked, {}).join(" ")).toMatch(/approved screenplay/);
  });
  it("scenes and shots refuse text the project would refuse on Apply, so the task retries instead of the import failing", () => {
    const ctx = { cast: [{ id: "cast-a", name: "A", identity: "", role: "" }], props: [], locations: [], brief: { facts: [] }, format: { durationS: 3, maxCutS: 3, width: 1080, height: 1920 } } as unknown as PlanContext;
    const scene = { id: "lot", title: "Lot", purpose: "", locationId: null, setting: "A parking lot.", timeOfDay: "day", lighting: "", environment: "", cast: [{ actorId: "cast-a", wardrobe: "", position: "" }], props: [], blocking: "x".repeat(600), lineIds: [] };
    expect(TASKS.scenes.validate({ scenes: [scene] }, ctx, {})).toEqual([]);
    expect(TASKS.scenes.validate({ scenes: [{ ...scene, blocking: "x".repeat(601) }] }, ctx, {})).toEqual([expect.stringMatching(/^Scene lot: blocking: .*600/)]);
    const state = { action: "", positions: "", expression: "", props: [] };
    const shot = { id: "s01-a", sceneId: "lot", role: "shot" as const, link: "new-scene" as const, beat: "", technique: "still-motion" as const, durationS: 3, clipS: null, lineIds: [], claimIds: [], character: null, props: [], camera: { size: "", angle: "", move: "" }, imagePrompt: "A lot.", motionPrompt: "", onScreenText: "", start: state, end: state, performance: "", mustKeep: [], mustNotAppear: [] };
    const up = { scenes: { scenes: [scene] } };
    expect(TASKS.shots.validate({ shots: [shot] }, ctx, up)).toEqual([]);
    expect(TASKS.shots.validate({ shots: [{ ...shot, end: { ...state, expression: "y".repeat(201) }, performance: "z".repeat(401) }] }, ctx, up)).toEqual([expect.stringMatching(/^Shot s01-a end: expression: .*200/), "Shot s01-a: performance must be at most 400 characters."]);
    expect(TASKS.shots.validate({ shots: [{ ...shot, durationS: 6 }] }, ctx, up).join(" ")).toMatch(/longest cut is 3s/);
    expect(TASKS.shots.validate({ shots: [{ ...shot, technique: "talking", durationS: 6, character: "cast-a", lineIds: ["L1"], motionPrompt: "a nod" }] }, { ...ctx, format: { ...ctx.format, durationS: 6, maxCutS: 3 } }, { ...up, story: { claims: [], lines: [{ id: "L1", speaker: "cast-a", narration: "Hello.", voiceDirection: "", claimIds: [] }], beats: [] } })).toEqual([]);
    expect(TASKS.shots.validate({ shots: [{ ...shot, durationS: 6 }] }, { ...ctx, format: { ...ctx.format, durationS: 6, maxCutS: 6 } }, up)).toEqual([]);
    // a scene master is a reference left out of the edit: it carries no lines, and the other shots fill the format
    const master = { ...shot, id: "s00-lot", role: "scene-master" as const };
    const story = { claims: [], lines: [{ id: "L1", speaker: null, narration: "x", voiceDirection: "", claimIds: [] }], beats: [] };
    expect(TASKS.shots.validate({ shots: [master, { ...shot, lineIds: ["L1"] }] }, ctx, { ...up, story })).toEqual([]);
    expect(TASKS.shots.validate({ shots: [{ ...master, lineIds: ["L1"] }, { ...shot, durationS: 2 }] }, ctx, { ...up, story })).toEqual([
      "Shot s00-lot is a scene master, which the edit leaves out: move its lines to a shot in the edit.",
    ]);
    // a short edit is allowed; a scene master's duration is not footage and is not a cut
    expect(TASKS.shots.validate({ shots: [{ ...master, durationS: 8 }, { ...shot, durationS: 2 }] }, ctx, { ...up, story })).toEqual([]);
    expect(TASKS.shots.validate({ shots: [{ ...shot, durationS: 4 }] }, ctx, up).join(" ")).toMatch(/longer than the format 3s/);
  });
});
