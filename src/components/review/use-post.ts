"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

/** POST JSON to a studio API route, surface its error, refresh the page on success. */
export function usePost() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function post(path: string, body?: unknown): Promise<boolean> {
    setBusy(true);
    setError(null);
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setError(json.error ?? `Request failed (${res.status}).`);
      return false;
    }
    router.refresh();
    return true;
  }
  return { post, busy, error };
}

const KEY = "studio.reviewer";
const listeners = new Set<() => void>();

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

/** Reviewer name, remembered in this browser. Every decision records who made it. */
export function useReviewer(): [string, (v: string) => void] {
  const by = useSyncExternalStore(subscribe, () => window.localStorage.getItem(KEY) ?? "", () => "");
  return [by, (v: string) => {
    window.localStorage.setItem(KEY, v);
    listeners.forEach((l) => l());
  }];
}
