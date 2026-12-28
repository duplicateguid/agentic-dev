+++
title = "Tasks"
description = "Every task in the Taskfiles and when to use it."
icon = "checklist"
draft = false
toc = true
weight = 110
+++

The tasks are defined in `Taskfile.yml`, which includes `practice/Taskfile.yml` under the
`practice:` namespace. Run them from the repository root. Put `mise exec --` in front, as in
`mise exec -- task check`, so the tool versions pinned in `mise.toml` are on your `PATH`.

## Checking the project

| Task | What it does | When to use it |
|------|--------------|----------------|
| `task check` | Runs `test`, `docs:build` and `practice:verify` | Before you commit or open a pull request. CI runs it too |
| `task test` | Runs the Python unit tests, then the Node tests with coverage | While changing the workshop, the selector or the tooling |
| `task docs:build` | Builds the site into `docs/public`, failing on any Hugo warning | While changing site pages or layouts |

### Building for another address

`docs/hugo.toml` sets `baseURL` to `/`. To build for a subpath, pass the address after `--`:

```bash
task docs:build -- --baseURL https://example.org/agentic-dev/
```

The publishing workflow (`.github/workflows/pages.yaml`) does this with the GitHub Pages address.

## Workshop selector

| Task | What it does | When to use it |
|------|--------------|----------------|
| `task selector:snapshot` | Rewrites `tests/fixtures/rung-claude.json` from the installed [rung](../../playbook/rung/) | After upgrading rung, or when a test says the snapshot is out of date |

See [Keeping in step with rung](../../contributing/workshop-selector/#keeping-in-step-with-rung).

## Practice repository

| Task | What it does | When to use it |
|------|--------------|----------------|
| `task practice:test` | Runs the practice tests | While doing the exercises. Tests fail until the seeded bugs are fixed |
| `task practice:test-story` | Runs only the capstone story's tests. Add `-- -k NAME` to narrow them | During the capstone |
| `task practice:verify` | Passes only when exactly the seeded tests fail | For maintainers, after changing an exercise |
| `task practice:reset` | Stashes your uncommitted work under `easy/`, `hard/` and `story/`, and prints the stash entry | To start the exercises again |

The stash list is shared by every worktree of the repository, so restore your work from the entry
the task printed, not with a bare `git stash pop`. See [Practice](../../practice/).

## Installing the playbook

| Task | What it does | When to use it |
|------|--------------|----------------|
| `task playbook:install` | Previews installing the playbook into `~/.claude`. Add `APPLY=1` to install | To use the playbook outside this repository |

See [Playbook](../../playbook/) for its prerequisites and options.
