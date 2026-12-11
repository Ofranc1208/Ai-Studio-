import Link from "next/link";
import { ReviewQueue } from "@/components/actor-review-queue";
import { reviewQueue } from "@/lib/actors/review";

export const dynamic = "force-dynamic";
export const metadata = { title: "Actor review" };

export default async function ActorReviewPage() {
  const items = await reviewQueue();
  return (
    <div className="space-y-6">
      <header className="max-w-3xl">
        <Link href="/actors" className="text-sm text-zinc-400 hover:text-zinc-200">← Actors</Link>
        <h2 className="mt-1 text-2xl font-semibold text-zinc-50">Actor review</h2>
        <p className="mt-1 text-sm text-zinc-400">Everything that still needs your decision: new stills, files changed since approval, and decisions an agent or an automated check made for you. Approving here records you as the reviewer. Production only uses what is approved; a rejected or pending file is never sent to a model.</p>
      </header>
      <ReviewQueue items={items} />
    </div>
  );
}
