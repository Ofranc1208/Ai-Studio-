import { redirect } from "next/navigation";
import { loadProgress } from "./data";

export const dynamic = "force-dynamic";

/** Open a project at the first step that still needs work. */
export default async function ProjectIndex({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = await loadProgress(id);
  redirect(`/projects/${id}/${g.next}`);
}
