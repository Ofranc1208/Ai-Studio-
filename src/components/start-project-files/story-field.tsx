"use client";

import type { ReactNode, Ref } from "react";

/** Story textarea, upload, and the Inspire and Explore buttons. It does not fetch. */
export function StoryField({
  source,
  intelApproved,
  inspireBusy,
  busy,
  saving,
  onSource,
  onUpload,
  onInspire,
  onExplore,
  inputRef,
  fileRef,
  children,
}: {
  source: string;
  intelApproved: boolean;
  inspireBusy: boolean;
  busy: boolean;
  saving: boolean;
  onSource: (next: string) => void;
  onUpload: (file: File | undefined) => void;
  onInspire: () => void;
  onExplore: () => void;
  inputRef: Ref<HTMLTextAreaElement>;
  fileRef: Ref<HTMLInputElement>;
  children: ReactNode;
}) {
  return (
    <section className="panel p-3">
      <label htmlFor="idea" className="sr-only">Topic or story</label>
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
        <button type="button" onClick={onExplore} disabled={busy || saving || source.trim().length < 3} title={source.trim().length < 3 ? "Write or paste a story first" : "Three titles for this story"} className="btn-primary h-9 px-3.5 text-sm hover:text-ink-950">
          {busy ? "Writing titles…" : "Generate story titles"}
        </button>
      </div>
    </section>
  );
}
