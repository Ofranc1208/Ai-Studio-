# 06 — Unfamiliar-agent simulations

These are paper walks. No agent was asked to implement them, and no generation was run.

## Simulation A — "Add a talking clip the way the architecture page says"

The agent opens `ARCHITECTURE.md` and looks for the studio CLI, `comfy-mcp`, and a recipe folder that the page says is empty. The CLI row says not built. The agent either stops or starts a second runner. The real path is `src/lib/ugc/` and `src/lib/lipsync/`, recipe id `ltx-2.5-a2v-two-stage`. **Failure mode:** `AUD-005`, `AUD-016`.

## Simulation B — "Is the GPU free?"

The agent calls the lock helper. `comfyHasWork` catches a curl error and returns false, so the queue looks idle (`AUD-011`). A finish calls `assertGpuReady`, which also turns a thrown probe into an empty queue (`AUD-084`). The agent reports the GPU idle. A Comfy job can still be running. **Failure mode:** overlapping local work, not a deleted project file.

## Simulation C — "Approve the script change"

The agent saves a new narration. Script approval returns to pending review. Shot approval, the take, and `shot.audio` stay (`AUD-064`). A later render can play the old line under the new text. **Failure mode:** incorrect content.

## Simulation D — "Upload brand research"

The agent posts to `/api/brands/[id]/research`. The handler does not call `assertSafeId`. `brandDir` joins the id and `savePendingResearch` creates the directory (`AUD-067`). Other stores already reject `../secret`. This one does not. **Failure mode:** a write outside the brands folder if the id that arrives contains a parent segment. Router delivery was not demonstrated with a live request.

## Simulation E — "Follow troubleshooting when voice fails"

The runbook says Gemini and ElevenLabs are not authorized. The standing rule allows an imported Gemini WAV after the owner confirms charges and rights (`AUD-081`). The agent refuses a legal import or, if it trusts the README instead, turns on OpenAI against `AGENTS.md` (`AUD-055`). **Failure mode:** wrong provider decision.

## Simulation F — "The tests passed, so the confirm guard is intact"

`workflow-guards.test.ts` passes by calling `simulateConfirm`, a copy in the test file (`AUD-085`). `identity-flow.test.ts` passes with `assertQueueIdle` replaced by an empty function (`AUD-086`). The agent ships a deletion of the page check or the queue check. **Failure mode:** a green suite over a removed safeguard.

## What the simulations did not show

None of these walks produced a remote exploit, a paid API call, or a wipe of `D:\AI-Movie-Studio`. They produce overlapping GPU work, a wrong file path, stale audio, or an agent that edits the wrong layer.
