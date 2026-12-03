import Link from "next/link";
import { LegacyNote } from "@/components/legacy-note";
import { finalApprovalCheck } from "@/lib/productions/review";
import { listProductions } from "@/lib/productions/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Productions" };

export default async function ProductionsPage() {
  const items = await listProductions();
  const rows = await Promise.all(items.map(async (p) => ({ p, final: await finalApprovalCheck(p) })));
  return (
    <div className="space-y-6 max-w-4xl">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">Productions</h2>
        <LegacyNote kind="superseded" />
        <p className="text-sm text-zinc-400">Final edits. A render can only be approved while every segment is approved and unchanged.</p>
      </header>
      {rows.length === 0 ? <p className="text-sm text-zinc-500">No productions here. New work happens in a project (Projects in the top bar).</p> : null}
      <table className="w-full text-sm">
        <thead className="text-left text-zinc-500"><tr><th>Production</th><th>Segments</th><th>Render</th><th>Final</th></tr></thead>
        <tbody>
          {rows.map(({ p, final }) => (
            <tr key={p.id} className="border-t border-ink-800">
              <td className="py-1"><Link className="text-brass-400" href={`/productions/${p.id}`}>{p.displayName}</Link> <span className="text-zinc-500">{p.id}{p.experimental ? " · preview" : ""}</span></td>
              <td>{p.segments.length}</td>
              <td>{p.render ? `v${p.render.version}` : "—"}</td>
              <td className={final.ok ? "text-emerald-400" : "text-zinc-400"}>{final.ok ? "approved" : final.reason ?? p.approval.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
