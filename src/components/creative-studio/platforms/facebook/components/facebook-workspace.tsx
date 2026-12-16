"use client";

/**
 * Facebook workspace (Creative Studio → Content).
 * This folder owns everything specific to Facebook: its presentation now and, when built,
 * its writing knowledge, techniques, prompts, generation behaviour, evaluation criteria,
 * formatting, and tests. It may import ../../shared and app-wide UI only, never another platform.
 * Status: reserved. No Facebook generation is implemented.
 */
import { ReservedWorkspace } from "../../shared/reserved-workspace";
import type { PlatformWorkspaceProps } from "../../shared/types";

export function FacebookWorkspace({ context }: PlatformWorkspaceProps) {
  return <ReservedWorkspace context={context} name="Facebook" format="Posts and video for a Facebook page." />;
}
