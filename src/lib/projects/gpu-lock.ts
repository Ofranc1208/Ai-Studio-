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

const QUEUE = /^(storyboard|clips|voices) /;
const DIRECT = /^(generate|angle|portrait|ugc) /;

/**
 * Hold the one GPU lock for a single generation. The first caller claims it and
 * receives the release. A shot running inside a queue that already holds the
 * lock, or a talking clip running inside that shot, does not take a second
 * lock. Any other caller is refused.
 */
export function holdGpu(owner: string): () => void {
  const cur = lock.owner;
  if (!cur) {
    lock.owner = owner;
    return () => releaseGpu(owner);
  }
  if (cur === owner) return () => {};
  if (QUEUE.test(cur) && DIRECT.test(owner)) return () => {};
  if (DIRECT.test(cur) && owner.startsWith("ugc ")) return () => {};
  throw new StudioError("validation", `The GPU is busy (${cur}); one GPU job at a time.`);
}

export function releaseGpu(owner: string): void {
  if (lock.owner === owner) lock.owner = null;
}
