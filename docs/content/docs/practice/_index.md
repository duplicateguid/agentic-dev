+++
title = "Practice"
description = "Do the workshop's hands-on exercises on the practice repository."
icon = "exercise"
draft = false
toc = true
weight = 140
+++

This page is for someone doing the workshop's exercises. They run on a small Python project with
seeded bugs, in `practice/`. It is described in `practice/README.md`.

## The three exercises

| Folder | Track | Workshop section | What it holds |
| --- | --- | --- | --- |
| `practice/easy/` | Pilot | 01, single session | Shipping charges, with one bug to fix in a single Claude Code session. |
| `practice/hard/` | Pilot | 04, coordinated sessions | A shop checkout, with a harder bug for separate research, plan, build and review agents. |
| `practice/story/` | Fleet Commander | 08, capstone | A three-task story for a fleet: a bug, a feature that depends on it and independent label work. The tasks are in `practice/story/README.md`. |

The [Workshop](../workshop/) walks through each exercise in the section named above. You do not need
`practice/tools/`, which is for maintainers.

## Before you start

You need:

- [Claude Code](https://code.claude.com/docs/en/quickstart), installed and signed in
- git
- Python 3, with no other packages
- [Task](https://taskfile.dev)
- `rung` 0.4.0 or later on your `PATH`, with its skill installed. See
  [Get rung](../playbook/rung/#get-rung)

Get a clone:

```bash
git clone https://github.com/duplicateguid/agentic-dev.git
cd agentic-dev
```

Then install the `rung` skill:

```bash
rung skill install
```

If you already had a copy of `rung` older than 0.4.0, upgrade it with `rung update`.

Work on your own branch, and look at the starting state before you start an agent:

```bash
git switch -c my-practice
task practice:test
```

## Your clone runs under the playbook

The clone's `.claude/rules/`, `.claude/agents/` and `.claude/skills/` are links into `playbook/`.
Every session you start in the clone therefore loads the playbook's five rules and has its
`coordinator`, `block-worker` and `reviewer` agents and its two skills. Nothing needs installing
for the exercises.

The rules ask each session to take model choices from `rung`, which is why you need it.

You can add your own files beside the linked ones. Never name a role file after a playbook agent:
saving `reviewer.md`, `coordinator.md` or `block-worker.md` into `.claude/agents/` writes through
the link and overwrites the playbook's file.

## Practice tasks

Run these from the root of your clone (`practice/Taskfile.yml`).

| Task | What it does |
| --- | --- |
| `task practice:test` | Runs the tests of all three exercises. |
| `task practice:test-story` | Runs only the capstone's tests. Add `-- -k label` to narrow them. |
| `task practice:reset` | Sets your uncommitted practice work aside and restores the exercises. |

**The tests fail until you fix the seeded bugs.** `task practice:test` runs every exercise, so it
keeps failing until all of them are done. One test fails in `practice/easy/` and one in
`practice/hard/` until you fix its bug. Failures elsewhere are expected while you work on one of
them. The capstone is done when `task practice:test-story` passes.

Fix the cause in the code rather than editing the failing test.

## Start over

```bash
task practice:reset
```

This restores `easy/`, `hard/` and `story/` to your last commit. Your uncommitted work, including
new files, goes into a git stash rather than being deleted. If you committed your fix, switch back
to the branch you started from, for example `git switch main`.

The stash list is shared by every worktree of the repository, so the newest entry may not be yours.
Do not use a bare `git stash pop`. To bring your work back:

1. Run `git stash list` and find your `practice reset` entry by its branch and time.
2. Run `git stash apply --index 'stash@{n}'`, with the number of that entry.
3. Once your files are back, run `git stash drop 'stash@{n}'`. Check `git stash list` again first,
   because numbers shift when anyone adds a stash.

## Answers

The answers are for facilitators and maintainers, and they are not on this site. They are in the
repository's [`answers/` folder](https://github.com/duplicateguid/agentic-dev/tree/main/answers).
You learn by doing the exercises, so leave that folder closed. An agent that searches the whole
repository can still find it: if your session quotes one of those files, start the session again.

## How the exercises are built

The maintainers' page,
[Workshop practice repository](../contributing/workshop-practice/), covers the layout and how the
seeded failures are verified.
