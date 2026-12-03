/**
 * Unsaved-changes guard for step pages (Cast, Story). An editor reports when
 * it has unsaved edits; the step bar asks before leaving, and closing or
 * reloading the tab gets the browser's own warning. Browser-only, no imports
 * from the rest of the app (keeps the import graph acyclic).
 */
import { useEffect } from "react";

const dirty = new Set<string>();

export const LEAVE_MESSAGE = "You have unsaved changes on this step. Leave without saving?";

export function setUnsaved(key: string, on: boolean): void {
  if (on) dirty.add(key);
  else dirty.delete(key);
}

export function hasUnsaved(): boolean {
  return dirty.size > 0;
}

/** True when it is fine to leave: nothing unsaved, or the user confirms (then the flags are cleared). */
export function confirmLeave(ask: (msg: string) => boolean = (m) => window.confirm(m)): boolean {
  if (!dirty.size) return true;
  if (!ask(LEAVE_MESSAGE)) return false;
  dirty.clear();
  return true;
}

/** Report this editor's dirty state while it is mounted, and warn on tab close/reload. */
export function useUnsavedGuard(key: string, isDirty: boolean): void {
  useEffect(() => {
    setUnsaved(key, isDirty);
    if (!isDirty) return;
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = LEAVE_MESSAGE; };
    window.addEventListener("beforeunload", onUnload);
    return () => { window.removeEventListener("beforeunload", onUnload); setUnsaved(key, false); };
  }, [key, isDirty]);
}
