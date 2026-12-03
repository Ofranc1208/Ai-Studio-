import { LocationStep, type LocationOption } from "@/components/location-step";
import { StepIntro } from "@/components/ui";
import { listLocations } from "@/lib/locations/store";
import { loadProject } from "../data";

export const dynamic = "force-dynamic";

const PREFERRED = ["front", "master_wide", "medium"];

/** Step 3 · Scenes: where the video happens (1-3 locations; the first is the main set). */
export default async function ScenesStepPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const options: LocationOption[] = (await listLocations()).map((l) => {
    const plate = PREFERRED.map((a) => l.plates.find((x) => x.angle === a)).find(Boolean) ?? l.plates[0];
    return { id: l.profile.id, name: l.profile.displayName, category: l.profile.category, mood: l.profile.mood, why: l.profile.whyItWorks, thumb: plate ? `/api/locations/${l.profile.id}/media/${plate.file}?w=480` : null, angles: l.plates.length };
  });
  return (
    <div>
      <StepIntro step="Step 3 of 7 · Scenes" title="Where does it happen?">
        Pick one to three places, or press <b className="text-zinc-200">Suggest top 3</b>. The first is the main set. Each place&apos;s notes (why it works, which angle suits which shot, what to avoid) go into every shot prompt automatically.
      </StepIntro>
      <LocationStep projectId={p.id} options={options} initial={p.locations.map((l) => ({ id: l.locationId, why: l.why }))} />
    </div>
  );
}
