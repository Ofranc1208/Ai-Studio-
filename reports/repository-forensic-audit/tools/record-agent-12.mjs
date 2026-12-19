import { readFileSync, writeFileSync } from "node:fs";

const lines = readFileSync("reports/repository-forensic-audit/file-coverage.jsonl", "utf8").trim().split(/\n/).map((line) => JSON.parse(line));
const by = new Map(lines.map((record) => [record.path, record]));
const evidence = JSON.parse(readFileSync("reports/repository-forensic-audit/agent-evidence/AGENT-12.json", "utf8"));
const parentHigh = new Set([
  "docs/reference/WRITER_PACK.md",
  "docs/reference/PROFILES.md",
  "docs/06-production/DIRECTOR_PROMPT.md",
  "src/lib/director/profiles.ts",
  "src/lib/director/llm-files/story.ts",
  "docs/reference/seeds/topic-editorial/zynava.md",
  "src/lib/brands/brands.ts",
]);
const ids = ["AUD-008", "AUD-009", "AUD-010"];
let marked = 0;
for (const path of [...evidence.assignedFilesRead, ...parentHigh]) {
  const record = by.get(path);
  if (!record || record.reviewStatus === "excluded-secret" || record.reviewStatus === "reviewed-empty") continue;
  const high = parentHigh.has(path);
  if (record.reviewStatus === "unreviewed") {
    record.reviewStatus = "reviewed";
    record.reviewedBy = high ? "AGENT-12+PARENT" : "AGENT-12";
    record.confidence = high ? "high" : "medium";
    record.lineRanges = [{ start: 1, end: record.lines || 1, by: record.reviewedBy }];
    marked += 1;
  } else if (high && record.reviewedBy && !String(record.reviewedBy).includes("PARENT")) {
    record.reviewedBy = `${record.reviewedBy}+PARENT`;
    record.confidence = "high";
  }
  record.findingIds = Array.from(new Set([...(record.findingIds || []), ...ids]));
}
writeFileSync("reports/repository-forensic-audit/file-coverage.jsonl", `${lines.map((record) => JSON.stringify(record)).join("\n")}\n`);

const doc = JSON.parse(readFileSync("reports/repository-forensic-audit/findings.json", "utf8"));
const add = [
  {
    id: "AUD-008",
    agentIds: ["AGENT-12-001", "AGENT-12-002"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "prompts",
    file: "docs/reference/WRITER_PACK.md",
    lines: "67-71",
    observed: "Section 9 tells an LTX motion prompt to include spoken words in quotation marks. The render compiler drops quoted dialogue. The same section requires an image ending that uses the word cinematic and then says to prefer not using that word.",
    expected: "One motion contract, with a speaking direction and no quoted line. One rule about the word cinematic.",
    evidence: "Parent read WRITER_PACK.md lines 65-71. compiler.ts lines 46 and 72 drop quoted dialogue. compiler.test.ts expects a quoted line to be removed.",
    impact: "The writer is told to put the spoken line in the motion prompt. The compiler removes it.",
    recommendation: "Delete the quotation-mark sentence from the LTX rule. Leave the compiler as the enforcer. Make the cinematic ending and the banned-word rule agree.",
    simplerAlternative: "Change only the LTX bullet.",
    riskIfUnchanged: "Talking-clip drafts and rendered motion text disagree.",
    riskOfRemediation: "New drafts change. Saved motion prompts do not.",
    verification: "Run the existing motionWithoutText tests. Do not call a model.",
    breakingChangeJustified: false,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-009",
    agentIds: ["AGENT-12-004"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "prompts",
    file: "src/lib/director/profiles.ts",
    lines: "30-45",
    observed: "PROFILES.md says health rules apply to HEALTH_BRANDS in profiles.ts. That list does not exist. healthRulesApply ignores brandId and matches a regex that includes sleep, energy, pain, diet, and weight.",
    expected: "The document and the function use the same gate.",
    evidence: "Parent read PROFILES.md lines 68-69 and profiles.ts lines 30-45. The first parameter is named _brandId.",
    impact: "A health story whose title misses the regex gets no health section. Another brand whose topic says energy does.",
    recommendation: "Apply the health section from the brand profile, or from a tighter subject list, and describe that gate in PROFILES.md.",
    simplerAlternative: "Always include the health section for zynava and biznuvita, and keep the regex only for other brands.",
    riskIfUnchanged: "Body claims are governed by words in the title.",
    riskOfRemediation: "More stories receive the health block and its disease-claim ban.",
    verification: "Call healthRulesApply for a health brand whose title misses the regex, and for a non-health title that contains energy.",
    breakingChangeJustified: true,
    disposition: "IMPROVE",
    ownerApprovalRequired: false,
  },
  {
    id: "AUD-010",
    agentIds: ["AGENT-12-006"],
    severity: "P2",
    confidence: "high",
    status: "confirmed",
    category: "prompts",
    file: "docs/reference/PROFILES.md",
    lines: "77-79",
    observed: "The Zynava section requires the brand in the last beat and the exact CTA find the best price at Zynava. brands.ts repeats that CTA. The repo editorial seed says not to force product mentions, brand references, shopping lessons, price comparisons, or commercial messaging into stories.",
    expected: "The creative mission and a required end card should not give opposite instructions.",
    evidence: "Parent read PROFILES.md lines 77-79, brands.ts line 86, and the Zynava editorial seed line 15. Whether Mode B loads the editorial was not re-checked. The live D: brand profile was not opened.",
    impact: "The writer can be told both to end on a price CTA and not to put price into the story.",
    recommendation: "Keep the mission in the editorial. Keep a CTA only if the owner still wants one, and only in the brand profile.",
    simplerAlternative: "State in the profile that the editorial outranks the CTA until the owner chooses.",
    riskIfUnchanged: "Drafts are pulled toward a price ending the editorial treats as unwanted.",
    riskOfRemediation: "Zynava drafts may stop ending on the price line.",
    verification: "Print the brand block and the editorial block for one Zynava project. Do not call a model.",
    breakingChangeJustified: true,
    disposition: "IMPROVE",
    ownerApprovalRequired: true,
  },
];
doc.findings = doc.findings.filter((finding) => !add.some((item) => item.id === finding.id)).concat(add);
writeFileSync("reports/repository-forensic-audit/findings.json", JSON.stringify(doc, null, 2));
const progress = JSON.parse(readFileSync("reports/repository-forensic-audit/audit-progress.json", "utf8"));
const agent = progress.agents.find((item) => item.id === "AGENT-12");
if (agent) {
  agent.state = "complete";
  agent.evidence = "reports/repository-forensic-audit/agent-evidence/AGENT-12.json";
  agent.parentDisposition = "AUD-008 speech quotes; AUD-009 health gate; AUD-010 Zynava CTA. Other prompt findings not promoted. The count of 51 texts was not re-counted.";
}
progress.corpus.unreviewedNow = lines.filter((record) => record.reviewStatus === "unreviewed").length;
progress.lastCompleted = "AGENT-12";
writeFileSync("reports/repository-forensic-audit/audit-progress.json", JSON.stringify(progress, null, 2));
console.log(JSON.stringify({ marked, unreviewed: progress.corpus.unreviewedNow, findings: doc.findings.length }));
