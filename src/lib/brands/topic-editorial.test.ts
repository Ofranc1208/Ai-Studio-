import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { brandTopicEditorialPath, installBrandTopicEditorialSeedIfMissing, readBrandTopicEditorial } from "./topic-editorial";
import { useTempLibrary } from "@/lib/testing/library-fixture";

describe("brand topic editorial", () => {
  useTempLibrary();

  it("installs repo seed only when D: file is missing", async () => {
    const wrote = await installBrandTopicEditorialSeedIfMissing("zynava");
    expect(wrote).toBe(true);
    const again = await installBrandTopicEditorialSeedIfMissing("zynava");
    expect(again).toBe(false);
    const text = await readBrandTopicEditorial("zynava");
    expect(text).toMatch(/price-comparison/i);
  });

  it("never overwrites an existing owner file", async () => {
    const dest = brandTopicEditorialPath("acme-co");
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, "Owner-owned editorial only.", "utf8");
    const wrote = await installBrandTopicEditorialSeedIfMissing("acme-co");
    expect(wrote).toBe(false);
    expect(await readBrandTopicEditorial("acme-co")).toBe("Owner-owned editorial only.");
  });
});
