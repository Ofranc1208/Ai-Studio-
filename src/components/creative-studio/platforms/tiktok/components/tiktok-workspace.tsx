"use client";

/**
 * TikTok workspace (Creative Studio → Content).
 * This folder owns everything specific to TikTok: its presentation now and, when built,
 * its writing knowledge, techniques, prompts, generation behaviour, evaluation criteria,
 * formatting, and tests. It may import ../../shared and app-wide UI only, never another platform.
 * Status: reserved. No TikTok generation is implemented.
 */
import { ReservedWorkspace } from "../../shared/reserved-workspace";
import type { PlatformWorkspaceProps } from "../../shared/types";

export function TikTokWorkspace({ context }: PlatformWorkspaceProps) {
  return <ReservedWorkspace context={context} name="TikTok" format="Vertical short-form video for TikTok." />;
}
