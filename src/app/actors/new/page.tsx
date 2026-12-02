import { CreateActorForm } from "@/components/create-actor-form";

export default function NewActorPage() {
  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h2 className="text-2xl font-semibold text-zinc-50">Create a new actor</h2>
        <p className="text-sm text-zinc-400">
          Use an original fictional identity. Do not describe a real person.
        </p>
      </header>
      <CreateActorForm />
    </div>
  );
}
