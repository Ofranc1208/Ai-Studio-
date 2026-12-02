/** multipart/form-data helpers for route handlers. */
import { StudioError } from "@/lib/comfy/errors";

export async function formFile(form: FormData, field: string): Promise<{ bytes: Buffer; name: string }> {
  const value = form.get(field);
  if (!value || typeof value === "string") throw new StudioError("validation", `Missing file field "${field}".`);
  return { bytes: Buffer.from(await value.arrayBuffer()), name: value.name };
}

/** String fields only (files excluded), for zod parsing. */
export function formFields(form: FormData): Record<string, string> {
  return Object.fromEntries([...form.entries()].filter((e): e is [string, string] => typeof e[1] === "string"));
}

/** Optional file field parsed as JSON (e.g. a ComfyUI workflow); undefined when absent. */
export async function formJsonFile(form: FormData, field: string): Promise<unknown> {
  const value = form.get(field);
  if (!value || typeof value === "string") return undefined;
  try {
    return JSON.parse(await value.text());
  } catch {
    throw new StudioError("validation", `File field "${field}" is not valid JSON.`);
  }
}

/** String field holding JSON. */
export function formJson(form: FormData, field: string): unknown {
  const value = form.get(field);
  if (typeof value !== "string" || !value.trim()) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    throw new StudioError("validation", `Field "${field}" is not valid JSON.`);
  }
}
