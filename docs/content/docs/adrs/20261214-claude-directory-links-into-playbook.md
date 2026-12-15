+++
date = '2026-12-14'
title = "The repository's .claude/ links into playbook/"
draft = false
icon = "description"
description = 'The rules, agents and skills under .claude/ are symlinks into playbook/, so every clone runs under the playbook.'
toc = true
weight = 1030
[params]
  status = "Accepted"
  deciders = "Repository owner"
  tags = ["playbook", "claude-code"]
+++

| Status | Deciders | Date |
|--------|----------|------|
| Accepted | Repository owner | 2026-12-14 |

## Context and Problem Statement

`playbook/` holds rules, agents and skills that people can install into their own Claude Code
configuration. Claude Code sessions started in this repository read `.claude/`. How should this
repository use its own playbook?

## Decision Drivers

- `playbook/` is the one source of truth for the playbook.
- Sessions in this repository should run under it.

## Considered Options

The playbook's pages record the chosen option and its source of truth, not a comparison with the
others.

- Link each item under `.claude/` to the one in `playbook/`
- Copy the items into `.claude/`
- Ship no project configuration and have each person run the installer

## Decision Outcome

Chosen option: links, because one file then serves both uses.

Every entry in `.claude/rules/`, `.claude/agents/` and `.claude/skills/` is a symlink, committed to
git, that points into `playbook/`. `tests/test_playbook.py` fails when a playbook item has no link,
or when a link does not resolve inside the repository.

### Positive Consequences

- A clone runs under the playbook with nothing to install.
- A change to a playbook file applies to sessions in the checkout that has it, with no second copy
  to update.

### Negative Consequences

- A new rule, agent or skill also needs its link.
- Writing to a linked path under `.claude/` writes through to `playbook/`. Saving your own agent as
  `reviewer.md` in `.claude/agents/` would overwrite the playbook's. For this reason no workshop
  section may tell a learner to write a path that already exists there.
- The playbook's rules take model choices from `rung`, so sessions in a clone need it too
  ([ADR]({{< relref "20261214-model-and-effort-come-from-rung" >}})).
- A checkout without symlink support does not get working links. The repository documents no other
  way to set up a clone; the installer's `--copy` option is for installing elsewhere.

## Pros and Cons of the Options

### Links

- Good, because the two uses cannot differ.
- Bad, because it depends on symlinks, which need Developer Mode on Windows.

### Copies

- Good, because it works without symlinks.
- Bad, because copies do not follow updates to `playbook/`.

### Installer only

- Good, because the repository would carry no `.claude/` links.
- Bad, because a fresh clone would not run under the playbook until someone installed it.

## Links

- [The playbook]({{< relref "/docs/playbook" >}})
- [Practice]({{< relref "/docs/practice" >}}): what this means for someone doing the exercises
