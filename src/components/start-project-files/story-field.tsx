"use client";

import type { ReactNode, Ref } from "react";

/** Story textarea, upload, and the Inspire and Explore buttons. It does not fetch. */
export function StoryField({
  source,
  direction,
  storyMarked,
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
  return (
    <section className="panel p-3">
      <label htmlFor="direction" className="sr-only">Optional direction</label>
      <input
        id="direction"
        value={direction}
        onChange={(e) => onDirection(e.target.value)}
        className="mb-2 w-full bg-transparent px-2 py-1 text-sm text-zinc-300 placeholder:text-zinc-600 focus:outline-none"
        placeholder="Optional direction for Create a story. This is not the story."
        autoComplete="off"
      />
      <label htmlFor="idea" className="sr-only">Story</label>
      <textarea
        id="idea"
        ref={inputRef}
        rows={10}
        value={source}
        onChange={(e) => onSource(e.target.value)}
        className="w-full resize-y bg-transparent px-2 py-1.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
        placeholder="A story. Write one, paste one, or create one."
        autoFocus
        autoComplete="off"
      />
      <div className="mt-1 flex items-center gap-2 border-t border-ink-700/80 px-1 pt-2">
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
    </section>
  );
}
