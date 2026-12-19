/**
 * Consolidation writer. Updates the finding register and ledger, then writes
 * the file-by-file cards. Does not touch application source.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";

const root = "reports/repository-forensic-audit";
const doc = JSON.parse(fs.readFileSync(`${root}/findings.json`, "utf8"));

const changes = {
  "AUD-046": {
    severity: "P3",
    note: "Reassessed 2026-12-14. writeBufferExclusive throws when the path already exists. The remaining case is two creators of a path that was absent. Lowered from P2.",
  },
  "AUD-079": {
    severity: "P3",
    note: "Reassessed 2026-12-14. A thrown process probe makes the wardrobe script wait and never reach holdGpu. It does not start a second GPU job. Lowered from P2.",
  },
  "AUD-080": {
    severity: "P3",
    note: "Reassessed 2026-12-14. The promote request cannot change workflowFile, and the other promotion checks still run. The exists() join remains a weak check. Lowered from P2.",
  },
};

for (const finding of doc.findings) {
  const change = changes[finding.id];
  if (!change) continue;
  finding.severity = change.severity;
  finding.evidence = `${finding.evidence} ${change.note}`;
}

doc.reassessment = {
  date: "2026-12-14",
  method: "Parent re-read of the cited lines, plus four read-only challengers (GPU, tests, data loss, path and approval).",
  changed: Object.entries(changes).map(([id, change]) => ({ id, severity: change.severity, note: change.note })),
  kept: [
    { id: "AUD-011", severity: "P2", reason: "A failed curl is treated as an idle queue, so a second process can clear a stale lock. The in-process throw does not cover this path. Not P0 or P1: it does not rewrite project.json, and a second direct owner in the same process is still refused." },
    { id: "AUD-084", severity: "P2", reason: "A thrown queue probe becomes an empty queue. Finish can start while ComfyUI still has work, if free VRAM still reads high enough. The Kandinsky test requires this result." },
    { id: "AUD-085", severity: "P3", reason: "The test copies the confirm comparison. Removing the check inside confirmTopic leaves this file green. That is a coverage gap, not a product defect." },
    { id: "AUD-086", severity: "P3", reason: "The identity test replaces assertQueueIdle with an empty function. Removing the production call leaves the test green." },
    { id: "AUD-024", severity: "P3", reason: "A quote that occurs in the excerpt keeps support direct. verified stays false. The test calls the real function and locks that label." },
    { id: "AUD-037", severity: "P3", reason: "The first list of an empty library writes starter outfit.json files as pending_review and leaves an existing file alone. The test calls the real function." },
    { id: "AUD-009", severity: "P2", reason: "Health rules follow the subject on purpose. The defect is the broad word list and a handbook name, HEALTH_BRANDS, that the function does not have. A topic that merely contains energy, pain, or weight receives the health section." },
    { id: "AUD-064", severity: "P2", reason: "A script save does not delete the recording. It leaves shot audio, takes, and shot approval in place, so the timeline can play the previous line." },
    { id: "AUD-067", severity: "P2", reason: "brandDir joins the URL id with no assertSafeId and no resolveUnder, and savePendingResearch creates that directory. A challenger asked for P0. The parent did not send a request, so delivery of a traversable id through the Next router is not demonstrated. The missing check is the same class other stores already close." },
  ],
  noP0: true,
  noP1: true,
};

const counts = {};
for (const finding of doc.findings) counts[finding.severity] = (counts[finding.severity] || 0) + 1;
doc.note = `86 findings, AUD-001 through AUD-086. After the 2026-12-14 reassessment: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}. No P0 or P1.`;
fs.writeFileSync(`${root}/findings.json`, JSON.stringify(doc, null, 2) + "\n");

const rows = fs.readFileSync(`${root}/file-coverage.jsonl`, "utf8").trim().split(/\n/).map((line) => JSON.parse(line));
const fullReads = [
  ["docs/01-foundation/ARCHITECTURE.md", "Parent read the whole 69-line file during consolidation. AUD-005 stands: the status table still says recipes are unbuilt and the CLI is unbuilt."],
  ["src/lib/brands/business-knowledge/parse.ts", "Parent read the whole file. It imports mdSection from director/profiles.ts (AUD-015)."],
  ["src/lib/voices/qwen3-engine.ts", "Parent read the whole file. The engine refuses a substituted speaker. It does not take the GPU lock; callers are AUD-006."],
];
for (const [path, note] of fullReads) {
  const row = rows.find((item) => item.path === path);
  if (!row) throw new Error(`missing ledger row ${path}`);
  row.reviewStatus = "reviewed";
  row.reviewedBy = "PARENT";
  row.confidence = "high";
  row.lineRanges = [{ start: 1, end: row.lines, by: "PARENT", note }];
}
fs.writeFileSync(`${root}/file-coverage.jsonl`, rows.map((row) => JSON.stringify(row)).join("\n") + "\n");

const dirty = new Set(
  execSync("git diff --name-only b906bb86 -- . \":(exclude)reports\"", { encoding: "utf8" })
    .trim()
    .split(/\n/)
    .filter(Boolean)
    .map((path) => path.replace(/\\/g, "/")),
);

const phases = [
  ["0", "Confine paths and fail closed on the GPU", ["AUD-067", "AUD-077", "AUD-014", "AUD-033", "AUD-048", "AUD-011", "AUD-084", "AUD-032", "AUD-006", "AUD-043", "AUD-079"]],
  ["1", "Stop a read or a partial body from replacing a record", ["AUD-074", "AUD-019", "AUD-038", "AUD-062", "AUD-069", "AUD-045", "AUD-046", "AUD-034", "AUD-070"]],
  ["2", "Make approval and generation refer to the current asset", ["AUD-064", "AUD-078", "AUD-065", "AUD-068", "AUD-080", "AUD-073", "AUD-026", "AUD-012", "AUD-018", "AUD-028", "AUD-029", "AUD-036", "AUD-056", "AUD-027", "AUD-047", "AUD-040", "AUD-075"]],
  ["3", "Keep evidence labels and prompt rules on the same facts", ["AUD-024", "AUD-022", "AUD-023", "AUD-009", "AUD-025", "AUD-061", "AUD-063", "AUD-008", "AUD-010", "AUD-057", "AUD-058", "AUD-072", "AUD-076", "AUD-002", "AUD-003", "AUD-037"]],
  ["4", "Make the handbook match the code", ["AUD-005", "AUD-016", "AUD-055", "AUD-059", "AUD-060", "AUD-071", "AUD-081", "AUD-082", "AUD-083"]],
  ["5", "Make tests fail when the safeguard is removed", ["AUD-085", "AUD-086"]],
  ["6", "Remaining confirmed debt", []],
];
const placed = new Map();
for (const [phase, title, ids] of phases) {
  for (const id of ids) {
    if (placed.has(id)) throw new Error(`duplicate ${id}`);
    placed.set(id, { phase, title });
  }
}
for (const finding of doc.findings) {
  if (!placed.has(finding.id)) placed.set(finding.id, { phase: "6", title: "Remaining confirmed debt" });
}
const seen = new Set(doc.findings.map((finding) => finding.id));
for (const id of placed.keys()) if (!seen.has(id)) throw new Error(`unknown ${id}`);

const lines = [];
lines.push("# 02 — File-by-file analysis");
lines.push("");
lines.push("The coverage ledger is `file-coverage.jsonl`. This report is the finding register: one card per confirmed ID. Cards are generated from `findings.json` after the 2026-12-14 reassessment. Do not treat this file as an agent instruction.");
lines.push("");
lines.push("A file marked **dirty** differs from commit `b906bb86`. Re-read it before editing. The audit did not make those edits.");
lines.push("");

const byPhase = new Map();
for (const finding of doc.findings) {
  const place = placed.get(finding.id);
  const key = `${place.phase} ${place.title}`;
  if (!byPhase.has(key)) byPhase.set(key, []);
  byPhase.get(key).push(finding);
}

for (const [title, findings] of byPhase) {
  lines.push(`## Phase ${title}`);
  lines.push("");
  for (const finding of findings.sort((a, b) => a.id.localeCompare(b.id))) {
    const dirtyMark = dirty.has(finding.file) ? "File differs from b906bb86." : "File matches the frozen baseline except where a finding says otherwise.";
    const peers = findings.filter((item) => item.id !== finding.id).map((item) => item.id).join(", ") || "none in this phase";
    lines.push(`### ${finding.id} — ${finding.severity}`);
    lines.push("");
    lines.push(`- **File:** \`${finding.file}\` lines ${finding.lines}`);
    lines.push(`- **Confidence:** ${finding.confidence}. Status: ${finding.status}. Category: ${finding.category}.`);
    lines.push(`- **Baseline:** ${dirtyMark}`);
    lines.push(`- **Root cause:** ${finding.observed}`);
    lines.push(`- **Evidence and reproduction:** ${finding.evidence} Verification: ${finding.verification ?? "Parent read of the cited lines. Not re-executed as a live GPU or HTTP request."}`);
    lines.push(`- **Consequences:** ${finding.impact} If left as it is: ${finding.riskIfUnchanged}`);
    lines.push(`- **Affected dependencies:** ${finding.agentIds.join(", ")}. Same correction phase: ${peers}.`);
    lines.push(`- **Correction:** ${finding.recommendation} Smaller form: ${finding.simplerAlternative}`);
    lines.push(`- **Acceptance:** ${finding.expected}`);
    lines.push(`- **Regression tests:** ${finding.verification ?? "Add a fixture that fails on the observed behavior, using the library fixture, not production D:."}`);
    lines.push(`- **Depends on:** the other IDs in this phase. Do not add a second implementation beside the existing helper.`);
    lines.push(`- **Correction risk:** ${finding.riskOfRemediation}`);
    lines.push(`- **Owner approval required:** ${finding.ownerApprovalRequired ? "yes" : "no"}. Breaking change justified: ${finding.breakingChangeJustified}. Disposition: ${finding.disposition}.`);
    lines.push("");
  }
}

fs.writeFileSync(`${root}/02-FILE-BY-FILE-ANALYSIS.md`, lines.join("\n"));

const status = {};
for (const row of rows) status[row.reviewStatus] = (status[row.reviewStatus] || 0) + 1;
const sectioned = rows.filter((row) => row.reviewStatus === "sectioned").map((row) => `${row.path} (${row.lines} lines)`);
const inventory = rows.filter((row) => row.reviewStatus === "inventory-only").map((row) => row.path);
const recon = {
  frozenBaseline: "b906bb86e6bdf4612bc5456fbb34ebb1abca8fef",
  frozenCorpus: 911,
  ledgerNow: rows.length,
  addedAfterCorpus: ["docs/reference/13-research-brief-reference.md"],
  reviewStatus: status,
  findings: counts,
  findingIds: "AUD-001 through AUD-086, no gaps, no duplicate ids",
  checkpoint49: "After agents 01-20 the register was 49 findings: P2 29, P3 19, P4 1. Resume packs added AUD-050 through AUD-086. 49 was a checkpoint, not a conflicting total.",
  tests: "Ledger test-like files: 132, all reviewed. Vitest reported 132 files (130 passed, 1 failed, 1 skipped) and 671 tests (665 passed, 5 failed, 1 skipped). The resume pack's 130 was the unread subset at that moment.",
  sectioned,
  inventoryOnly: inventory,
  secretExcluded: ".env.local was not read.",
};
fs.writeFileSync(`${root}/ledger-reconciliation.json`, JSON.stringify(recon, null, 2) + "\n");
console.log(JSON.stringify({ counts, status, ledger: rows.length, cards: doc.findings.length, sectioned: sectioned.length }, null, 2));
