"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Small quiet "Archive" / "Restore" on a project row. Hides it from the picker; nothing is deleted. */
export function ArchiveButton({ id, archived }: { id: string; archived: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    await fetch(`/api/projects/${id}/archive`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archived: !archived }) }).catch(() => null);
    setBusy(false);
    router.refresh();
  }
  return (
    <button type="button" onClick={go} disabled={busy} title={archived ? "Show this project in the list again" : "Hide this project from the list (nothing is deleted)"} className="rounded px-2 py-1 text-xs text-zinc-500 hover:bg-ink-800 hover:text-zinc-200 disabled:opacity-50">
      {archived ? "Restore" : "Archive"}
    </button>
  );
}
