import Link from "next/link";

const NAV: Array<{ href: string; label: string; status: "ready" | "planned" | "legacy"; group: string }> = [
  { href: "/", label: "Dashboard", status: "ready", group: "Make" },
  { href: "/projects", label: "Projects", status: "ready", group: "Make" },
  { href: "/actors", label: "Actors", status: "ready", group: "Libraries" },
  { href: "/voices", label: "Voices", status: "ready", group: "Libraries" },
  { href: "/scenes", label: "Images (scenes)", status: "ready", group: "Libraries" },
  { href: "/ugc", label: "Talking clips", status: "ready", group: "Libraries" },
  { href: "/assets", label: "Asset Library", status: "ready", group: "Libraries" },
  { href: "/health", label: "System Health", status: "ready", group: "System" },
  { href: "/productions", label: "Productions", status: "legacy", group: "Legacy (kept for reference)" },
  { href: "/lab", label: "Production Lab", status: "legacy", group: "Legacy (kept for reference)" },
];
const GROUPS = [...new Set(NAV.map((n) => n.group))];

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid grid-cols-[240px_1fr]">
      <aside className="border-r border-ink-700 bg-ink-900 px-4 py-6">
        <p className="text-xs uppercase tracking-[0.2em] text-brass-400">Local studio</p>
        <h1 className="mt-1 font-semibold text-lg text-zinc-50">AI Production Studio</h1>
        <p className="mt-1 text-xs text-zinc-500">127.0.0.1 · ComfyUI engine</p>
        <nav className="mt-8 flex flex-col gap-4">
          {GROUPS.map((g) => (
            <div key={g} className="flex flex-col gap-1">
              <p className="px-2 text-[10px] uppercase tracking-wide text-zinc-500">{g}</p>
              {NAV.filter((item) => item.group === g).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-ink-800 ${item.status === "legacy" ? "text-zinc-500" : "text-zinc-300"} ${item.href === "/projects" ? "font-semibold text-brass-400" : ""}`}
                >
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <main className="px-8 py-8">{children}</main>
    </div>
  );
}
