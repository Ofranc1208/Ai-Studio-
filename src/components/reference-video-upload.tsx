"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/** Upload an optional short reference video (MP4) for an actor. */
export function ReferenceVideoUpload({ actorId, has }: { actorId: string; has: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function upload(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", f);
    const r = await fetch(`/api/actors/${actorId}/reference-video`, { method: "POST", body: fd });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    setMsg(r.ok ? "Saved." : j.error ?? "Upload failed.");
    if (r.ok) router.refresh();
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={input} type="file" accept="video/mp4,.mp4" className="hidden" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn-secondary px-3 py-1.5 text-xs">{busy ? "Uploading…" : has ? "Replace reference video" : "Add a reference video"}</button>
      {msg ? <span className="text-xs text-zinc-400">{msg}</span> : null}
    </div>
  );
}
