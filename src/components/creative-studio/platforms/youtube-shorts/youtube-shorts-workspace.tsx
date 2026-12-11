"use client";

/**
 * YouTube Shorts workspace (Creative Studio → Content).
 * This folder owns everything specific to YouTube Shorts: its presentation now and, when built,
 * its writing knowledge, techniques, prompts, generation behaviour, evaluation criteria,
 * formatting, and tests. It may import ../shared and app-wide UI only, never another platform.
 * Status: reserved. No YouTube Shorts generation is implemented.
 */
import { ReservedWorkspace } from "../shared/reserved-workspace";
import type { PlatformWorkspaceProps } from "../shared/types";

export function YouTubeShortsWorkspace({ context }: PlatformWorkspaceProps) {
  return <ReservedWorkspace context={context} name="YouTube Shorts" format="Vertical short-form video for YouTube Shorts." firstUp />;
}
