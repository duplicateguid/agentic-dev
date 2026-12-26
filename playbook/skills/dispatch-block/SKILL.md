---
name: dispatch-block
description: "Dispatch a discrete block of work to a sub-agent: a `block-worker` subagent (Agent tool) or a separate Claude Code session. Expands an input (a GitHub sub-issue number, or a free-form block spec from a decomposed plan) into a complete, standardized brief with scope, definition of done, branch/PR target, the model and effort chosen with the `rung` skill, and engineering standards, then spawns the worker. Use this skill whenever handing a unit of work to a sub-agent, kicking off a block worker, or fanning out the blocks of a larger implementation."
argument-hint: "<issue-number | block-id> [epic-number] [model]"
---

# Dispatch a Block of Work

Standardize how a single block of work is handed to a sub-agent so workers start fully
scoped instead of being briefed by hand each time. Works for two input shapes:

- **Issue-backed block**: a GitHub sub-issue of an epic.
- **Plan-backed block**: a sub-agent block from a decomposed plan (see
  [`references/delegation-doctrine.md`](references/delegation-doctrine.md)), with no GitHub
  issue yet.

Either way it produces the right-verbosity brief and spawns the worker.

## Prerequisites

- The `block-worker` agent must be installed (in the user's or the project's `agents/`). Spawn it
  by its bare name.
- The `rung` skill must be installed, with `rung >= 0.4.0` on `PATH`. It selects every block's
  model and effort (step 3). If rung is unavailable, stop and say so instead of guessing.
- [`references/delegation-doctrine.md`](references/delegation-doctrine.md) defines the rules this
  skill operates against. See also
  [`references/sub-agent-patterns.md`](references/sub-agent-patterns.md) for fan-out,
  time-boxing and result shape, and [`references/output-hygiene.md`](references/output-hygiene.md)
  for raw-capture handling.

## Use when

- The coordinator is fanning out the sub-agent blocks of a larger change.
- A GitHub sub-issue needs a `block-worker` to implement it.
- The user invokes `/dispatch-block <issue-number | block-id> [epic-number] [model]`.

Prefer this skill over hand-writing kickoff messages.

## Inputs

- **target** (required): a GitHub issue number or a block id/spec from the plan.
- **epic-number** (optional, issue path): the parent tracking issue. If omitted, discover it from the sub-issue body.
- **model** (optional): `haiku`, `sonnet` or `opus`, with its effort, as already chosen by the `rung` skill and recorded in the plan. If omitted, obtain it in step 3. Always pass the alias explicitly in the spawn call; an unset model inherits the parent's, so a recorded model would be fiction. Never change a model the plan records; go one tier up only when you had to run the `rung` skill yourself (step 3) and its choice is ambiguous. Never use `fable` unless the user explicitly asks for it.

## Workflow

1. **Gather scope.**
   - *Issue-backed:* run `gh issue view <n> --json number,title,body,labels,url` (and the epic if given) and quote the real acceptance criteria and code pointers. Do not invent scope.
   - *Plan-backed:* read the block's `description`, `inputs` and `outputs` from the plan and use them verbatim as the scope.
2. **Resolve the parent** (issue path) if not supplied: look for a `Parent`, `Epic`, `Tracked by` or `#<n>` reference.
3. **Invoke the `rung` skill (required).** Every block's model and effort must come from the `rung` skill; a model chosen by judgement alone is a defect. If the plan records the `rung` skill's choice for this block and the block's descriptor is unchanged, pass it as recorded without re-running rung. Invoke the skill when there is no recorded choice, when the descriptor changed, or on a retry (set `attempt` and `prior_failure` so rung escalates). Record rung's profile, model and effort with a one-sentence rationale (complexity, risk, mechanical nature) in the plan and in the brief, and make sure the alias recorded matches the one you pass to the spawn call. If rung is unavailable, stop and say so instead of guessing.
4. **Choose the spawn mechanism** (see below).
5. **Emit the brief** using the template below, fully expanded (no placeholders). Default branching: cut from `main`/`master`, PR targets the same base. Name the block's branch `block/<plan>-<id>` (the planning rule's "Branch names"), never `feat/...`. Conventional commits and a conventional-commit PR title. Every section of the template must appear and be filled in. Keep the brief lean, which means only this: do not restate the engineering standards the `block-worker` agent already carries. The template's sub-agent `rung` line stays.
6. **Spawn the worker.** Honor the concurrency budget (at most 2 heavy sessions at once) and stagger launches. Blocks beyond the budget stay `pending` until a worker finishes; generate one brief each when fanning out, but do not spawn them all at once.

## Spawn mechanisms

- **Agent tool (default).** Call the Agent tool with `subagent_type: "block-worker"`, an explicit `model` (`haiku` / `sonnet` / `opus`), the effort the `rung` skill chose, and the brief as `prompt`. Add `isolation: "worktree"` when the block needs its own branch/PR so parallel workers do not collide in one checkout. Use `run_in_background` for blocks that run alongside other work, and wait for the completion notification rather than polling.
- **Separate Claude Code session.** For a block that needs a full session of its own (long-running, interactive, or its own worktree/branch), start a separate Claude Code session (desktop `start_session`, or `claude` in a worktree) with the same brief as its first message, and the same model and effort set explicitly.
- All blocks run locally. Reserve the coordinator session for integration, and keep work that needs special local access (a connected cluster context, credentials) in a worker that has that access.

## Brief template

The first line must be exactly `Block <id>`: rung's spawn check matches a spawn to its block by the
first line of the kickoff prompt. For an issue-backed block with no plan id, use the issue
number with an `issue-` prefix as the id (`Block issue-<ISSUE>`); the id must start with a
letter or digit.

```
Block <BLOCK-ID>

You own <#ISSUE | block BLOCK-ID> (<SHORT-CODE>) of <epic #EPIC | plan "PLAN NAME"> in <owner/repo>.

Model: <haiku | sonnet | opus>, effort <effort>, rung profile <profile> - <one-sentence rationale>.

Scope / definition of done:
- <bullet the acceptance criteria / block outputs, quoted from the issue or plan>
- <concrete file/area pointers>

Branch & PR:
- Cut your branch `block/<PLAN>-<ID>` from latest `main` (rebase if it drifts); open your PR targeting `main`.
- Conventional commits; conventional-commit PR title; link the issue (Closes #<ISSUE>, if any) and reference the epic/plan.

Engineering standards (non-negotiable):
- Follow the block-worker engineering standards. If the worker is a plain/default agent
  without that persona, spell out the list below instead.
- Validate/build with the repo's own validation task, never raw toolchain commands. Check the
  Taskfile, Makefile, README/CONTRIBUTING and CLAUDE.md; use a task such as `task dev` only if
  the Taskfile actually defines it. Everything must pass before you open the PR.
- >=85% coverage on new/changed code; keep cognitive complexity < 15 (extract helpers if needed).
- Table-driven tests for multi-input scenarios; use a per-test temp dir (`t.TempDir()` in Go) for any filesystem writes.
- Handle all return values (explicit `_, _ =` for intentional discards); exhaustive `switch` on typed/iota enums.
- Update affected docs (README/godoc/doc files) as part of the change.
- If you fan out sub-agents of your own, choose each one's model and effort with the `rung` skill.

First: confirm scope (run `gh issue view` if issue-backed), explore the code, then produce a short plan before implementing.
Report back when the PR is open (or if you hit a blocker).
```

## Notes

- Keep each brief self-contained: a worker must execute it without further clarification.
- When fanning out multiple blocks, stagger launches within the concurrency budget and queue the surplus as `pending`.
