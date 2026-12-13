# Delegation Doctrine

The planning, model-selection and spawn rules that the `dispatch-block` skill operates against.

## Planning and delegation

Break any implementation plan into discrete steps that can be delegated to sub-agents. Make
tasks non-overlapping, with clearly defined inputs and outputs. Avoid serial dependencies where
parallel execution is possible.

### Planner and coordinator models

Planning and coordination are separate roles (see the planning rule's "Session roles and their
models"). The **planning session** runs on `opus`: it reasons about the problem, designs the
approach and decomposes it into small blocks that a cheaper model can complete reliably. The
**coordinator** runs on `sonnet` at `medium` effort: it executes the approved plan and never
re-plans. Push as much execution as possible down to the cheapest model that can do each block
correctly; reserve expensive models for blocks that need them.

### Per-block model selection

Every block must state its model and effort, as chosen by the `rung` skill, plus a one-sentence
rationale referencing its complexity, risk or mechanical nature, e.g. "haiku: pure mechanical
rename across known files, no logic."

### Sub-agent blocks

Each block is a unit of work for a single sub-agent, runnable in parallel with the others:

| Field            | Description                                                                          |
| ---------------- | ------------------------------------------------------------------------------------ |
| **Title**        | Short descriptive name (gerund form, e.g. "Creating auth middleware").               |
| **Description**  | What the agent must accomplish, specific enough to execute without ambiguity.        |
| **Inputs**       | Files, symbols or context the agent needs to read or receive.                        |
| **Outputs**      | Files created or modified, tests added, artifacts produced.                          |
| **Model**        | The alias passed to the spawn call: `haiku`, `sonnet` or `opus`, with its effort.     |
| **Model Rationale** | One sentence justifying the choice.                                               |
| **Dependencies** | IDs of blocks that must complete first (`none` if independent).                      |

## Model and effort

Every block's model and effort come from the `rung` skill, which owns the mapping from a block to
a model tier and effort and how to drive the tool; nothing here restates it, so it cannot drift.
A model chosen by judgement alone is a defect: if rung is unavailable, stop and say so instead of
guessing.

Rules:

1. Pass the alias explicitly in the `model` field of every spawn call. Never leave it unset: an
   unset model inherits the parent's, so the model you recorded would not be the one that ran.
2. Record in the plan the alias you actually passed, and the effort the `rung` skill chose.
3. Never change a model the plan records. Go one tier up only when you had to run the `rung`
   skill yourself and its choice is ambiguous; under-powering a block risks output that is
   expensive to fix.
4. `fable` is never used unless the user explicitly asks for it.

## Delegation

Decomposing a plan is not enough: every block must actually be delegated, not executed inline
by the coordinator. Use the `dispatch-block` skill to produce the brief and spawn the worker,
so scope, branch/PR, model and standards stay consistent.

- **Agent tool:** `subagent_type: "block-worker"`, explicit `model`, and `isolation: "worktree"`
  when the block needs its own branch/PR.
- **Separate Claude Code sessions** (desktop `start_session`, or `claude` in a worktree) for
  blocks that need a full session.
- All execution is local. Respect a concurrency budget: at most 2 heavy sessions at once, stagger
  launches, and let surplus independent blocks queue as `pending`, spawning the next as a worker
  finishes. Raising the budget slows every session, including the coordinator's.
- Reserve the coordinator for integration, and keep work needing special local access (a
  connected cluster context, credentials) in a worker that has it.
