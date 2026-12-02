import Link from "next/link";

const NAV: Array<{ href: string; label: string; status: "ready" | "planned" }> = [
  { href: "/", label: "Dashboard", status: "ready" },
  { href: "/projects", label: "Projects", status: "ready" },
  { href: "/actors", label: "Actor Studio", status: "ready" },
  { href: "/assets", label: "Asset Library", status: "ready" },
  { href: "/health", label: "System Health", status: "ready" },
  { href: "/voices", label: "Voice Studio", status: "ready" },
  { href: "/ugc", label: "UGC Studio", status: "ready" },
  { href: "/lab", label: "Production Lab", status: "ready" },
  { href: "/scenes", label: "Scenes", status: "ready" },
  { href: "/productions", label: "Productions", status: "ready" },
  { href: "/planned/product", label: "Product Studio", status: "planned" },
  { href: "/planned/movie", label: "Movie Studio", status: "planned" },
  { href: "/planned/workflows", label: "Workflow Manager", status: "planned" },
  { href: "/planned/queue", label: "Render Queue", status: "planned" },
  { href: "/planned/settings", label: "Settings", status: "planned" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid grid-cols-[240px_1fr]">
      <aside className="border-r border-ink-700 bg-ink-900 px-4 py-6">
        <p className="text-xs uppercase tracking-[0.2em] text-brass-400">Local studio</p>
        <h1 className="mt-1 font-semibold text-lg text-zinc-50">AI Production Studio</h1>
        <p className="mt-1 text-xs text-zinc-500">127.0.0.1 · ComfyUI engine</p>
        <nav className="mt-8 flex flex-col gap-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm text-zinc-300 hover:bg-ink-800"
            >
              <span>{item.label}</span>
              {item.status === "planned" ? (
                <span className="text-[10px] uppercase tracking-wide text-zinc-500">Planned</span>
              ) : null}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="px-8 py-8">{children}</main>
    </div>
  );
}
