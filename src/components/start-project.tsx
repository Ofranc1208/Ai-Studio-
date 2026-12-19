"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Brand } from "@/lib/brands/brands";
import type { ExploreResult } from "@/lib/projects/start/discover";
import type { InspireResult } from "@/lib/projects/start/inspire";
import type { EvalResult } from "@/lib/projects/start/evaluate";
import { TOPIC_TEXT_MAX } from "@/lib/projects/start/text";
import { LAST_BRAND_COOKIE } from "@/lib/projects/home";
import { parseRememberedDecision } from "@/lib/projects/start/decision-memory";
import type { ClaimDecision } from "@/lib/projects/research-files/document";
import type { BriefView } from "./research-brief";
import { ContentStage } from "./creative-studio/content-stage";
import { FIRST_PLATFORM, type PlatformSlug } from "./creative-studio/platforms/platform-list";
import { ReviewStage } from "./creative-studio/review-stage";
import { StageGate } from "./creative-studio/stage-gate";
import { StageTabs } from "./creative-studio/stage-tabs";
import { nextStage, STAGES, stageStates, type StageId } from "./creative-studio/stages";
import { storyStep, storyStepHint, storyStepLabel } from "./creative-studio/story-step";
import { CONTINUE_PILL, WorkspaceFooter } from "./creative-studio/workspace-footer";
import { BrandMenu } from "./start-project-files/brand-menu";
import { BriefDocumentControls } from "./start-project-files/brief-document";
import { shownBrief } from "./start-project-files/brief-status";
import { BriefWorkspace } from "./start-project-files/brief-workspace";
import { ContentDevelopment } from "./start-project-files/content-development";
import { CreativeFoundation } from "./start-project-files/creative-foundation";
import { readDecisionRaw, writeDecision } from "./start-project-files/decision-session";
import { StoryField } from "./start-project-files/story-field";
import { TopicResults } from "./start-project-files/topic-results";
import { confirmStillValid, evalResetOnExploreStart } from "./start-project-files/workflow-guards";
import { StoryLibrary } from "./start-project-files/story-library";
import {
  ACTIVE_STORY_SESSION_KEY,
  applySavedStory,
  snapshotToPatch,
  type StoryWorkspaceSnapshot,
} from "./start-project-files/story-persist";
import type { SavedStory } from "@/lib/stories/schema";

function remember(id: string) {
  document.cookie = `${LAST_BRAND_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=31536000; SameSite=Lax`;
}

function exploreKey(brandId: string, idea: string) {
  return `${brandId}|${idea.replace(/\s+/g, " ").trim().toLowerCase()}`;
}

/**
 * Creative Studio: Story → Master Brief → Content → Review.
 * This file owns the workflow state. start-project-files/ draws the Story and Master Brief
 * stages; creative-studio/ draws the stage tabs, Content (platform modules), and Review.
 * See docs/03-studios/creative-studio.md.
 */
