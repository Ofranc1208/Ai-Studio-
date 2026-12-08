import { describe, expect, it, vi } from "vitest";
import { png, seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { loadRecipe } from "@/lib/recipes/load";
import { addAngleVersion, reviewAngle } from "./angles";
import { MULTIREF_RECIPE, anglePreference, approvedReferenceAngles } from "./reference-angles";
import { readActor } from "./store";

vi.mock("@/lib/comfy/client", () => ({}));

describe("approved reference angles for keyframes", () => {
  useTempLibrary();

  const cam = (size: string, angle = "") => ({ size, angle });

  it("prefers angles that match the camera size and angle", () => {
    expect(anglePreference(cam("full body", "toward camera"))[0]).toBe("fullBody");
    expect(anglePreference(cam("close-up"))[0]).toBe("threeQuarterLeft");
    expect(anglePreference(cam("medium", "side view"))[0]).toBe("profile");
  });

  it("D11: only the camera fields choose the angle (s07: frontal close-up from below got the profile because the beat said 'turns')", async () => {
    expect(anglePreference(cam("close-up", "frontal, from below"))[0]).toBe("front");
    // pose and story words are never read: the API takes only the camera fields
    expect(anglePreference(cam("medium", "")).slice(0, 2)).toEqual(["threeQuarterLeft", "front"]);
    expect(anglePreference(cam("medium", "turns away"))[0]).not.toBe("profile");
  });

  it("reference pack: the best-matching angle for the camera angle, then the front face", () => {
    expect(anglePreference(cam("medium close-up", "three-quarter right")).slice(0, 2)).toEqual(["threeQuarterRight", "front"]);
    expect(anglePreference(cam("close-up", "45° left")).slice(0, 2)).toEqual(["threeQuarterLeft", "front"]);
    expect(anglePreference(cam("medium", "front, straight on")).slice(0, 2)).toEqual(["front", "threeQuarterLeft"]);
    expect(anglePreference(cam("full body", "left of the counter")).slice(0, 2)).toEqual(["fullBodyLeft", "front"]);
    expect(anglePreference(cam("medium", "three-quarter left")).slice(0, 2)).toEqual(["threeQuarterLeft", "front"]);
    expect(anglePreference(cam("medium", "three-quarter, beside her"))[0]).toBe("threeQuarterLeft");
    expect(anglePreference(cam("medium", "beside the bench"))[0]).not.toBe("profile");
    expect(anglePreference(cam("medium", "side view"))[0]).toBe("profile");
    expect(new Set(anglePreference(cam("", "profile"))).size).toBe(anglePreference(cam("", "profile")).length);
  });

  it("uses only approved, current angles, at most two", async () => {
    await seedActor("r1");
    expect(await approvedReferenceAngles(await readActor("r1"), cam("close-up"))).toEqual([]);
    for (const a of ["threeQuarterLeft", "threeQuarterRight", "front"] as const) await addAngleVersion("r1", a, { bytes: png(64, 64, a), ext: ".png" }, {});
    expect(await approvedReferenceAngles(await readActor("r1"), cam("close-up"))).toEqual([]); // made but not approved
    await reviewAngle("r1", "threeQuarterRight", { decision: "approve", by: "Owner" });
    await reviewAngle("r1", "front", { decision: "approve", by: "Owner" });
    const refs = await approvedReferenceAngles(await readActor("r1"), cam("close-up"));
    // best match (3/4 left) isn't approved, so the front face comes first, then the next best
    expect(refs.map((r) => r.angle)).toEqual(["front", "threeQuarterRight"]);
  });

  it("the multi-reference recipe is the validated graph plus image2/image3 on both encoders", () => {
    const { manifest, workflow } = loadRecipe(MULTIREF_RECIPE);
    expect(manifest.targets).toMatchObject({ image: { node: "1" }, image2: { node: "16" }, image3: { node: "18" } });
    const single = loadRecipe("qwen-image-edit-2511-reference").workflow;
    for (const n of ["8", "9"]) expect(workflow[n]!.inputs).toMatchObject({ image1: ["2", 0], image2: ["17", 0], image3: ["19", 0] });
    expect(workflow["13"]!.inputs).toEqual(single["13"]!.inputs); // same sampler settings
    expect(workflow["12"]!.inputs).toEqual(single["12"]!.inputs); // canvas still from the master
  });
});
