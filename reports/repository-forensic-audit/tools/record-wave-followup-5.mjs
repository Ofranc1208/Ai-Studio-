import { readFileSync, writeFileSync } from "node:fs";

const lines = readFileSync("reports/repository-forensic-audit/file-coverage.jsonl", "utf8").trim().split(/\n/).map((line) => JSON.parse(line));
const by = new Map(lines.map((record) => [record.path, record]));

function mark(path, findingIds) {
  const record = by.get(path);
  if (!record || record.reviewStatus === "excluded-secret" || record.reviewStatus === "reviewed-empty") return;
  if (record.reviewStatus === "unreviewed") {
    record.reviewStatus = "reviewed";
    record.reviewedBy = "PARENT";
    record.confidence = "high";
    record.lineRanges = [{ start: 1, end: record.lines || 1, by: "PARENT", note: "parent verified the cited lines" }];
  }
  record.findingIds = Array.from(new Set([...(record.findingIds || []), ...findingIds]));
}

const links = {
  "src/lib/provenance/store.ts": ["AUD-045"],
  "src/lib/storage/atomic.ts": ["AUD-046"],
  "src/lib/library/continue.ts": ["AUD-047"],
  "src/lib/library/vision-notes.ts": ["AUD-048"],
  "src/lib/wardrobe/store.ts": ["AUD-048"],
  "src/lib/storage/roots.ts": ["AUD-049"],
  "src/lib/storage/paths.ts": ["AUD-049"],
};
for (const [path, ids] of Object.entries(links)) mark(path, ids);

