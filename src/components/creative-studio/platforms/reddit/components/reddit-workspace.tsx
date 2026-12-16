"use client";

/**
 * Reddit workspace (Creative Studio → Content).
 * This folder owns everything specific to Reddit: its presentation now and, when built,
 * its writing knowledge, techniques, prompts, generation behaviour, evaluation criteria,
 * formatting, and tests. It may import ../../shared and app-wide UI only, never another platform.
 * Status: reserved. No Reddit generation is implemented.
 */
import { ReservedWorkspace } from "../../shared/reserved-workspace";
import type { PlatformWorkspaceProps } from "../../shared/types";

export function RedditWorkspace({ context }: PlatformWorkspaceProps) {
  return <ReservedWorkspace context={context} name="Reddit" format="A text post written for a specific subreddit." />;
}
