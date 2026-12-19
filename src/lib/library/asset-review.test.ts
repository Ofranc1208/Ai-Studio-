import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { plan } from "@/lib/testing/project-fixture";
import { png, useTempLibrary } from "@/lib/testing/library-fixture";
import { pendingApproval } from "@/lib/quality/approval";
import { createProject } from "@/lib/projects/store";
import { acceptResource } from "@/lib/platforms/youtube-shorts/production-manager/resources";
import { locationDir } from "@/lib/locations/store";
import { outfitDir } from "@/lib/wardrobe/store";
import { propsRoot } from "@/lib/library/prop-refs";
import { replaceLibraryAsset, reviewLocationPlate, reviewOutfit, reviewProp } from "./asset-review";

describe("library asset review", () => {
  useTempLibrary();
  it("keeps a pending plate, outfit, and prop ineligible until the owner approves them", async () => {
    await createProject(plan());
    const plateDir = path.join(locationDir("lab"), "cinematic");
    await mkdir(plateDir, { recursive: true });
    await writeFile(path.join(plateDir, "lab_master_wide_v1.png"), png());
    await writeFile(path.join(plateDir, "lab_master_wide_v1.json"), JSON.stringify({ approval: pendingApproval() }));
    await expect(acceptResource("demo", { kind: "location", id: "lab" })).rejects.toThrow(/no approved plate/);
    await reviewLocationPlate("lab", { decision: "approved", by: "Owner" });
    expect((await acceptResource("demo", { kind: "location", id: "lab" })).locations.some((item) => item.locationId === "lab")).toBe(true);
    await reviewLocationPlate("lab", { decision: "rejected", by: "Owner" });
    await expect(acceptResource("demo", { kind: "location", id: "lab" })).rejects.toThrow(/no approved plate/);
    const rejected = JSON.parse(await readFile(path.join(plateDir, "lab_master_wide_v1.json"), "utf8")) as { approval: { status: string } };
    expect(rejected.approval.status).toBe("rejected");

    const wardrobe = outfitDir("everyday", "summer-linen");
    await mkdir(wardrobe, { recursive: true });
    await writeFile(path.join(wardrobe, "board.png"), png());
    await writeFile(path.join(wardrobe, "outfit.json"), JSON.stringify({
      schema: "studio.outfit.v1", id: "summer-linen", category: "everyday", version: 1, name: "Summer linen",
      description: "One linen shirt and trousers.", pieces: ["linen shirt"], colors: ["sand"], materials: ["linen"],
      footwear: "sandals", accessories: [], formality: "casual", season: "warm", occasions: ["daytime"], activities: ["walking"],
      characterStyles: ["easy"], environments: ["terrace"], file: "board.png", sha256: null, approval: pendingApproval(),
    }));
    await expect(acceptResource("demo", { kind: "wardrobe", id: "summer-linen" })).rejects.toThrow(/not an approved wardrobe/);
    await reviewOutfit("summer-linen", { decision: "approved", by: "Owner" });
    expect((await acceptResource("demo", { kind: "wardrobe", id: "summer-linen" })).continuity.wardrobes.some((item) => item.id === "summer-linen")).toBe(true);
    await reviewOutfit("summer-linen", { decision: "rejected", by: "Owner" });
    await expect(acceptResource("demo", { kind: "wardrobe", id: "summer-linen" })).rejects.toThrow(/not an approved wardrobe/);

    const propDir = path.join(propsRoot(), "glass-jar");
    await mkdir(propDir, { recursive: true });
    await writeFile(path.join(propDir, "ref_v1.png"), png());
    await writeFile(path.join(propDir, "prop.json"), JSON.stringify({ name: "Glass jar", file: "ref_v1.png", approval: pendingApproval() }));
    await expect(acceptResource("demo", { kind: "prop", id: "glass-jar" })).rejects.toThrow(/not an approved prop/);
    await reviewProp("glass-jar", { decision: "approved", by: "Owner" });
    expect((await acceptResource("demo", { kind: "prop", id: "glass-jar" })).continuity.props.some((item) => item.id === "glass-jar")).toBe(true);
    const replaced = await replaceLibraryAsset("prop", "glass-jar", async () => undefined);
    expect(replaced.status).toBe("pending_review");
    await expect(acceptResource("demo", { kind: "prop", id: "glass-jar" })).rejects.toThrow(/not an approved prop/);
  });
});
