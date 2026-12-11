"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Brand } from "@/lib/brands/brands";
import type { ExploreResult } from "@/lib/projects/start/discover";
import type { InspireResult } from "@/lib/projects/start/inspire";
import type { EvalResult } from "@/lib/projects/start/evaluate";
import { TOPIC_TEXT_MAX } from "@/lib/projects/start/text";
import { LAST_BRAND_COOKIE } from "@/lib/projects/home";
import { parseRememberedDecision } from "@/lib/projects/start/decision-memory";
import type { BriefView } from "./research-brief";
import { BrandMenu } from "./start-project-files/brand-menu";
import { readDecisionRaw, writeDecision } from "./start-project-files/decision-session";
import { StoryField } from "./start-project-files/story-field";
import { TopicResults } from "./start-project-files/topic-results";
import { confirmStillValid, evalResetOnExploreStart } from "./start-project-files/workflow-guards";

function remember(id: string) {
  document.cookie = `${LAST_BRAND_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=31536000; SameSite=Lax`;
}

function exploreKey(brandId: string, idea: string) {
  return `${brandId}|${idea.replace(/\s+/g, " ").trim().toLowerCase()}`;
}

/**
 * Creative Studio: story, three headlines, the owner's choice, then the brief.
 * This file owns the workflow state. The files beside it draw the sections.
 */
export function StartProject({ brands: initialBrands, initialBrand }: { brands: Brand[]; initialBrand: string }) {
  const [brands, setBrands] = useState(initialBrands);
  const [brand, setBrand] = useState(initialBrand);
  const [source, setSource] = useState("");
  const [direction, setDirection] = useState("");
  const [storyOrigin, setStoryOrigin] = useState<"" | "model" | "owner">("");
  const [explore, setExplore] = useState<ExploreResult | null>(null);
  const [exploredFor, setExploredFor] = useState<string | null>(null);
  const [pick, setPick] = useState<number | null>(null);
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
  const [researchBusy, setResearchBusy] = useState<"knowledge" | "pages" | null>(null);
  const [savedDecisionId, setSavedDecisionId] = useState<string | null>(null);
  const [intel, setIntel] = useState({ brand: initialBrand, approved: false });
  const intelApproved = intel.brand === brand && intel.approved;
  const storedRaw = useSyncExternalStore(() => () => {}, readDecisionRaw, () => "");
  const [appliedStore, setAppliedStore] = useState("");
  if (storedRaw && storedRaw !== appliedStore) {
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
    }
  }
  const box = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const exploreReq = useRef(0);
  const confirmReq = useRef(0);
  const inspireReq = useRef(0);
  const researchFor = useRef<string | null>(null);
  const live = useRef({ brand, source, projectId, pick: pick as number | null });
  const brandName = brands.find((b) => b.id === brand)?.name ?? brand;

  const currentKey = useMemo(() => exploreKey(brand, source), [brand, source]);
  const exploreFresh = exploredFor === currentKey && explore !== null;
  const topicKey = exploreFresh && explore?.topics.length === 3 ? `${currentKey}|${explore.topics.join("\n")}` : null;
  const evalFresh = topicKey !== null && evalFor === topicKey && evaluation !== null;

  useEffect(() => {
    live.current = { brand, source, projectId, pick };
  }, [brand, source, projectId, pick]);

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
    if (!projectId || !appliedStore) return;
    let gone = false;
    void fetch(`/api/projects/${projectId}/research`).then(async (r) => {
      if (gone || !r.ok) return;
      const both = (await r.json()) as { current: BriefView | null; draft: BriefView | null };
      setBrief(both.current);
      setDraft(both.draft);
    }).catch(() => undefined);
    return () => { gone = true; };
  }, [projectId, appliedStore]);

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
    setResearchBusy(null);
    setExplore(null);
    setExploredFor(null);
    setPick(null);
    setEvaluation(null);
    setEvalFor(null);
    setProjectId(null);
    setBrief(null);
    setDraft(null);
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
      setProjectId(null);
      setBrief(null);
      setDraft(null);
      setEvaluation(null);
      setEvalFor(null);
      setExplore(j);
      setExploredFor(key);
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
    } catch {
      if (still()) setErr("Could not save this topic.");
    } finally {
      if (mine === confirmReq.current) setSaving(false);
    }
  }

  async function researchTopic(external: boolean) {
    if (!projectId) return;
    const requestedId = projectId;
    researchFor.current = requestedId;
    setResearchBusy(external ? "pages" : "knowledge");
    setErr(null);
    try {
      const r = await fetch(`/api/projects/${requestedId}/research`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ external }),
      });
      const j = (await r.json()) as { brief?: BriefView; error?: string };
      if (researchFor.current !== requestedId || live.current.projectId !== requestedId) return;
      if (!r.ok || !j.brief) { setErr(j.error ?? "The brief did not finish."); return; }
      const saved = await fetch(`/api/projects/${requestedId}/research`);
      if (researchFor.current !== requestedId || live.current.projectId !== requestedId) return;
      const both = (await saved.json()) as { current: BriefView | null; draft: BriefView | null };
      setBrief(both.current);
      setDraft(both.draft);
    } catch {
      if (researchFor.current === requestedId && live.current.projectId === requestedId) setErr("The brief did not finish.");
    } finally {
      if (researchFor.current === requestedId) setResearchBusy(null);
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
    } catch {
      if (mine === exploreReq.current) setErr("Could not evaluate topics.");
    } finally {
      if (mine === exploreReq.current) setEvalBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <StoryField
        source={source}
        direction={direction}
        storyMarked={storyOrigin === "model" || storyOrigin === "owner"}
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
          explore={explore}
          evaluation={evaluation}
          evalFresh={evalFresh}
          pick={pick}
          evalBusy={evalBusy}
          busy={busy}
          saving={saving}
          projectId={projectId}
          brief={brief}
          draft={draft}
          researchBusy={researchBusy}
          onChoose={choose}
          onEvaluate={() => void runEval()}
          onConfirm={() => void confirmTopic()}
          onResearch={(external) => void researchTopic(external)}
          onBriefChange={(next) => { setBrief(next.current); setDraft(next.draft); }}
        />
      ) : null}

      {err ? <p role="alert" className="text-sm text-red-400">{err}</p> : null}
    </div>
  );
}
