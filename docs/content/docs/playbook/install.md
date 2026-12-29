+++
title = "Install"
description = "Install the playbook into your Claude Code configuration, remove it and add your own files."
icon = "download"
draft = false
toc = true
weight = 161
+++

Install the [playbook](../) to use its rules, agents and skills outside this repository. A clone of
this repository needs no install for its own sessions, because `.claude/` already links to
`playbook/`. The installer is `playbook/install.py`.

## Prerequisites

- `rung` 0.4.0 or later on your `PATH`. See [Get rung](../rung/#get-rung)
- the `rung` skill in the directory you install into. It ships with `rung`: run
  `rung skill install`
- [Task](https://taskfile.dev/installation/) and Python 3.9 or later

## Install

From the repository root, preview the changes first:

```bash
task playbook:install
```

Then install:

```bash
task playbook:install APPLY=1
```

Both commands check for `rung` and its skill, and stop with the fix if either is missing. Installer
options go after `--`:

```bash
task playbook:install -- --target /path/to/config
```

You can also run `python3 playbook/install.py` directly. It applies the changes unless you pass
`--dry-run`.

| Option | Effect |
|--------|--------|
| `--target DIR` | Install into `DIR` instead of `~/.claude` |
| `--dry-run` | Print what would change and change nothing |
| `--force` | Replace files or folders that differ, moving each one to `<target>/backups/playbook-<UTC time>/<kind>/<name>` |
| `--copy` | Copy instead of linking, for example on Windows without Developer Mode |
| `--with PACK` | Also install an optional pack. Repeatable; an unknown name is an error that lists the packs |
| `--uninstall` | Remove what points into this playbook |

The one optional pack is [`--with knowledge-base`](../knowledge-base/), which has requirements of
its own and needs its server set up first.

If anything in the target already exists and differs, nothing is installed and each conflict is
listed. Running the installer again is safe. With `--force`, each `replace:` line names the backup
the old item was moved to; if placing the new item fails, the old one is moved back.

The links point into your checkout, so your sessions load whatever branch is checked out. If you
move the checkout, run the installer again with `--force`. Copies do not follow updates: after
pulling, run the installer with `--copy --force`.

## Uninstall

```bash
python3 playbook/install.py --uninstall
```

This removes only the links that point into the playbook, and leaves your own files alone. If you
installed into another directory, add the same `--target`. If you installed copies, add `--copy`,
which also removes the copies still identical to the playbook's. The `rung` skill stays, because
`rung` installed it.

## Personal overlays

Keep anything specific to you or your projects out of `playbook/`. Add it beside the installed
items under a different name, for example `~/.claude/rules/my-project.md`, or put it in your own
`~/.claude/CLAUDE.md`. The installer and uninstaller never touch names the playbook does not ship.
If a playbook item does not suit you, delete its installed link instead of editing it through the
link, which would change your checkout. A deleted link comes back the next time you run the
installer.
