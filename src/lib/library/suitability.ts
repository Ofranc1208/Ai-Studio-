/** When and why to choose an asset. These sentences do not describe the picture. */

function phrase(items: string[]): string {
  const v = items.map((s) => s.trim()).filter(Boolean);
  if (v.length === 0) return "";
  if (v.length === 1) return v[0]!;
  return `${v.slice(0, -1).join(", ")} or ${v[v.length - 1]}`;
}

function sentence(parts: string[]): string {
  const body = parts.map((s) => s.trim().replace(/\.+$/, "")).filter(Boolean);
  return body.length ? `${body.join(". ")}.` : "";
}

export function outfitUse(o: { formality?: string; season?: string; occasions?: string[]; activities?: string[]; characterStyles?: string[]; environments?: string[]; roles?: string[] }): string {
  const occasion = phrase(o.occasions ?? []);
  const place = phrase(o.environments ?? []);
  const action = phrase(o.activities ?? []);
  const manner = phrase(o.characterStyles ?? []);
  const part = phrase(o.roles ?? []);
  return sentence([
    occasion ? `Choose this for ${occasion}` : o.formality ? `Choose this for a ${o.formality} occasion` : "",
    place ? `It belongs in ${place}` : "",
    action ? `The action that fits is ${action}` : "",
    manner ? `It suits a ${manner} manner` : "",
    part ? `It can dress ${part}` : "",
    o.season && o.season !== "all" ? `It reads as ${o.season} weather` : "",
  ]);
}

export function actorUse(c: { goodFor?: string; why?: string; avoid?: string; howToUse?: string }): string {
  return sentence([
    c.goodFor?.trim() ? `Cast this person when the piece needs ${c.goodFor.trim()}` : "",
    c.why?.trim() ?? "",
    c.howToUse?.trim() ?? "",
    c.avoid?.trim() ? `Do not use them for ${c.avoid.trim()}` : "",
  ]);
}

export function locationUse(p: { goodFor?: string[]; mood?: string; whyItWorks?: string; watchOut?: string }): string {
  const good = phrase(p.goodFor ?? []);
  return sentence([
    good ? `Use this room for ${good}` : "",
    p.mood?.trim() ? `The mood on screen is ${p.mood.trim()}` : "",
    p.whyItWorks?.trim() ?? "",
    p.watchOut?.trim() ? `Watch out: ${p.watchOut.trim()}` : "",
  ]);
}
