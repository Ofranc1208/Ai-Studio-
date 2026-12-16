"use client";

/**
 * YouTube Long-form workspace (Creative Studio → Content).
 * This folder owns everything specific to YouTube Long-form: its presentation now and, when built,
 * its writing knowledge, techniques, prompts, generation behaviour, evaluation criteria,
 * formatting, and tests. It may import ../../shared and app-wide UI only, never another platform.
 * Status: reserved. No YouTube Long-form generation is implemented.
 */
import { ReservedWorkspace } from "../../shared/reserved-workspace";
import type { PlatformWorkspaceProps } from "../../shared/types";

export function YouTubeLongWorkspace({ context }: PlatformWorkspaceProps) {
  return <ReservedWorkspace context={context} name="YouTube Long-form" format="Long-form horizontal video for a YouTube channel." />;
}
