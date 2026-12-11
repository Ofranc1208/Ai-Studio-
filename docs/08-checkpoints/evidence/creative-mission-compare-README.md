# Creative mission A / P / C comparison (owner-run only)

**Do not run from CI or agent automation.** Oscar authorizes the 12 paid calls (~$0.36) after verifying this folder’s captured requests.

## Configurations

| Config | System + user fixtures |
|--------|-------------------------|
| **A** | Recorded cobbler Inspire request (unchanged) |
| **P** | Corrected mission + corrected title-only history |
| **C** | Corrected mission + old cobbler history (isolates history effect) |

Four repeats each → 12 calls max. Model: `gpt-6.2-astra`, effort `low`, cap `2000`.

## Setup

1. Create `docs/08-checkpoints/evidence/creative-mission-compare-<date>/tests/` with `A.system.txt`, `A.user.txt`, `P.*`, `C.*`.
2. Capture **P** from the fixture harness or mocked Inspire assembly after the mission correction ships.

## Run (PowerShell, project root)

```powershell
$env:OPENAI_API_KEY = ((Select-String -Path .env.local -Pattern '^OPENAI_API_KEY=').Line -replace '^OPENAI_API_KEY=','').Trim('"')
node scripts/creative-mission-compare.mjs "docs/08-checkpoints/evidence/creative-mission-compare-<date>"
Remove-Item Env:OPENAI_API_KEY
```

Outputs land in `<folder>/raw/*.json` and `<folder>/tests-log.txt`. Requests are saved **without** the API key. Grade stories manually (editorial relevance, originality, education, storytelling, entertainment)—not Sol alone.

**Pass:** ≥3/4 **P** stories in the core universe; no **P** outside the universe; **A** vs **P** clearly different.