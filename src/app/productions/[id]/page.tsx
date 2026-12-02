import Link from "next/link";
import { notFound } from "next/navigation";
import { assemblyState } from "@/lib/productions/assembly";
import { finalApprovalCheck } from "@/lib/productions/review";
import { FINAL_CHECK_IDS } from "@/lib/productions/schema";
import { readProduction } from "@/lib/productions/store";
import { GateStatus } from "@/components/review/gate-status";
import { ReviewPanel } from "@/components/review/review-panel";

export const dynamic = "force-dynamic";

/** Final production: render player, live segment gates, final review. */
export default async function ProductionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let p;
  try {
    p = await readProduction(id);
  } catch {
    notFound();
  }
  const [{ checks }, final] = await Promise.all([assemblyState(p), finalApprovalCheck(p)]);
  return (
    <div className="space-y-8 max-w-4xl">
      <header>
        <p className="text-xs uppercase tracking-wide text-zinc-500"><Link href="/productions" className="text-brass-400">Productions</Link></p>
        <h2 className="text-2xl font-semibold text-zinc-50">{p.displayName}</h2>
        <p className="text-sm text-zinc-400">{p.id} · {p.approval.status}{p.experimental ? " · experimental preview (never approvable)" : ""}</p>
      </header>
      {p.render ? (
        <section className="space-y-1">
          <video controls preload="metadata" src={`/api/productions/${p.id}/media/${p.render.file}`} className="w-full max-w-sm rounded-xl border border-ink-700 bg-black" />
          <p className="text-xs text-zinc-500">
            <a className="text-brass-400" href={`/api/productions/${p.id}/media/${p.render.file}`} target="_blank" rel="noreferrer">{p.render.file}</a> · v{p.render.version} · {p.render.at} · sha {p.render.sha256.slice(0, 12)}
          </p>
        </section>
      ) : (
        <p className="text-sm text-zinc-500">No render registered yet (POST /api/productions/{p.id}/render).</p>
      )}
      <section className="space-y-2">
        <h3 className="text-sm uppercase tracking-wide text-zinc-500">Segments</h3>
        <ol className="list-decimal pl-5 text-sm text-zinc-300">
          {p.segments.map((s) => (
            <li key={`${s.kind}:${s.id}`}>
              <Link className="text-brass-400" href={s.kind === "clip" ? `/ugc/${s.id}` : `/scenes/${s.id}`}>{s.kind} {s.id}</Link>
              {s.note ? <span className="text-zinc-500"> — {s.note}</span> : null}
            </li>
          ))}
        </ol>
        <GateStatus checks={checks} label="All segments approved and unchanged" />
        <GateStatus checks={[final]} label="Final approval in effect" />
      </section>
      <div className="rounded-xl border border-ink-700 bg-ink-900 p-4">
        <ReviewPanel title="Final review (full resolution, normal speed)" endpoint={`/api/productions/${p.id}/review`} ownerChecks={FINAL_CHECK_IDS} current={p.checks} notes={p.approval.notes} experimental={p.experimental} />
      </div>
    </div>
  );
}
