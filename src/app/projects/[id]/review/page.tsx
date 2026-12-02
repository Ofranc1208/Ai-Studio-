import { redirect } from "next/navigation";
import { loadProgress } from "../data";

export const dynamic = "force-dynamic";

/** Legacy "review" link: open the first shot whose image still needs a decision. */
export default async function ReviewIndex({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = await loadProgress(id);
  const first = g.shots.find((s) => s.image === "draft") ?? g.shots.find((s) => s.image === "missing") ?? g.shots[0];
  redirect(first ? `/projects/${id}/shots/${first.id}` : `/projects/${id}/storyboard`);
}
