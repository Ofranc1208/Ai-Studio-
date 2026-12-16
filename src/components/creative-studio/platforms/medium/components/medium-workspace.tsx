"use client";

/**
 * Medium workspace (Creative Studio → Content).
 * This folder owns everything specific to Medium: its presentation now and, when built,
 * its writing knowledge, techniques, prompts, generation behaviour, evaluation criteria,
 * formatting, and tests. It may import ../../shared and app-wide UI only, never another platform.
 * Status: reserved. No Medium generation is implemented.
 */
import { ReservedWorkspace } from "../../shared/reserved-workspace";
import type { PlatformWorkspaceProps } from "../../shared/types";

export function MediumWorkspace({ context }: PlatformWorkspaceProps) {
  return <ReservedWorkspace context={context} name="Medium" format="A long-form written article for Medium." />;
}
