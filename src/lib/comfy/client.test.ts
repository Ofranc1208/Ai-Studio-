import { describe, expect, it } from "vitest";
import { resolveComfyBaseUrl } from "./client";
import { StudioError } from "./errors";

describe("resolveComfyBaseUrl", () => {
  it("allows loopback", () => {
    expect(resolveComfyBaseUrl("http://127.0.0.1:8188")).toBe("http://127.0.0.1:8188");
  });
  it("rejects a non-loopback host", () => {
    expect(() => resolveComfyBaseUrl("http://192.168.1.10:8188")).toThrow(StudioError);
    expect(() => resolveComfyBaseUrl("http://10.0.0.2:8188")).toThrow(/loopback/);
  });
});
