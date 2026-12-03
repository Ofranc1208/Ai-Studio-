import { inspectHealth } from "@/lib/health/inspect";
import { OpenComfyLink } from "@/components/open-comfy-link";
import { formatBytes } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "System" };

export default async function HealthPage() {
  const health = await inspectHealth();
  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">System</h2>
        <p className="text-sm text-zinc-400">
          Live values from this machine. Evidence: queried just now
          ({new Date(health.checkedAt).toLocaleString("en-US", { timeZone: "America/New_York" })} ET).
        </p>
      </header>
      <section className="rounded-xl border border-ink-700 bg-ink-900 p-5 space-y-2 text-sm">
        <Row label="ComfyUI URL" value={health.comfy.baseUrl} />
        <p><OpenComfyLink className="text-brass-400 hover:underline">Open the ComfyUI editor ↗</OpenComfyLink> <span className="text-xs text-zinc-500">(or use “Open in ComfyUI” on any take, image, angle or scene plate to load its exact graph)</span></p>
        <Row label="Reachable" value={health.comfy.reachable ? "Yes" : "No"} tone={health.comfy.reachable ? "ok" : "bad"} />
        <Row label="Core / frontend" value={`${health.comfy.version ?? "—"} / ${health.comfy.frontend ?? "—"}`} />
        <Row label="PyTorch" value={health.comfy.pytorch ?? "—"} />
        <Row label="GPU" value={health.comfy.gpu ?? "—"} />
        <Row label="VRAM" value={`${formatBytes(health.comfy.vramFreeBytes)} free / ${formatBytes(health.comfy.vramTotalBytes)}`} />
        <Row label="RAM" value={`${formatBytes(health.comfy.ramFreeBytes)} free / ${formatBytes(health.comfy.ramTotalBytes)}`} />
        <Row label="Queue" value={`${health.comfy.queueRunning} running, ${health.comfy.queuePending} pending`} />
        {health.comfy.error ? <Row label="Error" value={health.comfy.error} tone="bad" /> : null}
        <Row label="OpenAI" value={health.openai.enabled ? "Enabled" : "Disabled (default)"} />
        <Row
          label="Z-Image recipe"
          value={
            health.recipe?.fingerprintOk
              ? `${health.recipe.id} fingerprint OK`
              : health.recipe?.error ?? "Not loaded"
          }
          tone={health.recipe?.fingerprintOk ? "ok" : "bad"}
        />
        <Row
          label="Actor library"
          value={health.storage.available ? `${health.storage.actors} actor(s) at ${health.storage.actorsRoot}` : health.storage.error ?? "Unavailable"}
        />
        <Row
          label="History preservation"
          value={
            health.storage.history.available
              ? `${health.storage.history.jobs} job file(s) at ${health.storage.history.root}`
              : health.storage.history.error ?? "Not initialized yet"
          }
        />
      </section>
      <details className="group">
        <summary className="cursor-pointer text-sm font-medium text-zinc-300 hover:text-brass-300">Where things live <span className="text-xs font-normal text-zinc-500">(folders and drives)</span></summary>
      <section className="mt-3">
        <p className="mt-1 text-xs text-zinc-500">
          Code and runtime stay on C:. Permanent assets stay on D:\AI-Movie-Studio. One configurable root per drive.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-zinc-500">
              <tr>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">What</th>
                <th className="py-2 pr-3">Path</th>
                <th className="py-2 pr-3">Present</th>
              </tr>
            </thead>
            <tbody>
              {health.storage.paths.map((entry) => (
                <tr key={entry.id} className="border-t border-ink-700 align-top">
                  <td className="py-2 pr-3 text-zinc-400">{entry.role}</td>
                  <td className="py-2 pr-3 text-zinc-200">{entry.description}</td>
                  <td className="py-2 pr-3 text-xs text-zinc-400 break-all">{entry.path}</td>
                  <td className={entry.exists ? "py-2 pr-3 text-emerald-400" : "py-2 pr-3 text-zinc-500"}>
                    {entry.exists ? "yes" : "not created yet"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      </details>
      <details className="group">
        <summary className="cursor-pointer text-sm font-medium text-zinc-300 hover:text-brass-300">Model registry <span className="text-xs font-normal text-zinc-500">(licences and files)</span></summary>
      <section className="mt-3">
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-zinc-500">
              <tr>
                <th className="py-2 pr-3">Model</th>
                <th className="py-2 pr-3">Capabilities</th>
                <th className="py-2 pr-3">Licence</th>
                <th className="py-2 pr-3">Files</th>
              </tr>
            </thead>
            <tbody>
              {health.models.map((model) => {
                const missing = model.filesPresent.filter((f) => !f.present).length;
                return (
                  <tr key={model.id} className="border-t border-ink-700 align-top">
                    <td className="py-3 pr-3">
                      <div className="text-zinc-100">{model.family}</div>
                      <div className="text-xs text-zinc-500">{model.version}</div>
                    </td>
                    <td className="py-3 pr-3 text-zinc-400">{model.capabilities.join(", ")}</td>
                    <td className="py-3 pr-3">
                      <span className={model.license.status === "cleared" ? "text-emerald-400" : "text-amber-400"}>
                        {model.license.status}
                      </span>
                      <div className="text-xs text-zinc-500">{model.license.name}</div>
                      {model.license.territoryNotes ? (
                        <div className="mt-1 text-xs text-zinc-500">{model.license.territoryNotes}</div>
                      ) : null}
                    </td>
                    <td className="py-3 pr-3 text-xs text-zinc-400">
                      {missing ? `${missing} missing` : `${model.filesPresent.length} present`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      </details>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: "ok" | "bad" }) {
  return (
    <div className="flex gap-4">
      <div className="w-44 shrink-0 text-zinc-500">{label}</div>
      <div className={tone === "ok" ? "text-emerald-400" : tone === "bad" ? "text-red-400" : "text-zinc-200"}>{value}</div>
    </div>
  );
}
