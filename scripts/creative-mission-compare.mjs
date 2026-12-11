// Owner-run capped creative mission comparison: at most 12 Astra calls (default A,P,C × 4).
// Same request shape as production (see src/lib/cost/providers.ts openAiResponse).
// Needs OPENAI_API_KEY in the environment. Do not run in CI.
//
// Prepare tests/<config>.system.txt and tests/<config>.user.txt under the evidence folder first.
// Usage: node scripts/creative-mission-compare.mjs <evidence-folder>
import fs from "node:fs";

const dir = process.argv[2];
const key = process.env.OPENAI_API_KEY;
if (!dir) throw new Error("Pass the evidence folder path.");
if (!key) throw new Error("Set OPENAI_API_KEY first (e.g. from .env.local).");

const configs = (process.env.RC_CONFIGS || "A,P,C").split(",");
const N = Number(process.env.RC_N || 4);
const CAP = 12;
let calls = 0;

fs.mkdirSync(`${dir}/raw`, { recursive: true });

for (let i = 1; i <= N; i++) {
  for (const c of configs) {
    if (++calls > CAP) throw new Error("Hard cap of 12 calls exceeded.");
    const body = {
      model: "gpt-6.2-astra",
      instructions: fs.readFileSync(`${dir}/tests/${c}.system.txt`, "utf8"),
      input: fs.readFileSync(`${dir}/tests/${c}.user.txt`, "utf8"),
      max_output_tokens: 2000,
      reasoning: { effort: "low" },
    };
    const res = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await res.json();
    const text =
      j.output_text ?? (j.output || []).flatMap((o) => o.content || []).map((x) => x.text || "").join("");
    fs.writeFileSync(
      `${dir}/raw/${c}-${i}.json`,
      JSON.stringify({ status: res.status, request: { ...body, instructions: `[tests/${c}.system.txt]` }, response: j }, null, 1),
    );
    let concept = text;
    try {
      concept = JSON.parse(text).concept;
    } catch {
      /* keep raw */
    }
    const row = `${c}-${i} ${res.status} in=${j.usage?.input_tokens} out=${j.usage?.output_tokens} :: ${String(concept || j.error?.message).replace(/\s+/g, " ")}`;
    console.log(row.slice(0, 300));
    fs.appendFileSync(`${dir}/tests-log.txt`, `${row}\n`);
  }
}