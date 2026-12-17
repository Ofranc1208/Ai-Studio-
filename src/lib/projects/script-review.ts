/**
 * The owner's script approval and the claims the edit states, as final-render gates (D15).
 * The approval pins the spoken words (line ids, speakers, narration): any change to them makes it
 * ineffective at once. A shot in the edit that states a claim needs that claim verified.
 */
import { sha256 } from "@/lib/media/hash";
import { approvalCheck, decide, type GateCheck } from "@/lib/quality/approval";
import { stableJson } from "./baseline";
import type { Project } from "./schema";

export const SCRIPT_PIN = "script.lines";

export const scriptPins = (p: Pick<Project, "script">) => ({
  [SCRIPT_PIN]: sha256(stableJson(p.script.lines.map((l) => {
    const row: { id: string; speaker: string | null; narration: string; authorizationIds?: string[] } = { id: l.id, speaker: l.speaker, narration: l.narration };
    if (l.authorizationIds?.length) row.authorizationIds = l.authorizationIds;
    return row;
  }))),
});

/** The script gate: nothing to approve when the video has no spoken lines. */
export function scriptChecks(p: Pick<Project, "script">): GateCheck[] {
  if (!p.script.lines.some((l) => l.narration.trim())) return [];
  return [approvalCheck("script", p.script.approval, scriptPins(p))];
}

/** Claims stated by the shots in the edit: each must exist in the brief and be verified. */
export function claimChecks(p: Pick<Project, "brief" | "shots">, shotIds: Iterable<string>): GateCheck[] {
  const used = new Set(shotIds);
  const byId = new Map(p.brief.claims.filter((c) => c.id).map((c) => [c.id, c]));
  const out: GateCheck[] = [];
  const seen = new Set<string>();
  for (const s of p.shots) {
    if (!used.has(s.id)) continue;
    for (const id of s.claimIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const c = byId.get(id);
      const authorized = Boolean(c && c.provenance === "owner" && c.authorizationId);
      const unnamed = Boolean(c && c.provenance === "owner" && !c.authorizationId);
      const legacy = Boolean(c && c.verified && c.provenance !== "owner");
      out.push(!c
        ? { label: `claim ${id}`, ok: false, reason: `shot ${s.id} states a claim that is not in the brief` }
        : authorized
          ? { label: `claim ${id}`, ok: true }
          : { label: `claim ${id}`, ok: false, reason: unnamed ? "allowed before an authorization identity; allow this claim again" : legacy ? "verified without owner approval" : `not verified${c.note ? ` (${c.note})` : ""}${c.source ? "" : "; no source"}` });
    }
  }
  return out;
}

/** The owner's decision on the script as it is now. */
export function reviewScript(p: Project, input: { decision: "approve" | "reject"; by: string; notes?: string }, at = new Date().toISOString()): Project {
  const approval = decide({ ...input, pins: scriptPins(p), at });
  return { ...p, script: { ...p.script, approval }, history: [...p.history, { at, event: "script_review", detail: `${approval.status} by ${input.by}${input.notes ? `: ${input.notes}` : ""}` }], updatedAt: at };
}
