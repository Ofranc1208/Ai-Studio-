/**
 * One rule for what a picture card can do.
 * Purpose: keep the screen, the panel, and the generation gate on the same refusal.
 * Inputs: picture status, the requirements on that picture, and any offers already loaded.
 * Outputs: the action, the notes, and whether generation may proceed with no library asset.
 * Dependencies: none.
 * Side effects: none.
 * Consumers: screen.ts, stills.ts, and preparation-panel.tsx.
 * Must not: read the library, write a project, or start a job.
 * Tests: requirements.test.ts.
 */

export type PictureActionName = "generate" | "regenerate" | "create-reference" | "review" | "none";
export type PictureActionStatus = "not-generated" | "awaiting-review" | "approved" | "rejected" | "stale";
export type PictureNote = { id: string; text: string };

/** The first copy of each requirement id. A later copy is the same responsibility listed again. */
export function dedupeById<T extends { id: string }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  });
}

export type ActionRow = {
  id: string;
  text: string;
  kind: "person" | "place" | "wardrobe" | "object";
  relation: string;
  lettering: boolean;
  multiPerson: boolean;
  chosen: boolean;
};

export type ActionOffer = {
  kind: string;
  approved: Array<{ id: string }>;
  awaiting: Array<{ id: string }>;
  held: string[];
  rejected: string[];
  missing: boolean;
};

/** The generation gate. A missing library match blocks only when the owner did not accept that gap. */
export function offerBlock(row: Pick<ActionRow, "relation" | "multiPerson" | "lettering" | "kind" | "text">, offer: ActionOffer | undefined, chosen: boolean, createMissing: boolean): string | null {
  if (row.multiPerson) return "This workflow keeps one person. Both roles stay prepared. Nothing was generated.";
  if (row.lettering && row.kind === "object" && /\b(card|title|caption)\b/i.test(row.text)) return null;
  if (row.relation === "unresolved" && !chosen) return "A resource relationship is unresolved. Confirm it before generating. Nothing was generated.";
  if (!offer || chosen) return null;
  if (offer.approved.length) return `An approved ${offer.kind} matches this description. Select it. Nothing was generated.`;
  if (offer.held.length) return `${offer.held.join(", ")} is held. It was not used. Nothing was generated.`;
  if (offer.awaiting.length) return `${offer.awaiting.map((item) => item.id).join(", ")} is waiting for approval. Nothing was generated.`;
  if (offer.rejected.length && offer.missing) return `${offer.rejected.join(", ")} is rejected. Nothing was substituted.`;
  if (offer.missing && !createMissing) return "No library resource matches this description. Nothing was generated.";
  return null;
}

export function pictureDecision(
  status: PictureActionStatus,
  rows: ActionRow[],
  offers: Record<string, ActionOffer | undefined>,
  limits: string[],
): { action: PictureActionName; blocked: string | null; createMissing: boolean; notes: PictureNote[] } {
  const unique = dedupeById(rows);
  const pending = unique.filter((row) => !(row.lettering && row.kind === "object" && /\b(card|title|caption)\b/i.test(row.text)) && !row.chosen);
  const structural = limits.filter((limit) => {
    if (limit.startsWith("Exact lettering") || limit.startsWith("The place stays")) return false;
    if (limit.startsWith("A resource relationship is unresolved")) return pending.some((row) => row.relation === "unresolved");
    if (limit.startsWith("This picture names a person") || limit.startsWith("The verified reference graph")) return pending.some((row) => row.kind === "person" || row.multiPerson);
    return true;
  });
  const notes: PictureNote[] = [];
  let hard = structural.length > 0;
  const addNote = (id: string, text: string) => {
    if (!notes.some((note) => note.id === id)) notes.push({ id, text });
  };
  for (const limit of structural) addNote(`limit:${limit}`, limit);
  const said = (part: string) => notes.some((note) => note.text.includes(part));
  for (const row of pending) {
    const offer = offers[row.id];
    if (!offer) {
      addNote(row.id, `${row.text} is not reviewed.`);
      hard = true;
      continue;
    }
    if (row.relation === "unresolved" && said("unresolved")) {
      hard = true;
      continue;
    }
    if (row.multiPerson && (said("one identity") || said("more than one person"))) {
      hard = true;
      continue;
    }
    const blocked = offerBlock(row, offer, false, true);
    if (blocked) {
      addNote(row.id, blocked.replace(/ Nothing was generated\.$/, "").replace(/ It was not used\.$/, ""));
      hard = true;
    } else if (!offer.missing) {
      hard = true;
      if (offer.rejected.length && offer.approved.length === 0 && offer.awaiting.length === 0) addNote(row.id, `${offer.rejected.join(", ")} is rejected. Nothing was substituted.`);
    }
  }
  const createMissing = !hard && pending.length > 0 && pending.every((row) => offers[row.id]?.missing);
  const first = notes[0]?.text ?? null;
  if (status === "approved") return { action: "none", blocked: null, createMissing: false, notes };
  if (status === "awaiting-review") return { action: "review", blocked: hard ? first : null, createMissing: false, notes };
  if (hard) return { action: "none", blocked: first ?? "This picture is not ready.", createMissing: false, notes };
  if (createMissing) return { action: "create-reference", blocked: null, createMissing: false, notes };
  if (status === "not-generated") return { action: "generate", blocked: null, createMissing: false, notes };
  return { action: "regenerate", blocked: null, createMissing: false, notes };
}
