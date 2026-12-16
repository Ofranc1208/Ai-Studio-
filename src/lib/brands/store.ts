import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { brandsRoot } from "@/lib/storage/roots";
import { StudioError } from "@/lib/comfy/errors";
import { brandSlug, brandTitle, defaultProfile, mergeBrands, type Brand, type BrandProfile } from "./brands";

const file = () => path.join(brandsRoot(), "brands.json");
type BrandsFile = { brands?: Brand[]; profiles?: Record<string, BrandProfile> };

async function readFileJson(): Promise<BrandsFile> {
  try {
    return JSON.parse(await readFile(file(), "utf8")) as BrandsFile;
  } catch {
    return {};
  }
}

async function readCustom(): Promise<Brand[]> {
  return ((await readFileJson()).brands ?? []).filter((b) => b && typeof b.id === "string" && typeof b.name === "string");
}

async function writeAll(next: BrandsFile): Promise<void> {
  await mkdir(brandsRoot(), { recursive: true });
  await writeJsonAtomic(file(), next);
}

/** Every brand: the built-in ones, the ones added in the app, and any a project already uses. */
export async function listBrands(projectBrandIds: Array<string | null | undefined> = []): Promise<Brand[]> {
  return mergeBrands(await readCustom(), projectBrandIds);
}

/** Add a brand by name. Adding one that exists returns it unchanged. */
export async function addBrand(rawName: string): Promise<Brand> {
  const name = rawName.trim().replace(/\s+/g, " ").slice(0, 60);
  const id = brandSlug(name);
  if (!id) throw new StudioError("validation", "Give the brand a name.");
  const all = await listBrands();
  const existing = all.find((b) => b.id === id);
  if (existing) return existing;
  const brand = { id, name };
  const cur = await readFileJson();
  await writeAll({ ...cur, brands: [...(await readCustom()), brand] });
  return brand;
}

/** A profile the owner saved and marked confirmed. A seed is not an owner decision. */
export async function ownerConfirmedBrandProfile(id: string): Promise<BrandProfile | null> {
  const saved = (await readFileJson()).profiles?.[id];
  if (!saved || saved.status !== "confirmed") return null;
  const brand = (await listBrands([id])).find((b) => b.id === id) ?? { id, name: brandTitle(id) };
  const base = defaultProfile(brand);
  return { ...base, ...saved, id, name: saved.name || base.name };
}

/** The saved profile, else the starting one (Zynava prefilled, others drafts). */
export async function readBrandProfile(id: string): Promise<BrandProfile> {
  const saved = (await readFileJson()).profiles?.[id];
  const brand = (await listBrands([id])).find((b) => b.id === id) ?? { id, name: brandTitle(id) };
  const base = defaultProfile(brand);
  return saved ? { ...base, ...saved, id, name: saved.name || base.name } : base;
}

export async function listBrandProfiles(projectBrandIds: Array<string | null | undefined> = []): Promise<BrandProfile[]> {
  return Promise.all((await listBrands(projectBrandIds)).map((b) => readBrandProfile(b.id)));
}

export type BrandPatch = Partial<Omit<BrandProfile, "id" | "updatedAt">>;

/** Save profile fields. Saving from the editor marks it confirmed unless status says otherwise. */
export async function saveBrandProfile(id: string, patch: BrandPatch, at = new Date().toISOString()): Promise<BrandProfile> {
  const cur = await readFileJson();
  const next: BrandProfile = { ...(await readBrandProfile(id)), ...patch, id, updatedAt: at };
  await writeAll({ ...cur, profiles: { ...(cur.profiles ?? {}), [id]: next } });
  return next;
}
