"use client";

import { useState, type ReactNode, type Ref } from "react";
import { Chip } from "../ui";
import { Chevron } from "./collapsible";

function storyStatus(inspireBusy: boolean, storyMarked: boolean, storyOrigin: "" | "model" | "owner", hasText: boolean) {
  if (inspireBusy) return { label: "Writing…", tone: "info" as const };
  if (storyOrigin === "model") return { label: "From model", tone: "brass" as const };
  if (storyMarked) return { label: "Marked as story", tone: "ok" as const };
  if (hasText) return { label: "Your story", tone: "muted" as const };
  return { label: "No story yet", tone: "muted" as const };
}

/** Story textarea, upload, and the Inspire and Explore buttons. It does not fetch. */
export function StoryField({
  source,
  direction,
  storyMarked,
  storyOrigin,
  titlesVisible,
  intelApproved,
  inspireBusy,
  busy,
  saving,
  onSource,
  onDirection,
  onMarkStory,
  onUpload,
  onInspire,
  onExplore,
  inputRef,
  fileRef,
  children,
}: {
  source: string;
  direction: string;
  storyMarked: boolean;
  storyOrigin: "" | "model" | "owner";
  titlesVisible: boolean;
  intelApproved: boolean;
  inspireBusy: boolean;
  busy: boolean;
  saving: boolean;
  onSource: (next: string) => void;
  onDirection: (next: string) => void;
  onMarkStory: (marked: boolean) => void;
  onUpload: (file: File | undefined) => void;
  onInspire: () => void;
  onExplore: () => void;
  inputRef: Ref<HTMLTextAreaElement>;
  fileRef: Ref<HTMLInputElement>;
  children: ReactNode;
}) {
  const hasText = source.trim().length > 0;
  const status = storyStatus(inspireBusy, storyMarked, storyOrigin, hasText);
  const [userStoryOpen, setUserStoryOpen] = useState<boolean | null>(null);
  const storyOpen = !hasText ? true : userStoryOpen ?? !titlesVisible;

  return (
    <section className="panel p-3">
      <label htmlFor="direction" className="sr-only">Optional direction</label>
      <input
        id="direction"
        value={direction}
        onChange={(e) => onDirection(e.target.value)}
        className="mb-2 w-full bg-transparent px-2 py-1 text-sm text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brass-500/50 rounded"
        placeholder="Optional direction for Create a story. This is not the story."
        autoComplete="off"
      />

      {hasText ? (
        <>
          <button
            type="button"
            onClick={() => setUserStoryOpen(!storyOpen)}
            aria-expanded={storyOpen}
            className="group flex w-full items-center justify-between gap-2 rounded-lg border border-ink-700/80 bg-ink-900/30 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass-500/50"
          >
            <span className="flex flex-wrap items-center gap-2">
              <Chevron open={storyOpen} />
              <span className="text-sm font-medium text-zinc-100">Story</span>
              <Chip tone={status.tone}>{status.label}</Chip>
              <span className="text-xs tabular-nums text-zinc-500">{source.trim().length.toLocaleString()} characters</span>
            </span>
            <span className="text-xs text-brass-400">{storyOpen ? "Collapse" : "Expand"}</span>
          </button>
          {storyOpen ? (
            <div className="mt-2 space-y-2">
              <label htmlFor="idea" className="sr-only">Story</label>
              <textarea
                id="idea"
                ref={inputRef}
                rows={10}
                value={source}
                onChange={(e) => onSource(e.target.value)}
                className="w-full resize-y bg-transparent px-2 py-1.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brass-500/50 rounded"
                placeholder="A story. Write one, paste one, or create one."
                autoFocus
                autoComplete="off"
              />
              <StoryActions
                source={source}
                storyMarked={storyMarked}
                intelApproved={intelApproved}
                inspireBusy={inspireBusy}
                busy={busy}
                saving={saving}
                onMarkStory={onMarkStory}
                onUpload={onUpload}
                onInspire={onInspire}
                onExplore={onExplore}
                fileRef={fileRef}
              >
                {children}
              </StoryActions>
            </div>
          ) : null}
        </>
      ) : (
        <div className="space-y-2">
          <label htmlFor="idea" className="sr-only">Story</label>
          <textarea
            id="idea"
            ref={inputRef}
            rows={10}
            value={source}
            onChange={(e) => onSource(e.target.value)}
            className="w-full resize-y bg-transparent px-2 py-1.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brass-500/50 rounded"
            placeholder="A story. Write one, paste one, or create one."
            autoFocus
            autoComplete="off"
          />
          <StoryActions
            source={source}
            storyMarked={storyMarked}
            intelApproved={intelApproved}
            inspireBusy={inspireBusy}
            busy={busy}
            saving={saving}
            onMarkStory={onMarkStory}
            onUpload={onUpload}
            onInspire={onInspire}
            onExplore={onExplore}
            fileRef={fileRef}
          >
            {children}
          </StoryActions>
        </div>
      )}
    </section>
  );
}

function StoryActions({
  source,
  storyMarked,
  intelApproved,
  inspireBusy,
  busy,
  saving,
  onMarkStory,
  onUpload,
  onInspire,
  onExplore,
  fileRef,
  children,
}: {
  source: string;
  storyMarked: boolean;
  intelApproved: boolean;
  inspireBusy: boolean;
  busy: boolean;
  saving: boolean;
  onMarkStory: (marked: boolean) => void;
  onUpload: (file: File | undefined) => void;
  onInspire: () => void;
  onExplore: () => void;
  fileRef: Ref<HTMLInputElement>;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-ink-700/80 px-1 pt-2">
      <label className="inline-flex h-9 cursor-pointer items-center rounded-lg px-2.5 text-sm text-zinc-400 hover:bg-ink-800 hover:text-zinc-100" title="Plain text or Markdown">
        Upload
        <input ref={fileRef} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" className="sr-only" onChange={(e) => onUpload(e.target.files?.[0])} />
      </label>
      {source.trim().length ? <span className="text-xs text-zinc-500">{source.trim().length.toLocaleString()}</span> : null}
      <button
        type="button"
        onClick={onInspire}
        disabled={inspireBusy || busy || saving || !intelApproved}
        title={intelApproved ? "Write one story from approved company intelligence" : "Approve business intelligence for this brand first"}
        className="btn-secondary ml-auto h-9 px-3 text-sm disabled:opacity-50"
      >
        {inspireBusy ? "Writing…" : "Create a story"}
      </button>
      {children}
      <label className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
        <input type="checkbox" checked={storyMarked} onChange={(e) => onMarkStory(e.target.checked)} />
        This is the story
      </label>
      <button type="button" onClick={onExplore} disabled={busy || saving || !storyMarked || source.trim().length < 3} title={!storyMarked ? "Mark this text as the story first" : "Three titles for this story"} className="btn-primary h-9 px-3.5 text-sm hover:text-ink-950">
        {busy ? "Writing titles…" : "Generate story titles"}
      </button>
    </div>
  );
}