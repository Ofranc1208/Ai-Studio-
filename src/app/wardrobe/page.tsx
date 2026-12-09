import { listActors } from "@/lib/actors/store";
import { LookRequest } from "@/components/wardrobe-look";
import { listOutfits } from "@/lib/wardrobe/store";
import { WARDROBE_CATEGORIES, type Outfit } from "@/lib/wardrobe/schema";

export const dynamic = "force-dynamic";
export const metadata = { title: "Wardrobe" };

function picture(outfit: Outfit): string | null {
  return outfit.file ? `/api/wardrobe/${outfit.id}/media/${outfit.file}` : null;
}

export default async function WardrobePage() {
  const outfits = await listOutfits();
  const actors = (await listActors()).filter((a) => a.approval.status === "approved" && a.references.masterPortrait).map((a) => ({ id: a.id, name: a.displayName }));
  return (
    <div className="space-y-8">
      <header className="max-w-2xl">
        <h2 className="text-2xl font-semibold text-zinc-50">Wardrobe</h2>
        <p className="mt-1 text-sm text-zinc-400">Each card is one outfit. It is not assigned to an actor. Choose an actor and an outfit to make a fitted look. A look that already matches this outfit and that actor&apos;s master is reused. New looks stay pending review.</p>
      </header>
      <LookRequest actors={actors} outfits={outfits.map((o) => ({ id: o.id, name: o.name }))} />
      {WARDROBE_CATEGORIES.map((category) => {
        const rows = outfits.filter((o) => o.category === category);
        return (
          <section key={category} className="space-y-3">
            <h3 className="text-lg font-semibold capitalize text-zinc-50">{category}</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((o) => {
                const src = picture(o);
                return (
                  <article key={o.id} className="panel overflow-hidden">
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`${src}?w=640`} alt={o.name} className="aspect-square w-full object-cover" />
                    ) : <div className="flex aspect-square items-center justify-center text-sm text-zinc-500">Reference not made yet</div>}
                    <div className="space-y-1 p-4 text-sm">
                      <h4 className="font-semibold text-zinc-50">{o.name}</h4>
                      <p className="text-zinc-300">{o.description}</p>
                      <p className="text-xs text-zinc-500">{[o.cut, o.formality, o.season, o.footwear].filter(Boolean).join(" · ")} · {o.approval.status.replaceAll("_", " ")}</p>
                      {o.roles.length ? <p className="text-xs text-zinc-400">Roles: {o.roles.join(", ")}</p> : null}
                      <p className="text-xs text-zinc-400">{o.occasions.join(", ")} · {o.environments.join(", ")}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
