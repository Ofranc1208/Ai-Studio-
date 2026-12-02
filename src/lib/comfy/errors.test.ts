import { describe, expect, it } from "vitest";
import { classifyComfyError } from "./errors";

describe("classifyComfyError", () => {
  it("detects OOM", () => {
    expect(classifyComfyError({ text: "CUDA out of memory" }).kind).toBe("oom");
  });
  it("detects interrupt", () => {
    expect(classifyComfyError({ text: "execution_interrupted" }).kind).toBe("interrupted");
  });
  it("detects unreachable", () => {
    expect(classifyComfyError({ cause: new Error("fetch failed ECONNREFUSED") }).kind).toBe("unreachable");
  });
});
