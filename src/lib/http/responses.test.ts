import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { contentTypeFor, fileResponse } from "./responses";

const dir = mkdtempSync(path.join(os.tmpdir(), "resp-"));
const file = path.join(dir, "clip.mp4");
writeFileSync(file, Buffer.from("0123456789"));

describe("fileResponse (playback)", () => {
  it("serves full files with Accept-Ranges", async () => {
    const res = await fileResponse(new Request("http://x"), file, "clip.mp4");
    expect(res.status).toBe(200);
    expect(res.headers.get("accept-ranges")).toBe("bytes");
    expect(await res.text()).toBe("0123456789");
  });
  it("serves byte ranges with 206", async () => {
    const res = await fileResponse(new Request("http://x", { headers: { range: "bytes=2-4" } }), file, "clip.mp4");
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 2-4/10");
    expect(await res.text()).toBe("234");
  });
  it("rejects unsatisfiable ranges", async () => {
    const res = await fileResponse(new Request("http://x", { headers: { range: "bytes=20-" } }), file, "clip.mp4");
    expect(res.status).toBe(416);
  });
  it("maps media types", () => {
    expect(contentTypeFor("a.wav")).toBe("audio/wav");
    expect(contentTypeFor("a.MP4")).toBe("video/mp4");
  });
  it("returns 304 when If-None-Match matches the ETag", async () => {
    const first = await fileResponse(new Request("http://x"), file, "clip.mp4");
    const etag = first.headers.get("etag");
    expect(etag).toBeTruthy();
    const again = await fileResponse(new Request("http://x", { headers: { "if-none-match": etag! } }), file, "clip.mp4");
    expect(again.status).toBe(304);
    expect(await again.text()).toBe("");
  });
});
