import { BrandStep } from "@/components/brand-step";
import { StepIntro } from "@/components/ui";
import { listBrandProfiles } from "@/lib/brands/store";
import { loadProject } from "../data";

export const dynamic = "force-dynamic";

/** Step 1 · Brand: which brand this video is for. Its rules flow into the story, ideas and every prompt. */
export default async function BrandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await loadProject(id);
  const profiles = await listBrandProfiles([p.brandId]);
  return (
    <div>
      <StepIntro step="Step 1 of 7 · Brand" title="Who is this video for?">
        Pick the brand. Its profile (what it is, audience, tone, do and don&apos;t rules, call to action) is sent to the writer and into every picture and clip prompt, so you never paste brand rules again.
      </StepIntro>
      <BrandStep projectId={p.id} current={p.brandId} profiles={profiles} />
    </div>
  );
}
