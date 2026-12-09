import { ProjectLibrary } from "@/components/project-library";

export const dynamic = "force-dynamic";
export const metadata = { title: "Projects" };

export default function ProjectsPage({ searchParams }: { searchParams: Promise<{ brand?: string; tests?: string }> }) {
  return <ProjectLibrary searchParams={searchParams} />;
}