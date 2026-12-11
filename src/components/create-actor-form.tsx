"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ReviewerField } from "@/components/project-actions";
import { useReviewer } from "@/components/review/use-post";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
type VoiceOpt = { id: string; displayName: string; actorId: string | null };

/** New actor: a name, how they look, a master picture (upload yours or describe it and generate), and which voice they use. */
export function CreateActorForm() {
  const router = useRouter();
  const [by] = useReviewer();
  const [name, setName] = useState("");
  const [looks, setLooks] = useState("");
  const [mode, setMode] = useState<"generate" | "upload">("generate");
  const [file, setFile] = useState<File | null>(null);
  const [voice, setVoice] = useState("");
  const [voices, setVoices] = useState<VoiceOpt[]>([]);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { fetch("/api/voices").then((r) => r.json()).then((j: { voices: VoiceOpt[] }) => setVoices(j.voices)).catch(() => setVoices([])); }, []);

  async function json(path: string, method: string, body: unknown) {
    const r = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) throw new Error(j.error ?? `Request failed (${r.status}).`);
    return j;
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const id = slug(name);
    if (!id) { setError("Give the actor a name."); return; }
    if (mode === "upload" && !file) { setError("Choose a picture to upload, or switch to “Describe and generate”."); return; }
    if (mode === "upload" && !by.trim()) { setError("Type your name next to the file chooser (it is recorded on imports)."); return; }
    try {
      setStep("Creating the actor…");
      await json("/api/actors", "POST", { id, displayName: name.trim(), identity: { promptIdentity: looks.trim().slice(0, 500) } });
      if (mode === "upload" && file) {
        setStep("Saving the picture…");
        const fd = new FormData();
        fd.append("image", file); fd.append("by", by); fd.append("provider", "owner upload"); fd.append("license", "Supplied by the owner"); fd.append("licenseStatus", "unknown");
        const r = await fetch(`/api/actors/${id}/reference`, { method: "POST", body: fd });
        if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Could not save the picture.");
      } else if (looks.trim()) {
        setStep("Generating the master picture (a few seconds)…");
        await json(`/api/actors/${id}/generate-portrait`, "POST", { prompt: looks });
      }
      if (voice) { setStep("Linking the voice…"); await json(`/api/voices/${voice}`, "PATCH", { actorId: id }); }
      router.push(`/actors/${id}`);
      router.refresh();
    } catch (err) {
      setStep(null);
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const cls = "field mt-1 text-sm";
  return (
    <form onSubmit={submit} className="space-y-5">
      <label className="block text-sm text-zinc-300">Name<input value={name} onChange={(e) => setName(e.target.value)} className={cls} placeholder="For example: Maya, the friendly pharmacist" required /></label>
      <label className="block text-sm text-zinc-300">How they look<textarea value={looks} onChange={(e) => setLooks(e.target.value)} rows={4} className={cls} placeholder="Photorealistic adult presenter in their early 30s, warm complexion, shoulder-length dark hair, plain green top, light-grey studio background…" /></label>
      <fieldset className="space-y-2 text-sm text-zinc-300">
        <legend className="mb-1">Master picture</legend>
        <label className="flex items-center gap-2"><input type="radio" checked={mode === "generate"} onChange={() => setMode("generate")} className="accent-brass-500" /> Describe and generate (uses the description above)</label>
        <label className="flex items-center gap-2"><input type="radio" checked={mode === "upload"} onChange={() => setMode("upload")} className="accent-brass-500" /> Upload my own picture (PNG or JPG)</label>
        {mode === "upload" ? <div className="flex flex-wrap items-center gap-3"><input type="file" accept="image/png,image/jpeg" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-xs" /><ReviewerField /></div> : null}
      </fieldset>
      <label className="block text-sm text-zinc-300">Voice
        <select value={voice} onChange={(e) => setVoice(e.target.value)} className={cls}>
          <option value="">Decide later</option>
          {voices.map((v) => <option key={v.id} value={v.id}>{v.displayName}{v.actorId ? ` (used by ${v.actorId})` : ""}</option>)}
        </select>
      </label>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={step !== null} className="btn-primary">{step ?? "Create actor"}</button>
        <p className="text-xs text-zinc-500">You approve the master picture on the next page, then make the reference set.</p>
      </div>
    </form>
  );
}
