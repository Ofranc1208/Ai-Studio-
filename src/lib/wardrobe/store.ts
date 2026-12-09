import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pendingApproval } from "@/lib/quality/approval";
import { sha256FileOrMissing } from "@/lib/media/hash";
import { managedLibraryRoot } from "@/lib/storage/roots";
import { assertSafeId, resolveUnder } from "@/lib/storage/paths";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { COLLECTION } from "./collection";
import { OutfitSchema, WARDROBE_CATEGORIES, type Outfit, type WardrobeCategory } from "./schema";

export function wardrobeRoot(): string {
  return path.join(managedLibraryRoot(), "wardrobe");
}

export function outfitDir(category: string, id: string): string {
  const cat = assertSafeId(category);
  const outfit = assertSafeId(id);
  return outfit === cat ? resolveUnder(wardrobeRoot(), cat) : resolveUnder(path.join(wardrobeRoot(), cat), outfit);
}

const STARTERS: Omit<Outfit, "schema" | "file" | "sha256" | "approval">[] = COLLECTION.map(({ prompt: _prompt, ...outfit }) => outfit);

async function readOutfitFile(file: string): Promise<Outfit | null> {
  try {
    return OutfitSchema.parse(JSON.parse(await readFile(file, "utf8")));
  } catch {
    return null;
  }
}

/** Every outfit.json under the wardrobe root. A category may hold more than one. */
export async function listOutfits(): Promise<Outfit[]> {
  await ensureStarterOutfits();
  const root = wardrobeRoot();
  let cats: string[] = [];
  try {
    cats = (await readdir(root, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
  const found: Outfit[] = [];
  for (const cat of cats) {
    const direct = await readOutfitFile(path.join(root, cat, "outfit.json"));
    if (direct) found.push(direct);
    let nested: string[] = [];
    try {
      nested = (await readdir(path.join(root, cat), { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
    } catch { /* no nested outfits */ }
    for (const id of nested) {
      const outfit = await readOutfitFile(path.join(root, cat, id, "outfit.json"));
      if (outfit) found.push(outfit);
    }
  }
  return found.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

export async function readOutfit(id: string): Promise<Outfit | null> {
  const all = await listOutfits();
  return all.find((o) => o.id === id) ?? null;
}

export function outfitFile(outfit: Outfit): string | null {
  if (!outfit.file) return null;
  return resolveUnder(outfitDir(outfit.category, outfit.id), outfit.file);
}

/** Copy the current collection text onto an existing outfit. The picture, its hash, and approval stay. */
export async function syncStarterMetadata(): Promise<string[]> {
  const changed: string[] = [];
  for (const starter of STARTERS) {
    if (!(WARDROBE_CATEGORIES as readonly string[]).includes(starter.category)) continue;
    const jsonPath = path.join(outfitDir(starter.category, starter.id), "outfit.json");
    const current = await readOutfitFile(jsonPath);
    if (!current) continue;
    const next = OutfitSchema.parse({
      ...current,
      name: starter.name,
      description: starter.description,
      cut: starter.cut,
      roles: starter.roles,
      pieces: starter.pieces,
      colors: starter.colors,
      materials: starter.materials,
      footwear: starter.footwear,
      accessories: starter.accessories,
      fit: starter.fit,
      limitation: starter.limitation,
      hold: starter.hold,
      formality: starter.formality,
      season: starter.season,
      occasions: starter.occasions,
      activities: starter.activities,
      characterStyles: starter.characterStyles,
      environments: starter.environments,
    });
    if (JSON.stringify(next) === JSON.stringify(current)) continue;
    await writeJsonAtomic(jsonPath, next);
    changed.push(starter.id);
  }
  return changed;
}

/** Write the starter outfits once. An existing outfit.json is left alone. Does not touch the picture. */
export async function ensureStarterOutfits(): Promise<void> {
  for (const starter of STARTERS) {
    if (!(WARDROBE_CATEGORIES as readonly string[]).includes(starter.category)) continue;
    const dir = outfitDir(starter.category, starter.id);
    await mkdir(dir, { recursive: true });
    const jsonPath = path.join(dir, "outfit.json");
    try {
      await readFile(jsonPath);
      continue;
    } catch { /* not written yet */ }
    const png = path.join(dir, "board_v1.png");
    const sha = await sha256FileOrMissing(png);
    const outfit = OutfitSchema.parse({
      ...starter,
      schema: "studio.outfit.v1",
      file: sha === "missing" ? null : "board_v1.png",
      sha256: sha === "missing" ? null : sha,
      approval: pendingApproval(),
    });
    await writeJsonAtomic(jsonPath, outfit);
  }
}
