import { describe, expect, it } from "vitest";
import path from "node:path";
import { actorsRoot, libraryRoot, managedLibraryRoot, normalizeLibraryRoot, pathTable, ugcRoot } from "./roots";

describe("library roots", () => {
  it("treats the D: studio folder as the library root", () => {
    expect(libraryRoot()).toBe(path.resolve("D:\\AI-Movie-Studio"));
    expect(managedLibraryRoot()).toBe(path.resolve("D:\\AI-Movie-Studio\\_library"));
    expect(actorsRoot()).toBe(path.resolve("D:\\AI-Movie-Studio\\_library\\actors"));
    expect(ugcRoot()).toBe(path.resolve("D:\\AI-Movie-Studio\\_library\\ugc"));
  });

  it("normalizes a legacy STUDIO_LIBRARY_ROOT that pointed at _library", () => {
    expect(normalizeLibraryRoot("D:\\AI-Movie-Studio\\_library")).toBe(path.resolve("D:\\AI-Movie-Studio"));
  });

  it("exposes one entry for each configured root", () => {
    const ids = pathTable().map((e) => e.id);
    expect(ids).toContain("library");
    expect(ids).toContain("app");
    expect(ids).toContain("comfyDesktop");
    expect(new Set(ids).size).toBe(ids.length);
  });
});
