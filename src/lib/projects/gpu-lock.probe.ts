/** Child process for the cross-process GPU lock test. Holds the lock, then releases it. */
import { holdGpu } from "./gpu-lock";

const owner = process.argv[2] ?? "probe";
const ms = Number(process.argv[3] ?? "400");

try {
  const release = holdGpu(owner);
  setTimeout(() => {
    release();
    process.exit(0);
  }, ms);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
