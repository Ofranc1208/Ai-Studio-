import { describe, expect, it } from "vitest";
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

  it("each task names its layer, version, budget and retries; one owner per contract field", () => {
    const owned = TASK_IDS.flatMap((id) => TASKS[id].owns);
    expect(new Set(owned).size).toBe(owned.length);
    expect(TASK_IDS.map((id) => TASKS[id].layer)).toEqual(["sol", "sol", "terra", "terra", "luna"]);
    for (const id of TASK_IDS) expect(TASKS[id]).toMatchObject({ version: expect.any(String), maxOutputTokens: expect.any(Number), retries: 1 });
  });

  it("the story carries the visible plot as beats; every line is heard in exactly one beat", () => {
    const ctx = { cast: [], props: [], locations: [], brief: { facts: [] } } as unknown as PlanContext;
    const line = (id: string) => ({ id, speaker: null, narration: "x", voiceDirection: "", claimIds: [] });
    const ok = { claims: [], lines: [line("L1"), line("L2")], beats: [{ id: "B1", action: "She tugs the handle.", lineIds: ["L1"] }, { id: "B2", action: "The lights blink one space over.", lineIds: [] }, { id: "B3", action: "She laughs.", lineIds: ["L2"] }] };
    expect(TASKS.story.validate(ok, ctx, {})).toEqual([]);
    expect(TASKS.story.validate({ ...ok, beats: [] }, ctx, {})).toEqual(["There are no beats.", "Line L1 must be in exactly one beat.", "Line L2 must be in exactly one beat."]);
    expect(TASKS.story.validate({ ...ok, beats: [{ id: "B1", action: "x", lineIds: ["L1", "L9"] }, { id: "B2", action: "y", lineIds: ["L1", "L2"] }] }, ctx, {})).toEqual(["Beat B1 names unknown line L9.", "Line L1 must be in exactly one beat."]);
  });
});
