import { afterEach, describe, expect, it, vi } from "vitest";
import { parseRememberedDecision } from "@/lib/projects/start/decision-memory";
import { confirmStillValid, evalResetOnExploreStart } from "./workflow-guards";

const sent = { brand: "zynava", source: "Story about capsules.", pick: 0, exploreGen: 4 };

describe("confirmStillValid", () => {
  it("accepts when the workflow snapshot is unchanged", () => {
    expect(confirmStillValid(2, sent, 2, sent)).toBe(true);
  });

  it("rejects after the company changes", () => {
    expect(confirmStillValid(2, sent, 2, { ...sent, brand: "biznuvita" })).toBe(false);
  });

  it("rejects after the story changes", () => {
    expect(confirmStillValid(2, sent, 2, { ...sent, source: "Different story." })).toBe(false);
  });

  it("rejects after the selected headline changes", () => {
    expect(confirmStillValid(2, sent, 2, { ...sent, pick: 1 })).toBe(false);
  });

  it("rejects after a new explore bumps the generation", () => {
    expect(confirmStillValid(2, sent, 2, { ...sent, exploreGen: 5 })).toBe(false);
  });

  it("rejects when selection returns to the same index but confirm was superseded", () => {
    expect(confirmStillValid(2, sent, 5, sent)).toBe(false);
  });
});

describe("evalResetOnExploreStart", () => {
  it("clears evaluation busy state for a new explore", () => {
    expect(evalResetOnExploreStart()).toEqual({ evalBusy: false, evaluation: null, evalFor: null });
  });
});

type ConfirmOutcome = { applied: boolean; projectId: string | null; err: string | null; saving: boolean };

/** Mirrors confirmTopic guard logic for regression tests with delayed fetch. */
async function simulateConfirm(
  deps: {
    confirmReq: { current: number };
    exploreReq: { current: number };
    live: { brand: string; source: string; pick: number | null };
    fetch: () => Promise<{ ok: boolean; id?: string; error?: string }>;
  },
): Promise<ConfirmOutcome> {
  const mine = ++deps.confirmReq.current;
  const sent = {
    brand: deps.live.brand,
    source: deps.live.source,
    pick: deps.live.pick ?? -1,
    exploreGen: deps.exploreReq.current,
  };
  if (deps.live.pick === null) {
    return { applied: false, projectId: null, err: null, saving: false };
  }
  let saving = true;
  let projectId: string | null = null;
  let err: string | null = null;
  const still = () => {
    const p = deps.live.pick;
    if (p === null) return false;
    return confirmStillValid(mine, sent, deps.confirmReq.current, {
      brand: deps.live.brand,
      source: deps.live.source,
      pick: p,
      exploreGen: deps.exploreReq.current,
    });
  };
  try {
    const r = await deps.fetch();
    if (!still()) return { applied: false, projectId, err, saving: mine === deps.confirmReq.current ? false : saving };
    if (!r.ok || !r.id) {
      err = r.error ?? "Could not save this topic.";
      return { applied: false, projectId, err, saving: false };
    }
    projectId = r.id;
    return { applied: true, projectId, err, saving: false };
  } catch {
    if (still()) err = "Could not save this topic.";
    return { applied: false, projectId, err, saving: mine === deps.confirmReq.current ? false : saving };
  } finally {
    if (mine === deps.confirmReq.current) saving = false;
  }
}

type EvalOutcome = { topics: string[] | null; err: string | null; evalBusy: boolean };

async function simulateEvalThenExplore(
  exploreReq: { current: number },
  keyAtStart: string,
  currentKey: () => string,
  fetchEval: () => Promise<{ ok: boolean; topics?: string[]; error?: string }>,
  startExplore: () => void,
): Promise<EvalOutcome> {
  const mine = exploreReq.current;
  let evalBusy = true;
  let topics: string[] | null = null;
  let err: string | null = null;
  const evalPromise = (async () => {
    try {
      const r = await fetchEval();
      if (mine !== exploreReq.current || keyAtStart !== currentKey()) {
        return;
      }
      if (!r.ok) {
        err = r.error ?? "Could not evaluate topics.";
        return;
      }
      topics = r.topics ?? null;
    } catch {
      if (mine === exploreReq.current) err = "Could not evaluate topics.";
    } finally {
      if (mine === exploreReq.current) evalBusy = false;
    }
  })();
  startExplore();
  if (mine !== exploreReq.current) {
    evalBusy = evalResetOnExploreStart().evalBusy;
  }
  await evalPromise;
  return { topics, err, evalBusy };
}

