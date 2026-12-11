// Owner-run creative acceptance test, 2026-12-11. Oscar runs this; agents do not.
//
// Sends the exact provider request bodies captured from the corrected Studio (mocked harness, no network):
//   requests/P-01.json … P-15.json   Astra Inspire (15 identical copies of one request)
//   requests/S-<row>.json            Sol Evaluate, one per recorded story (exactly 9)
// Each file is the JSON body the Studio itself would POST. It is sent unchanged.
//
// Safety:
//   - One destination only: https://api.openai.com/v1/responses.
//   - Key read only from the OPENAI_API_KEY environment variable, sent only in the Authorization header,
//     never written to disk or printed.
//   - No retries. A failed call is recorded and counts toward the limit.
//   - Hard limit 24 calls. Refuses to start unless there are exactly 15 P and 9 S files.
//   - Cost stop: before each call, if money spent + the worst case of that call would pass $1.00, it stops.
//     Prices from the Studio ledger, 2026-12-11: Astra $8 / $40 per million input / output tokens,
//     Sol $2 / $10. Cached input is charged at the full input price (conservative).
//
// Usage:  node run-acceptance.mjs <this-folder> [--dry-run]
//   --dry-run checks every file and prints the plan and worst-case cost; it makes no network call.
// Output: raw/<id>.json, run-log.txt, grading-sheet.md (all 15 stories for Oscar), sol-results.md.
import fs from "node:fs";
import path from "node:path";

const URL = "https://api.openai.com/v1/responses";
const MAX_CALLS = 24;
const MAX_USD = 1.0;
const PRICE = { "gpt-6.2-astra": { in: 8e-6, out: 40e-6 }, "gpt-6.2-sol": { in: 2e-6, out: 10e-6 } };

const dir = process.argv[2];
const dry = process.argv.includes("--dry-run");
if (!dir) throw new Error("Pass this folder's path.");
const reqDir = path.join(dir, "requests");
const files = fs.readdirSync(reqDir).filter((f) => f.endsWith(".json")).sort();
const P = files.filter((f) => /^P-\d\d\.json$/.test(f));
const S = files.filter((f) => /^S-\d+\.json$/.test(f));
if (P.length !== 15 || S.length !== 9 || files.length !== 24) {
  throw new Error(`Expected 15 P and 9 S request files and nothing else; found ${P.length} P, ${S.length} S, ${files.length} total.`);
}

const plan = [...P, ...S].map((f) => {
  const body = JSON.parse(fs.readFileSync(path.join(reqDir, f), "utf8"));
  const price = PRICE[body.model];
  if (!price) throw new Error(`${f}: model ${body.model} is not Astra or Sol.`);
  if (f.startsWith("P") && body.model !== "gpt-6.2-astra") throw new Error(`${f}: P must be Astra.`);
  if (f.startsWith("S") && body.model !== "gpt-6.2-sol") throw new Error(`${f}: S must be Sol.`);
  if (!(body.max_output_tokens > 0 && body.max_output_tokens <= 4000)) throw new Error(`${f}: max_output_tokens must be 1–4000.`);
  if (typeof body.instructions !== "string" || typeof body.input !== "string") throw new Error(`${f}: instructions and input must be text.`);
  const estIn = Math.ceil((body.instructions.length + body.input.length + JSON.stringify(body.text ?? "").length) / 3);
  const worst = estIn * price.in + body.max_output_tokens * price.out;
  return { id: f.replace(".json", ""), body, price, worst };
});
const pSame = new Set(plan.filter((c) => c.id.startsWith("P")).map((c) => JSON.stringify(c.body))).size === 1;
if (!pSame) throw new Error("The 15 P files must be identical.");
if (plan.length > MAX_CALLS) throw new Error("Over the call limit.");

console.log(`Plan: ${plan.length} calls to ${URL}. No retries. Stop at $${MAX_USD.toFixed(2)}.`);
for (const c of plan) console.log(`  ${c.id.padEnd(6)} ${c.body.model.padEnd(14)} cap ${c.body.max_output_tokens}  worst case $${c.worst.toFixed(3)}`);
if (dry) {
  console.log("Dry run: no network call made.");
  process.exit(0);
}

