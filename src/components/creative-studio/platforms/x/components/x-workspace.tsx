"use client";

/**
 * X workspace (Creative Studio → Content).
 * This folder owns everything specific to X: its presentation now and, when built,
 * its writing knowledge, techniques, prompts, generation behaviour, evaluation criteria,
 * formatting, and tests. It may import ../../shared and app-wide UI only, never another platform.
 * Status: reserved. No X generation is implemented.
 */
import { ReservedWorkspace } from "../../shared/reserved-workspace";
import type { PlatformWorkspaceProps } from "../../shared/types";

export function XWorkspace({ context }: PlatformWorkspaceProps) {
  return <ReservedWorkspace context={context} name="X" format="Posts and threads for X." />;
}
