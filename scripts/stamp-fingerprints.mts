import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { computeWorkflowFingerprint } from "../src/lib/recipes/fingerprint";
for (const id of ["ltx-2.5-a2v-two-stage", "ltx-2.5-talking-clip", "z-image-turbo-portrait", "z-image-turbo-facelock-inpaint", "ltx-2.5-i2v", "qwen-image-edit-2511-reference", "qwen-image-edit-2511-multiref", "minimax-h3-ref2va"]) {
  const dir = path.join("recipes", id);
  const m = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8"));
  const w = JSON.parse(readFileSync(path.join(dir, "workflow.api.json"), "utf8"));
  const fp = computeWorkflowFingerprint(w, m.targets);
  console.log(id, m.fingerprint.slice(0, 12), "->", fp.slice(0, 12));
  m.fingerprint = fp;
  m.fingerprintVersion = 2;
  writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(m, null, 2) + "\n");
}
