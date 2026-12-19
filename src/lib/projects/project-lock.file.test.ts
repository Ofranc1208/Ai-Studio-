import { spawn } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { plan } from "@/lib/testing/project-fixture";
import { useTempLibrary } from "@/lib/testing/library-fixture";
import { acquireLockFile } from "./project-lock";
import { createProject, projectDir, readProject } from "./store";

describe("project.json.lock", () => {
  useTempLibrary();
  it("a second process cannot write the project while the lock is held", async () => {
    await createProject(plan());
    const before = (await readProject("demo")).updatedAt;
    const release = await acquireLockFile(path.join(projectDir("demo"), "project.json.lock"));
    const denied = await probe();
    expect(denied.code, denied.err).toBe(1);
    expect((await readProject("demo")).updatedAt).toBe(before);
    await release();
    const allowed = await probe();
    expect(allowed.code, allowed.err).toBe(0);
    expect((await readProject("demo")).updatedAt).not.toBe(before);
  }, 30_000);
});

function probe(): Promise<{ code: number; err: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs"), "src/lib/projects/project-lock.probe.ts", "demo"], {
      cwd: process.cwd(),
      env: { ...process.env },
      windowsHide: true,
    });
    let err = "";
    child.stderr.on("data", (chunk) => { err += String(chunk); });
    child.on("exit", (code) => resolve({ code: code ?? 1, err }));
    child.on("error", (error) => resolve({ code: 1, err: error.message }));
  });
}