export function StartProject({
  brands: initialBrands,
  initialBrand,
  initialStoryId = null,
}: {
  brands: Brand[];
  initialBrand: string;
  initialStoryId?: string | null;
}) {
  const [brands, setBrands] = useState(initialBrands);
  const [brand, setBrand] = useState(initialBrand);
  const [source, setSource] = useState("");
  const [direction, setDirection] = useState("");
  const [storyOrigin, setStoryOrigin] = useState<"" | "model" | "owner">("");
  const [explore, setExplore] = useState<ExploreResult | null>(null);
  const [exploredFor, setExploredFor] = useState<string | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [titleViewIndex, setTitleViewIndex] = useState(0);
  const [evaluation, setEvaluation] = useState<EvalResult | null>(null);
  const [evalFor, setEvalFor] = useState<string | null>(null);
  const [evalBusy, setEvalBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [inspireBusy, setInspireBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [brief, setBrief] = useState<BriefView | null>(null);
  const [draft, setDraft] = useState<BriefView | null>(null);
  const [claimDecisions, setClaimDecisions] = useState<ClaimDecision[]>([]);
  const [briefLoad, setBriefLoad] = useState<{ id: string; failed: boolean } | null>(null);
  const [researchBusy, setResearchBusy] = useState(false);
  const [savedDecisionId, setSavedDecisionId] = useState<string | null>(null);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryBrandFilter, setLibraryBrandFilter] = useState("");
  const [hydrating, setHydrating] = useState(Boolean(initialStoryId));
  const libraryHydrated = useRef(false);
  const [blockSessionRestore, setBlockSessionRestore] = useState(Boolean(initialStoryId));
  /** Presentation only: which stage is in front. Switching never fetches or regenerates. */
  const [stage, setStage] = useState<StageId>("story");
  /** Presentation only: the platform shown in the Content stage. */
  const [platform, setPlatform] = useState<PlatformSlug>(FIRST_PLATFORM);
  const [shortsHandoff, setShortsHandoff] = useState(false);
  const [continueSignal, setContinueSignal] = useState(0);
  const [intel, setIntel] = useState({ brand: initialBrand, approved: false });
  const intelApproved = intel.brand === brand && intel.approved;
  const storedRaw = useSyncExternalStore(() => () => {}, readDecisionRaw, () => "");
  const [appliedStore, setAppliedStore] = useState("");
  if (!blockSessionRestore && storedRaw && storedRaw !== appliedStore) {
    setAppliedStore(storedRaw);
    const saved = parseRememberedDecision(storedRaw);
    if (saved) {
      setBrand(saved.brandId);
      setSource(saved.source);
      setExplore({ topics: saved.topics, source: "model" });
      setExploredFor(exploreKey(saved.brandId, saved.source));
      setPick(saved.pick);
      setSavedDecisionId(saved.decisionId);
      setProjectId(saved.projectId);
      if (saved.projectId) setStage("brief");
    }
  }
  const box = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const exploreReq = useRef(0);
  const confirmReq = useRef(0);
  const inspireReq = useRef(0);
  const researchFor = useRef<string | null>(null);
  const researchFlight = useRef(false);
  const live = useRef({ brand, source, projectId, pick: pick as number | null });
  const brandName = brands.find((b) => b.id === brand)?.name ?? brand;
  const shownDocument = shownBrief(brief, draft);

  const currentKey = useMemo(() => exploreKey(brand, source), [brand, source]);
  const exploreFresh = exploredFor === currentKey && explore !== null;
  const topicKey = exploreFresh && explore?.topics.length === 3 ? `${currentKey}|${explore.topics.join("\n")}` : null;
  const evalFresh = topicKey !== null && evalFor === topicKey && evaluation !== null;

  useEffect(() => {
    live.current = { brand, source, projectId, pick };
  }, [brand, source, projectId, pick]);

  const workspaceSnapshot = useMemo((): StoryWorkspaceSnapshot => ({
    activeStoryId,
    brandId: brand,
    source,
    storyOrigin,
    ownerDirection: direction,
    explore,
    exploredFor,
    evaluation,
    evalFor,
    pick,
    titleViewIndex,
    savedDecisionId,
    projectId,
    stage,
    solRecommendedId: evalFresh ? evaluation?.recommendedId ?? null : null,
  }), [
    activeStoryId, brand, source, storyOrigin, direction, explore, exploredFor, evaluation, evalFor,
    pick, titleViewIndex, savedDecisionId, projectId, stage, evalFresh, evaluation,
  ]);

  async function hydrateFromSaved(story: SavedStory) {
    const applied = applySavedStory(story);
    setBlockSessionRestore(true);
    writeDecision(null);
    setAppliedStore("");
    setBrand(applied.brandId);
    remember(applied.brandId);
    setSource(applied.source);
    setStoryOrigin(applied.storyOrigin);
    setDirection(applied.direction);
    setExplore(applied.explore);
    setExploredFor(applied.exploredFor);
    setEvaluation(applied.evaluation);
    setEvalFor(applied.evalFor);
    setPick(applied.pick);
    setTitleViewIndex(applied.titleViewIndex);
    setProjectId(applied.projectId);
    setSavedDecisionId(applied.savedDecisionId);
    setStage(applied.stage);
    setActiveStoryId(applied.activeStoryId);
    try {
      sessionStorage.setItem(ACTIVE_STORY_SESSION_KEY, applied.activeStoryId);
    } catch {
      /* private tab */
    }
    setErr(null);
  }

  async function loadStoryById(id: string) {
    setHydrating(true);
    try {
      const r = await fetch(`/api/stories/${encodeURIComponent(id)}`);
      const j = (await r.json()) as { story?: SavedStory; error?: string };
      if (!r.ok || !j.story) { setErr(j.error ?? "Could not open that story."); return; }
      await hydrateFromSaved(j.story);
    } finally {
      setHydrating(false);
    }
  }

  async function syncStoryToLibrary() {
    if (!source.trim() && !explore) return;
    const patch = snapshotToPatch(workspaceSnapshot);
    if (activeStoryId) {
      await fetch(`/api/stories/${encodeURIComponent(activeStoryId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      return;
    }
    const id = crypto.randomUUID();
    const r = await fetch("/api/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...patch, id }),
    });
    const j = (await r.json()) as { story?: SavedStory };
    if (r.ok && j.story) {
      setActiveStoryId(j.story.id);
      try {
        sessionStorage.setItem(ACTIVE_STORY_SESSION_KEY, j.story.id);
      } catch {
        /* private tab */
      }
    }
  }

  useEffect(() => {
    if (libraryHydrated.current || !initialStoryId) return;
    libraryHydrated.current = true;
    void (async () => {
      await fetch("/api/stories?importGodnose=1");
      await loadStoryById(initialStoryId);
    })();
  }, [initialStoryId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (hydrating) return;
      if (!source.trim() && !explore) return;
      void syncStoryToLibrary().catch(() => undefined);
    }, 900);
    return () => window.clearTimeout(t);
  }, [workspaceSnapshot, hydrating]);

  function requestNewStory() {
    const dirty = source.trim().length > 0 || explore !== null || pick !== null || projectId !== null;
    if (dirty && !window.confirm("Start a new story? Your current work stays in the Story library.")) return;
    setBlockSessionRestore(false);
    clearExplore();
    setDirection("");
    setStoryOrigin("");
    setSource("");
    setActiveStoryId(null);
    setStage("story");
    try {
      sessionStorage.removeItem(ACTIVE_STORY_SESSION_KEY);
    } catch {
      /* private tab */
    }
    box.current?.focus();
  }

  useEffect(() => {
    let gone = false;
    void fetch(`/api/brands/${brand}/research`)
      .then(async (r) => {
        if (gone) return;
        if (!r.ok) { setIntel({ brand, approved: false }); return; }
        const j = (await r.json()) as { hasApproved?: boolean };
        if (!gone) setIntel({ brand, approved: Boolean(j.hasApproved) });
      })
      .catch(() => { if (!gone) setIntel({ brand, approved: false }); });
    return () => { gone = true; };
  }, [brand]);

  useEffect(() => {
    if (!projectId || briefLoad?.id === projectId) return;
    let gone = false;
    void fetch(`/api/projects/${projectId}/research`).then(async (r) => {
      if (gone) return;
      if (!r.ok) {
        setBriefLoad({ id: projectId, failed: true });
        return;
      }
      const both = (await r.json()) as { current: BriefView | null; draft: BriefView | null; claims?: ClaimDecision[] };
      setBrief(both.current);
      setDraft(both.draft);
      setClaimDecisions(both.claims ?? []);
      setBriefLoad({ id: projectId, failed: false });
    }).catch(() => {
      if (!gone) setBriefLoad({ id: projectId, failed: true });
    });
    return () => { gone = true; };
  }, [projectId, briefLoad]);

  function showStage(next: StageId) {
    setStage(next);
    window.scrollTo({ top: 0 });
  }

  function openProductionManager() {
    setPlatform("youtube-shorts");
    showStage("content");
    setContinueSignal((current) => current + 1);
  }

  function forgetDecision() {
    setSavedDecisionId(null);
    writeDecision(null);
  }

  function clearExplore() {
    exploreReq.current += 1;
    confirmReq.current += 1;
    inspireReq.current += 1;
    researchFor.current = null;
    live.current = { ...live.current, projectId: null };
    setBusy(false);
    setSaving(false);
    setEvalBusy(false);
    setInspireBusy(false);
    setResearchBusy(false);
    setExplore(null);
    setExploredFor(null);
    setPick(null);
    setTitleViewIndex(0);
    setEvaluation(null);
    setEvalFor(null);
    setProjectId(null);
    setBrief(null);
    setDraft(null);
    setClaimDecisions([]);
    setBriefLoad(null);
    forgetDecision();
  }

  function pickBrand(id: string) {
    live.current = { ...live.current, brand: id };
    setBrand(id);
    remember(id);
    clearExplore();
    box.current?.focus();
  }

  function applySource(next: string, origin?: "" | "model" | "owner") {
    if (next.length > TOPIC_TEXT_MAX) {
      setErr(`That source is ${next.length.toLocaleString()} characters. The limit is ${TOPIC_TEXT_MAX.toLocaleString()}. It was not shortened.`);
      return;
    }
    live.current = { ...live.current, source: next };
    setSource(next);
    if (origin !== undefined) setStoryOrigin(origin);
    setErr(null);
    clearExplore();
  }

  async function addBrand(name: string): Promise<boolean> {
    if (!name.trim()) return false;
    const r = await fetch("/api/brands", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    const j = (await r.json().catch(() => ({}))) as { brand?: Brand; error?: string };
    if (!r.ok || !j.brand) { setErr(j.error ?? "Could not add the brand."); return false; }
    setBrands((l) => (l.some((b) => b.id === j.brand!.id) ? l : [...l, j.brand!]));
    pickBrand(j.brand.id);
    return true;
  }

  async function onUpload(file: File | undefined) {
    if (!file) return;
    const name = file.name.toLowerCase();
    if (!name.endsWith(".txt") && !name.endsWith(".md") && !name.endsWith(".markdown")) {
      setErr("Upload a plain-text (.txt) or Markdown (.md) file.");
      return;
    }
    const text = (await file.text()).replace(/^\uFEFF/, "");
    if (text.trim().length < 3) { setErr("That file has no usable text."); return; }
    applySource(text, "");
    if (fileRef.current) fileRef.current.value = "";
  }

  async function runInspire() {
    if (!intelApproved) {
      setErr("Approve business intelligence for this brand before creating a story.");
      return;
    }
    if (source.trim().length > 0) {
      const ok = window.confirm("Replace the text in the topic field with a new story concept?");
      if (!ok) return;
    }
    const mine = ++inspireReq.current;
    const sentBrand = brand;
    const sentSource = source;
    setInspireBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/projects/inspire", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ brandId: sentBrand, direction }) });
      const j = (await r.json().catch(() => ({}))) as InspireResult & { error?: string };
      const current = mine === inspireReq.current && live.current.brand === sentBrand && live.current.source === sentSource;
      if (!current) return;
      if (!r.ok) { setErr(j.error ?? "Could not fetch inspiration."); return; }
      if (!j.direction?.trim() || j.source !== "model") {
        setErr(j.note ?? "The model did not return a usable story concept.");
        return;
      }
      applySource(j.direction, "model");
      box.current?.focus();
      window.setTimeout(() => void syncStoryToLibrary().catch(() => undefined), 0);
    } catch {
      if (mine === inspireReq.current) setErr("Could not fetch inspiration.");
    } finally {
      if (mine === inspireReq.current) setInspireBusy(false);
    }
  }

  async function runExplore() {
    if (!storyOrigin || source.trim().length < 3) {
      setErr("Mark the text as the story before generating titles.");
      box.current?.focus();
      return;
    }
    const mine = ++exploreReq.current;
    const key = currentKey;
    const evalReset = evalResetOnExploreStart();
    setEvalBusy(evalReset.evalBusy);
    setEvaluation(evalReset.evaluation);
    setEvalFor(evalReset.evalFor);
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/projects/explore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idea: source, brandId: brand }) });
      const j = (await r.json().catch(() => ({}))) as ExploreResult & { error?: string };
      if (mine !== exploreReq.current) return;
      if (!r.ok) { setErr(j.error ?? "Could not explore topics."); return; }
      forgetDecision();
      live.current = { ...live.current, projectId: null };
      setPick(null);
      setTitleViewIndex(0);
      setProjectId(null);
      setBrief(null);
      setDraft(null);
      setClaimDecisions([]);
      setBriefLoad(null);
      setEvaluation(null);
      setEvalFor(null);
      setExplore(j);
      setExploredFor(key);
      void syncStoryToLibrary().catch(() => undefined);
    } catch {
      if (mine === exploreReq.current) setErr("Could not explore topics.");
    } finally {
      if (mine === exploreReq.current) setBusy(false);
    }
  }

  function choose(index: number) {
    if (index === pick && savedDecisionId) return;
    confirmReq.current += 1;
    setSaving(false);
    setPick(index);
    forgetDecision();
    live.current = { ...live.current, projectId: null };
    setProjectId(null);
    setBrief(null);
    setDraft(null);
    setClaimDecisions([]);
    setBriefLoad(null);
    void syncStoryToLibrary().catch(() => undefined);
  }

  function storeDecision(decisionId: string, nextProjectId: string | null) {
    if (pick === null || !explore || explore.topics.length !== 3) return;
    writeDecision({
      brandId: brand,
      source,
      topics: explore.topics,
      pick,
      decisionId,
      projectId: nextProjectId,
      solRecommendedId: evalFresh ? evaluation?.recommendedId ?? null : null,
    });
  }

  async function confirmTopic() {
    if (pick === null || !explore?.topics[pick]) return;
    const mine = ++confirmReq.current;
    const sent = { brand, source, pick, exploreGen: exploreReq.current };
    const headline = explore.topics[pick]!;
    const decisionId = savedDecisionId ?? crypto.randomUUID();
    const solRecommendedId = evalFresh ? evaluation?.recommendedId ?? null : null;
    setSavedDecisionId(decisionId);
    setSaving(true);
    setErr(null);
    const still = () => {
      const p = live.current.pick;
      if (p === null) return false;
      return confirmStillValid(mine, sent, confirmReq.current, {
        brand: live.current.brand,
        source: live.current.source,
        pick: p,
        exploreGen: exploreReq.current,
      });
    };
    try {
      const r = await fetch("/api/projects/confirm-topic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: headline,
          brandId: sent.brand,
          decisionId,
          displayName: headline.slice(0, 80),
          ...(storyOrigin ? { originalTopic: sent.source, storyOrigin } : {}),
          ...(direction.trim() ? { ownerDirection: direction.trim() } : {}),
          lunaTopics: explore.topics,
          solRecommendedId,
        }),
      });
      const j = (await r.json()) as { id?: string; error?: string };
      if (!still()) return;
      if (!r.ok || !j.id) { setErr(j.error ?? "Could not save this topic."); return; }
      live.current = { ...live.current, projectId: j.id };
      setProjectId(j.id);
      storeDecision(decisionId, j.id);
      showStage("brief");
      void syncStoryToLibrary().catch(() => undefined);
    } catch {
      if (still()) setErr("Could not save this topic.");
    } finally {
      if (mine === confirmReq.current) setSaving(false);
    }
  }

  function researchTopic(revisionNote?: string): boolean {
    if (!projectId || researchFlight.current) return false;
    const requestedId = projectId;
    researchFlight.current = true;
    researchFor.current = requestedId;
    setResearchBusy(true);
    setErr(null);
    void runResearch(requestedId, revisionNote);
    return true;
  }

  async function runResearch(requestedId: string, revisionNote?: string) {
    try {
      const credibilityNote = evalFresh && pick !== null ? evaluation?.topics[pick]?.credibilityNote?.trim() ?? "" : "";
      const r = await fetch(`/api/projects/${requestedId}/research`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          external: true,
          ...(credibilityNote ? { credibilityNote } : {}),
          ...(revisionNote ? { revisionNote } : {}),
        }),
      });
      const j = (await r.json()) as { brief?: BriefView; error?: string };
      if (researchFor.current !== requestedId || live.current.projectId !== requestedId) return;
      if (!r.ok || !j.brief) { setErr(j.error ?? "The brief did not finish."); return; }
      const saved = await fetch(`/api/projects/${requestedId}/research`);
      if (researchFor.current !== requestedId || live.current.projectId !== requestedId) return;
      const both = (await saved.json()) as { current: BriefView | null; draft: BriefView | null; claims?: ClaimDecision[] };
      setBrief(both.current);
      setDraft(both.draft);
      setClaimDecisions(both.claims ?? []);
    } catch {
      if (researchFor.current === requestedId && live.current.projectId === requestedId) setErr("The brief did not finish.");
    } finally {
      researchFlight.current = false;
      if (researchFor.current === requestedId) setResearchBusy(false);
    }
  }

  async function runEval() {
    if (!exploreFresh || !explore || explore.topics.length !== 3 || !topicKey) return;
    const mine = exploreReq.current;
    const key = topicKey;
    setEvalBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/projects/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: source, brandId: brand, topics: explore.topics }),
      });
      const j = (await r.json().catch(() => ({}))) as EvalResult & { error?: string };
      if (mine !== exploreReq.current || key !== topicKey) return;
      if (!r.ok) { setErr(j.error ?? "Could not evaluate topics."); return; }
      setEvaluation(j);
      setEvalFor(key);
      if (j.recommendedId) {
        const idx = Number(j.recommendedId) - 1;
        if (idx >= 0 && idx <= 2) setTitleViewIndex(idx);
      }
      void syncStoryToLibrary().catch(() => undefined);
    } catch {
      if (mine === exploreReq.current) setErr("Could not evaluate topics.");
    } finally {
      if (mine === exploreReq.current) setEvalBusy(false);
    }
  }

  const pickedTitle = projectId && pick !== null && exploreFresh ? explore?.topics[pick] : undefined;
  const confirmedTitle = pickedTitle || (projectId && brief?.status === "approved" && brief.topic.trim() ? brief.topic.trim() : undefined);
  const errorLine = err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null;

  const storyConfirmed = Boolean(confirmedTitle);
  const states = stageStates({ storyConfirmed, briefStatus: brief?.status ?? null });
  const stateOf = (id: StageId) => states.find((x) => x.id === id)!;
  const following = nextStage(stage);
  const followingState = following ? stateOf(following) : null;
  const briefApproved = stateOf("content").open;
  const step = storyStep({
    titlesReady: Boolean(exploreFresh && explore && explore.topics.length === 3),
    pick,
    confirmed: storyConfirmed,
  });
  const stepHint = storyStepHint(step);
  const viewedTitleId = String(titleViewIndex + 1).padStart(2, "0");
  const gateNeeds = (id: StageId) => (!storyConfirmed && stepHint ? stepHint : stateOf(id).needs);
  const gateAction = (id: StageId, label: string) => (
    <button type="button" onClick={() => showStage(id)} className="btn-secondary h-9 px-4 text-sm">{label}</button>
  );
  const panel = (id: StageId) => ({ role: "tabpanel" as const, id: `stage-panel-${id}`, "aria-labelledby": `stage-tab-${id}`, hidden: stage !== id });

  return (
    <div className="w-full space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">Creative Studio</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={requestNewStory} className="btn-secondary h-9 px-3 text-sm">New story</button>
          <button type="button" onClick={() => setLibraryOpen(true)} className="btn-secondary h-9 px-3 text-sm">Story library</button>
          <span className="rounded-full border border-ink-600 px-3 py-1 text-xs font-medium text-zinc-300" title="Company">{brandName}</span>
        </div>
      </header>

      <StoryLibrary
        open={libraryOpen}
        brands={brands.map((b) => ({ id: b.id, name: b.name ?? b.id }))}
        brandFilter={libraryBrandFilter}
        onBrandFilter={setLibraryBrandFilter}
        onClose={() => setLibraryOpen(false)}
        activeId={activeStoryId}
        onOpen={(id) => {
          setLibraryOpen(false);
          void loadStoryById(id);
        }}
      />

      <StageTabs active={stage} states={states} onSelect={showStage} />

      <div className="panel space-y-6 p-4 sm:p-6 lg:p-8">
        <div {...panel("story")}>
          <div className="space-y-5">
            <h2 className="text-xl font-medium tracking-tight text-zinc-100">What story are we telling today?</h2>
            <StoryField
              source={source}
              direction={direction}
              storyMarked={storyOrigin === "model" || storyOrigin === "owner"}
              storyOrigin={storyOrigin}
              titlesVisible={exploreFresh}
              intelApproved={intelApproved}
              inspireBusy={inspireBusy}
              busy={busy}
              saving={saving}
              onSource={(next) => applySource(next)}
              onDirection={setDirection}
              onMarkStory={(marked) => setStoryOrigin(marked ? (storyOrigin === "model" ? "model" : "owner") : "")}
              onUpload={(file) => void onUpload(file)}
              onInspire={() => void runInspire()}
              onExplore={() => void runExplore()}
              inputRef={box}
              fileRef={fileRef}
            >
              <BrandMenu brands={brands} brandId={brand} brandName={brandName} onPick={pickBrand} onAdd={addBrand} />
            </StoryField>

            {exploreFresh && explore ? (
              <TopicResults
                key={topicKey ?? currentKey}
                explore={explore}
                viewIndex={titleViewIndex}
                onViewChange={setTitleViewIndex}
                evaluation={evaluation}
                evalFresh={evalFresh}
                pick={pick}
                evalBusy={evalBusy}
                busy={busy}
                saving={saving}
                projectId={projectId}
                onChoose={choose}
                onEvaluate={() => void runEval()}
                onConfirm={() => void confirmTopic()}
              />
            ) : null}

            {stage === "story" ? errorLine : null}
          </div>
        </div>

        <div {...panel("brief")}>
          {projectId && pick !== null && confirmedTitle ? (
            <BriefWorkspace
              tools={shownDocument ? (
                <BriefDocumentControls
                  brief={shownDocument}
                  company={brandName}
                  projectId={projectId}
                  claimDecisions={claimDecisions}
                />
              ) : null}
              foundation={
                <CreativeFoundation
                  title={confirmedTitle}
                  pick={pick}
                  story={source}
                  storyOrigin={storyOrigin}
                  direction={direction}
                  brandName={brandName}
                  evaluation={evaluation}
                  evalFresh={evalFresh}
                />
              }
              development={
                <ContentDevelopment
                  projectId={projectId}
                  brief={brief}
                  draft={draft}
                  claimDecisions={claimDecisions}
                  researchBusy={researchBusy}
                  briefPending={Boolean(projectId) && briefLoad?.id !== projectId}
                  loadFailed={briefLoad?.id === projectId && briefLoad.failed}
                  onResearch={(revisionNote) => researchTopic(revisionNote)}
                  onReload={() => setBriefLoad(null)}
                  onBriefChange={(next) => {
                    setBrief(next.current);
                    setDraft(next.draft);
                    if (next.claims) setClaimDecisions(next.claims);
                  }}
                  error={err}
                />
              }
            />
          ) : (
            <StageGate title="Master Brief" needs={gateNeeds("brief")} action={gateAction("story", "Go to Story")} />
          )}
        </div>

        <div {...panel("content")}>
          {briefApproved && brief && confirmedTitle ? (
            <ContentStage context={{ title: confirmedTitle, brandName, brief }} platform={platform} onPlatform={setPlatform} projectId={projectId} continueSignal={continueSignal} onVisualHandoff={setShortsHandoff} />
          ) : (
            <StageGate
              title="Content"
              needs={gateNeeds("content")}
              action={storyConfirmed ? gateAction("brief", "Go to Master Brief") : gateAction("story", "Go to Story")}
            />
          )}
        </div>

        <div {...panel("review")}>
          {projectId && confirmedTitle ? (
            <ReviewStage
              title={confirmedTitle}
              brief={brief}
              draft={draft}
              projectId={projectId}
              onOpenPlatform={(slug) => { setPlatform(slug); showStage("content"); }}
            />
          ) : (
            <StageGate title="Review" needs={gateNeeds("review")} action={gateAction("story", "Go to Story")} />
          )}
        </div>

        <WorkspaceFooter
          context={STAGES.find((x) => x.id === stage)!.context}
          hint={!storyConfirmed && stepHint ? stepHint : followingState && !followingState.open ? followingState.needs : undefined}
          action={
            !storyConfirmed && step === "select" ? (
              <button type="button" onClick={() => choose(titleViewIndex)} className={CONTINUE_PILL}>
                {storyStepLabel(step, viewedTitleId)}
              </button>
            ) : !storyConfirmed && step === "confirm" ? (
              <button type="button" onClick={() => void confirmTopic()} disabled={busy || saving} className={CONTINUE_PILL}>
                {saving ? "Saving…" : storyStepLabel(step, viewedTitleId)}
              </button>
            ) : platform === "youtube-shorts" && shortsHandoff && projectId && (stage === "content" || stage === "review") ? (
              <span className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={openProductionManager} className={CONTINUE_PILL}>Continue →</button>
                <Link href={`/projects/${projectId}`} className="btn-ghost text-xs">Advanced: Productions</Link>
              </span>
            ) : following ? (
              <button
                type="button"
                onClick={() => showStage(following)}
                disabled={!followingState?.open}
                className={CONTINUE_PILL}
              >
                Continue →
              </button>
            ) : briefApproved && projectId && platform === "youtube-shorts" && stage === "review" ? (
              <span className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => { setPlatform("youtube-shorts"); showStage("content"); }} className={CONTINUE_PILL}>Continue →</button>
                <Link href={`/projects/${projectId}`} className="btn-ghost text-xs">Advanced: Productions</Link>
              </span>
            ) : briefApproved && projectId ? (
              <Link href={`/projects/${projectId}`} className={CONTINUE_PILL}>Continue to Productions →</Link>
            ) : null
          }
        />
      </div>
    </div>
  );
}