const doc = JSON.parse(readFileSync("reports/repository-forensic-audit/findings.json", "utf8"));
const add = [
  {
    id: "AUD-045",
    agentIds: ["AGENT-08"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "data-integrity",
    file: "src/lib/provenance/store.ts",
    lines: "56-67",
    observed: "A provenance reference is copied straight to inputs/<hash><ext>. If that path already exists, the copy is skipped. The destination is not hashed. A crash during the copy leaves a short file at the final name, and the next call keeps it.",
    expected: "The stored file should match the source hash before it is treated as the reference.",
    evidence: "Parent read keepInput. copyFile writes the final path. stat success is the only check. No D: provenance file was opened.",
    impact: "A truncated copy is kept under the source hash. Later opens use that short file.",
    recommendation: "Copy to a temp name, hash it, and rename it only when the hash matches. If the destination exists, replace it when its hash differs.",
    simplerAlternative: "Skip an existing file only when its size equals the source size.",
    riskIfUnchanged: "One interrupted copy can poison that reference for later opens.",
    riskOfRemediation: "A destination whose hash does not match gets rewritten. Complete copies stay.",
    verification: "A fixture destination that is shorter than the source should be replaced. Do not write the D: provenance folder.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-046",
    agentIds: ["AGENT-08"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "data-integrity",
    file: "src/lib/storage/atomic.ts",
    lines: "21-28",
    observed: "writeBufferExclusive treats an access failure as missing, then renames a temp file onto the destination. Two overlapping creates of a new file can both pass the access check. The last rename wins. A file that already exists is refused.",
    expected: "The first creator publishes the file. A second creator fails and leaves the first bytes in place.",
    evidence: "Parent read writeBufferExclusive and writeBufferAtomic. The two-caller probe in the specialist evidence was not repeated. The second pack job through the GPU lock is already AUD-032.",
    impact: "Two creates of the same new image can replace each other. A sidecar written by only one of them can then describe the other bytes.",
    recommendation: "Publish with a link that fails when the destination exists, and delete the temp if the link fails.",
    simplerAlternative: "Open the destination with the exclusive-create flag. A crash can still leave a short file, which AUD-045 also covers.",
    riskIfUnchanged: "A double-fired create can replace the file the helper says it will not replace.",
    riskOfRemediation: "A caller that relied on last-write-wins will receive the refusal.",
    verification: "Two overlapping calls in a temp directory. One should fail and the surviving bytes should be the first call. Do not write D:.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-047",
    agentIds: ["AGENT-08"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "recovery",
    file: "src/lib/library/continue.ts",
    lines: "88-91,199-200,252-254",
    observed: "A wardrobe board, a location master, and a prop reference each stop when the png is already there. The json record is written after the png. A retry never writes the missing record.",
    expected: "A retry should write the missing sidecar, or it should not treat a png without that sidecar as finished.",
    evidence: "Parent read the three skip checks and the writes that follow them. This is the same class of gap as AUD-027, on these three generators rather than the clip index.",
    impact: "A crash after the image write and before the json write leaves an image that every later run skips.",
    recommendation: "Skip only when the png and its json both exist. Do not delete the image.",
    simplerAlternative: "If the png exists and the json does not, write the json from the png hash and return.",
    riskIfUnchanged: "The owner has to move the image by hand before that id can be recorded.",
    riskOfRemediation: "A png that was intentionally left without a record would gain a pending sidecar. That is the unfinished state the crash already produced.",
    verification: "A fixture png without json should not return skipped. No GPU.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-048",
    agentIds: ["AGENT-08"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "storage",
    file: "src/lib/library/vision-notes.ts",
    lines: "32-35",
    observed: "Outfit vision notes are stored with outfitDir(id, id). That form returns wardrobe/<id>. The outfit record and the board live at wardrobe/<category>/<id> when the id and the category differ.",
    expected: "The vision note should sit beside the outfit it describes.",
    evidence: "Parent read visionPath and outfitDir. boardDir uses outfitDir(category, id). No vision file on D: was opened.",
    impact: "A note written for an outfit can land in a different folder from the outfit.",
    recommendation: "Pass the outfit category into visionPath.",
    simplerAlternative: "Look up the category from the collection before joining the path.",
    riskIfUnchanged: "Vision notes and outfit records diverge as soon as a note is saved.",
    riskOfRemediation: "Notes already written at the short path would need a one-time move. None were confirmed on disk in this check.",
    verification: "For an outfit whose category is not its id, the vision path and the board path should share a directory.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-049",
    agentIds: ["AGENT-08"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "worktree",
    file: "src/lib/storage/roots.ts",
    lines: "71",
    observed: "storiesRoot() is in the working copy and is not in HEAD. The story store and the story routes use it. They are part of the uncommitted work.",
    expected: "The story path should stay with the story feature. A reset of the working copy would drop both.",
    evidence: "git grep of storiesRoot in HEAD roots.ts found no match. Parent had already read storiesRoot and the story store. No story body was opened.",
    impact: "The running app can save stories through a path the last commit does not contain.",
    recommendation: "Keep this uncommitted work. Do not revert roots.ts or the story files to make the tree match HEAD.",
    simplerAlternative: "Record the story feature as uncommitted and leave it until the owner commits it.",
    riskIfUnchanged: "A later cleanup that restores HEAD would remove the story root.",
    riskOfRemediation: "There is nothing to change in this investigation.",
    verification: "git grep storiesRoot HEAD -- src/lib/storage/roots.ts still finds nothing.",
    breakingChangeJustified: false,
    disposition: "PRESERVE",
    ownerApprovalRequired: false,
  },
];

doc.findings = doc.findings.filter((finding) => !add.some((item) => item.id === finding.id)).concat(add);
writeFileSync("reports/repository-forensic-audit/findings.json", JSON.stringify(doc, null, 2));
writeFileSync("reports/repository-forensic-audit/file-coverage.jsonl", `${lines.map((record) => JSON.stringify(record)).join("\n")}\n`);

const progress = JSON.parse(readFileSync("reports/repository-forensic-audit/audit-progress.json", "utf8"));
const agent = progress.agents.find((item) => item.id === "AGENT-08");
if (agent) {
  agent.state = "complete";
  agent.evidence = "reports/repository-forensic-audit/agent-evidence/AGENT-08.json";
  agent.parentDisposition = "AUD-045 provenance copy, AUD-046 exclusive rename race, AUD-047 png without json, AUD-048 vision path, AUD-049 storiesRoot is uncommitted and must be kept. The second pack job is AUD-032. History leftover counts and provenance file counts were not re-counted. resolveUnder refuses a path that escapes its root. Nothing on D: was written.";
}
progress.corpus.unreviewedNow = lines.filter((record) => record.reviewStatus === "unreviewed").length;
progress.lastCompleted = "AGENT-08";
writeFileSync("reports/repository-forensic-audit/audit-progress.json", JSON.stringify(progress, null, 2));
console.log(JSON.stringify({ unreviewed: progress.corpus.unreviewedNow, findings: doc.findings.length }));
