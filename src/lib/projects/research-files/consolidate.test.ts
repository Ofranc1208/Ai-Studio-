import { describe, expect, it } from "vitest";
import { consolidateClaims } from "./consolidate";

const claim = (id: string, text: string, extra: Partial<{ support: "direct" | "partial" | "conflict" | "unsupported"; attribution: string; conflictsWith: string[]; quoteMatched: boolean }> = {}) => ({
  id, text, sourceId: "S1", quote: "q", quoteMatched: extra.quoteMatched ?? true, support: extra.support ?? "direct", ...(extra.attribution ? { attribution: extra.attribution } : {}), ...(extra.conflictsWith ? { conflictsWith: extra.conflictsWith } : {}),
});

describe("claim consolidation", () => {
  it("merges a near-copy and keeps the longer, qualified sentence and both attributions", () => {
    const out = consolidateClaims([
      claim("C1", "Svirbely had worked with King on isolating vitamin C from lemons.", { attribution: "Later account by Perutz" }),
      claim("C2", "Svirbely had worked with King on isolating vitamin C from lemons, according to a later account.", { attribution: "Cambridge departmental history" }),
      claim("C3", "Paprika supplied enough material for the structural work."),
    ]);
    expect(out.claims.map((c) => c.id)).toEqual(["C1", "C3"]);
    expect(out.claims[0]?.text).toContain("according to a later account");
    expect(out.claims[0]?.attribution).toBe("Later account by Perutz; Cambridge departmental history");
    expect(out.merges).toEqual([expect.objectContaining({ kept: "C1", dropped: "C2" })]);
  });

  it("keeps sentences whose numbers differ, whose support differs, or that are two sides of a conflict", () => {
    const out = consolidateClaims([
      claim("C1", "The Nature notice appeared on April 16, 1932."),
      claim("C2", "The Nature notice appeared on April 17, 1932."),
      claim("C3", "Svirbely studied with King at the University of Pittsburgh.", { support: "conflict", conflictsWith: ["C4"] }),
      claim("C4", "Svirbely studied with King at the University of Pittsburgh campus.", { support: "conflict", conflictsWith: ["C3"] }),
      claim("C5", "The name was rejected by the editor of the journal."),
      claim("C6", "The name was rejected by the editor of the journal.", { support: "partial" }),
    ]);
    expect(out.claims.map((c) => c.id)).toEqual(["C1", "C2", "C3", "C4", "C5", "C6"]);
    expect(out.merges).toEqual([]);
  });

  it("does not merge a sentence with its negation", () => {
    const out = consolidateClaims([
      claim("C1", "Szent-Györgyi tested whether the compound was vitamin C at Cambridge."),
      claim("C2", "Szent-Györgyi did not test whether the compound was vitamin C at Cambridge."),
    ]);
    expect(out.claims).toHaveLength(2);
  });

  it("points conflict links at the claim that was kept", () => {
    const out = consolidateClaims([
      claim("C1", "The compound came from adrenal glands and orange juice.", { support: "conflict" }),
      claim("C2", "The compound came from the adrenal glands and from orange juice.", { support: "conflict" }),
      claim("C3", "The compound came only from cabbage.", { support: "conflict", conflictsWith: ["C2"] }),
    ]);
    expect(out.claims.map((c) => c.id)).toEqual(["C1", "C3"]);
    expect(out.claims[1]?.conflictsWith).toEqual(["C1"]);
  });
});
