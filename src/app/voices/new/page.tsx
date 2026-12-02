import { CreateVoiceForm } from "@/components/create-voice-form";
import { listActors } from "@/lib/actors/store";

export const dynamic = "force-dynamic";

export default async function NewVoicePage() {
  const actors = await listActors();
  return (
    <div className="space-y-6 max-w-xl">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">New voice profile</h2>
        <p className="text-sm text-zinc-400">Synthetic profile only. You will generate and review lines next.</p>
      </header>
      <CreateVoiceForm actors={actors.map((a) => ({ id: a.id, displayName: a.displayName }))} />
    </div>
  );
}
