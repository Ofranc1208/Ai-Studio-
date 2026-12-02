import { StoryboardBoard, type BoardShot } from "@/components/storyboard-board";
import { Stat } from "@/components/ui";
import { orderedShots } from "@/lib/projects/shots";
import { loadProgress, loadProject } from "../data";

export const dynamic = "force-dynamic";

/** Step 2 · Storyboard: every shot as a card; generate missing or selected images in one GPU queue. */
export default async function StoryboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const g = await loadProgress(id);
  const lines = new Map(p.script.lines.map((l) => [l.id, l.narration]));
  const byId = new Map(orderedShots(p).map((s) => [s.id, s]));
  const shots: BoardShot[] = g.shots.map((st) => {
    const s = byId.get(st.id)!;
    return { ...st, line: s.lineIds.map((l) => lines.get(l) ?? "").join(" "), onScreenText: s.onScreenText };
  });
  const n = shots.length;
  const withImg = shots.filter((s) => s.image !== "missing").length;
  const approved = shots.filter((s) => s.image === "approved").length;
  const total = shots.reduce((t, s) => t + s.durationS, 0);
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Shots" value={n} hint={`${total.toFixed(1)}s planned`} />
        <Stat label="With an image" value={`${withImg}/${n}`} tone={withImg === n ? "ok" : "warn"} />
        <Stat label="Approved" value={`${approved}/${n}`} tone={approved === n ? "ok" : approved ? "warn" : undefined} hint="Approve on each shot's review page" />
        <Stat label="Talking shots" value={shots.filter((s) => s.technique === "talking").length} hint={`${shots.filter((s) => s.technique === "graphic").length} graphics · ${shots.filter((s) => s.technique === "still-motion" || s.technique === "broll-i2v").length} B-roll`} />
      </div>
      <StoryboardBoard projectId={p.id} shots={shots} />
    </div>
  );
}
