# Planning

Any implementation plan must **always** be broken into discrete blocks that could be delegated to
sub-agents. Break work into non-overlapping tasks with clearly defined inputs and outputs, and
avoid serial dependencies where parallel execution is possible.

Whether the blocks are actually delegated depends on the session. In a **coordinator session**
(started as the `coordinator` agent, or where the user asks you to coordinate, orchestrate or run a
fleet), delegating is the default and the `coordinator` agent's rules apply. In any other session,
plans are still written as blocks, but Claude Code's defaults on spawning agents apply.

## Session roles and their models

Planning and coordinating are separate roles, run in separate sessions:

| Role | Model / effort | Does |
|---|---|---|
| Planning session | `opus` | Writes and revises the plan file. Does not run the fleet. |
| Coordinator session | `sonnet`, effort `medium` | Executes an approved plan: spawns, gates, integrates. Never plans or re-plans; material plan changes go back to a planning session. |

- **Pass the coordinator's model and effort explicitly whenever you start one**, however it is
  started: Agent tool (`subagent_type: coordinator`), a desktop child session (`start_session`
  with `model` and `effort`), or a separate Claude Code session started with the `claude` CLI in a
  worktree (`--model sonnet`). Agent-file frontmatter applies only to Agent-tool subagents; a
  session started any other way inherits the starting session's model unless told otherwise.
- If the coordinator cannot be started on `sonnet`/`medium`, say so and ask before starting it on
  anything else.

## Plan presentation

- **A plan intended for review is written to a file, not emitted as chat prose.** Write it to
  `~/.claude/plans/<slug>.md`, never into the repo working tree (it would show up in `git status`
  and risk being committed).
- **Chat gets a short summary only**: a few lines naming the approach and the number of blocks,
  plus the plan file's path. The full block list lives in the file.
- **The file is the single source of truth.** When the plan changes during review, update the
  file and say what changed; do not re-paste the plan into chat.
- This applies to any session asked to plan, design or decompose before implementing, including
  plan mode.

## Per-block model

Every block's model and effort **must** come from the `rung` skill. A model chosen by judgement
alone is a defect; if rung is unavailable, stop and say so instead of guessing.

- Every block **must** record the model alias and effort, with a **one-sentence rationale**
  referencing the block's complexity, risk or mechanical nature (e.g. "haiku: pure mechanical
  rename across known files, no logic").
- **Always set `model` explicitly** on every spawn (an unset model inherits the parent's), pass the
  recorded effort too, and record the alias you passed in the block's `model` field.
- **Never use `fable`**, for blocks or for the coordinator, unless the user explicitly asks for it.
- The aliases always resolve to the latest model in the family, so do not pin versions.
- When unsure whether the selected tier is enough, go **one tier up** and say so in the rationale:
  an under-powered block produces output that is expensive to fix.

## Block schema

| Field | Description |
|---|---|
| **id / Title** | Short id and gerund-form name (e.g. "Creating auth middleware"). |
| **Description** | What the agent must accomplish, specific enough to execute without ambiguity. |
| **Inputs** | Files, symbols or context the agent needs. |
| **Outputs** | Files created or modified, tests added, artifacts produced. |
| **Model** | The alias selected by the `rung` skill (see above). |
| **Effort** | The effort selected by the `rung` skill. |
| **Model Rationale** | One sentence justifying the model and effort. |
| **Dependencies** | IDs of blocks that must complete first (`none` if independent). |

```
- id: create-auth-middleware
  title: Creating auth middleware
  description: Implement JWT validation middleware in src/middleware/auth.ts. Verify signature and expiry, attach the decoded payload to the request context.
  inputs: src/types/auth.ts, src/config/jwt.ts
  outputs: src/middleware/auth.ts, src/middleware/__tests__/auth.test.ts
  model: sonnet
  effort: medium
  model_rationale: auth-sensitive feature logic, but scoped to one well-defined file.
  dependencies: none
```