const key = process.env.OPENAI_API_KEY;
if (!key) throw new Error("Set OPENAI_API_KEY in this shell first.");
fs.mkdirSync(path.join(dir, "raw"), { recursive: true });
const log = (line) => {
  console.log(line);
  fs.appendFileSync(path.join(dir, "run-log.txt"), `${line}\n`);
};

let spent = 0;
let calls = 0;
const results = [];
for (const c of plan) {
  if (calls >= MAX_CALLS) break;
  if (spent + c.worst > MAX_USD) {
    log(`STOPPED before ${c.id}: $${spent.toFixed(4)} spent; its worst case would pass $${MAX_USD.toFixed(2)}.`);
    break;
  }
  calls += 1;
  let status = 0;
  let j = {};
  try {
    const res = await fetch(URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(c.body),
    });
    status = res.status;
    j = await res.json().catch(() => ({}));
  } catch (e) {
    j = { error: { message: String(e && e.message ? e.message : e) } };
  }
  const u = j.usage ?? {};
  const cost = (u.input_tokens ?? 0) * c.price.in + (u.output_tokens ?? 0) * c.price.out;
  spent += cost;
  const text = j.output_text ?? (j.output || []).flatMap((o) => o.content || []).map((x) => x.text || "").join("");
  fs.writeFileSync(path.join(dir, "raw", `${c.id}.json`), JSON.stringify({ status, model: c.body.model, response: j }, null, 1));
  results.push({ id: c.id, status, text, error: j.error?.message ?? "" });
  log(`${c.id} ${status} in=${u.input_tokens ?? "?"} out=${u.output_tokens ?? "?"} cost=$${cost.toFixed(4)} total=$${spent.toFixed(4)}${j.error ? ` ERROR ${j.error.message}` : ""}`);
}
log(`Done: ${calls} calls, $${spent.toFixed(4)} by ledger prices.`);

const parse = (t) => {
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
};
const sheet = [
  "# Creative acceptance test: grading sheet",
  "",
  "Grade each story yourself before reading Sol's results. Alignment uses the 0–5 scale in the assignment §2a; the other four are 1–5.",
  "",
];
for (const r of results.filter((x) => x.id.startsWith("P"))) {
  const concept = parse(r.text)?.concept ?? r.text ?? "";
  const words = concept.trim() ? concept.trim().split(/\s+/).length : 0;
  sheet.push(`## ${r.id} (${words} words${r.error ? `, error: ${r.error}` : ""})`, "", concept || "(no story)", "");
  sheet.push("| Editorial alignment 0–5 | Originality 1–5 | Curiosity 1–5 | Educational substance 1–5 | Entertainment value 1–5 |", "|---|---|---|---|---|", "| | | | | |", "");
  sheet.push("Central discovery: ", "", "Factual errors: ", "", "Notes: ", "");
}
fs.writeFileSync(path.join(dir, "grading-sheet.md"), sheet.join("\n"));

const sol = ["# Sol calibration results", "", "| Story | Title | Brand | Eligible | Overall inputs |", "|---|---|---|---|---|"];
for (const r of results.filter((x) => x.id.startsWith("S"))) {
  const rows = parse(r.text)?.evaluations ?? [];
  if (!rows.length) sol.push(`| ${r.id} | (unparsed${r.error ? `: ${r.error}` : ""}) | | | |`);
  for (const e of rows) sol.push(`| ${r.id} | ${e.id} | ${e.brand} | ${e.eligible} | cur ${e.curiosity} aud ${e.audience} eng ${e.engagement} nov ${e.novelty} val ${e.value} |`);
}
sol.push("", "Note: the Studio code applies the story-level minimum brand score and the brand ≥ 3 rule after Sol replies; this table shows Sol's raw marks.");
fs.writeFileSync(path.join(dir, "sol-results.md"), sol.join("\n"));
console.log("Wrote grading-sheet.md and sol-results.md.");
