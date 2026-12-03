import { describe, expect, it } from "vitest";
import { getModel } from "@/lib/models/registry";

describe("model licence registry (D-029)", () => {
  it("clears MiniMax H3 under the written Smarter Payouts authorization", () => {
    for (const id of ["minimax-h3-fl2va", "minimax-h3-ref2va"] as const) {
      const model = getModel(id);
      expect(model, id).toBeDefined();
      expect(model!.license.status).toBe("cleared");
      expect(model!.license.name).toBe("MiniMax H3 Community Licence + written authorization (Smarter Payouts)");
      expect(model!.license.territoryNotes).toMatch(/D:\\AI-Movie-Studio\\_licences\\minimax-h3\\/);
      expect(model!.license.territoryNotes).toMatch(/MINIMAX_H3_AUTHORIZATION/);
    }
  });

  it("clears Qwen-Image 2.1 for personal and non-commercial use only", () => {
    const model = getModel("qwen-image-2.1");
    expect(model).toBeDefined();
    expect(model!.license.status).toBe("cleared");
    expect(model!.license.name).toBe("Qwen Research Licence");
    expect(model!.license.territoryNotes).toMatch(/personal and non-commercial use/);
    expect(model!.license.territoryNotes).toMatch(/F-002/);
  });
});
