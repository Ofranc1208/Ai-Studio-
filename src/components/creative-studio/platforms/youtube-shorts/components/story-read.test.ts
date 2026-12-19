import { describe, expect, it } from "vitest";
import { createProductionRead, type StoryFetch } from "./story-read";

type Story = { storyTitle: string };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

async function until(ready: () => boolean) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (ready()) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error("The story read did not settle.");
}

describe("Production Manager story read", () => {
  it("retries a transient failure once and clears the error after the story arrives", async () => {
    let calls = 0;
    const fetchImpl: StoryFetch = async () => {
      calls += 1;
      if (calls === 1) throw new Error("socket hang up");
      return json({ storyTitle: "Kept" });
    };
    const reader = createProductionRead<Story>(fetchImpl);
    reader.open("project-a");
    await until(() => reader.snapshot().story?.storyTitle === "Kept");
    expect(reader.snapshot().error).toBe("");
    expect(reader.snapshot().projectId).toBe("project-a");
    expect(calls).toBe(2);
  });

  it("keeps the last story for the same project and reports the HTTP error when the retry also fails", async () => {
    let calls = 0;
    const fetchImpl: StoryFetch = async () => {
      calls += 1;
      if (calls === 1) return json({ storyTitle: "First" });
      return json({ error: "The project file could not be parsed." }, 500);
    };
    const reader = createProductionRead<Story>(fetchImpl);
    reader.open("project-a");
    await until(() => reader.snapshot().story?.storyTitle === "First");
    reader.open("project-a");
    await until(() => reader.snapshot().error.includes("HTTP 500"));
    expect(reader.snapshot().story?.storyTitle).toBe("First");
    expect(reader.snapshot().error).toContain("The project file could not be parsed.");
    expect(calls).toBe(3);
  });

  it("does not retry a client error", async () => {
    let calls = 0;
    const fetchImpl: StoryFetch = async () => {
      calls += 1;
      return json({ error: "Unknown project." }, 404);
    };
    const reader = createProductionRead<Story>(fetchImpl);
    reader.open("project-a");
    await until(() => reader.snapshot().error.includes("HTTP 404"));
    expect(reader.snapshot().story).toBeNull();
    expect(reader.snapshot().error).toContain("Unknown project.");
    expect(calls).toBe(1);
  });

  it("drops the previous project immediately and ignores its late response", async () => {
    const late: { send: (() => void) | null } = { send: null };
    const fetchImpl: StoryFetch = (url) => {
      if (url.includes("project-a")) {
        return new Promise<Response>((resolve) => {
          late.send = () => resolve(json({ storyTitle: "Aye" }));
        });
      }
      return Promise.resolve(json({ storyTitle: "Bee" }));
    };
    const reader = createProductionRead<Story>(fetchImpl);
    reader.open("project-a");
    reader.open("project-b");
    expect(reader.snapshot().projectId).toBe("project-b");
    expect(reader.snapshot().story).toBeNull();
    await until(() => reader.snapshot().story?.storyTitle === "Bee");
    late.send?.();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(reader.snapshot().projectId).toBe("project-b");
    expect(reader.snapshot().story?.storyTitle).toBe("Bee");
    expect(reader.snapshot().error).toBe("");
  });

  it("ignores a cancelled request after the reader is closed", async () => {
    const late: { send: (() => void) | null } = { send: null };
    const fetchImpl: StoryFetch = () => new Promise<Response>((resolve) => {
      late.send = () => resolve(json({ storyTitle: "Late" }));
    });
    const reader = createProductionRead<Story>(fetchImpl);
    reader.open("project-a");
    reader.cancel();
    late.send?.();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(reader.snapshot().story).toBeNull();
    expect(reader.snapshot().error).toBe("");
  });
});
