/**
 * One GPU job at a time across the background queues (storyboard images,
 * production clips). Process-wide, survives dev hot reloads via globalThis.
 */
import { StudioError } from "@/lib/comfy/errors";

type Lock = { owner: string | null };
const g = globalThis as unknown as { __studioGpuLock?: Lock };
const lock: Lock = (g.__studioGpuLock ??= { owner: null });

export function gpuOwner(): string | null {
  return lock.owner;
}

/** Claim the GPU for a queue; throws when another queue holds it. */
export function claimGpu(owner: string): void {
  if (lock.owner && lock.owner !== owner) throw new StudioError("validation", `The GPU is busy (${lock.owner}); one GPU job at a time.`);
  lock.owner = owner;
}

export function releaseGpu(owner: string): void {
  if (lock.owner === owner) lock.owner = null;
}