describe("delayed confirmation responses", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not apply a late success after the company changes during confirmation", async () => {
    const confirmReq = { current: 0 };
    const exploreReq = { current: 4 };
    const live = { brand: "zynava", source: sent.source, pick: 0 };
    let resolve!: (v: { ok: boolean; id: string }) => void;
    const fetch = () => new Promise<{ ok: boolean; id?: string }>((r) => { resolve = r; });
    const pending = simulateConfirm({ confirmReq, exploreReq, live, fetch });
    live.brand = "biznuvita";
    exploreReq.current += 1;
    confirmReq.current += 1;
    resolve({ ok: true, id: "stale-project" });
    const out = await pending;
    expect(out.applied).toBe(false);
    expect(out.projectId).not.toBe("stale-project");
  });

  it("does not apply a late success after the story changes during confirmation", async () => {
    const confirmReq = { current: 0 };
    const exploreReq = { current: sent.exploreGen };
    const live = { brand: sent.brand, source: sent.source, pick: sent.pick };
    let resolve!: (v: { ok: boolean; id: string }) => void;
    const fetch = () => new Promise<{ ok: boolean; id?: string }>((r) => { resolve = r; });
    const pending = simulateConfirm({ confirmReq, exploreReq, live, fetch });
    live.source = "Edited story.";
    exploreReq.current += 1;
    confirmReq.current += 1;
    resolve({ ok: true, id: "stale-project" });
    const out = await pending;
    expect(out.applied).toBe(false);
  });

  it("does not apply a late success after the headline changes during confirmation", async () => {
    const confirmReq = { current: 0 };
    const exploreReq = { current: sent.exploreGen };
    const live = { brand: sent.brand, source: sent.source, pick: sent.pick };
    let resolve!: (v: { ok: boolean; id: string }) => void;
    const fetch = () => new Promise<{ ok: boolean; id?: string }>((r) => { resolve = r; });
    const pending = simulateConfirm({ confirmReq, exploreReq, live, fetch });
    confirmReq.current += 1;
    live.pick = 1;
    resolve({ ok: true, id: "stale-project" });
    const out = await pending;
    expect(out.applied).toBe(false);
  });

  it("does not resurrect an obsolete confirm after changing away and back to the same headline", async () => {
    const confirmReq = { current: 0 };
    const exploreReq = { current: sent.exploreGen };
    const live = { brand: sent.brand, source: sent.source, pick: sent.pick };
    let resolve!: (v: { ok: boolean; id: string }) => void;
    const fetch = () => new Promise<{ ok: boolean; id?: string }>((r) => { resolve = r; });
    const pending = simulateConfirm({ confirmReq, exploreReq, live, fetch });
    confirmReq.current += 1;
    live.pick = 2;
    confirmReq.current += 1;
    live.pick = 0;
    resolve({ ok: true, id: "stale-project" });
    const out = await pending;
    expect(out.applied).toBe(false);
  });
});

describe("delayed evaluation responses", () => {
  it("does not update topics or leave eval busy after a new explore starts", async () => {
    const exploreReq = { current: 1 };
    const key = "zynava|story";
    let resolve!: (v: { ok: boolean; topics: string[] }) => void;
    const fetchEval = () => new Promise<{ ok: boolean; topics: string[] }>((r) => { resolve = r; });
    const pending = simulateEvalThenExplore(
      exploreReq,
      key,
      () => key,
      fetchEval,
      () => {
        exploreReq.current += 1;
      },
    );
    resolve({ ok: true, topics: ["stale-a", "stale-b", "stale-c"] });
    const out = await pending;
    expect(out.topics).toBeNull();
    expect(out.err).toBeNull();
    expect(out.evalBusy).toBe(false);
  });

  it("does not show a stale error on the new exploration", async () => {
    const exploreReq = { current: 3 };
    const key = "zynava|new";
    let resolve!: (v: { ok: boolean; error: string }) => void;
    const fetchEval = () => new Promise<{ ok: boolean; error: string }>((r) => { resolve = r; });
    const pending = simulateEvalThenExplore(
      exploreReq,
      key,
      () => key,
      fetchEval,
      () => {
        exploreReq.current += 1;
      },
    );
    resolve({ ok: false, error: "Sol timed out." });
    const out = await pending;
    expect(out.err).toBeNull();
    expect(out.evalBusy).toBe(false);
  });
});

describe("session restoration", () => {
  it("still parses a stored decision for the Start Project workflow", () => {
    const raw = JSON.stringify({
      brandId: "zynava",
      source: "Capsules vs Powders",
      topics: ["A", "B", "C"],
      pick: 1,
      decisionId: "decision-aabbccdd",
      projectId: "proj-1",
      solRecommendedId: null,
    });
    const saved = parseRememberedDecision(raw);
    expect(saved?.brandId).toBe("zynava");
    expect(saved?.pick).toBe(1);
    expect(saved?.projectId).toBe("proj-1");
  });
});