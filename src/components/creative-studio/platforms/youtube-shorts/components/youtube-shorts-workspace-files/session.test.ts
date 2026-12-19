import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { FetchLike } from "./client";
import { createShortsSession } from "./session";
import { departmentRows, storyStatus } from "./status";
import { EMPTY_CREATIVE } from "./transform";
import type { SpokenView, Workspace } from "./types";

const root = path.join(process.cwd(), "src/components/creative-studio/platforms/youtube-shorts/components");

type Call = { url: string; method: string; body?: unknown };

function workspace(strategy = "Saved strategy", overrides: Partial<Workspace> = {}): Workspace {
  return {
    brief: {
      revision: "rev-1",
      status: "pending_review",
      publicationBlocked: false,
      blockReason: "",
      updatedAt: "2026-12-17T12:00:00.000Z",
      creative: { ...EMPTY_CREATIVE, strategy },
      selectedHeadline: "Saved title",
      facts: { allowed: [], undecided: [], refused: [] },
      approval: null,
    },
    previous: null,
    estimate: { usd: 0.02, ceilingUsd: 0.1 },
    foundation: { ready: true, note: "Ready", items: [] },
    failure: null,
    summary: "Generated successfully",
    ...overrides,
  };
}

function spoken(): SpokenView {
  return { lines: [], mock: false, approval: { status: "pending" } };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

async function until(ready: () => boolean) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (ready()) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  throw new Error("The workspace did not settle.");
}

function scripted(resolve: (method: string, url: string) => { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) as unknown : undefined;
    calls.push({ url, method, body });
    const result = resolve(method, url);
    return json(result.body, result.status ?? 200);
  };
  return { calls, fetchImpl };
}

function posts(calls: Call[]) {
  return calls.filter((call) => call.method === "POST" || call.method === "PATCH");
}

