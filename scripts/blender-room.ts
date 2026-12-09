/** One residence prototype. Runs only while this process holds the GPU lock. */
import { execFileSync } from "node:child_process";
import { holdGpu } from "../src/lib/projects/gpu-lock";

const exe = `${process.env.LOCALAPPDATA}\\BlenderFoundation\\Blender53\\blender.exe`;

function main(): void {
  const release = holdGpu("generate blender residence");
  try {
    execFileSync(exe, ["--background", "--factory-startup", "--python-exit-code", "1", "--python", "blender/scripts/run_set.py", "--", "blender/presets/living-room.json"], { stdio: "inherit", cwd: process.cwd() });
    console.log(`${new Date().toISOString()} DONE blender living room`);
  } finally {
    release();
  }
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
