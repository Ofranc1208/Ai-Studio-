/** The picture sentence for one outfit, built from the garment fields. It is not a stored prompt. */

function article(text: string): string {
  const t = text.trim();
  if (!t) return "";
  if (/^one pair of /i.test(t) || /^one /i.test(t)) return t;
  if (/^pair of /i.test(t)) return `one ${t}`;
  return `one ${t}`;
}

export function wardrobeVisual(o: { pieces?: string[]; colors?: string[]; materials?: string[]; footwear?: string; accessories?: string[] }): string {
  const pieces = (o.pieces ?? []).map(article).filter(Boolean);
  const footwear = o.footwear?.trim() ? article(`pair of ${o.footwear.trim()}`) : "";
  const accessories = (o.accessories ?? []).map(article).filter(Boolean);
  const worn = [...pieces, footwear, ...accessories].filter(Boolean);
  const colors = (o.colors ?? []).map((s) => s.trim()).filter(Boolean);
  const materials = (o.materials ?? []).map((s) => s.trim()).filter(Boolean);
  const spec = [colors.length ? `colors ${colors.join(", ")}` : "", materials.length ? `materials ${materials.join(", ")}` : ""].filter(Boolean);
  return [worn.join(", "), spec.join("; ")].filter(Boolean).join(". ");
}

const GROUND = "Top-down studio product photograph on a seamless warm-white background. Soft even light. Clothing only. The pieces of one outfit lie apart, each fully visible, none overlapping.";

/** Positive count and layout for the Z-Image board. The negative prompt on that recipe is not applied. */
export function boardPrompt(o: { pieces?: string[]; footwear?: string; accessories?: string[] }): string {
  const pieces = (o.pieces ?? []).map(article).filter(Boolean);
  const footwear = o.footwear?.trim() ? article(`pair of ${o.footwear.trim()}`) : "";
  const accessories = (o.accessories ?? []).map(article).filter(Boolean);
  const items = [...pieces, footwear, ...accessories].filter(Boolean);
  return `${GROUND} The frame contains exactly ${items.length} items: ${items.join("; ")}.`;
}
