/**
 * Reads the staged generic prop stills. It does not attach them to a project
 * and it never sets sheetFile. The reference planner does not read this file.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { managedLibraryRoot } from "@/lib/storage/roots";

export type PropRef = {
  id: string;
  name: string;
  prompt: string;
  file: string;
  status: string;
  hold: string;
};

export function propsRoot(): string {
  return path.join(managedLibraryRoot(), "props");
}

/** One folder per object. A missing picture or a held board is not offered. */
export async function listPropRefs(): Promise<PropRef[]> {
  let names: string[] = [];
  try {
    names = (await readdir(propsRoot(), { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch {
    return [];
  }
  const out: PropRef[] = [];
  for (const id of names.sort()) {
    try {
      const raw = JSON.parse(await readFile(path.join(propsRoot(), id, "prop.json"), "utf8")) as { name?: string; prompt?: string; file?: string; hold?: string; approval?: { status?: string } };
      const file = raw.file || "ref_v1.png";
      await readFile(path.join(propsRoot(), id, file));
      out.push({ id, name: raw.name || id, prompt: raw.prompt || "", file, status: raw.approval?.status || "pending_review", hold: raw.hold || "" });
    } catch {
      // An unreadable folder is not a reference.
    }
  }
  return out;
}
