/** Brands the studio knows from day one. Anyone can add more from the New project screen. */
export type Brand = { id: string; name: string };

export const DEFAULT_BRANDS: Brand[] = [
  { id: "zynava", name: "Zynava" },
  { id: "biznuvita", name: "Biznuvita" },
  { id: "smart-repayouts", name: "Smart Repayouts" },
  { id: "the-last-guardian", name: "The Last Guardian" },
];

/** "Smart Repayouts" -> "smart-repayouts". */
export function brandSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

/** "some-brand_id" -> "Some Brand Id" (for a brand id that only appears on a project). */
export function brandTitle(id: string): string {
  return id.split(/[-_\s]+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
}

/** Defaults first, then added brands, then any brand id that only a project mentions. No duplicates. */
export function mergeBrands(custom: Brand[], projectBrandIds: Array<string | null | undefined>): Brand[] {
  const out: Brand[] = [];
  const seen = new Set<string>();
  const add = (b: Brand) => { if (b.id && !seen.has(b.id)) { seen.add(b.id); out.push(b); } };
  DEFAULT_BRANDS.forEach(add);
  custom.forEach(add);
  for (const id of projectBrandIds) if (id) add({ id, name: brandTitle(id) });
  return out;
}

export function brandName(brands: Brand[], id: string | null | undefined): string {
  if (!id) return "No brand";
  return brands.find((b) => b.id === id)?.name ?? brandTitle(id);
}
