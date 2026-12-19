import type { ShortsCreative } from "@/lib/platforms/youtube-shorts/head-of-story/contract";
import { generateBrief, generateSpoken as requestSpoken, postStory, readSpoken, readWorkspace, reviewBrief, saveCreative, type FetchLike } from "./client";
import { storyStatus, type StoryOperation } from "./status";
import { assembleCreative, EMPTY_CREATIVE, listsFromCreative, resultsMarkdown } from "./transform";
import type { DepartmentId, ListDraft, ProductionTab, ShortsSnapshot, SpokenView, TextField, Workspace } from "./types";

const EMPTY_LISTS: ListDraft = { exclude: "", claimPlan: "" };
const EMPTY_DRAFT = { ...EMPTY_CREATIVE, selectedHeadline: "" };

function text(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

/**
 * The only workflow state for the YouTube Shorts screen.
 * Opening, refreshing, and closing read the saved brief and the spoken lines.
 * Generation, save, and review run only when those methods are called.
 */
export function createShortsSession(options: {
  fetch?: FetchLike;
  writeText?: (text: string) => Promise<void>;
  schedule?: (fn: () => void, ms: number) => void;
} = {}) {
  const fetchImpl = options.fetch ?? fetch;
  const writeText = options.writeText ?? ((value: string) => navigator.clipboard.writeText(value));
  const schedule = options.schedule ?? ((fn, ms) => { globalThis.setTimeout(fn, ms); });
  let projectId: string | null = null;
  let epoch = 0;
  let mutation = 0;
  let edited = false;
  let followProduction = false;
  let state: ShortsSnapshot = {
    workspace: null,
    spoken: null,
    draft: EMPTY_DRAFT,
    lists: EMPTY_LISTS,
    department: "story",
    productionTab: "storyboard",
    expanded: true,
    busy: false,
    operation: null,
    copied: false,
    error: "",
    boardEpoch: 0,
  };
  const listeners = new Set<() => void>();

  function patch(partial: Partial<ShortsSnapshot>) {
    state = { ...state, ...partial };
    for (const listener of listeners) listener();
  }

  function adopt(next: Workspace, force: boolean) {
    const replace = force || !edited;
    const creative = next.brief?.creative ?? EMPTY_CREATIVE;
    patch({
      workspace: next,
      ...(replace
        ? {
          draft: { ...creative, selectedHeadline: next.brief?.selectedHeadline ?? "" },
          lists: listsFromCreative(creative),
        }
        : {}),
    });
    if (replace) edited = false;
  }

  function live(opened: number, id: string): boolean {
    return opened === epoch && projectId === id;
  }

  function view() {
    return storyStatus({
      operation: state.operation,
      brief: state.workspace?.brief ?? null,
      failure: state.workspace?.failure ?? null,
      estimate: state.workspace?.estimate ?? null,
    });
  }

  function occupy(operation: StoryOperation, extra: Partial<ShortsSnapshot> = {}) {
    patch({ operation, busy: true, error: "", ...extra });
  }

  function release(ticket: number) {
    if (ticket === mutation) patch({ operation: null, busy: false });
  }

  function revealSpoken(spoken: SpokenView, restore: boolean) {
    const pending = spoken.lines.length > 0 && !spoken.mock && spoken.approval.status !== "approved";
    const handedOff = Boolean(spoken.visualProposal?.handedOff) && !pending;
    const openProduction = handedOff && (restore || followProduction);
    if (!handedOff || openProduction) followProduction = false;
    patch(pending
      ? { spoken, expanded: true, department: "story" }
      : openProduction
        ? { spoken, expanded: true, department: "production" }
        : { spoken });
  }

  async function reload(opened: number, id: string, force: boolean) {
    const next = await readWorkspace(id, fetchImpl);
    if (!live(opened, id)) return;
    adopt(next, force);
    const spoken = await readSpoken(id, fetchImpl);
    if (!live(opened, id) || !spoken) return;
    revealSpoken(spoken, false);
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot() {
      return state;
    },
    /** Read the saved workspace. Does not generate. */
    open(id: string) {
      const opened = ++epoch;
      projectId = id;
      edited = false;
      followProduction = false;
      patch({
        workspace: null,
        spoken: null,
        draft: EMPTY_DRAFT,
        lists: EMPTY_LISTS,
        department: "story",
        productionTab: "storyboard",
        expanded: true,
        busy: false,
        operation: null,
        copied: false,
        error: "",
      });
      void (async () => {
        try {
          const next = await readWorkspace(id, fetchImpl);
          if (!live(opened, id)) return;
          adopt(next, false);
        } catch (cause) {
          if (live(opened, id)) patch({ error: text(cause, "The YouTube Shorts brief could not be read.") });
        }
      })();
      void (async () => {
        try {
          const spoken = await readSpoken(id, fetchImpl);
          if (!live(opened, id) || !spoken) return;
          revealSpoken(spoken, true);
        } catch {
          // A missing spoken story leaves the section empty.
        }
      })();
      return () => {
        if (epoch === opened) epoch += 1;
      };
    },
    /** Remember the Production Manager tab. Does not read or write the project. */
    selectProductionTab(tab: ProductionTab) {
      patch({ productionTab: tab });
    },
    /** Read again. Does not generate. */
    async refresh() {
      if (!projectId) return;
      await reload(epoch, projectId, false);
    },
    async generate() {
      if (!projectId || state.busy) return;
      const opened = epoch;
      const id = projectId;
      const ticket = ++mutation;
      let wrote = false;
      occupy("brief", { department: "story", expanded: true });
      try {
        await generateBrief(id, fetchImpl);
        wrote = true;
      } catch (cause) {
        if (live(opened, id)) patch({ error: text(cause, "The brief was not written.") });
      } finally {
        if (live(opened, id)) {
          try {
            await reload(opened, id, wrote);
          } catch {
            // The message above stays. A saved brief is left as it was.
          }
        }
        release(ticket);
      }
    },
    async generateSpoken() {
      const ready = view().spokenReady;
      const existing = state.spoken;
      if (!projectId || state.busy || !ready || (existing && existing.lines.length > 0 && !existing.mock)) return;
      const opened = epoch;
      const id = projectId;
      const ticket = ++mutation;
      occupy("spoken", { department: "story", expanded: true });
      try {
        await requestSpoken(id, fetchImpl);
        if (live(opened, id)) await reload(opened, id, true);
      } catch (cause) {
        if (live(opened, id)) patch({ error: text(cause, "The spoken story was not written.") });
      } finally {
        release(ticket);
      }
    },
    async save() {
      const brief = state.workspace?.brief;
      if (!projectId || !brief || state.busy) return;
      const opened = epoch;
      const id = projectId;
      const ticket = ++mutation;
      const creative = assembleCreative(state.draft, state.lists);
      occupy("save");
      try {
        await saveCreative(id, brief.revision, creative, state.draft.selectedHeadline, fetchImpl);
        if (live(opened, id)) await reload(opened, id, true);
      } catch (cause) {
        if (live(opened, id)) patch({ error: text(cause, "The edit was not saved.") });
      } finally {
        release(ticket);
      }
    },
    async review(decision: "approve" | "reject") {
      const brief = state.workspace?.brief;
      if (!projectId || !brief || state.busy || (decision === "approve" && view().stale)) return;
      const opened = epoch;
      const id = projectId;
      const ticket = ++mutation;
      occupy("review");
      try {
        await reviewBrief(id, decision, brief.revision, fetchImpl);
        if (live(opened, id)) await reload(opened, id, true);
      } catch (cause) {
        if (live(opened, id)) patch({ error: text(cause, "The review was not saved.") });
      } finally {
        release(ticket);
      }
    },
    async approveSpoken() {
      const spoken = state.spoken;
      if (!projectId || state.busy || !spoken || spoken.mock || spoken.lines.length === 0 || spoken.approval.status === "approved") return;
      const opened = epoch;
      const id = projectId;
      const ticket = ++mutation;
      occupy("review");
      try {
        await postStory(id, { action: "review", decision: "approve", by: "Owner" }, fetchImpl);
        if (live(opened, id)) await reload(opened, id, true);
      } catch (cause) {
        if (live(opened, id)) patch({ error: text(cause, "The spoken story was not approved.") });
      } finally {
        release(ticket);
      }
    },
    async generateVisual() {
      const spoken = state.spoken;
      const ready = Boolean(spoken && spoken.fresh && !spoken.mock && spoken.lines.length > 0 && spoken.approval.status === "approved" && (spoken.shots?.length ?? 0) > 0);
      if (!projectId || state.busy || !ready) return;
      const opened = epoch;
      const id = projectId;
      const ticket = ++mutation;
      occupy("visual", { department: "visual", expanded: true });
      try {
        await postStory(id, { action: "visual" }, fetchImpl);
        if (live(opened, id)) {
          await reload(opened, id, true);
          patch({ boardEpoch: state.boardEpoch + 1 });
        }
      } catch (cause) {
        if (live(opened, id)) patch({ error: text(cause, "The visual direction was not written.") });
      } finally {
        release(ticket);
      }
    },
    async rebuildOutline() {
      const spoken = state.spoken;
      const brief = state.workspace?.brief;
      const ready = Boolean(brief?.status === "approved" && !brief.publicationBlocked && spoken && spoken.fresh && !spoken.mock && spoken.lines.length > 0 && spoken.approval.status === "approved");
      if (!projectId || state.busy || !ready) return;
      const opened = epoch;
      const id = projectId;
      const ticket = ++mutation;
      occupy("outline", { department: "visual" });
      try {
        await postStory(id, { action: "outline" }, fetchImpl);
        if (live(opened, id)) {
          await reload(opened, id, true);
          patch({ boardEpoch: state.boardEpoch + 1 });
        }
      } catch (cause) {
        if (live(opened, id)) patch({ error: text(cause, "The outline was not rebuilt.") });
      } finally {
        release(ticket);
      }
    },
    async copyAll(title: string) {
      if (!state.workspace?.brief) return;
      await writeText(resultsMarkdown(title, assembleCreative(state.draft, state.lists), state.draft.selectedHeadline, state.spoken));
      patch({ copied: true });
      const opened = epoch;
      schedule(() => {
        if (opened === epoch && state.copied) patch({ copied: false });
      }, 2000);
    },
    selectDepartment(id: DepartmentId) {
      const open = state.department === id && state.expanded;
      patch({ department: id, expanded: !open });
    },
    openDepartment(id: DepartmentId) {
      patch({ department: id, expanded: true });
    },
    /** Open Production Manager when the saved handoff is current. Does not approve or generate. */
    requestProduction() {
      if (state.spoken?.visualProposal?.handedOff) {
        followProduction = false;
        patch({ department: "production", expanded: true });
        return;
      }
      followProduction = !state.spoken;
    },
    editField(key: TextField, value: string) {
      edited = true;
      patch({ draft: { ...state.draft, [key]: value } });
    },
    editDuration(value: string) {
      const next = Number(value);
      if (!Number.isInteger(next)) return;
      edited = true;
      patch({ draft: { ...state.draft, targetDurationSeconds: next } });
    },
    editHeadline(index: number, value: string) {
      edited = true;
      const headlineOptions = [...state.draft.headlineOptions] as ShortsCreative["headlineOptions"];
      headlineOptions[index] = value;
      patch({ draft: { ...state.draft, headlineOptions } });
    },
    useTitle(option: string) {
      edited = true;
      patch({ draft: { ...state.draft, selectedHeadline: option } });
    },
    editList(key: keyof ListDraft, value: string) {
      edited = true;
      patch({ lists: { ...state.lists, [key]: value } });
    },
  };
}

export type ShortsSession = ReturnType<typeof createShortsSession>;
