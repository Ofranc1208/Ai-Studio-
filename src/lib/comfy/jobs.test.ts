import { describe, expect, it } from "vitest";
import { pickOutput, uniqueUploadName, waitForPrompt } from "./jobs";
import type { ComfyHistoryEntry } from "./types";

const noSleep = async () => {};

describe("uniqueUploadName (cache isolation)", () => {
  it("never repeats for the same job and role", () => {
    const names = new Set(Array.from({ length: 50 }, () => uniqueUploadName("clip-1", "audio", "wav")));
    expect(names.size).toBe(50);
    for (const n of names) expect(n).toMatch(/^clip-1_audio_[0-9a-f]{8}\.wav$/);
  });
  it("sanitises unsafe characters", () => {
    expect(uniqueUploadName("../x y", "por trait", ".PNG")).toMatch(/^\.\.-x-y_por-trait_[0-9a-f]{8}\.png$/);
  });
});

describe("waitForPrompt", () => {
  it("returns the completed entry", async () => {
    const seq: Array<ComfyHistoryEntry | null> = [null, { status: { completed: false } }, { status: { completed: true }, outputs: {} }];
    const entry = await waitForPrompt("p", {
      label: "t", timeoutMs: 1e6, sleep: noSleep,
      history: async () => seq.shift() ?? null,
      queue: async () => ({ queue_running: [[0, "p"]], queue_pending: [] }),
    });
    expect(entry.status?.completed).toBe(true);
  });
  it("surfaces ComfyUI execution errors", async () => {
    await expect(
      waitForPrompt("p", { label: "t", timeoutMs: 1e6, sleep: noSleep, history: async () => ({ status: { status_str: "error", completed: false, messages: [["execution_error", {}]] } }), queue: async () => ({ queue_running: [], queue_pending: [] }) }),
    ).rejects.toThrow(/error/);
  });
  it("fails fast when the prompt vanished from queue and history", async () => {
    await expect(
      waitForPrompt("p", { label: "t", timeoutMs: 1e6, sleep: noSleep, vanishedPolls: 3, history: async () => null, queue: async () => ({ queue_running: [], queue_pending: [] }) }),
    ).rejects.toThrow(/no longer queued/);
  });
  it("times out", async () => {
    let t = 0;
    await expect(
      waitForPrompt("p", { label: "t", timeoutMs: 10, sleep: noSleep, now: () => (t += 6), history: async () => ({ status: { completed: false } }), queue: async () => ({ queue_running: [], queue_pending: [] }) }),
    ).rejects.toThrow(/timed out/);
  });
});

describe("pickOutput (output retrieval)", () => {
  const entry: ComfyHistoryEntry = {
    outputs: {
      "7": { images: [{ filename: "preview_00001_.png", subfolder: "", type: "temp" }] },
      "26": { images: [{ filename: "talk_00001_.mp4", subfolder: "studio\\ugc\\clip-1", type: "output", metadata: { frame_count: 89 } }] },
    },
  };
  it("takes the declared output node, not the first node with files", () => {
    expect(pickOutput(entry, "26", "studio/ugc/clip-1/talk").filename).toBe("talk_00001_.mp4");
  });
  it("refuses a file that does not belong to this job", () => {
    expect(() => pickOutput(entry, "26", "studio/ugc/clip-2/talk")).toThrow(/refusing/);
    expect(() => pickOutput(entry, "99", "x")).toThrow(/no output/);
  });
});
