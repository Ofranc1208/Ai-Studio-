/**
 * Resource requirements for one accepted visual proposal.
 * Purpose: derive picture requirements without merging identities that the proposal does not explicitly continue.
 * Inputs: the proposal pictures and the shot on-screen text.
 * Outputs: one requirement per described resource, plus feasibility limits.
 * Dependencies: none.
 * Side effects: none. Does not read the library, call a model, or write a project.
 * Consumers: the Shorts screen and the still coordinator.
 * Must not: invent an assignment or treat the first actor as the lead.
 * Tests: requirements.test.ts.
 */
import { effectiveApproval, type ApprovalRecord } from "@/lib/quality/approval";
import { IMAGE_PIN } from "@/lib/projects/refs";

export type ResourceKind = "person" | "place" | "wardrobe" | "object";
export type ResourceNeed = "none" | "reuse" | "review" | "adapt" | "create";

export type PictureInput = {
  beatId: string;
  shotIds: string[];
  intent: string;
  framing: string;
  stillOrMotion: "still" | "motion";
  continuity: string;
  person: string;
  place: string;
  wardrobe: string;
  object: string;
  personNeed: ResourceNeed;
  placeNeed: ResourceNeed;
  wardrobeNeed: ResourceNeed;
  objectNeed: ResourceNeed;
};

export type Requirement = {
  id: string;
  kind: ResourceKind;
  text: string;
  need: ResourceNeed;
  continuity: string;
  shotIds: string[];
  motion: "still" | "motion" | "both";
  relation: "established" | "unresolved" | "independent";
  relationNote: string;
  lettering: boolean;
  multiPerson: boolean;
};

const KINDS: ResourceKind[] = ["person", "place", "wardrobe", "object"];
const MIN_LINK = 12;

