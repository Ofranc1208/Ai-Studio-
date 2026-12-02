"use client";

import Link from "next/link";
import { MediaPicker, type PickerTab } from "@/components/media-picker";
import { Chip } from "@/components/ui";

export type SceneCardData = { id: string; name: string; thumb: string; kind: string; project: string; actor: string; version: number; status: string; usable: boolean; experimental: boolean; description: string };

/** Scene library (HeyGen background-picker style): tabs by kind, filters, 9:16 tiles, detail on the right. */
export function ScenePicker({ scenes }: { scenes: SceneCardData[] }) {
  const byId = new Map(scenes.map((s) => [s.id, s]));
  const tabs: PickerTab[] = [
    { id: "all", label: "All scenes", test: () => true },
    { id: "talking", label: "With a presenter", test: (id) => byId.get(id)?.kind === "talking" },
    { id: "broll", label: "B-roll", test: (id) => byId.get(id)?.kind !== "talking" },
    { id: "usable", label: "Usable now", test: (id) => Boolean(byId.get(id)?.usable) },
  ];
  return (
    <MediaPicker
      items={scenes.map((s) => ({ id: s.id, name: s.name, thumb: s.thumb, meta: `v${s.version} · ${s.status}`, facets: { project: s.project, actor: s.actor, status: s.status }, search: `${s.id} ${s.description} ${s.project} ${s.actor}` }))}
      tabs={tabs}
      facets={[{ key: "project", label: "Project" }, { key: "actor", label: "Actor" }, { key: "status", label: "Status" }]}
      searchPlaceholder="Search scenes"
      renderDetail={(i) => {
        const s = byId.get(i.id)!;
        return (
          <div className="space-y-3 text-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.thumb} alt={s.name} className="mx-auto aspect-[9/16] w-full max-w-[240px] rounded-xl border border-ink-700 object-cover" />
            <p className="font-semibold text-zinc-50">{s.name}</p>
            {s.description ? <p className="text-zinc-400">{s.description}</p> : null}
            <div className="flex flex-wrap gap-1.5">
              <Chip tone={s.usable ? "ok" : "warn"}>{s.usable ? "usable" : "not usable yet"}</Chip>
              <Chip>v{s.version} · {s.status}</Chip>
              {s.experimental ? <Chip tone="warn">experimental</Chip> : null}
              {s.actor ? <Chip tone="info">{s.actor}</Chip> : null}
            </div>
            <Link href={`/scenes/${s.id}`} className="btn-secondary px-3 py-1.5 text-xs">Open scene</Link>
          </div>
        );
      }}
    />
  );
}