describe("YouTube Shorts workspace session", () => {
  it("reads on open, refresh, and remount, and does not generate", async () => {
    const { calls, fetchImpl } = scripted((_method, url) => ({ body: url.endsWith("/story") ? spoken() : workspace() }));
    const session = createShortsSession({ fetch: fetchImpl });
    const close = session.open("project-a");
    await until(() => session.snapshot().draft.strategy === "Saved strategy");
    close();
    session.open("project-a");
    await until(() => calls.filter((call) => call.method === "GET").length >= 4);
    await session.refresh();
    expect(posts(calls)).toEqual([]);
    expect(calls.every((call) => call.method === "GET")).toBe(true);
    expect(calls.some((call) => call.url.endsWith("/youtube-shorts/story") && call.method !== "GET")).toBe(false);
  });

  it("ignores a read from a project that was closed or replaced", async () => {
    const pending: Array<(response: Response) => void> = [];
    const fetchImpl: FetchLike = (_input, _init) => new Promise((resolve) => pending.push(resolve));
    const session = createShortsSession({ fetch: fetchImpl });
    const close = session.open("alpha");
    expect(pending).toHaveLength(2);
    close();
    session.open("beta");
    expect(pending).toHaveLength(4);
    pending[2]?.(json(workspace("Beta")));
    pending[3]?.(json(spoken()));
    await until(() => session.snapshot().draft.strategy === "Beta");
    pending[0]?.(json(workspace("Alpha late")));
    pending[1]?.(json(spoken()));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(session.snapshot().draft.strategy).toBe("Beta");
  });

  it("sends one generation request when generate is called twice together", async () => {
    const gate: { release: (() => void) | null } = { release: null };
    const calls: Call[] = [];
    const fetchImpl: FetchLike = (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push({ url, method });
      if (method === "POST") {
        return new Promise((resolve) => {
          gate.release = () => resolve(json({}));
        });
      }
      return Promise.resolve(json(url.endsWith("/story") ? spoken() : workspace()));
    };
    const session = createShortsSession({ fetch: fetchImpl });
    session.open("project-a");
    await until(() => session.snapshot().workspace?.estimate != null);
    const first = session.generate();
    const second = session.generate();
    await until(() => calls.some((call) => call.method === "POST"));
    expect(session.snapshot().busy).toBe(true);
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
    gate.release?.();
    await first;
    await second;
    expect(session.snapshot().busy).toBe(false);
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
  });

  it("keeps the failure message and reloads the saved brief after a refused generation", async () => {
    let generated = false;
    const { calls, fetchImpl } = scripted((method, url) => {
      if (method === "POST" && url.endsWith("/youtube-shorts")) {
        generated = true;
        return { status: 422, body: { error: "The reply was refused." } };
      }
      return { body: url.endsWith("/story") ? spoken() : workspace(generated ? "Kept brief" : "Saved strategy") };
    });
    const session = createShortsSession({ fetch: fetchImpl });
    session.open("project-a");
    await until(() => session.snapshot().draft.strategy === "Saved strategy");
    session.editField("strategy", "Typed before the failure");
    await session.generate();
    expect(session.snapshot().error).toBe("The reply was refused.");
    expect(session.snapshot().busy).toBe(false);
    expect(session.snapshot().draft.strategy).toBe("Typed before the failure");
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
  });

  it("leaves a failed reload from clearing the generation error", async () => {
    let reads = 0;
    let failedReads = 0;
    const fetchImpl: FetchLike = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (method === "POST") return json({ error: "The reply was refused." }, 422);
      reads += 1;
      if (reads > 2) {
        failedReads += 1;
        return json({ error: "The YouTube Shorts brief could not be read." }, 500);
      }
      return json(url.endsWith("/story") ? spoken() : workspace());
    };
    const session = createShortsSession({ fetch: fetchImpl });
    session.open("project-a");
    await until(() => session.snapshot().draft.strategy === "Saved strategy");
    await session.generate();
    expect(failedReads).toBeGreaterThan(0);
    expect(session.snapshot().error).toBe("The reply was refused.");
    expect(session.snapshot().draft.strategy).toBe("Saved strategy");
    expect(session.snapshot().busy).toBe(false);
  });

  it("keeps unsaved edits when save or review fails, and writes them when save succeeds", async () => {
    let failSave = true;
    let savedAngle = "Saved strategy";
    const calls: Call[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) as { creative?: { strategy?: string }; decision?: string; revision?: string } : undefined;
      calls.push({ url, method, body });
      if (method === "PATCH" && failSave) return json({ error: "The edit was not saved." }, 409);
      if (method === "POST" && url.endsWith("/review")) return json({ error: "The review was not saved." }, 409);
      if (method === "PATCH" && body?.creative?.strategy) savedAngle = body.creative.strategy;
      return json(url.endsWith("/story") ? spoken() : workspace(savedAngle));
    };
    const session = createShortsSession({ fetch: fetchImpl });
    session.open("project-a");
    await until(() => session.snapshot().draft.strategy === "Saved strategy");
    session.editField("strategy", "Unsaved strategy");
    await session.save();
    expect(session.snapshot().draft.strategy).toBe("Unsaved strategy");
    expect(session.snapshot().error).toBe("The edit was not saved.");
    await session.review("reject");
    expect(session.snapshot().draft.strategy).toBe("Unsaved strategy");
    expect(session.snapshot().error).toBe("The review was not saved.");
    failSave = false;
    await session.save();
    expect(calls.some((call) => call.method === "PATCH" && (call.body as { creative?: { strategy?: string } }).creative?.strategy === "Unsaved strategy")).toBe(true);
    expect(session.snapshot().draft.strategy).toBe("Unsaved strategy");
    expect(session.snapshot().error).toBe("");
  });

  it("approves and rejects with the owner revision, and does not approve a stale brief", async () => {
    const calls: Call[] = [];
    let status: "pending_review" | "approved" | "rejected" = "pending_review";
    const fetchImpl: FetchLike = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) as { decision?: string; by?: string; revision?: string } : undefined;
      calls.push({ url, method, body });
      if (method === "POST" && body?.decision === "approve") status = "approved";
      if (method === "POST" && body?.decision === "reject") status = "rejected";
      const saved = workspace();
      if (saved.brief) saved.brief = { ...saved.brief, status };
      return json(url.endsWith("/story") ? spoken() : saved);
    };
    const session = createShortsSession({ fetch: fetchImpl });
    session.open("project-a");
    await until(() => session.snapshot().workspace?.brief != null);
    await session.review("approve");
    expect(session.snapshot().workspace?.brief?.status).toBe("approved");
    await session.review("reject");
    expect(calls.filter((call) => call.method === "POST").map((call) => call.body)).toEqual([
      { decision: "approve", by: "Owner", revision: "rev-1" },
      { decision: "reject", by: "Owner", revision: "rev-1" },
    ]);
    expect(session.snapshot().workspace?.brief?.status).toBe("rejected");
    const stale = workspace();
    if (stale.brief) stale.brief = { ...stale.brief, status: "stale", blockReason: "The Master Brief changed." };
    const blocked = scripted(() => ({ body: stale }));
    const held = createShortsSession({ fetch: blocked.fetchImpl });
    held.open("project-b");
    await until(() => held.snapshot().workspace?.brief?.status === "stale");
    await held.review("approve");
    expect(blocked.calls.some((call) => call.method === "POST")).toBe(false);
    await held.review("reject");
    expect(blocked.calls.find((call) => call.method === "POST")?.body).toEqual({ decision: "reject", by: "Owner", revision: "rev-1" });
  });

  it("expands one department at a time and does not generate while collapsing", async () => {
    const { calls, fetchImpl } = scripted((_method, url) => ({ body: url.endsWith("/story") ? spoken() : workspace() }));
    const session = createShortsSession({ fetch: fetchImpl });
    session.open("project-a");
    await until(() => session.snapshot().workspace?.brief?.status === "pending_review");
    session.editField("strategy", "Unsaved strategy");
    session.selectDepartment("visual");
    expect(session.snapshot()).toMatchObject({ department: "visual", expanded: true, draft: { strategy: "Unsaved strategy" } });
    session.selectDepartment("story");
    expect(session.snapshot()).toMatchObject({ department: "story", expanded: true });
    session.selectDepartment("story");
    expect(session.snapshot().expanded).toBe(false);
    session.selectDepartment("production");
    session.selectDepartment("production");
    expect(session.snapshot()).toMatchObject({ department: "production", expanded: false });
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("does not approve the spoken story or rebuild the outline unless that method is called", async () => {
    const pending = scripted((method, url) => ({ body: url.endsWith("/story") && method === "GET" ? spoken() : workspace("Saved strategy", { brief: { ...workspace().brief!, status: "approved" } }) }));
    const session = createShortsSession({ fetch: pending.fetchImpl });
    session.open("project-a");
    await until(() => session.snapshot().workspace?.brief?.status === "approved");
    await session.approveSpoken();
    await session.rebuildOutline();
    expect(pending.calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("writes one spoken story, reloads the lines, and leaves the approved brief in place", async () => {
    let wrote = false;
    const approved = workspace("Saved strategy", { brief: { ...workspace().brief!, status: "approved", selectedHeadline: "Saved title" } });
    const lines = { lines: [{ id: "l1", narration: "What would you call a mystery molecule?" }], mock: false, fresh: true, approval: { status: "pending_review" } };
    const gate: { release: (() => void) | null } = { release: null };
    const calls: Call[] = [];
    const fetchImpl: FetchLike = (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) as unknown : undefined;
      calls.push({ url, method, body });
      if (method === "POST") {
        return new Promise((resolve) => {
          gate.release = () => {
            wrote = true;
            resolve(json({}));
          };
        });
      }
      return Promise.resolve(json(url.endsWith("/story") ? (wrote ? lines : spoken()) : approved));
    };
    const session = createShortsSession({ fetch: fetchImpl });
    session.open("project-a");
    await until(() => session.snapshot().workspace?.brief?.status === "approved");
    const first = session.generateSpoken();
    const second = session.generateSpoken();
    await until(() => session.snapshot().operation === "spoken");
    expect(storyStatus({
      operation: session.snapshot().operation,
      brief: session.snapshot().workspace?.brief ?? null,
      failure: null,
      estimate: session.snapshot().workspace?.estimate ?? null,
    }).stateLabel).toBe("Content Brief approved");
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
    gate.release?.();
    await first;
    await second;
    await until(() => session.snapshot().spoken?.lines[0]?.narration === "What would you call a mystery molecule?");
    const snap = session.snapshot();
    expect(snap.operation).toBeNull();
    expect(snap.workspace?.brief?.status).toBe("approved");
    expect(snap.workspace?.brief?.selectedHeadline).toBe("Saved title");
    expect(snap.expanded).toBe(true);
    expect(departmentRows({
      operation: snap.operation,
      brief: snap.workspace?.brief ?? null,
      spoken: snap.spoken,
      failure: null,
      estimate: snap.workspace?.estimate ?? null,
    }).story.actionLabel).toBe("Approve Spoken Story");
    await session.generateSpoken();
    expect(calls.filter((call) => call.method === "POST")).toEqual([{ url: "/api/projects/project-a/youtube-shorts/story", method: "POST", body: { action: "speak" } }]);
  });

  it("keeps the approved brief when spoken generation fails", async () => {
    const approved = workspace("Saved strategy", { brief: { ...workspace().brief!, status: "approved" } });
    const { calls, fetchImpl } = scripted((method, url) => {
      if (method === "POST") return { status: 422, body: { error: "The reply was refused. Nothing was saved." } };
      return { body: url.endsWith("/story") ? spoken() : approved };
    });
    const session = createShortsSession({ fetch: fetchImpl });
    session.open("project-a");
    await until(() => session.snapshot().workspace?.brief?.status === "approved");
    await session.generateSpoken();
    expect(session.snapshot().operation).toBeNull();
    expect(session.snapshot().error).toMatch(/Nothing was saved/);
    expect(session.snapshot().workspace?.brief?.status).toBe("approved");
    expect(session.snapshot().spoken?.lines).toEqual([]);
    expect(calls.filter((call) => call.method === "POST")).toHaveLength(1);
  });

  it("sends spoken generation only after the content brief is approved", async () => {
    const pending = scripted((method, url) => ({ body: url.endsWith("/story") && method === "GET" ? spoken() : workspace() }));
    const held = createShortsSession({ fetch: pending.fetchImpl });
    held.open("project-a");
    await until(() => held.snapshot().workspace?.brief?.status === "pending_review");
    await held.generateSpoken();
    expect(pending.calls.some((call) => call.method === "POST")).toBe(false);

    const approved = scripted((method, url) => ({ body: url.endsWith("/story") && method === "GET" ? spoken() : workspace("Saved strategy", { brief: { ...workspace().brief!, status: "approved" } }) }));
    const session = createShortsSession({ fetch: approved.fetchImpl });
    session.open("project-b");
    await until(() => session.snapshot().workspace?.brief?.status === "approved");
    await session.generateSpoken();
    await until(() => approved.calls.some((call) => call.method === "POST"));
    expect(approved.calls.find((call) => call.method === "POST")).toMatchObject({
      url: "/api/projects/project-b/youtube-shorts/story",
      body: { action: "speak" },
    });
  });

  it("does not let a replaced project's generation write into the project now on screen", async () => {
    const pending: Array<{ url: string; method: string; resolve: (response: Response) => void }> = [];
    const fetchImpl: FetchLike = (input, init) => new Promise((resolve) => {
      pending.push({ url: String(input), method: init?.method ?? "GET", resolve });
    });
    const session = createShortsSession({ fetch: fetchImpl });
    session.open("alpha");
    await until(() => pending.length === 2);
    pending[0]?.resolve(json(workspace("Alpha")));
    pending[1]?.resolve(json(spoken()));
    await until(() => session.snapshot().draft.strategy === "Alpha");
    const generating = session.generate();
    await until(() => pending.some((call) => call.method === "POST"));
    const closeBeta = session.open("beta");
    closeBeta();
    session.open("beta");
    pending.find((call) => call.method === "POST")?.resolve(json({}));
    await generating;
    for (const call of pending) {
      if (call.url.includes("alpha")) call.resolve(json(workspace("Alpha after generate")));
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(session.snapshot().draft.strategy).not.toBe("Alpha after generate");
    expect(session.snapshot().busy).toBe(false);
  });

  it("keeps owner edits when a delayed read returns and clears the previous project at once", async () => {
    const pending: Array<(response: Response) => void> = [];
    const fetchImpl: FetchLike = () => new Promise((resolve) => pending.push(resolve));
    const session = createShortsSession({ fetch: fetchImpl });
    session.open("project-a");
    session.editField("strategy", "Typed too early");
    session.editList("claimPlan", "C1: Keep the contrast");
    pending[0]?.(json(workspace("From the server")));
    pending[1]?.(json({ lines: [{ id: "l1", narration: "Kept line." }], mock: false, approval: { status: "pending" } }));
    await until(() => session.snapshot().workspace?.brief?.creative.strategy === "From the server");
    expect(session.snapshot().draft.strategy).toBe("Typed too early");
    expect(session.snapshot().lists.claimPlan).toBe("C1: Keep the contrast");
    expect(session.snapshot().spoken?.lines[0]?.narration).toBe("Kept line.");
    session.selectProductionTab("readiness");
    expect(session.snapshot().productionTab).toBe("readiness");
    session.open("project-b");
    expect(session.snapshot().productionTab).toBe("storyboard");
    expect(session.snapshot().draft.strategy).toBe("");
    expect(session.snapshot().lists.claimPlan).toBe("");
    expect(session.snapshot().spoken).toBeNull();
    expect(session.snapshot().error).toBe("");
    expect(session.snapshot().workspace).toBeNull();
  });

  it("keeps the screen entry free of fetch and generation", () => {
    const entry = readFileSync(path.join(root, "youtube-shorts-workspace.tsx"), "utf8");
    const effect = entry.slice(entry.indexOf("useEffect"), entry.indexOf("}, [projectId, session]"));
    expect(effect).toContain("session.open(projectId)");
    expect(effect).not.toContain("POST");
    expect(effect).not.toContain("generate");
    expect(entry).not.toContain("fetch(");
    const folder = path.join(root, "youtube-shorts-workspace-files");
    expect(readdirSync(folder)).not.toContain("index.ts");
    expect(readFileSync(path.join(folder, "status.ts"), "utf8")).not.toContain("fetch(");
    expect(readFileSync(path.join(folder, "transform.ts"), "utf8")).not.toContain("fetch(");
    expect(readFileSync(path.join(folder, "client.ts"), "utf8")).not.toContain("storyStatus");
    const view = `${readFileSync(path.join(folder, "story-results.tsx"), "utf8")}\n${readFileSync(path.join(folder, "department-row.tsx"), "utf8")}`;
    expect(view).not.toContain("fetch(");
    expect(view).toContain("Head of Story — Results");
    expect(view).toContain("View Foundation and input diagnostics");
    expect(readFileSync(path.join(folder, "status.ts"), "utf8")).toContain("Generate Content Brief");
    expect(entry).toContain("session.requestProduction()");
    expect(entry).not.toContain("/cast");
  });

  it("restores Production Manager from a current handoff and leaves Continue unused when the handoff is absent", async () => {
    const handed = (current: boolean): SpokenView => ({
      lines: [{ id: "l1", narration: "A spoken line." }],
      mock: false,
      fresh: true,
      approval: { status: "approved" },
      shots: [{ id: "s01" }],
      visualProposal: { fresh: true, staleReason: null, applied: current, handedOff: current },
    });
    const restored = scripted((_method, url) => ({ body: url.endsWith("/story") ? handed(true) : workspace() }));
    const session = createShortsSession({ fetch: restored.fetchImpl });
    session.open("project-a");
    await until(() => session.snapshot().department === "production" && session.snapshot().expanded);
    expect(posts(restored.calls)).toEqual([]);
    session.selectDepartment("visual");
    session.requestProduction();
    expect(session.snapshot()).toMatchObject({ department: "production", expanded: true });

    let storyCalls = 0;
    let markStarted: () => void = () => undefined;
    let releaseStory: (body: SpokenView) => void = () => undefined;
    const started = new Promise<void>((resolve) => { markStarted = resolve; });
    const firstStory = new Promise<SpokenView>((resolve) => { releaseStory = resolve; });
    const waiting: FetchLike = (input) => {
      const url = String(input);
      if (!url.endsWith("/story")) return Promise.resolve(json(workspace()));
      storyCalls += 1;
      if (storyCalls === 1) {
        markStarted();
        return firstStory.then((body) => json(body));
      }
      return Promise.resolve(json(handed(true)));
    };
    const delayed = createShortsSession({ fetch: waiting });
    delayed.open("project-b");
    await started;
    delayed.requestProduction();
    releaseStory(handed(false));
    await until(() => delayed.snapshot().spoken?.lines.length === 1);
    expect(delayed.snapshot().department).toBe("story");
    await delayed.refresh();
    expect(delayed.snapshot().department).toBe("story");
    delayed.requestProduction();
    expect(delayed.snapshot()).toMatchObject({ department: "production", expanded: true });
  });

  it("changes the production tab without reading or writing the project", () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = (input) => {
      calls.push(String(input));
      return Promise.resolve(json({}));
    };
    const session = createShortsSession({ fetch: fetchImpl });
    session.selectProductionTab("readiness");
    expect(session.snapshot().productionTab).toBe("readiness");
    expect(calls).toEqual([]);
  });
});
