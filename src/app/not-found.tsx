import Link from "next/link";

export const metadata = { title: "Not found" };

/** Any address that does not exist: say so plainly and offer the way back. */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-24 text-center">
      <h1 className="text-2xl font-semibold text-zinc-50">That page doesn&apos;t exist</h1>
      <p className="text-sm text-zinc-400">The address may be old or mistyped.</p>
      <Link href="/" className="btn-primary inline-block px-5 py-2.5 hover:text-ink-950">Go to the start screen</Link>
    </div>
  );
}
