/**
 * Optional Inspire me call — one creative direction for the Topic field.
 */
import { chatFor, directorLlm, type Chat } from "@/lib/director/llm";
import { classifyCreativeFailure } from "./failure";
import { inspireUserMessage, loadInspireBrief } from "./inspire-files/brief";
import { parseInspire, type InspireResult } from "./inspire-files/contract";

export { parseInspire } from "./inspire-files/contract";
export type { InspireResult } from "./inspire-files/contract";

function failed(reason: NonNullable<InspireResult["reason"]>, note: string): InspireResult {
  return { direction: "", source: reason === "off" ? "off" : "error", reason, note };
}

export async function inspireTopic(
  brandName: string,
  brandId: string,
  brandIdentityText = "",
  chat?: Chat,
  direction = "",
): Promise<InspireResult & { system?: string; user?: string }> {
  try {
    const llm = directorLlm("topicInspire");
    const ask = chat ?? (llm ? chatFor(llm, "topicInspire", { studio: "topicInspire" }) : null);
    if (!ask) return failed("off", "Inspiration needs the topics model, which is switched off. Try again when it is enabled.");
    const system = await loadInspireBrief(brandId, brandIdentityText);
    const user = await inspireUserMessage(brandName, brandId, direction);
    const parsed = parseInspire(await ask(system, user));
    if (!parsed) return failed("invalid", "The model did not return a usable creative direction. Try again.");
    parsed.model = llm?.model;
    return { ...parsed, system, user };
  } catch (error) {
    const failure = classifyCreativeFailure(error);
    return failed(failure.reason, failure.note);
  }
}