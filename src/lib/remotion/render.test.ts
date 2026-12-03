import { describe, expect, it } from "vitest";
import { cardKind, cardProps, labelLines, remotionArgs, remotionColors, STUDIO_COLORS } from "./render";

describe("remotion cards", () => {
  it("reads the card kind from shot notes", () => {
    expect(cardKind("remotion:price")).toBe("price");
    expect(cardKind("x remotion:end y")).toBe("end");
    expect(cardKind("[phone-ui]")).toBeNull();
  });
  it("takes brand hex colors in order", () => {
    expect(remotionColors("#121E31 ink, #65ad16 leaf, #ff8700, #fffcf7")).toEqual({ bg: "#121e31", accent: "#65ad16", highlight: "#ff8700", paper: "#fffcf7" });
    expect(remotionColors("navy")).toEqual(STUDIO_COLORS);
  });
  it("turns price lines into rows and marks the cheapest per serving", () => {
    const p = cardProps("price", "EXAMPLE PRICES\n$12 / 60 servings = $0.20\n$18 / 120 servings = $0.15", STUDIO_COLORS, null) as { tag: string; rows: Array<{ price: number; servings: number; winner: boolean }>; footnote?: string };
    expect(p.tag).toBe("EXAMPLE PRICES");
    expect(p.rows).toEqual([{ label: "Bottle A", price: 12, servings: 60, winner: false }, { label: "Bottle B", price: 18, servings: 120, winner: true }]);
    expect(p.footnote).toMatch(/not real prices/);
  });
  it("splits headline and end card lines", () => {
    expect(cardProps("headline", "BOTTLE PRICE\nIS NOT THE DEAL", STUDIO_COLORS, null)).toMatchObject({ lines: ["BOTTLE PRICE", "IS NOT THE DEAL"] });
    expect(cardProps("end", "Find the best price at Zynava\nFree price comparison", STUDIO_COLORS, "logo.png")).toMatchObject({ headline: "Find the best price at Zynava", sub: "Free price comparison", logo: "logo.png" });
  });
  it("builds CLI args for videos and stills", () => {
    expect(remotionArgs("cli.js", "render", "PriceCard", "o.mp4", "p.json")).toEqual(["cli.js", "render", "src/index.ts", "PriceCard", "o.mp4", "--props=p.json", "--log=error", "--codec=h264", "--crf=16"]);
    expect(remotionArgs("cli.js", "still", "EndCard", "o.png", "p.json", 89).at(-1)).toBe("--frame=89");
  });
  it("sizes label lines to the box", () => {
    expect(labelLines(400, "MAGNESIUM", "60 SERVINGS")).toEqual([{ text: "MAGNESIUM", size: 42, weight: 900 }, { text: "60 SERVINGS", size: 20, weight: 700 }]);
    expect(labelLines(400, "MAGNESIUM")).toHaveLength(1);
  });
});
