"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CreateActorForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    const payload = {
      id: String(formData.get("id") ?? ""),
      displayName: String(formData.get("displayName") ?? ""),
      appearance: String(formData.get("appearance") ?? ""),
      personality: String(formData.get("personality") ?? ""),
    };
    const res = await fetch("/api/actors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { actor?: { id: string }; error?: string };
    setPending(false);
    if (!res.ok) {
      setError(data.error ?? "Could not create actor.");
      return;
    }
    router.push(`/actors/${data.actor!.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field name="id" label="ID (lowercase-hyphen)" placeholder="brand-presenter-01" required />
      <Field name="displayName" label="Display name" placeholder="Presenter display name" required />
      <Field
        name="appearance"
        label="Appearance"
        textarea
        placeholder="Photorealistic adult presenter, mid-30s, warm complexion, short dark hair, documentary lighting..."
      />
      <Field name="personality" label="Personality" textarea placeholder="Calm, direct, product-focused." />
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-brass-500 px-3 py-2 text-sm text-ink-950 disabled:opacity-60"
      >
        {pending ? "Saving…" : "Create actor"}
      </button>
    </form>
  );
}

function Field({
  name,
  label,
  placeholder,
  required,
  textarea,
}: {
  name: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  textarea?: boolean;
}) {
  const cls = "mt-1 w-full rounded-md border border-ink-700 bg-ink-800 px-3 py-2 text-sm text-zinc-100";
  return (
    <label className="block text-sm text-zinc-300">
      {label}
      {textarea ? (
        <textarea name={name} rows={4} placeholder={placeholder} className={cls} />
      ) : (
        <input name={name} required={required} placeholder={placeholder} className={cls} />
      )}
    </label>
  );
}
