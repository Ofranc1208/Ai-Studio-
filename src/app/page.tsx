import Link from "next/link";
import { inspectHealth } from "@/lib/health/inspect";
import { formatBytes } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const health = await inspectHealth();
  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">Dashboard</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Private local production interface. ComfyUI is the generation engine. This checkpoint covers
          health, the asset library, Actor Studio, Voice Studio, and the first UGC talking-clip pipeline.
        </p>
      </header>
      <section className="grid gap-4 md:grid-cols-3">
        <Card title="ComfyUI" href="/health">
          {health.comfy.reachable ? (
            <p className="text-emerald-400">Connected · core {health.comfy.version}</p>
          ) : (
            <p className="text-red-400">Unreachable · {health.comfy.error}</p>
          )}
          <p className="text-xs text-zinc-500">{health.comfy.gpu ?? "No GPU reported"}</p>
        </Card>
        <Card title="Library" href="/assets">
          <p>{health.storage.available ? `${health.storage.actors} actor(s)` : "Storage unavailable"}</p>
          <p className="text-xs text-zinc-500 break-all">{health.storage.libraryRoot}</p>
        </Card>
        <Card title="VRAM" href="/health">
          <p>
            {formatBytes(health.comfy.vramFreeBytes)} free / {formatBytes(health.comfy.vramTotalBytes)}
          </p>
          <p className="text-xs text-zinc-500">Checked {new Date(health.checkedAt).toLocaleString("en-US", { timeZone: "America/New_York" })} ET</p>
        </Card>
      </section>
      <section>
        <h3 className="text-sm uppercase tracking-wide text-zinc-500">Ready in this checkpoint</h3>
        <ul className="mt-3 space-y-2 text-sm">
          <li>
            <Link href="/actors/new" className="text-brass-400">
              Create a synthetic actor
            </Link>{" "}
            and generate a Z-Image Turbo portrait for review.
          </li>
                    <li>
            <Link href="/ugc" className="text-brass-400">
              UGC Studio
            </Link>{" "}
            turns a portrait and a local voice take into a short 9:16 talking clip for review.
          </li>
<li>
            <Link href="/health" className="text-brass-400">
              System Health
            </Link>{" "}
            reports live engine stats, model licence status, and recipe validation.
          </li>
        </ul>
      </section>
    </div>
  );
}

function Card({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="block rounded-xl border border-ink-700 bg-ink-900 p-5 hover:border-brass-500">
      <h3 className="text-xs uppercase tracking-wide text-zinc-500">{title}</h3>
      <div className="mt-2 space-y-1 text-sm text-zinc-200">{children}</div>
    </Link>
  );
}
