import type { GateCheck } from "@/lib/quality/approval";

/** Live gate result: usable downstream, or exactly why not. */
export function GateStatus({ checks, label = "Usable downstream" }: { checks: GateCheck[]; label?: string }) {
  const ok = checks.length > 0 && checks.every((c) => c.ok);
  return (
    <div className={`rounded-lg border px-3 py-2 text-sm ${ok ? "border-emerald-700 text-emerald-300" : "border-amber-700 text-amber-300"}`}>
      <p>{label}: {ok ? "yes" : "no"}</p>
      {!ok ? (
        <ul className="mt-1 list-disc pl-5 text-xs text-zinc-400">
          {checks.filter((c) => !c.ok).map((c, k) => <li key={`${k}-${c.label}`}>{c.label}{c.reason ? ` — ${c.reason}` : ""}</li>)}
        </ul>
      ) : null}
    </div>
  );
}
