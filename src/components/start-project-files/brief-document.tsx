"use client";

import { useMemo, useRef, useState } from "react";
import { buildBriefDocument, type BriefDocumentSource, type ClaimDecision } from "@/lib/projects/research-files/document";

/** View, copy, and download one saved brief. All three use the same document. */
export function BriefDocumentControls({
  brief,
  company,
  projectId,
  claimDecisions,
}: {
  brief: BriefDocumentSource;
  company: string;
  projectId: string;
  claimDecisions: ClaimDecision[];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const doc = useMemo(
    () => buildBriefDocument(brief, { company, projectId, claimDecisions }),
    [brief, company, projectId, claimDecisions],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(doc.markdown);
      setNotice({ ok: true, text: "Copied the full brief." });
    } catch {
      setNotice({ ok: false, text: "The browser blocked the clipboard. Allow clipboard access and try again." });
    }
  }

  function download() {
    const file = new Blob([doc.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = doc.filename;
    link.click();
    URL.revokeObjectURL(url);
    setNotice({ ok: true, text: `Download started: ${doc.filename}` });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2" aria-label="Master brief document">
        <button type="button" className="btn-secondary h-9 px-3 text-sm" onClick={() => dialogRef.current?.showModal()}>View full brief</button>
        <button type="button" className="btn-secondary h-9 px-3 text-sm" onClick={() => void copy()}>Copy full brief</button>
        <button type="button" className="btn-secondary h-9 px-3 text-sm" onClick={download}>Download .md</button>
        {notice ? <p role="status" className={`text-sm ${notice.ok ? "text-emerald-300" : "text-red-400"}`}>{notice.text}</p> : null}
      </div>
      <dialog
        ref={dialogRef}
        aria-labelledby="full-brief-title"
        className="m-auto w-[min(56rem,calc(100%-2rem))] max-h-[min(85vh,52rem)] overflow-y-auto rounded-2xl border border-ink-700 bg-ink-950 p-6 text-zinc-100 shadow-2xl backdrop:bg-black/70"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 id="full-brief-title" className="text-lg font-semibold tracking-tight text-zinc-50">{doc.title}</h2>
            <p className="mt-1 text-sm text-zinc-400">The saved brief, in one document. Nothing here was rewritten.</p>
          </div>
          <button type="button" className="btn-secondary h-9 px-3 text-sm" onClick={() => dialogRef.current?.close()}>Close</button>
        </div>
        <div className="space-y-6">
          {doc.sections.map((section) => (
            <section key={section.heading} className="space-y-2 border-t border-ink-700/80 pt-4">
              <h3 className="text-sm font-semibold tracking-tight text-zinc-50">{section.heading}</h3>
              <div className="space-y-2 text-sm leading-relaxed text-zinc-200">
                {section.blocks.map((block, index) => {
                  if (block.type === "label") {
                    return (
                      <p key={`${section.heading}-${index}`} className="whitespace-pre-wrap">
                        <span className="font-medium text-zinc-400">{block.label} </span>{block.text}
                      </p>
                    );
                  }
                  return <p key={`${section.heading}-${index}`} className="whitespace-pre-wrap">{block.text}</p>;
                })}
              </div>
            </section>
          ))}
        </div>
      </dialog>
    </div>
  );
}
