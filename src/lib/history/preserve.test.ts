import { describe, expect, it } from "vitest";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { summarizeJob, writeLostHistoryRecord, LOST_HISTORY_NOTE } from "./preserve";

describe("history preservation", () => {
  it("extracts seed, prompt, models and outputs without inventing data", () => {
    const raw = {
      prompt: [
        1,
        "abc-123",
        {
          "57:3": { class_type: "KSampler", inputs: { seed: 42, steps: 8 } },
          "57:27": { class_type: "CLIPTextEncode", inputs: { text: "a calm presenter" } },
          "1": { class_type: "UNETLoader", inputs: { unet_name: "z_image_turbo_bf16.safetensors" } },
          "9": { class_type: "SaveImage", inputs: { filename_prefix: "studio/portrait" } },
        },
      ],
      status: { status_str: "success", completed: true },
      outputs: {
        "9": { images: [{ filename: "portrait_00001.png", subfolder: "", type: "output" }] },
      },
    };
    const summary = summarizeJob("abc-123", raw, "2026-12-01T00:00:00.000Z");
    expect(summary.seed).toBe(42);
    expect(summary.positivePrompt).toBe("a calm presenter");
    expect(summary.models).toEqual(["z_image_turbo_bf16.safetensors"]);
    expect(summary.outputRefs[0]?.filename).toBe("portrait_00001.png");
    expect(summary.filenamePrefix).toBe("studio/portrait");
  });

  it("leaves missing fields null rather than reconstructing them", () => {
    const summary = summarizeJob("missing", { status: { status_str: "error", completed: true } }, "2026-12-01T00:00:00.000Z");
    expect(summary.seed).toBeNull();
    expect(summary.positivePrompt).toBeNull();
    expect(summary.models).toEqual([]);
    expect(summary.outputRefs).toEqual([]);
  });

  it("records the December 1 gap as unrecoverable", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "studio-hist-"));
    await writeLostHistoryRecord(dir);
    const saved = JSON.parse(await readFile(path.join(dir, "LOST_HISTORY.json"), "utf8"));
    expect(saved.status).toBe("unrecoverable");
    expect(saved.accurateStatement).toBe(LOST_HISTORY_NOTE.accurateStatement);
  });
});
