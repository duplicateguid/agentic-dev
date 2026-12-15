+++
title = "Running a fleet"
description = "The path from a request to a merged change, with a worked example."
icon = "rocket_launch"
draft = false
toc = true
weight = 162
+++

This page follows one change from request to merge under the [playbook](../). The example is a
made-up request, "add a `--since` flag to the report command and document it", split into two
blocks: `B1` implements the flag and `B2` documents it. [Install the playbook](../install/) first.

## 1. Plan

Open a planning session on `opus` and ask it for a plan:

```bash
claude --model opus
```

Under the `planning` rule it writes `~/.claude/plans/since-flag.md`, not the repository, and replies
with a short summary and the path. The plan splits the work into blocks. Each block records its
title, description, inputs, outputs, dependencies, model, effort and a one-sentence reason for the
model. The plan also names the integration branch, here `feat/since`.

## 2. Size each block with rung

The session describes each block to `rung`, which returns its model and effort. Keep the
descriptors in a file beside the plan, because the audit reads it at the end. For this example,
`~/.claude/plans/since-flag.blocks.json` holds:

```json
[
  {
    "id": "B1",
    "title": "Adding the --since flag",
    "work_kind": "implement",
    "writes_code": true,
    "verifier": "unit_tests",
    "spec_precision": "clear",
    "novelty": "adapt_pattern",
    "risk_domains": [],
    "independent_seams": 1,
    "est_context_tokens": 30000,
    "depth": 0,
    "attempt": 0,
    "integration_branch": "feat/since"
  },
  {
    "id": "B2",
    "title": "Documenting the --since flag",
    "work_kind": "docs",
    "writes_code": true,
    "verifier": "lint_build",
    "spec_precision": "clear",
    "novelty": "pattern_exists",
    "risk_domains": [],
    "independent_seams": 1,
    "est_context_tokens": 10000,
    "depth": 0,
    "attempt": 0,
    "integration_branch": "feat/since",
    "depends_on": ["B1"]
  }
]
```

```bash
rung plan --file ~/.claude/plans/since-flag.blocks.json --target claude
```

The result is:

| ID | Title | Unit | Location | Pattern | Runs as (model / effort) | Rule | PR target | Deps |
|---|---|---|---|---|---|---|---|---|
| B1 | Adding the --since flag | child_session | local | single | sonnet / medium | R8.2 | feat/since | - |
| B2 | Documenting the --since flag | child_session | local | single | sonnet / medium | R8.2 | feat/since | B1 |

The plan records both as `sonnet` at medium effort. Read it and approve it before going on. See
[Model selection with rung](../rung/) for what the fields mean.

## 3. Coordinate

Start a separate session for the coordinator, passing its model and effort:

```bash
claude --worktree since-coordinator --agent coordinator --model sonnet --effort medium
```

Tell it to execute `~/.claude/plans/since-flag.md`. The `coordinator` does not write the code or
redesign the plan: a finding that needs a material change goes back to a planning session.

## 4. Dispatch

The coordinator hands each block over with `dispatch-block`, which can also be invoked as
`/dispatch-block B1`. It writes a complete brief and spawns a `block-worker` with the model and
effort the plan records. The brief's first line is exactly `Block <id>`, which is how the audit
matches a spawn to its block:

```text
Block B1

You own block B1 of plan "since-flag" in owner/repo.

Model: sonnet, effort medium, rung profile P2 - ...
```

`B2` depends on `B1`, so it stays `pending` until `B1` is in the integration branch. Independent
blocks run side by side, at most two heavy sessions at once.

## 5. Implement

Each worker cuts its branch from `feat/since`, stays within its block, runs the repository's own
validation task, opens a pull request against `feat/since` and reports back. It does not merge.

## 6. Check the fleet

The coordinator applies `fleet-checks` throughout:

- **Before reporting status:** name the evidence, such as a branch, a pull request or new turns. A
  spawned worker is not yet a started block.
- **Before starting a dependent block:** confirm the dependency is in the base tree. For `B2`:

  ```bash
  git fetch origin feat/since
  git log --oneline -5 origin/feat/since
  ```

- **Before opening or merging a pull request:** rebase onto the current base and run validation
  again.
- **Before merging:** establish who may merge. Merging is never the default.
- **Before you go offline:** schedule the next check and make sure no worker waits on a decision
  from you. Going offline grants no authority to merge.

## 7. Review

With both blocks merged into `feat/since`, run the `reviewer` over the integrated diff before
opening the pull request to `main`. For example, tell the coordinator: "Run the reviewer agent on
`git diff main...feat/since`". The `reviewer` reads only; the coordinator sends each finding back to
the block that owns the file.

## 8. Audit

Once that pull request is ready (not a draft, checks passed and threads resolved), compare what the
coordinator spawned with what the plan's blocks call for. Preview first, with the coordinator's
session id:

```bash
rung audit --dry-run --source claude --session SESSION_ID \
  --blocks ~/.claude/plans/since-flag.blocks.json --pr owner/repo#12
```

Without `--dry-run` it posts the report as a comment on the pull request and keeps that comment up
to date. Then merge, if you have decided who does.
