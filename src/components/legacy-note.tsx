import Link from "next/link";

/** Banner for pages that Projects now drives. Records stay; nothing is deleted. */
export function LegacyNote({ kind }: { kind: "superseded" | "library" }) {
  return (
    <p className={kind === "superseded" ? "rounded border border-amber-700/60 bg-amber-950/30 px-3 py-2 text-xs text-amber-200" : "mt-2 text-xs text-zinc-500"}>
      {kind === "superseded"
        ? "Superseded by Projects. Existing records stay here for reference; start new work from a project."
        : "Projects create and use these records. Start new videos from a project; review and approve them here."}{" "}
      <Link href="/" className="text-brass-400 underline">Go to Projects</Link>
    </p>
  );
}
