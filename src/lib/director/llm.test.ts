import { describe, expect, it } from "vitest";
import { extractBlocks, generateDirector, parseScores } from "./llm";

const BLOCKS = (title: string) => `BEGIN STUDIO BLOCKS\n\nPROJECT\nID: llm-test\nTITLE: ${title}\nDURATION: 2\n\nSHOT 1: s01\nTECHNIQUE: still-motion\nDURATION: 2\nIMAGE PROMPT\nA window.\n\nEND STUDIO BLOCKS`;

describe("Director LLM draft", () => {
  it("extracts blocks and scores", () => {
    expect(extractBlocks(`chat\n${BLOCKS("A")}\nmore`)).toBe(BLOCKS("A"));
    expect(parseScores('```json\n{"scores":{"hook":80},"total":82,"criticalFailures":[],"fixes":["x"]}\n```')?.total).toBe(82);
    expect(parseScores("no json")).toBeNull();
  });

  it("revises once when the score is under 90, then returns parsed text", async () => {
    const replies = [BLOCKS("first"), '{"total":70,"criticalFailures":["presenter cut 4s"],"fixes":["split s01"]}', BLOCKS("second"), '{"total":93,"criticalFailures":[],"fixes":[]}'];
    const users: string[] = [];
    const d = await generateDirector({ subject: "Vitamin D", facts: "" }, async (_s, u) => { users.push(u); return replies.shift()!; });
    expect(d.text).toContain("TITLE: second");
    expect(d.rounds.map((r) => r.scores?.total)).toEqual([70, 93]);
    expect(users[2]).toMatch(/presenter cut 4s/);
    expect(d.errors).toEqual([]);
  });
});
