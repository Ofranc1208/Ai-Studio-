import Link from "next/link";

/** Banner for pages that Projects now drives. Records stay; nothing is deleted. */
export function LegacyNote({ kind }: { kind: "superseded" | "library" }) {
  return (
    <p className="rounded border border-amber-700/60 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
      {kind === "superseded"
        ? "Superseded by Projects. Existing records stay here for reference; start new work from a project."
        : "Library view. Projects create and use these records (approve them here); start new productions from a project."}{" "}
      <Link href="/projects" className="text-brass-400 underline">Go to Projects</Link>
    </p>
  );
}
