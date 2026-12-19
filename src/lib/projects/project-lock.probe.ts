/** Child process for the project-lock test. Exits 0 when it can save, and 1 when the lock refuses it. */
import { readProject, writeProject } from "./store";

const id = process.argv[2];
if (!id) process.exit(1);

async function main() {
  const project = await readProject(id!);
  await writeProject({ ...project, updatedAt: new Date().toISOString() });
}

main().then(() => process.exit(0)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
