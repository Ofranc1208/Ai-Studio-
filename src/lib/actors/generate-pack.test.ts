import { describe, expect, it, vi } from "vitest";
import { seedActor, useTempLibrary } from "@/lib/testing/library-fixture";
import { readActor } from "./store";
import { generatePackTile } from "./generate-pack";

vi.mock("@/lib/comfy/client", () => ({}));

describe("supplemental tile generation", () => {
  useTempLibrary();

  it("dry run previews one tile from the master and writes nothing", async () => {
    await seedActor("a1");
    const r = await generatePackTile("a1", { pack: "expression", id: "gentle-smile", dryRun: true, seed: 41001 });
    expect(r).toMatchObject({ dryRun: true, pack: "expression", id: "gentle-smile", master: "master_portrait.png", seed: 41001, pin: "actor.pack" });
    expect(Object.keys((await readActor("a1")).packs.expression)).toEqual([]);
  });
});
