+++
title = "Workshop practice repository"
description = "The practice repository in practice/ and how its seeded bugs are verified."
icon = "bug_report"
draft = false
toc = true
weight = 340
+++

This page documents the practice repository in `practice/` and how its seeded bugs are verified.
It is for facilitators and maintainers.

The causes, reference fixes and review notes for each exercise are not on this site. They live in
the repository's [`answers/` folder](https://github.com/duplicateguid/agentic-dev/tree/main/answers),
outside both the docs and `practice/`. Learners can open it if they want to, but they learn nothing
from the workshop by doing so.

## Layout

| Path | Contents |
| --- | --- |
| `practice/easy/` | `shipping.py` and its tests. |
| `practice/hard/` | `catalog.py`, `pricing.py`, `checkout.py` and their tests. |
| `practice/story/` | The capstone story: a gift counter's till, shelf labels and their tests. |
| `practice/tools/` | The maintainers' verifier and its tests. |

Everything uses the Python 3 standard library. `practice/README.md` holds the learner instructions.

Learners also need `rung` 0.4.0 or later on their `PATH` and `rung skill install`: section 00 of the
workshop states it, because the clone's rules ask every session to take its model choices from
`rung`.

## Practising under the playbook

A learner's clone runs under the playbook: `.claude/rules/`, `.claude/agents/` and
`.claude/skills/` are tracked links into `playbook/`, so every session loads its five rules and
has `coordinator`, `block-worker` and `reviewer`. The exercises install nothing. Learners add their
own files beside the linked ones; a role file must never be named after a playbook agent, because
saving it into `.claude/agents/` writes through the link and overwrites `playbook/agents/`.
`tests/test_acts_pilot_basics.py` checks that sections 00 to 02 never ask for a file whose path
already exists under `.claude/`.

## Tasks

Run these from the repository root.

| Task | Purpose |
| --- | --- |
| `task practice:test` | What learners run. Fails on exactly the seeded tests (one each in `easy/` and `hard/`, five in `story/`) until the exercises are done. |
| `task practice:test-story` | The capstone's verifier: only the tests in `practice/story/`. Arguments after `--` go to `unittest`, for example `-- -k label`. |
| `task practice:verify` | Passes only on an unfixed tree: the seeded tests fail, nothing else fails or is skipped, and every practice module has at least 85% line coverage. |
| `task practice:reset` | Stashes uncommitted changes under `practice/easy/`, `practice/hard/` and `practice/story/`, including new files, under a message with the branch, process id and time, and prints the entry. The stash list is shared between worktrees: restore with `git stash apply --index` on that entry as `practice/README.md` describes, never a bare `git stash pop`. |

Coverage comes from the standard library's `trace` module. `verify` fails on a fixed tree, so do
not commit a learner's fix to the branch that others start from.

## Changing the exercises

If you rename a seeded test or add a bug, update `SEEDED_FAILURES` in
`practice/tools/verify_practice.py` and the reference fixes in `answers/`. Keep module file names
unique across `practice/`, because `trace` reports coverage by module name.
