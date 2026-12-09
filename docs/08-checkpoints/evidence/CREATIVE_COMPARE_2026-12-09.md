# Creative comparison evidence — 2026-12-09

Captured execution, not a rerun and not a production protocol.

| Record | What it is |
|---|---|
| `creative-compare-2026-12-09.json` | Stdout of the one completed run. 24 rows, costs, protocol hashes, preflight reserves, and model replies. |
| `creative-compare-harness-2026-12-09.txt` | The original script bytes, including the experimental Luna and Sol texts. Stored as text so it is not compiled or run. |

The JSON does not contain the full protocol bodies. Those live only in the frozen harness. Hashes below were computed by that harness and stored in the JSON.

## Captured totals

- Run id: `creative-compare-2026-12-09`
- Calls: 24 of 24. `stopped` is null.
- Spent: $0.141672. Worst-case sum reserved before the calls: $0.737492.
- Preflight models: Luna `gpt-6-luna`, Sol `gpt-6.2-sol`.
- Protocol hashes (16 hex characters, a prefix of SHA-256, not the full digest): current Luna `f804ca6690223eff`, proposed Luna `53e504ed46befee0`, current Sol `386b8cf83fffc33f`, proposed Sol `fa44f58ddb621171`.

## What the run supported

Proposed Luna was not adopted. On the specific source it returned three paraphrases of one serving-size idea. Proposed Sol was more stable when topic order reversed, and its displayed explanation matched the calculated winner in that sample. That sample is eight Luna calls and sixteen Sol calls. It does not prove an engagement gain.

Production instructions remain `docs/reference/05-topic-selection.md` and `docs/reference/12-topic-evaluation.md`.
