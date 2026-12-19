/**
 * Common input every platform workspace receives: the approved, platform-neutral
 * Master Content Brief and its confirmed title. Read-only; no platform may change it.
 */
import type { BriefView } from "@/components/research-brief";

export type PlatformContext = Readonly<{
  title: string;
  brandName: string;
  brief: Readonly<BriefView>;
}>;

export type PlatformWorkspaceProps = {
  context: PlatformContext;
  projectId?: string | null;
  /** One-shot request to open Production Manager. This is not a second copy of the session. */
  continueSignal?: number;
  onVisualHandoff?: (current: boolean) => void;
};
