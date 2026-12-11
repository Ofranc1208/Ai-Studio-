/** Serializable actor-card data. Lives here so server code does not import the client picker. */
import type { Capability } from "./capabilities";
import type { Identity } from "./schema";

export type ActorLook = { angle: string; label: string; src: string; approved: boolean; stale: boolean };
export type ActorCardData = {
  id: string;
  name: string;
  portrait: string | null;
  sample: string | null;
  voice: { id: string; name: string; wordsPerMinute: number | null; approved: boolean } | null;
  status: "approved" | "pending" | "rejected" | "draft" | "stale";
  /** Who stands behind the master's approval: owner, delegated agent, automated check, or not recorded. */
  authority: string;
  angles: number;
  angleTotal: number;
  identity: Identity;
  formats: string[];
  potentialRoles: string[];
  direction: string;
  avoid: string;
  tags: string[];
  bestSettings: string[];
  limitations: string[];
  capabilities: Capability[];
  looks: ActorLook[];
  refs: { id: string; label: string; have: number; total: number; pending: number; items: ActorLook[] }[];
};
