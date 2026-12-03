import { describe, expect, it } from "vitest";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { brandLookLine, brandRulesText, DEFAULT_PROFILES, parseBrandFill } from "./brands";
import { fillBrandFromText } from "./fill";
import { addBrand, listBrandProfiles, readBrandProfile, saveBrandProfile } from "./store";

describe("brand profiles", () => {
  useTempLibrary();

  it("Zynava is prefilled and confirmed: compare only, never sells, fixed CTA", () => {
    const z = DEFAULT_PROFILES.zynava!;
    expect(z.status).toBe("confirmed");
    const t = brandRulesText(z);
    expect(t).toContain('"Find the best price at Zynava"');
    expect(t).toMatch(/never (says|say|sells)/i);
    expect(DEFAULT_PROFILES.biznuvita!.status).toBe("draft");
    expect(brandRulesText(DEFAULT_PROFILES.biznuvita!)).toContain("draft profile");
  });

  it("look line is short and has no rules", () => {
    const l = brandLookLine({ ...DEFAULT_PROFILES.zynava!, colors: "teal and white" });
    expect(l).toContain("teal and white");
    expect(l).not.toMatch(/never/i);
  });

  it("reads model JSON into fields, ignoring junk", () => {
    expect(parseBrandFill('ok {"tone":"warm","doRules":["a", 3, ""],"bogus":1}')).toEqual({ tone: "warm", doRules: ["a"] });
    expect(parseBrandFill("no json")).toEqual({});
  });

  it("saves, reads back and lists profiles, including added brands", async () => {
    expect((await readBrandProfile("zynava")).cta).toBe("Find the best price at Zynava");
    await addBrand("Acme Co");
    const saved = await saveBrandProfile("acme-co", { tone: "bold", doRules: ["x"], status: "confirmed" });
    expect(saved.status).toBe("confirmed");
    expect((await readBrandProfile("acme-co")).tone).toBe("bold");
    const all = await listBrandProfiles();
    expect(all.map((p) => p.id)).toContain("acme-co");
    expect(all.find((p) => p.id === "zynava")!.whatItIs).toMatch(/price-comparison/);
  });

  it("paste-in fill uses Luna's JSON", async () => {
    const chat = async () => '{"whatItIs":"A shop","audience":"moms","tone":"calm","cta":"Visit Acme"}';
    const f = await fillBrandFromText(await readBrandProfile("zynava"), "Acme sells calm things to moms.", chat);
    expect(f).toMatchObject({ whatItIs: "A shop", cta: "Visit Acme" });
    await expect(fillBrandFromText(await readBrandProfile("zynava"), "short", chat)).rejects.toThrow(/Paste/);
  });
});
