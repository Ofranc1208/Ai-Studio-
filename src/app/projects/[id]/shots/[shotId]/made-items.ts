import type { MadeWithItem } from "@/components/made-with";
import type { Project, Shot } from "@/lib/projects/schema";

/**
 * How each version and clip was made, as ComfyUI received it: the keyframe versions, then the clip
 * takes. `versions` gives each keyframe's label and whether it is in use (same order as candidates).
 */
export function madeWithItems(p: Project, s: Shot, versions: Array<{ label: string; inUse: boolean }>): MadeWithItem[] {
  return [
    ...s.candidates.map((c, k) => ({
      id: c.takeId,
      label: `Image ${versions[k]!.label.split(" · ")[0]}${versions[k]!.inUse ? " (in use)" : ""}`,
      lookup: c.kind === "scene"
        ? { promptId: c.promptId, root: "scenes" as const, rel: `${c.id}/${c.file}`, graphRel: c.version ? `${c.id}/scene_v${c.version}.workflow.api.json` : undefined, label: `Keyframe: ${s.id} ${c.takeId}` }
        : { promptId: c.promptId, root: "projects" as const, rel: `${p.id}/${c.file}`, label: `Keyframe: ${s.id} ${c.takeId}` },
    })),
    ...s.takes.map((t) => ({
      id: t.takeId,
      label: `Clip ${t.takeId}${t.takeId === s.selectedTakeId ? " (in use)" : ""}`,
      lookup: t.kind === "ugc" && t.id
        ? { promptId: t.promptId, root: "ugc" as const, graphRel: `${t.id}/workflow.api.json`, label: `Clip: ${s.id} ${t.takeId}` }
        : { promptId: t.promptId, root: "projects" as const, graphRel: `${p.id}/shots/${s.id}/${t.takeId}.workflow.api.json`, label: `Clip: ${s.id} ${t.takeId}` },
    })),
  ];
}
