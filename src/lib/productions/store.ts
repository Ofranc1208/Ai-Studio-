import { access, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { assertSafeId, resolveUnder } from "@/lib/storage/paths";
import { productionsRoot } from "@/lib/storage/roots";
import { writeJsonAtomic } from "@/lib/storage/atomic";
import { ProductionSchema, type Production } from "./schema";

export function productionDir(id: string): string {
  return resolveUnder(productionsRoot(), assertSafeId(id));
}

const metaPath = (id: string) => path.join(productionDir(id), "production.json");

export async function productionExists(id: string): Promise<boolean> {
  try {
    await access(metaPath(id));
    return true;
  } catch {
    return false;
  }
}

export async function readProduction(id: string): Promise<Production> {
  return ProductionSchema.parse(JSON.parse(await readFile(metaPath(id), "utf8")));
}

export async function writeProduction(p: Production): Promise<Production> {
  const parsed = ProductionSchema.parse(p);
  await mkdir(productionDir(parsed.id), { recursive: true });
  await writeJsonAtomic(metaPath(parsed.id), parsed);
  return parsed;
}

export async function listProductions(): Promise<Production[]> {
  try {
    await mkdir(productionsRoot(), { recursive: true });
    const out: Production[] = [];
    for (const e of await readdir(productionsRoot(), { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      try {
        out.push(await readProduction(e.name));
      } catch {
        // Skip unreadable folders.
      }
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}
