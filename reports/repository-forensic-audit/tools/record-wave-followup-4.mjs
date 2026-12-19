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
  "scripts/scenes-bg/apply_qa.py": ["AUD-040"],
  "scripts/scenes-bg/cinema_pro.py": ["AUD-041"],
  "scripts/scenes-bg/pro_queue.ps1": ["AUD-041"],
  "scripts/scenes-bg/profiles_pro.py": ["AUD-041"],
  "scripts/creative-mission-compare.mjs": ["AUD-042"],
  "docs/08-checkpoints/evidence/creative-mission-2026-12-11/run-acceptance.mjs": ["AUD-042"],
  "scripts/enrich-actors.ts": ["AUD-043"],
  "docs/07-research/hannah_s01_v6_k2x_face_compare.png": ["AUD-044"],
};
for (const [path, ids] of Object.entries(links)) mark(path, ids);

const doc = JSON.parse(readFileSync("reports/repository-forensic-audit/findings.json", "utf8"));
const add = [
  {
    id: "AUD-040",
    agentIds: ["AGENT-10"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "approval",
    file: "scripts/scenes-bg/apply_qa.py",
    lines: "6-16",
    observed: "The script writes approval status approved onto every latest plate whose angle was not named on the command line. The reviewer string is a builder QA label. The library path is hardcoded to D:\\AI-Movie-Studio\\_library\\scenes-bg.",
    expected: "A script should not mark a library plate approved. Approval stays with the owner.",
    evidence: "Parent read apply_qa.py. It was not executed.",
    impact: "Running the script rewrites location sidecars on D: as approved for every angle it was not told to reject.",
    recommendation: "Remove the approved write. If a verdict file is still useful, write a separate note that cannot satisfy the scene approval gate.",
    simplerAlternative: "Leave the script untracked from daily use and do not run it. Do not delete it during this audit.",
    riskIfUnchanged: "One run can mark a set of plates approved without an owner review.",
    riskOfRemediation: "Stopping the script does not change plates already written. Those stay until the owner reviews them.",
    verification: "Read the assignment to approval.status. Do not run the script and do not write D:.",
    breakingChangeJustified: true,
    disposition: "REMOVE",
    ownerApprovalRequired: false,
    parentNote: "REMOVE means do not keep this as a way to approve plates. Do not delete the file in this investigation.",
  },
  {
    id: "AUD-041",
    agentIds: ["AGENT-10"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "reproducibility",
    file: "scripts/scenes-bg/cinema_pro.py",
    lines: "2",
    observed: "cinema_pro.py imports cinema, and cinema.py is not in the tree. pro_queue.ps1 changes to a Temp folder and runs the runner from there. profiles_pro.py would rewrite location.json, keeping the old display name and elements, but it cannot start while that import is missing. The scripts hardcode the D: scenes-bg root.",
    expected: "A committed pipeline should run from the repo using the studio library root, or it should be labeled as a one-time local note.",
    evidence: "Parent confirmed cinema.py is absent. Parent read the import, pro_queue.ps1, and the location.json write in profiles_pro.py. Nothing was launched.",
    impact: "The committed scene-background pipeline cannot be started as it is stored.",
    recommendation: "Mark the folder as a historical local run, or point it at STUDIO_LIBRARY_ROOT and stop depending on the missing module.",
    simplerAlternative: "Add a one-line comment that these scripts do not run from the repo, and leave them unused.",
    riskIfUnchanged: "Someone can treat the folder as the way to rebuild location plates.",
    riskOfRemediation: "Restoring cinema.py would also restore a writer that replaces location.json. Do not restore it just to make the import succeed.",
    verification: "Confirm cinema.py is still absent and pro_queue.ps1 still cds to Temp. Do not generate plates.",
    breakingChangeJustified: false,
    disposition: "REMOVE",
    ownerApprovalRequired: false,
    parentNote: "REMOVE means do not treat this folder as a live pipeline. Do not delete it in this investigation.",
  },
  {
    id: "AUD-042",
    agentIds: ["AGENT-10"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "cost",
    file: "scripts/creative-mission-compare.mjs",
    lines: "10-16",
    observed: "The compare script and the mission acceptance script call OpenAI when OPENAI_API_KEY is set. They do not check STUDIO_OPENAI_ENABLED. The compare script stops after 12 calls and has no dollar stop.",
    expected: "A paid call should require the same enable flag the application uses.",
    evidence: "Parent read the compare script through the request and the acceptance script's key check. Neither file was executed. No key was read.",
    impact: "A shell that has the key and not the enable flag can still spend on these two scripts.",
    recommendation: "Refuse to run unless STUDIO_OPENAI_ENABLED is true. Keep the call cap.",
    simplerAlternative: "Add the enable check next to the existing key check.",
    riskIfUnchanged: "The application switch does not cover these two scripts.",
    riskOfRemediation: "An owner run must set the enable flag as well as the key.",
    verification: "Run with the enable flag unset and a dummy key and expect an immediate throw. Do not call the API.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-043",
    agentIds: ["AGENT-10"],
    severity: "P3",
    confidence: "high",
    status: "confirmed",
    category: "gpu-lock",
    file: "scripts/enrich-actors.ts",
    lines: "39-46,103-107",
    observed: "If the ComfyUI queue probe throws, queueBusy returns true. waitForQueue then loops with no timeout. That wait happens before holdGpu, so a dead ComfyUI does not leave the lock held. It does leave the script running.",
    expected: "A failed probe should stop the script, not wait forever.",
    evidence: "Parent read queueBusy and main. The claim that a dead ComfyUI holds the GPU lock was not supported. The lock is taken only after the wait returns. This is the opposite of AUD-011, where a failed probe is treated as idle.",
    impact: "Running the enrich script while ComfyUI is down hangs until the process is killed.",
    recommendation: "Treat a failed probe as an error and exit. Do not take the lock in that case.",
    simplerAlternative: "Give the wait a maximum number of tries, then exit.",
    riskIfUnchanged: "The script sits in a wait loop and never reaches generation or the lock.",
    riskOfRemediation: "A brief ComfyUI restart would fail the batch instead of waiting it out. A bounded retry can cover that.",
    verification: "A unit test of queueBusy when curl throws should not mean busy forever. Do not start ComfyUI.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-044",
    agentIds: ["AGENT-10"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "privacy",
    file: "docs/07-research/hannah_s01_v6_k2x_face_compare.png",
    lines: "1",
    observed: "A PNG whose name says face_compare is in the committed tree at docs/07-research. The image was not opened.",
    expected: "Face photos stay out of the repository.",
    evidence: "git cat-file -e HEAD:docs/07-research/hannah_s01_v6_k2x_face_compare.png succeeded. The bytes were not read.",
    impact: "The still is part of the clone.",
    recommendation: "Leave the blob until the owner decides to remove it from the tree. Do not copy it into audit reports.",
    simplerAlternative: "Stop adding new face stills under docs. Do not delete this one during the investigation.",
    riskIfUnchanged: "Every clone contains the still.",
    riskOfRemediation: "Removing a tracked file needs the owner's decision. History may still contain the blob.",
    verification: "Confirm the path is still tracked. Do not open the image.",
    breakingChangeJustified: false,
    disposition: "INVESTIGATE",
    ownerApprovalRequired: true,
  },
];

doc.findings = doc.findings.filter((finding) => !add.some((item) => item.id === finding.id)).concat(add);
writeFileSync("reports/repository-forensic-audit/findings.json", JSON.stringify(doc, null, 2));
writeFileSync("reports/repository-forensic-audit/file-coverage.jsonl", `${lines.map((record) => JSON.stringify(record)).join("\n")}\n`);

const progress = JSON.parse(readFileSync("reports/repository-forensic-audit/audit-progress.json", "utf8"));
const agent = progress.agents.find((item) => item.id === "AGENT-10");
if (agent) {
  agent.state = "complete";
  agent.evidence = "reports/repository-forensic-audit/agent-evidence/AGENT-10.json";
  agent.parentDisposition = "AUD-040 plate approval script, AUD-041 scene pipeline cannot start, AUD-042 paid scripts skip the enable flag, AUD-043 enrich wait, AUD-044 tracked face still left for the owner. The 2026-12-07 note of 32 automated shot approvals is a snapshot. Current decide() already refuses that reviewer name, so it was not filed as a live defect. The junction and the actor-studio worktree match the baseline: master b906bb8 and worktree 59f1b15. Next 16.4.6 was not re-installed.";
}
progress.corpus.unreviewedNow = lines.filter((record) => record.reviewStatus === "unreviewed").length;
progress.lastCompleted = "AGENT-10";
writeFileSync("reports/repository-forensic-audit/audit-progress.json", JSON.stringify(progress, null, 2));
console.log(JSON.stringify({ unreviewed: progress.corpus.unreviewedNow, findings: doc.findings.length }));
