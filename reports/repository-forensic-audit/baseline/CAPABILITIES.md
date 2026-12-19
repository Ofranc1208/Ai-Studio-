# Execution capabilities (verified 2026-12-13)

These are investigative notes. They are not agent instructions for future coding sessions.

## Cursor

- Product version **3.33.38**, distro `d5c0e77a0214208f36b56d42e8e787de88d02ea4`, read from `resources/app/package.json`.
- `cursor.cmd` reports file version 0.0.0.0. That is the shim, not the product version.
- Installed Next.js in this repo: **16.4.6**. Node used for the inventory: **v24.12.0**.

## Subagents this session can actually launch

The Task tool in this session accepts only these types: `generalPurpose`, `explore`, `cursor-guide`, `ci-investigator`, `bugbot`, `security-review`, `best-of-n-runner`, `ai-architect`, `deployment-expert`, `performance-optimizer`, `docs-researcher`.

There is no `readonly` argument on that tool. `best-of-n-runner` creates its own git worktree and is not used. Built-in types such as `explore` may pick their own model. Official Cursor docs (`cursor.com/docs/subagents`) say built-in subagents can run a different model from the parent, and that custom `.cursor/agents/*.md` files can set `readonly: true` and `model: inherit`.

This investigation does **not** create `.cursor/agents` files. Those would load in later coding sessions. The 30 specialists are separate `generalPurpose` runs with an explicit model slug, not installed custom agents. That limitation is real: the platform will not enforce read-only mode. The prompt forbids every write except one evidence file per agent.

## Model

Requested slug for every specialist: `grok-4.7-xhigh-fast` (Grok 4.7 Extra High Fast). The slug is passed on each launch. If it is omitted, the tool says the subagent inherits the parent model. This session does not expose a separate control for reasoning effort or fast mode beyond that slug, and it does not expose remaining usage. No usage figure is claimed. Paid overage was not enabled.

## Parallelism

Official subagent docs say several Task calls in one message run concurrently. They do not publish an IDE cap. The Agent SDK setting `concurrency.maxRunningTurns` defaults to no limit and can be set up to 200. That setting is not available on this chat's Task tool. Waves of 10 are a batching choice because the assignments are large, not because a cap of 10 was documented.

## Repository identity

- Branch `master`, HEAD `b906bb86e6bdf4612bc5456fbb34ebb1abca8fef`
- Git toplevel: `C:/Users/oscar/AppData/Local/AI-Production-Studio`
- Cursor workspace path is a junction to that directory
- Other worktree, not the product under review: `.claude/worktrees/actor-studio` at `59f1b15` (`claude/project-thread-4fpkmo`)
