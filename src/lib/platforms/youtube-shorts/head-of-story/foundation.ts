/**
 * Read-only view of the Master Brief material the Head of Story can see.
 * It describes the current handoff. It does not add fields to a model call.
 */
import { approvedKnowledgeBlock } from "@/lib/brands/business-knowledge";
import { briefHandoff } from "@/lib/projects/research-files/handoff";
import { readBrief } from "@/lib/projects/research-files/persist";
import { readProject } from "@/lib/projects/store";

export type FoundationState = "available" | "missing" | "not-sent" | "not-authorized";

export type FoundationItem = {
  label: string;
  text: string;
  state: FoundationState;
};

export type FoundationView = {
  ready: boolean;
  note: string;
  items: FoundationItem[];
};

function item(label: string, text: string, state: FoundationState): FoundationItem {
  return { label, text: text.trim() || "None.", state };
}

/** The assignment the Content Brief can read, plus the fields that read stops short of. */
export async function readFoundation(projectId: string): Promise<FoundationView> {
  const [{ current }, project, handoff] = await Promise.all([
    readBrief(projectId),
    readProject(projectId),
    briefHandoff(projectId),
  ]);
  const companyFacts = current && project.brandId ? await approvedKnowledgeBlock(project.brandId) : null;
  if (!current || current.status !== "approved" || !handoff) {
    return { ready: false, note: "The Master Brief is not approved. The Head of Story has no assignment yet.", items: [] };
  }
  const claims = handoff.claims.map((claim) => {
    const standing = claim.standing === "allowed"
      ? "Allowed"
      : claim.standing === "refused"
        ? "Refused. Not usable."
        : "Not authorized. Master Brief approval is not factual permission.";
    const state: FoundationState = claim.standing === "allowed" ? "available" : "not-authorized";
    return item(`Claim ${claim.id}`, `${standing} ${claim.support}. ${claim.text}${claim.attribution ? ` Attribution: ${claim.attribution}.` : ""}`, state);
  });
  return {
    ready: true,
    note: "This is the current handoff. Opening it does not call a model, and it does not add anything to the next generation.",
    items: [
      item("Original story", current.originalTopic, current.originalTopic.trim() ? "available" : "missing"),
      item("Confirmed title", current.topic, current.topic.trim() ? "available" : "missing"),
      item("Company", companyFacts ? `Brand: ${project.brandId}. Approved company facts are included. The full profile is not.` : `Brand: ${project.brandId || "none"}. No approved company facts. Restrictions are sent when the brief has them.`, companyFacts ? "available" : "missing"),
      item("Owner direction", project.topicDecision?.ownerDirection ?? "", (project.topicDecision?.ownerDirection ?? "").trim() ? "available" : "missing"),
      item("Central discovery", handoff.centralMessage, handoff.centralMessage ? "available" : "missing"),
      item("Audience", handoff.audience, handoff.audience ? "available" : "missing"),
      item("Why they care", handoff.whyTheyCare, handoff.whyTheyCare ? "available" : "missing"),
      item("Before", handoff.before, handoff.before ? "available" : "missing"),
      item("After", handoff.after, handoff.after ? "available" : "missing"),
      item("Discoveries", handoff.moments.map((moment) => moment.text).join("\n"), handoff.moments.length ? "available" : "missing"),
      item("Opportunities", handoff.opportunities.join("\n"), handoff.opportunities.length ? "available" : "missing"),
      item("Limits", handoff.limits.join("\n"), handoff.limits.length ? "available" : "missing"),
      item("Disclaimer", handoff.disclaimer, handoff.disclaimer.trim() ? "available" : "missing"),
      item("Brand restrictions", current.restrictions, current.restrictions.trim() ? "available" : "missing"),
      ...claims,
      item("Comparisons", handoff.comparisons.map((row) => row.text).join("\n"), handoff.comparisons.length ? "available" : "missing"),
      item("Engagement", handoff.engagement.join("\n"), handoff.engagement.length ? "available" : "missing"),
      item("Open questions", handoff.openQuestions.join("\n"), handoff.openQuestions.length ? "available" : "missing"),
      item("Source pages", "Search queries, page excerpts, and source URLs are not sent to the Content Brief.", "not-sent"),
      item("Spoken story input", "The spoken call receives this handoff, the approved Content Brief, the selected title, and the planned duration.", "available"),
      item("Target duration", "The Master Brief does not set a duration. The Content Brief plans a complete Short at or under 50 seconds.", "missing"),
    ],
  };
}
