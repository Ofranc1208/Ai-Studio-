import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Legacy entry: creative home with optional brand preselect. */
export default async function NewProjectRedirect({ searchParams }: { searchParams: Promise<{ brand?: string }> }) {
  const sp = await searchParams;
  redirect(sp.brand ? `/?brand=${encodeURIComponent(sp.brand)}` : "/");
}