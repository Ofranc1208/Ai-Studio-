import { redirect } from "next/navigation";

/** Legacy URL: brand editing lives on Business Profiles. */
export default async function BrandsRedirect({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  redirect(id ? `/business-profiles?id=${encodeURIComponent(id)}` : "/business-profiles");
}