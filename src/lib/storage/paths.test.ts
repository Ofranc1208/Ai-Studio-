import { describe, expect, it } from "vitest";
import path from "node:path";
import { assertSafeId, resolveUnder } from "./paths";

describe("path safety", () => {
  it("accepts kebab ids", () => {
    expect(assertSafeId("zynava-presenter-01")).toBe("zynava-presenter-01");
  });
  it("rejects path-like ids", () => {
    expect(() => assertSafeId("../secret")).toThrow();
    expect(() => assertSafeId("A/B")).toThrow();
  });
  it("rejects escapes from the storage root", () => {
    const root = path.resolve("/tmp/studio-lib");
    expect(() => resolveUnder(root, "..", "etc", "passwd")).toThrow(/escapes/);
    expect(resolveUnder(root, "actors", "a1")).toBe(path.resolve(root, "actors", "a1"));
  });
});
