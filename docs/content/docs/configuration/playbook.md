+++
title = "The playbook"
description = "Shareable rules, agents and skills for planning work and running a fleet."
icon = "menu_book"
draft = false
toc = true
weight = 210
+++

`playbook/` is a folder of Claude Code rules, agents and skills for planning work as blocks, running
those blocks with a fleet of agents and checking the result. It is the source of truth for two
places:

- **This repository:** `.claude/` links to `playbook/`, so sessions here run under it.
- **Your own setup:** the installer links the same files into `~/.claude`, or another configuration
  directory.

## What each piece does

### Rules

Rules are standards that every session loads.

| Rule | What it asks for |
|------|------------------|
| `planning` | Plans split into non-overlapping blocks with inputs, outputs and dependencies, written to a file under `~/.claude/plans/`, with a model and effort for each block |
| `todo-discipline` | A task list that shows what is happening now, updated while the work is in flight |
| `async-execution` | No turn spent waiting on CI or a merge: schedule the follow-up and hand back |
| `code-quality` | Cognitive complexity under 15, at least 85% coverage, no duplicated string literals, updated docs and the repository's own validation tasks |
| `pr-hygiene-and-git-safety` | No force-push of shared branches, no discarding the working tree, commits in logical groups and accurate pull request descriptions |

### Agents

| Agent | Role |
|-------|------|
| `coordinator` | Executes an approved plan: spawns and steers workers, gates and integrates their work and reconciles pull requests. It neither writes the code nor redesigns the plan |
| `block-worker` | Owns one block or sub-issue, validates it with the repository's own task, opens a pull request and reports back |
| `reviewer` | Reviews the diff before the pull request is opened, using the repository's `.github/prompts/review-*.md` files if it has them. It reports findings and does not fix them unless asked |

### Skills

| Skill | What it does |
|-------|--------------|
| `dispatch-block` | Turns a GitHub sub-issue or a plan block into a complete brief (scope, definition of done, branch, model, effort and standards) and spawns the worker |
| `fleet-checks` | Checks that a spawned worker actually started, limits how much runs at once on the machine, checks that a block's base contains its dependency and settles who may merge |

## How they fit together

1. **Plan.** A planning session, on `opus`, writes the plan file under the `planning` rule. Each
   block states its inputs, outputs, dependencies and what the worker must do.
2. **Choose models.** The `rung` skill picks each block's model and effort, and the plan records
   them with a one-sentence rationale. A model chosen by judgement alone counts as a defect. If
   `rung` is unavailable, the session stops and says so.
3. **Coordinate.** A `coordinator` session, on `sonnet` at medium effort, runs the approved plan. It
   dispatches each block with `dispatch-block`, passing the recorded model, and applies
   `fleet-checks`. A finding that needs a material change to the plan goes back to planning.
4. **Implement.** A `block-worker` takes one block, stays within its scope and reports back. It runs
   as a subagent, or as a separate session when it needs its own worktree and branch.
5. **Review.** The `reviewer` runs over the diff before the pull request is opened. Where agents were
   spawned against a plan, it also flags any model or effort that differs from the recorded choice.

## Why rung's skill ships with rung

The playbook depends on `rung` and does not explain how to drive it. The `rung` skill is part of
the `rung` program, which installs it, so the instructions and the commands they describe are
released together. A copy kept here would fall behind as `rung` changes.

The playbook keeps only the rules about the fleet: set the model on every spawn, record what you
passed, go one tier up when unsure and never use `fable` unless asked.

An installed skill follows the program: when the `rung` program changes, its next run rewrites the
installed copy. It leaves a copy you have edited alone. Set `RUNG_NO_SKILL_REFRESH=1` to turn the
refresh off.

## Install

You need:

- `rung` 0.4.0 or later on your `PATH` (`rung update` upgrades an installed copy)
- the `rung` skill in the directory you install into (`rung skill install`)
- [Task](https://taskfile.dev/installation/) and Python 3.9 or later

From the repository root, preview the changes, then apply them:

```bash
task playbook:install
```

```bash
task playbook:install APPLY=1
```

The preview runs the same `rung` checks as the install. Installer options go after `--`:

```bash
task playbook:install -- --target /path/to/config
```

| Option | Effect |
|--------|--------|
| `--target DIR` | Install into `DIR` instead of `~/.claude` |
| `--force` | Replace files or folders that differ, moving each one to `<target>/backups/playbook-<UTC time>/<kind>/<name>` |
| `--copy` | Copy instead of linking, for example on Windows without Developer Mode |
| `--uninstall` | Remove what points into this playbook |
| `--dry-run` | Print what would change and change nothing |

If anything in the target already exists and differs, nothing is installed and each conflict is
listed. With `--force`, each `replace:` line names the backup the old item was moved to; if placing
the new item fails, the old one is moved back.

The links point into your checkout, so your sessions load whatever branch is checked out. If you
move the checkout, run the installer again with `--force`. Copies do not follow updates: after
pulling, run the installer with `--copy --force`.

## Uninstall

```bash
python3 playbook/install.py --uninstall
```

This removes only the links that point into the playbook. If you installed into another directory,
add the same `--target`. If you installed copies, add `--copy`, which removes only copies still
identical to the playbook's. The `rung` skill stays, because `rung` installed it.

## Personal overlays

Keep anything specific to you or your projects out of `playbook/`. Add it beside the installed
items under a different name, for example `~/.claude/rules/my-project.md`, or put it in your own
`~/.claude/CLAUDE.md`. The installer and uninstaller never touch names the playbook does not ship.
If a playbook item does not suit you, delete its installed link instead of editing it through the
link, which would change your checkout. A deleted link comes back the next time you run the
installer.
