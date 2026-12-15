# Practice repository

A small Python project with seeded bugs for the workshop's hands-on steps. It needs Python 3,
[Task](https://taskfile.dev) and no other packages. The Claude Code sessions you run on it also
need `rung` 0.4.0 or later on your `PATH`, with its skill installed by `rung skill install`.

## Practising inside a clone that runs under the playbook

This repository's `.claude/rules/`, `.claude/agents/` and `.claude/skills/` are links into
`playbook/`, so every session you start in your clone already loads the playbook's five rules and
has its `coordinator`, `block-worker` and `reviewer` agents and its two skills. Nothing needs
installing for the exercises. The rules ask each session to take model choices from `rung`, which
is why it is a prerequisite. Add your own files beside the linked ones, and never name a role file
after a playbook agent: saving `reviewer.md`, `coordinator.md` or `block-worker.md` into
`.claude/agents/` writes through the link and overwrites the playbook's file.

| Path | Used in | What it holds |
| --- | --- | --- |
| `practice/easy/` | Pilot, single session | Shipping charges, with one bug to fix in a single Claude Code session. |
| `practice/hard/` | Pilot coordination | A shop checkout, with a harder bug for separate research, plan, build and review agents. |
| `practice/story/` | Fleet Commander capstone | A three-task story for a fleet: a bug, a feature that depends on it and independent label work. See its `README.md`. |

`practice/tools/` is for maintainers; the exercises do not need it.

## Running the tests

From the repository root:

```bash
task practice:test
```

The command runs every exercise, so tests fail until all of them are done. One test fails in
`easy/` and one in `hard/` until you fix its bug; failures elsewhere are expected while you work on
one of them. The capstone has its own task, which runs only `story/`:

```bash
task practice:test-story
```

Fix the cause in the code rather than editing the failing test.

## Starting again

```bash
task practice:reset
```

This restores `easy/`, `hard/` and `story/` to your last commit. Your uncommitted work, including new files,
goes into a git stash rather than being deleted. If you committed your fix, switch back to the
branch you started from, for example `git switch main`.

The stash list is shared by every worktree of the repository, so the newest entry may not be yours.
Do not use a bare `git stash pop`. To bring your work back:

1. Run `git stash list` and find your `practice reset` entry by its branch and time.
2. Run `git stash apply --index 'stash@{n}'`, with the number of that entry.
3. Once your files are back, run `git stash drop 'stash@{n}'`. Check `git stash list` again first,
   because numbers shift when anyone adds a stash.

`task practice:verify` is the maintainers' check that exactly the seeded tests fail on an unfixed
tree; `task check` runs it.
