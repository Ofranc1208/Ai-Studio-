/** Opens the ComfyUI editor (the engine behind every generation) in a new tab. */
export const COMFY_URL = "http://127.0.0.1:8188";

export function OpenComfyLink({ className = "", children = "Open ComfyUI ↗" }: { className?: string; children?: React.ReactNode }) {
  return (
    <a href={COMFY_URL} target="_blank" rel="noreferrer" title="Open the ComfyUI editor to see how generations are wired" className={className || "rounded-full border border-ink-700 bg-ink-900 px-3 py-1 text-xs text-zinc-300 hover:border-brass-500"}>
      {children}
    </a>
  );
}