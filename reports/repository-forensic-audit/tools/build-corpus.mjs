/**
 * Investigative inventory only. Writes under reports/repository-forensic-audit/.
 * Does not modify application source.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const root = process.cwd();
const outDir = join(root, "reports", "repository-forensic-audit");
const baseline = "b906bb86e6bdf4612bc5456fbb34ebb1abca8fef";

const SKIP_DIR = new Set([
  "node_modules",
  ".next",
  ".next-4000",
  ".next-5000",
  ".git",
  "runtimes",
  "coverage",
  "dist",
  "out",
  ".turbo",
  "repository-forensic-audit",
]);

const TEXT_EXT = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".md", ".mdx",
  ".json", ".yml", ".yaml", ".ps1", ".py", ".css", ".mdc", ".txt", ".example",
]);

const AUTHORITY = new Set([
  "AGENTS.md",
  "CLAUDE.md",
  "README.md",
  ".cursor/rules/studio.mdc",
  "docs/INDEX.md",
  "docs/CURRENT_STATE.md",
  "docs/DEVELOPER_GUIDE.md",
  "docs/USER_GUIDE.md",
  "docs/08-checkpoints/ENGINEERING_BOARD.md",
  "docs/01-foundation/DECISIONS.md",
  "docs/01-foundation/ARCHITECTURE.md",
  "docs/05-engineering/STANDARDS.md",
  "docs/05-engineering/TESTING.md",
]);

function git(args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
}

function posix(p) {
  return p.split(sep).join("/");
}

function primaryAgent(rel) {
  const n = rel;
  if (n === "flow.forensic.ts" || n === "vitest.forensic.config.mts") return "AGENT-04";
  if (n === "STORY_PIPELINE_FINDINGS_2026-12-10.md") return "AGENT-21";
  if (AUTHORITY.has(n) || n === ".cursor/rules/studio.mdc") return "AGENT-22";
  if (n.endsWith(".md") || n.endsWith(".mdx") || n.endsWith(".mdc")) {
    if (/prompt|DIRECTOR_PROMPT|WRITER_PACK|PROFILES/i.test(n)) return "AGENT-12";
    return "AGENT-21";
  }
  if (n.startsWith("blender/")) return "AGENT-18";
  if (n.startsWith("recipes/")) return "AGENT-17";
  if (n.startsWith("scripts/")) return "AGENT-10";
  if (n.startsWith("remotion/")) return "AGENT-20";
  if (/\.(test|spec)\.tsx?$/.test(n) || n.includes("/tests/")) return "AGENT-27";
  if (n.startsWith("src/components/creative-studio/platforms/")) return "AGENT-15";
  if (
    n.startsWith("src/components/start-project") ||
    n.includes("story-step") ||
    n.includes("story-library") ||
    n.includes("story-persist") ||
    n.includes("content-development")
  ) return "AGENT-14";
  if (n.startsWith("src/components/")) return "AGENT-07";
  if (n.startsWith("src/app/")) return "AGENT-06";
  if (n.startsWith("src/lib/storage/")) return "AGENT-08";
  if (n.startsWith("src/lib/stories/")) return "AGENT-14";
  if (n.startsWith("src/lib/actors/") || n.startsWith("src/lib/wardrobe/") || n.startsWith("src/lib/locations/")) return "AGENT-16";
  if (n.startsWith("src/lib/voices/") || n.startsWith("src/lib/lipsync/")) return "AGENT-19";
  if (n.startsWith("src/lib/comfy/") || n.startsWith("src/lib/recipes/") || n.startsWith("src/lib/media/")) return "AGENT-17";
  if (n.startsWith("src/lib/models/") || n.startsWith("src/lib/cost/")) return "AGENT-11";
  if (n.startsWith("src/lib/intelligence/")) return "AGENT-11";
  if (n.startsWith("src/lib/director/")) {
    if (/llm|model/i.test(n)) return "AGENT-11";
    return "AGENT-12";
  }
  if (n.startsWith("src/lib/brands/")) {
    if (/prompt/i.test(n)) return "AGENT-12";
    if (/research|knowledge|discover|fetch-pages/i.test(n)) return "AGENT-13";
    return "AGENT-09";
  }
  if (n.startsWith("src/lib/projects/")) {
    if (/research|topic|headline|inspire|evaluate/i.test(n)) return "AGENT-13";
    if (/prompt|director/i.test(n)) return "AGENT-12";
    if (/story|brief/i.test(n)) return "AGENT-14";
    if (/generate|gpu|render|shot/i.test(n)) return "AGENT-20";
    return "AGENT-09";
  }
  if (
    n.startsWith("src/lib/scenes/") || n.startsWith("src/lib/ugc/") ||
    n.startsWith("src/lib/production/") || n.startsWith("src/lib/editor/") ||
    n.startsWith("src/lib/finish/") || n.startsWith("src/lib/quality/") ||
    n.startsWith("src/lib/remotion/")
  ) return "AGENT-20";
  if (n.startsWith("src/lib/provenance/") || n.startsWith("src/lib/history/") || n.startsWith("src/lib/library/")) return "AGENT-08";
  if (n.startsWith("src/lib/knowledge/")) return "AGENT-13";
  if (n.startsWith("src/lib/benchmark/")) return "AGENT-26";
  if (n.startsWith("src/lib/testing/")) return "AGENT-27";
  if (n.startsWith("src/lib/http/") || n.startsWith("src/instrumentation.ts") || n.startsWith("src/lib/health") || n.startsWith("src/lib/ui/")) return "AGENT-06";
  if (n.startsWith("src/")) return "AGENT-05";
  return "AGENT-10";
}

function flagsFor(rel, text) {
  const flags = new Set();
  const n = rel;
  if (n.startsWith("src/lib/storage/") || n.endsWith("paths.ts") || n.endsWith("roots.ts")) flags.add("storage");
  if (/prompt|DIRECTOR_PROMPT|WRITER_PACK|PROFILES/i.test(n)) flags.add("prompt");
  if (/approval/i.test(n)) flags.add("approval");
  if (/(^|\/)(page|layout|instrumentation)\.tsx?$/.test(n) || n === "next.config.ts" || n.endsWith("middleware.ts")) flags.add("entry");
  if (/schema\.ts$|contract\.ts$/.test(n)) flags.add("schema");
  if (/orchestrator|compiler\.ts$|resolve\.ts$|generate\.ts$/.test(n)) flags.add("orchestrator");
  if (AUTHORITY.has(n) || n.endsWith(".mdc")) flags.add("agent-instruction");
  if (text && /\b(unlink|rmSync|execFile|execSync|spawn|exec)\s*\(/.test(text)) flags.add("destructive");
  if (text && /\b(as any|@ts-ignore|@ts-expect-error|eslint-disable)/.test(text)) flags.add("type-escape");
  if (/\.(test|spec)\.tsx?$/.test(n) && /approval|schema|store|stories|paths|roots|gpu/.test(n)) flags.add("test-critical");
  if (/\/api\/.*\/(approve|generate|render|promote|archive|review)\//.test(n) || /route\.ts$/.test(n) && /approve|generate|render|promote/.test(n)) flags.add("mutation-route");
  return flags;
}

function reviewerFor(primary, flags) {
  if (flags.has("storage") && primary !== "AGENT-25") return "AGENT-25";
  if (flags.has("destructive") && primary !== "AGENT-25") return "AGENT-25";
  if (flags.has("agent-instruction") && primary !== "AGENT-30") return "AGENT-30";
  if (flags.has("prompt") && primary !== "AGENT-30") return "AGENT-30";
  if (flags.has("approval") && primary !== "AGENT-30") return "AGENT-30";
  if (flags.has("mutation-route") && primary !== "AGENT-30") return "AGENT-30";
  if ((flags.has("modified") || flags.has("untracked")) && primary !== "AGENT-30") return "AGENT-30";
  if (flags.has("test-critical") && primary !== "AGENT-30") return "AGENT-30";
  if (flags.has("entry") && primary !== "AGENT-01") return "AGENT-01";
  if (flags.has("orchestrator") && primary !== "AGENT-01") return "AGENT-01";
  if (flags.has("schema") && primary !== "AGENT-05") return "AGENT-05";
  if (flags.has("type-escape") && primary !== "AGENT-05") return "AGENT-05";
  return null;
}

async function walk(dir, acc) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (SKIP_DIR.has(entry.name)) continue;
    if (entry.name === "worktrees" && dir.endsWith(`${sep}.claude`)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, acc);
    else if (entry.isFile()) acc.push(full);
  }
}

function resolveImport(fromFile, spec, fileSet) {
  let target = spec;
  if (target.startsWith("@/")) target = `src/${target.slice(2)}`;
  else if (target.startsWith(".")) {
    const dir = fromFile.includes("/") ? fromFile.slice(0, fromFile.lastIndexOf("/")) : "";
    const parts = `${dir}/${target}`.split("/");
    const norm = [];
    for (const part of parts) {
      if (part === "." || part === "") continue;
      if (part === "..") norm.pop();
      else norm.push(part);
    }
    target = norm.join("/");
  } else return null;
  const candidates = [target, `${target}.ts`, `${target}.tsx`, `${target}.js`, `${target}.mjs`, `${target}.json`, `${target}/index.ts`, `${target}/index.tsx`];
  for (const candidate of candidates) if (fileSet.has(candidate)) return candidate;
  return { unresolved: target };
}

function sampleCycles(edges) {
  const adj = new Map();
  for (const [from, to] of edges) {
    if (!adj.has(from)) adj.set(from, []);
    adj.get(from).push(to);
  }
  const cycles = [];
  const visiting = new Set();
  const visited = new Set();
  const stack = [];
  function dfs(node) {
    if (cycles.length >= 40) return;
    if (visiting.has(node)) {
      const at = stack.indexOf(node);
      if (at >= 0 && stack.length - at <= 12) cycles.push(stack.slice(at).concat(node));
      return;
    }
    if (visited.has(node)) return;
    visiting.add(node);
    stack.push(node);
    for (const next of adj.get(node) ?? []) dfs(next);
    stack.pop();
    visiting.delete(node);
    visited.add(node);
  }
  for (const node of adj.keys()) dfs(node);
  return cycles;
}

const files = [];
await walk(root, files);

const modified = new Set(git(["diff", "--name-only", "HEAD"]).split(/\r?\n/).filter(Boolean).map(posix));
const untracked = new Set(
  git(["ls-files", "--others", "--exclude-standard"])
    .split(/\r?\n/)
    .filter(Boolean)
    .map(posix)
    .filter((file) => !file.startsWith("reports/repository-forensic-audit/")),
);
const deleted = git(["diff", "--name-status", "--diff-filter=D", "HEAD"]).split(/\r?\n/).filter(Boolean);
const porcelain = git(["status", "--porcelain=v1"]);
const porcelainLines = porcelain.split(/\r?\n/).filter(Boolean);
const porcelainUntracked = porcelainLines.filter((line) => line.startsWith("??")).length;
const porcelainModified = porcelainLines.filter((line) => !line.startsWith("??")).length;

await mkdir(join(outDir, "baseline", "deleted"), { recursive: true });
await mkdir(join(outDir, "assignments"), { recursive: true });
await mkdir(join(outDir, "agent-evidence"), { recursive: true });

const deletedMeta = [];
for (const line of deleted) {
  const [status, file] = line.split("\t");
  let text = "";
  try { text = git(["show", `HEAD:${file}`]); } catch { text = ""; }
  const safe = posix(file).replace(/[<>:"|?*]/g, "_");
  const dest = join(outDir, "baseline", "deleted", safe);
  await mkdir(join(dest, ".."), { recursive: true });
  await writeFile(dest, text);
  deletedMeta.push({ status, path: posix(file), lines: text ? text.split(/\n/).length : 0, bytes: Buffer.byteLength(text) });
}

const records = [];
const fileSet = new Set();
for (const full of files) {
  const rel = posix(relative(root, full));
  if (rel.startsWith("reports/repository-forensic-audit/")) continue;
  fileSet.add(rel);
}

const importRe = /(?:import|export)\s+(?:type\s+)?(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)/g;

for (const full of files) {
  const rel = posix(relative(root, full));
  if (rel.startsWith("reports/repository-forensic-audit/")) continue;
  const buf = await readFile(full);
  const ext = rel.includes(".") ? rel.slice(rel.lastIndexOf(".")) : "";
  const secretExcluded = rel === ".env.local" || rel === ".env" || /\.env\..*\.local$/.test(rel);
  const isText = TEXT_EXT.has(ext) || ext === "" && buf.length < 200_000;
  const text = secretExcluded || !isText ? "" : buf.toString("utf8");
  const lineCount = text ? text.split(/\n/).length : 0;
  const flags = flagsFor(rel, text);
  let gitStatus = "committed";
  if (untracked.has(rel)) {
    gitStatus = "untracked";
    flags.add("untracked");
  } else if (modified.has(rel)) {
    gitStatus = "modified";
    flags.add("modified");
  }
  const primary = primaryAgent(rel);
  const independentReviewer = reviewerFor(primary, flags);
  const alsoAssignedTo = [];
  if ((rel.endsWith(".md") || rel.endsWith(".mdx") || rel.endsWith(".mdc")) && primary !== "AGENT-21" && independentReviewer !== "AGENT-21") {
    alsoAssignedTo.push("AGENT-21");
  }
  if ((flags.has("modified") || flags.has("untracked") || flags.has("prompt") || flags.has("approval") || flags.has("agent-instruction") || flags.has("storage") || flags.has("schema") || flags.has("orchestrator") || flags.has("entry") || flags.has("destructive") || flags.has("mutation-route")) && primary !== "AGENT-30" && independentReviewer !== "AGENT-30") {
    alsoAssignedTo.push("AGENT-30");
  }
  if (flags.has("type-escape") && primary !== "AGENT-05" && independentReviewer !== "AGENT-05") alsoAssignedTo.push("AGENT-05");
  const highRisk = [...flags].some((flag) => ["storage", "prompt", "approval", "entry", "schema", "orchestrator", "agent-instruction", "destructive", "modified", "untracked", "test-critical", "mutation-route"].includes(flag));
  const emptyScaffold = buf.length === 0;
  records.push({
    path: rel,
    ext: ext || "(none)",
    bytes: buf.length,
    lines: lineCount,
    contentHash: secretExcluded ? null : createHash("sha256").update(buf).digest("hex"),
    gitStatus,
    primaryAgent: primary,
    independentReviewer,
    alsoAssignedTo,
    highRisk,
    flags: [...flags].sort(),
    reviewStatus: secretExcluded ? "excluded-secret" : emptyScaffold ? "reviewed-empty" : isText ? "unreviewed" : "inventory-only",
    reviewedBy: emptyScaffold ? "PARENT-INVENTORY" : null,
    lineRanges: emptyScaffold ? [{ start: 0, end: 0, by: "PARENT-INVENTORY" }] : [],
    findingIds: [],
    confidence: emptyScaffold || secretExcluded || !isText ? "high" : null,
    outstandingQuestions: [],
    secretExcluded,
    possibleSecretLines: [],
  });
  if (!secretExcluded && text) {
    const lines = text.split(/\n/);
    lines.forEach((line, index) => {
      if (/(api[_-]?key|secret|password|token)\s*[:=]\s*['"][^'"]{8,}['"]/i.test(line) && !/process\.env|<.*>|your-|example|placeholder|changeme/i.test(line)) {
        records[records.length - 1].possibleSecretLines.push(index + 1);
      }
    });
  }
}

const edges = [];
const unresolved = [];
const codeRecords = records.filter((record) => [".ts", ".tsx", ".js", ".mjs", ".mts"].includes(record.ext) && record.reviewStatus !== "excluded-secret");
for (const record of codeRecords) {
  let text = "";
  try { text = await readFile(join(root, record.path), "utf8"); } catch { continue; }
  importRe.lastIndex = 0;
  let match;
  while ((match = importRe.exec(text))) {
    const spec = match[1] || match[2] || match[3];
    const resolved = resolveImport(record.path, spec, fileSet);
    if (!resolved) continue;
    if (resolved.unresolved) unresolved.push({ from: record.path, spec, target: resolved.unresolved });
    else edges.push([record.path, resolved]);
  }
}

const inbound = new Map();
const outbound = new Map();
for (const [from, to] of edges) {
  outbound.set(from, (outbound.get(from) ?? 0) + 1);
  inbound.set(to, (inbound.get(to) ?? 0) + 1);
}
const entryLike = (path) => /\/(page|layout|route|template|default)\.tsx?$/.test(path) || path.endsWith("instrumentation.ts") || path.startsWith("scripts/") || path.startsWith("recipes/") || /\.(test|spec)\.tsx?$/.test(path) || path === "next.config.ts" || path.startsWith("vitest");
const orphans = codeRecords
  .filter((record) => !entryLike(record.path) && (inbound.get(record.path) ?? 0) === 0 && !record.path.endsWith(".d.ts"))
  .map((record) => record.path);
for (const record of records) {
  if (orphans.includes(record.path) && record.primaryAgent !== "AGENT-04" && record.independentReviewer !== "AGENT-04") {
    record.alsoAssignedTo.push("AGENT-04");
    record.flags.push("orphan-candidate");
  }
  const degree = (inbound.get(record.path) ?? 0) + (outbound.get(record.path) ?? 0);
  if (degree >= 15 && record.primaryAgent !== "AGENT-02" && record.independentReviewer !== "AGENT-02") {
    record.alsoAssignedTo.push("AGENT-02");
    record.flags.push("import-hub");
  }
}

function ensure(record, agent) {
  if (record.primaryAgent === agent || record.independentReviewer === agent || record.alsoAssignedTo.includes(agent)) return;
  record.alsoAssignedTo.push(agent);
}

const libLargest = new Map();
for (const record of records) {
  const match = record.path.match(/^src\/lib\/([^/]+)\//);
  if (!match) continue;
  const prev = libLargest.get(match[1]);
  if (!prev || record.lines > prev.lines) libLargest.set(match[1], record);
}
for (const record of records) {
  if (
    record.path === "package.json" ||
    record.path === "tsconfig.json" ||
    record.path === "next.config.ts" ||
    record.path === "docs/INDEX.md" ||
    record.path === "docs/DEVELOPER_GUIDE.md" ||
    record.path === "docs/05-engineering/STANDARDS.md" ||
    record.path === "AGENTS.md" ||
    record.path === "src/app/layout.tsx" ||
    record.path === "src/app/page.tsx" ||
    record.lines >= 250
  ) ensure(record, "AGENT-03");
}
for (const record of libLargest.values()) ensure(record, "AGENT-03");

for (const record of records) {
  if (AUTHORITY.has(record.path) || record.ext === ".mdc" || (record.ext === ".md" && record.lines >= 150)) ensure(record, "AGENT-23");
}

const freshStart = new Set([
  "README.md", "AGENTS.md", "CLAUDE.md", "docs/INDEX.md", "docs/CURRENT_STATE.md",
  "docs/DEVELOPER_GUIDE.md", "docs/08-checkpoints/ENGINEERING_BOARD.md",
  ".cursor/rules/studio.mdc", "package.json",
]);
for (const record of records) if (freshStart.has(record.path)) ensure(record, "AGENT-24");

for (const record of records) {
  if (record.flags.includes("storage") || record.flags.includes("approval") || /store\.ts$|gpu|lock|history/.test(record.path)) {
    ensure(record, "AGENT-28");
  }
}

for (const record of records) {
  if (
    record.flags.includes("orchestrator") || record.flags.includes("entry") || record.flags.includes("schema") ||
    record.path === "AGENTS.md" || record.path === "src/lib/storage/roots.ts" ||
    record.path === "src/components/creative-studio/platforms/registry.tsx" ||
    record.path === "docs/01-foundation/ARCHITECTURE.md" || record.path === "docs/01-foundation/DECISIONS.md"
  ) ensure(record, "AGENT-29");
}

const largestSource = records
  .filter((record) => [".ts", ".tsx"].includes(record.ext) && record.lines > 0)
  .sort((a, b) => b.lines - a.lines)
  .slice(0, 25);
for (const record of largestSource) ensure(record, "AGENT-26");
for (const record of records) {
  if (record.path.startsWith("src/lib/cost/") || record.path.includes("gpu") || record.path.startsWith("src/lib/comfy/")) ensure(record, "AGENT-26");
}

const byAgent = new Map();
function addAssign(agent, record, role) {
  if (!byAgent.has(agent)) byAgent.set(agent, []);
  byAgent.get(agent).push({ path: record.path, lines: record.lines, bytes: record.bytes, role, gitStatus: record.gitStatus, highRisk: record.highRisk, flags: record.flags, reviewStatus: record.reviewStatus });
}
for (const record of records) {
  addAssign(record.primaryAgent, record, "primary");
  if (record.independentReviewer) addAssign(record.independentReviewer, record, "independent");
  for (const extra of record.alsoAssignedTo) addAssign(extra, record, "cross");
}

const AGENT_META = {
  "AGENT-01": "Reconstruct actual architecture from source. Read orchestrators, entries, and architecture docs. Compare with docs only after the code.",
  "AGENT-02": "Interpret the mechanical import graph. Confirm or reject cycles and hub coupling by opening the named files.",
  "AGENT-03": "Judge directory placement, naming, and whether a restructure would help. Use the corpus summary plus your assigned files.",
  "AGENT-04": "Verify orphan candidates and forensic leftovers before calling anything dead. Dynamic routes and recipe loading count as reachability.",
  "AGENT-05": "Review typing, assertions, validation gaps, and type escapes on assigned files.",
  "AGENT-06": "Review Next.js App Router routes, server/client boundaries, and handlers against Next 16.4.6 as installed.",
  "AGENT-07": "Review React component responsibilities, state ownership, and the platform workspace move from the UI side.",
  "AGENT-08": "Review storage roots, path resolution, writes, and recovery. Do not dump D: creative content.",
  "AGENT-09": "Review project, brand, and canonical record ownership and lifecycle.",
  "AGENT-10": "Review git, worktrees, junctions, scripts, and build config. Do not stash, clean, or revert.",
  "AGENT-11": "Trace model providers, selectors, retries, and cost controls. Do not call models.",
  "AGENT-12": "Inventory every assigned prompt and prompt builder. Do not invoke a model.",
  "AGENT-13": "Trace topic discovery and research. Check whether later-stage content leaks into discovery.",
  "AGENT-14": "Trace story storage, confirmation, and master brief generation.",
  "AGENT-15": "Inspect platform implementations, including empty scaffolds and the deleted workspace copies under baseline/deleted/.",
  "AGENT-16": "Review actors, casting, locations, and wardrobe ownership.",
  "AGENT-17": "Review ComfyUI adapters, recipes, and media workflows. Do not launch GPU generation.",
  "AGENT-18": "Review first-party Blender code only. Do not add infrastructure.",
  "AGENT-19": "Review voice, TTS boundaries, and audio sync. Do not run TTS.",
  "AGENT-20": "Trace production orchestration, approval gates, and whether more than one production path exists.",
  "AGENT-21": "Read assigned markdown and propose one disposition per document.",
  "AGENT-22": "Judge documentation authority and conflicting instruction copies.",
  "AGENT-23": "Estimate context cost and whether an unfamiliar agent can find the right file. State the 4-characters-per-token approximation.",
  "AGENT-24": "Run the fresh-navigation scenarios from onboarding files only, then record where you got stuck. This is not an external-model benchmark.",
  "AGENT-25": "Defensive review for a single-user local app. Never copy secret values. Line numbers only.",
  "AGENT-26": "Separate measured cost from static suspicion. Do not invent benchmarks. Do not run GPU jobs.",
  "AGENT-27": "Judge whether tests would fail if the behavior broke. Do not run the suite; the parent runs it once.",
  "AGENT-28": "Trace crash, partial write, and provider-down recovery.",
  "AGENT-29": "Greenfield challenge. Say what you would keep, rebuild, or delete, and why a rewrite is or is not cheaper.",
  "AGENT-30": "Adversarial pass on high-risk files. Do not read other agents' evidence. Try to falsify obvious defects.",
};

for (const [agent, items] of byAgent) {
  await writeFile(join(outDir, "assignments", `${agent}.json`), JSON.stringify({
    agent,
    mission: AGENT_META[agent] ?? "",
    baseline,
    modelRequested: "grok-4.7-xhigh-fast",
    evidencePath: `reports/repository-forensic-audit/agent-evidence/${agent}.json`,
    mustNotRead: ["reports/repository-forensic-audit/agent-evidence", ".env", ".env.local"],
    fileCount: items.length,
    files: items,
  }, null, 2));
}

const cycles = sampleCycles(edges);
const graphSummary = {
  limitation: "Regex import scan plus a DFS cycle sample capped at 40 cycles of length <= 12. Not a complete module graph. Dynamic recipe and Next route reachability are not imports.",
  edgeCount: edges.length,
  unresolvedRelativeCount: unresolved.length,
  unresolvedSample: unresolved.slice(0, 40),
  cycleSample: cycles,
  orphanCandidateCount: orphans.length,
  orphanCandidates: orphans,
  hubs: [...outbound.keys()].map((file) => ({ file, inbound: inbound.get(file) ?? 0, outbound: outbound.get(file) ?? 0 }))
    .sort((a, b) => (b.inbound + b.outbound) - (a.inbound + a.outbound))
    .slice(0, 40),
};
await writeFile(join(outDir, "import-graph-summary.json"), JSON.stringify(graphSummary, null, 2));
await writeFile(join(outDir, "import-edges.jsonl"), edges.map(([from, to]) => JSON.stringify({ from, to })).join("\n") + "\n");

let libraryListing = { attempted: true, root: "D:\\AI-Movie-Studio\\_library", entries: [], error: null };
try {
  const lib = "D:\\AI-Movie-Studio\\_library";
  const top = await readdir(lib, { withFileTypes: true });
  libraryListing.entries = top.map((entry) => ({ name: entry.name, kind: entry.isDirectory() ? "dir" : "file" }));
} catch (error) {
  libraryListing.error = error instanceof Error ? error.message : String(error);
}
await writeFile(join(outDir, "baseline", "library-top-level.json"), JSON.stringify(libraryListing, null, 2));

const coverageLines = records.map((record) => JSON.stringify(record)).join("\n") + "\n";
await writeFile(join(outDir, "file-coverage.jsonl"), coverageLines);
await writeFile(join(outDir, "documentation-inventory.json"), JSON.stringify(records.filter((record) => [".md", ".mdx", ".mdc"].includes(record.ext)), null, 2));
await writeFile(join(outDir, "findings.json"), JSON.stringify({ findings: [], note: "Empty until parent consolidation. Agents must not write this file." }, null, 2));
await writeFile(join(outDir, "verification-results.json"), JSON.stringify({ commands: [], note: "Parent runs npm test, typecheck, and lint once. Subagents must not." }, null, 2));

const counts = {};
for (const record of records) counts[record.primaryAgent] = (counts[record.primaryAgent] ?? 0) + 1;
const assignCounts = {};
for (const [agent, items] of byAgent) assignCounts[agent] = items.length;

await writeFile(join(outDir, "baseline", "git-status.porcelain.txt"), porcelain);
await writeFile(join(outDir, "baseline", "deleted-files.json"), JSON.stringify(deletedMeta, null, 2));
await writeFile(join(outDir, "audit-progress.json"), JSON.stringify({
  phase: "cycle-a-inventory-complete-waves-not-started",
  baseline,
  branch: "master",
  startedAt: new Date().toISOString(),
  corpus: {
    files: records.length,
    unreviewed: records.filter((record) => record.reviewStatus === "unreviewed").length,
    reviewedEmpty: records.filter((record) => record.reviewStatus === "reviewed-empty").length,
    inventoryOnly: records.filter((record) => record.reviewStatus === "inventory-only").length,
    excludedSecret: records.filter((record) => record.reviewStatus === "excluded-secret").length,
    highRisk: records.filter((record) => record.highRisk).length,
    primaryCounts: counts,
    assignmentCounts: assignCounts,
  },
  git: {
    trackedChanges: porcelainModified,
    porcelainUntrackedEntries: porcelainUntracked,
    untrackedFiles: untracked.size,
    deletedFiles: deletedMeta.length,
    note: "An earlier 96 untracked figure counted every porcelain line because ? is a PowerShell wildcard. Corrected here.",
  },
  agents: Object.keys(AGENT_META).map((id) => ({ id, state: "not-launched", modelRequested: "grok-4.7-xhigh-fast" })),
  next: "Launch wave 1 (AGENT-01 through AGENT-10) on grok-4.7-xhigh-fast.",
}, null, 2));

const summary = {
  files: records.length,
  unreviewed: records.filter((record) => record.reviewStatus === "unreviewed").length,
  highRisk: records.filter((record) => record.highRisk).length,
  primaryCounts: counts,
  assignmentCounts: assignCounts,
  edges: edges.length,
  orphanCandidates: orphans.length,
  cycles: cycles.length,
  porcelainModified,
  porcelainUntracked,
  untrackedFiles: untracked.size,
  deleted: deletedMeta.length,
  possibleSecretFiles: records.filter((record) => record.possibleSecretLines.length > 0).map((record) => ({ path: record.path, lines: record.possibleSecretLines })),
};
await writeFile(join(outDir, "baseline", "inventory-summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
