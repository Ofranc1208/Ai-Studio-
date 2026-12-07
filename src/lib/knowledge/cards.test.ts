import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { KNOWLEDGE_TASKS, LAYERS, loadCards, parseCard, selectCards, type Card } from "./cards";

const card = (o: Partial<Card> & { id: string }): Card => ({ title: o.id, layers: ["terra"], tasks: ["shots"], priority: 20, sources: ["x"], license: "project-owned text", body: "x".repeat(100), sha256: `h-${o.id}`, ...o });

describe("knowledge cards (focused, deterministic, recorded)", () => {
  it("every card parses, names a source file that exists and a license, and stays short", () => {
    const cards = loadCards();
    expect(cards.length).toBeGreaterThanOrEqual(12);
    for (const c of cards) {
      for (const s of c.sources) expect(existsSync(path.join(process.cwd(), s)), `${c.id}: ${s}`).toBe(true);
      expect(c.license).toMatch(/project-owned/);
    }
  });

  it("each layer and task the workflow uses has at least one card beyond the hard rules", () => {
    const used: Array<[(typeof LAYERS)[number], (typeof KNOWLEDGE_TASKS)[number]]> = [["sol", "concept"], ["sol", "story"], ["terra", "scenes"], ["terra", "shots"], ["terra", "edit"], ["terra", "voice"], ["luna", "qc"]];
    for (const [layer, task] of used) expect(selectCards(layer, task).cards.filter((c) => c.priority >= 10).length, `${layer}/${task}`).toBeGreaterThan(0);
  });

  it("layers get their own knowledge: QC gets the rubric and claims, not hook craft; the shot writer gets camera, not the rubric", () => {
    const qc = selectCards("luna", "qc").manifest.map((m) => m.id);
    expect(qc).toEqual(expect.arrayContaining(["hard-rules", "claims", "qc-rubric", "visual-qc"]));
    expect(qc).not.toContain("hooks");
    const shots = selectCards("terra", "shots").manifest.map((m) => m.id);
    expect(shots).toEqual(expect.arrayContaining(["hard-rules", "camera-light", "continuity", "prompt-image", "prompt-motion"]));
    expect(shots).not.toContain("qc-rubric");
  });

  it("selection is deterministic: same inputs, same cards, order and text; mandatory first", () => {
    const a = selectCards("terra", "shots");
    const b = selectCards("terra", "shots");
    expect(a).toEqual(b);
    expect(a.cards[0]!.id).toBe("hard-rules");
    expect(a.text.startsWith("## Hard rules\n")).toBe(true);
  });

  it("the budget drops optional cards (reported), never mandatory ones; a budget too small for the mandatory cards is refused", () => {
    const cards = [card({ id: "must", priority: 0, tasks: ["*"] }), card({ id: "b", priority: 20 }), card({ id: "a", priority: 20 }), card({ id: "c", priority: 30 })];
    const s = selectCards("terra", "shots", { cards, budget: 260 });
    expect(s.manifest.map((m) => m.id)).toEqual(["must", "a"]);
    expect(s.skipped).toEqual([{ id: "b", why: "over the 260-character budget" }, { id: "c", why: "over the 260-character budget" }]);
    expect(() => selectCards("terra", "shots", { cards, budget: 50 })).toThrow(/too small for the mandatory/);
  });

  it("a card without a source or license, or one that is too long, is refused", () => {
    expect(() => parseCard("---\nid: x\ntitle: X\nlayers: sol\ntasks: story\npriority: 10\nlicense: project-owned text\n---\nbody", "x.md")).toThrow(/x.md: sources/);
    expect(() => parseCard(`---\nid: x\ntitle: X\nlayers: sol\ntasks: story\npriority: 10\nsource: a.md\nlicense: project-owned text\n---\n${"y".repeat(2000)}`, "x.md")).toThrow(/body/);
  });
});
