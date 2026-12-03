import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { brandsRoot } from "@/lib/storage/roots";
import { StudioError } from "@/lib/comfy/errors";
import { brandSlug, mergeBrands, type Brand } from "./brands";

const file = () => path.join(brandsRoot(), "brands.json");

async function readCustom(): Promise<Brand[]> {
  try {
    const j = JSON.parse(await readFile(file(), "utf8")) as { brands?: Brand[] };
    return (j.brands ?? []).filter((b) => b && typeof b.id === "string" && typeof b.name === "string");
  } catch {
    return [];
  }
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
  await mkdir(brandsRoot(), { recursive: true });
  await writeJsonAtomic(file(), { brands: [...(await readCustom()), brand] });
  return brand;
}