function requirementKey(text: string): string {
  return text.toLowerCase().replace(/["“”']/g, "").replace(/\s+/g, " ").trim();
}

export function stillRevisionNote(revision: string): string {
  return `visual:${revision}`;
}

export function quotedText(text: string): string {
  return [...text.matchAll(/["“]([^"“”]+)["”]/g)].map((match) => match[1]!.trim()).filter(Boolean).join(" ");
}

function covers(hay: string, earlier: string): boolean {
  return earlier.length >= MIN_LINK && (hay === earlier || hay.includes(earlier));
}

function letteringOf(text: string, shotIds: string[], onScreen: Map<string, string>): boolean {
  if (quotedText(text)) return true;
  return shotIds.some((id) => Boolean(onScreen.get(id)?.trim()));
}

/** Requirements in picture order. Equal wording is not an identity. `reuse` or `adapt` links only when the text names one earlier description. */
export function requirementsFrom(pictures: PictureInput[], shots: Array<{ id: string; onScreenText?: string }> = []): Requirement[] {
  const onScreen = new Map(shots.map((shot) => [shot.id, shot.onScreenText ?? ""]));
  const rows: Requirement[] = [];
  for (const picture of pictures) {
    for (const kind of KINDS) {
      const text = picture[kind].trim();
      const need = picture[`${kind}Need`];
      if (!text) continue;
      const key = requirementKey(text);
      const continuity = requirementKey(picture.continuity);
      const priors = rows.filter((row) => row.kind === kind && (covers(key, requirementKey(row.text)) || covers(continuity, requirementKey(row.text))));
      const texts = new Set(priors.map((row) => requirementKey(row.text)));
      const explicit = (need === "reuse" || need === "adapt") && texts.size === 1;
      const motion = picture.stillOrMotion;
      const quotes = letteringOf(text, picture.shotIds, onScreen);
      if (explicit) {
        const prior = priors[0]!;
        prior.shotIds = [...new Set([...prior.shotIds, ...picture.shotIds])];
        prior.motion = prior.motion === motion ? prior.motion : "both";
        prior.lettering = prior.lettering || quotes;
        prior.relation = "established";
        prior.relationNote = need === "adapt" ? "The proposal adapts this description." : "The proposal reuses this description.";
        continue;
      }
      const sameWords = rows.some((row) => row.kind === kind && key.length >= MIN_LINK && key === requirementKey(row.text));
      const multi = kind === "person" && texts.size > 1;
      const unresolved = multi || sameWords || need === "reuse" || need === "adapt";
      rows.push({
        id: `${kind}-${rows.filter((row) => row.kind === kind).length + 1}`,
        kind,
        text,
        need,
        continuity: picture.continuity,
        shotIds: [...picture.shotIds],
        motion,
        relation: unresolved ? "unresolved" : "independent",
        relationNote: multi
          ? "This description names more than one earlier person. Choose each identity. The verified reference graph is one identity."
          : sameWords
            ? "The wording matches an earlier requirement. Confirm whether it is the same identity."
            : need === "reuse" || need === "adapt"
              ? "The proposal asks to reuse or adapt this, and the wording does not name an earlier requirement exactly."
              : "",
        lettering: quotes,
        multiPerson: multi,
      });
    }
  }
  return rows;
}

/** Shown only after the handoff is current. A stale proposal yields no requirements. */
export function visibleRequirements(handedOff: boolean, pictures: PictureInput[], shots: Array<{ id: string; onScreenText?: string }> = []): Requirement[] {
  return handedOff ? requirementsFrom(pictures, shots) : [];
}

export type ResourceGroup = "cast" | "environment" | "wardrobe" | "props" | "graphics";

const GROUP_LABEL: Record<ResourceGroup, string> = {
  cast: "Cast",
  environment: "Environment",
  wardrobe: "Wardrobe",
  props: "Props",
  graphics: "Graphics",
};

function resourceGroups(row: Pick<Requirement, "kind" | "lettering" | "text">): ResourceGroup[] {
  const physicalLabel = row.lettering && row.kind === "object" && !/\b(card|title|caption)\b/i.test(row.text);
  if (physicalLabel) return ["props", "graphics"];
  if (row.lettering) return ["graphics"];
  if (row.kind === "person") return ["cast"];
  if (row.kind === "place") return ["environment"];
  if (row.kind === "wardrobe") return ["wardrobe"];
  return ["props"];
}

/** The five review sections, in order. Empty sections are omitted. This does not merge unresolved rows. */
export function groupRequirements<T extends Requirement>(rows: T[]): Array<{ id: ResourceGroup; label: string; rows: T[] }> {
  const order: ResourceGroup[] = ["cast", "environment", "wardrobe", "props", "graphics"];
  return order
    .map((id) => ({ id, label: GROUP_LABEL[id], rows: rows.filter((row) => resourceGroups(row).includes(id)) }))
    .filter((group) => group.rows.length > 0);
}

export type PictureStatus = "not-generated" | "awaiting-review" | "approved" | "rejected" | "stale";

/** Status of one picture from the stills on its shots. A missing sibling, a revision mismatch, or a stale pin is stale. */
export function pictureStatus(revision: string, shots: Array<{ startImage: { note: string; sha256: string | null } | null; imageApproval: ApprovalRecord; imageStale?: boolean }>): PictureStatus {
  if (shots.length === 0 || shots.every((shot) => !shot.startImage)) return "not-generated";
  const note = stillRevisionNote(revision);
  if (shots.some((shot) => !shot.startImage || !shot.startImage.note.includes(note) || shot.imageStale)) return "stale";
  if (shots.some((shot) => shot.imageApproval.status === "rejected")) return "rejected";
  const effective = shots.map((shot) => effectiveApproval(shot.imageApproval, { [IMAGE_PIN]: shot.startImage?.sha256 ?? "" }));
  if (effective.every((item) => item.status === "approved")) return "approved";
  if (effective.some((item) => item.status === "invalidated")) return "stale";
  return "awaiting-review";
}

export function feasibilityLimits(input: { multiPerson: boolean; lettering: boolean; unresolved: boolean; missingPerson: boolean; stale: boolean; conflicts?: string[] }): string[] {
  const limits: string[] = [];
  if (input.stale) limits.push("The visual proposal is not the accepted revision.");
  if (input.multiPerson) limits.push("This workflow keeps one person. Both roles stay prepared.");
  if (input.lettering) limits.push("Exact lettering uses the text card, not the image model.");
  if (input.unresolved) limits.push("A resource relationship is unresolved. Confirm it before generating.");
  if (input.missingPerson) limits.push("This picture names a person and none is selected.");
  return [...limits, ...(input.conflicts ?? [])];
}
