"use client";

/**
 * Instagram workspace (Creative Studio → Content).
 * This folder owns everything specific to Instagram: its presentation now and, when built,
 * its writing knowledge, techniques, prompts, generation behaviour, evaluation criteria,
 * formatting, and tests. It may import ../../shared and app-wide UI only, never another platform.
 * Status: reserved. No Instagram generation is implemented.
 */
import { ReservedWorkspace } from "../../shared/reserved-workspace";
import type { PlatformWorkspaceProps } from "../../shared/types";

export function InstagramWorkspace({ context }: PlatformWorkspaceProps) {
  return <ReservedWorkspace context={context} name="Instagram" format="Reels, carousels, and captions for Instagram." />;
}
