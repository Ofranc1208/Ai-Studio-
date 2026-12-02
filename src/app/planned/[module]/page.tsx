const TITLES: Record<string, string> = {
  ugc: "UGC Studio",
  voice: "Voice Studio",
  product: "Product Studio",
  movie: "Movie Studio",
  workflows: "Workflow Manager",
  queue: "Render Queue",
  settings: "Settings",
};

export default async function PlannedPage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const title = TITLES[module] ?? "Planned module";
  return (
    <div className="max-w-xl space-y-4">
      <p className="text-xs uppercase tracking-wide text-amber-400">Planned — not implemented</p>
      <h2 className="text-2xl font-semibold text-zinc-50">{title}</h2>
      <p className="text-sm text-zinc-400">
        This module is on the roadmap and is not functional in Checkpoint 1. The navigation label is shown so the
        intended architecture is visible, not to imply that it works today.
      </p>
    </div>
  );
}
