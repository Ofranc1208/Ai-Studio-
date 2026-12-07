/** Paste-in brand info -> profile fields, filled by Luna (the cheap "brand" job). */
import { StudioError } from "@/lib/comfy/errors";
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { parseBrandFill, type BrandProfile } from "./brands";

const SYSTEM = `You turn pasted brand notes into a brand profile for a short-video studio. Use only what the notes say or clearly imply; leave a field empty rather than invent. Reply with JSON only:
{"whatItIs":"one or two sentences","audience":"who it is for","tone":"how it sounds","doRules":["..."],"dontRules":["..."],"cta":"the exact call to action, or empty","colors":"brand colors, or empty"}`;

export async function fillBrandFromText(current: BrandProfile, text: string, chat?: Chat): Promise<Partial<BrandProfile>> {
  const notes = text.trim().slice(0, 12_000);
  if (notes.length < 10) throw new StudioError("validation", "Paste a few sentences about the brand first.");
  const llm = directorLlm("brand");
  const ask = chat ?? (llm ? chatFor(llm, "brand", { studio: "brand" }) : null);
  if (!ask) throw new StudioError("validation", "The AI writer is off on this computer, so fill the fields by hand.");
  const fields = parseBrandFill(await ask(SYSTEM, `Brand name: ${current.name}\n\nNOTES:\n${notes}`));
  if (!Object.keys(fields).length) throw new StudioError("validation", "Could not read brand fields from that text. Try pasting more detail.");
  return fields;
}
