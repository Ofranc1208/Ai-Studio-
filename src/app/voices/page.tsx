import Link from "next/link";
import { listVoices } from "@/lib/voices/store";

export const dynamic = "force-dynamic";

export default async function VoicesPage() {
  const voices = await listVoices();
  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-zinc-50">Voice Studio</h2>
          <p className="text-sm text-zinc-400">Local Qwen3-TTS profiles. No paid voice APIs.</p>
        </div>
        <Link href="/voices/new" className="rounded-md bg-brass-500 px-3 py-1.5 text-sm text-ink-950">
          New voice
        </Link>
      </header>
      {voices.length === 0 ? (
        <p className="text-sm text-zinc-500">No voice profiles yet.</p>
      ) : (
        <ul className="space-y-2">
          {voices.map((voice) => (
            <li key={voice.id}>
              <Link href={`/voices/${voice.id}`} className="block rounded-xl border border-ink-700 bg-ink-900 p-4 hover:border-brass-500">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-zinc-100">{voice.displayName}</div>
                    <div className="text-xs text-zinc-500">
                      {voice.id} · {voice.characteristics.speaker} · {voice.characteristics.language} · {voice.samples.length} take(s)
                    </div>
                  </div>
                  <span className="text-xs text-zinc-400">{voice.approval.status}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
