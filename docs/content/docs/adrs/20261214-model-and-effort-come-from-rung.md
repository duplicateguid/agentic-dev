+++
date = '2026-12-14'
title = 'Models come from rung, and Fable is off the ladder'
draft = false
icon = "description"
description = 'Every delegated block takes its model and effort from rung; Fable is used only when a person asks for it.'
toc = true
weight = 1040
[params]
  status = "Accepted"
  deciders = "Repository owner"
  tags = ["playbook", "rung", "models"]
+++

| Status | Deciders | Date |
|--------|----------|------|
| Accepted | Repository owner | 2026-12-14 |

## Context and Problem Statement

A plan is split into blocks, and each block is handed to an agent that runs on some model at some
effort. How should a session choose them?

## Decision Drivers

- A spawn with no model set inherits its parent's, so the recorded model would not be the one that
  ran.
- An under-powered block produces output that is expensive to fix.
- A model table copied into the playbook can drift from the tool that owns it.

## Considered Options

The playbook gives its reasons in passing and records no comparison of these.

- Take each block's model and effort from `rung`
- Write a model table into the playbook's rules
- Let the planning or coordinating session judge each block
- Let spawned agents inherit the parent's model

## Decision Outcome

Chosen option: `rung`. The rules are in `playbook/rules/planning.md`:

- Every block's model and effort come from the `rung` skill. A choice made by judgement alone is a
  defect, and a session without `rung` stops and says so.
- The plan records both, with a one-sentence rationale, and every spawn sets the model explicitly.
- When unsure whether the selected tier is enough, go one tier up and say so.
- `fable` is never used, for blocks or for the coordinator, unless the user asks for it.

The playbook does not explain how to drive `rung`. The skill that does ships with `rung`, so the
instructions and the commands are released together, and `tests/test_playbook.py` keeps those
commands out of `playbook/`.

### Fable

No profile on `rung`'s ladder for Claude Code selects Fable, and no failure escalates to it. The
workshop's copy of the ladder says the same, and section 06 presents Fable as a model a person asks
for by name. **The sources state this rule but do not record why.** Section 06 lists Fable's price
beside the other models', but no source gives price as the reason.

### Positive Consequences

- A choice can be reproduced from the block's description, and checked afterwards: the `reviewer`
  agent flags a spawn that differs from the recorded choice, and `rung audit` compares spawns with
  what `rung` selects.

### Negative Consequences

- `rung` and its skill are required to use the playbook; `playbook/install.py` refuses to install
  without them.
- Choices depend on the installed `rung` and its configuration, which can replace the built-in
  rules.
- Nothing in the repository blocks a spawn that ignores the rule. It is caught by review and audit.
- The workshop cannot run `rung`, so it keeps a copy of the rules
  ([ADR]({{< relref "20261214-selector-is-a-hand-kept-copy-of-rung" >}})).

## Pros and Cons of the Options

### `rung`

- Good, because one tool holds the mapping and computes it from rules.
- Bad, because it is another program to install and keep current.

### A table in the rules

- Good, because it needs no tool.
- Bad, because it drifts.

### Judgement

- Good, because it can weigh things a descriptor leaves out.
- Bad, because the rules treat it as a defect; there is no prescription to check it against.

### Inheriting the parent's model

- Good, because it needs no choice.
- Bad, because the recorded model would not be the one that ran.

## Links

- [Model selection with rung]({{< relref "/docs/playbook/rung" >}})
- [The playbook]({{< relref "/docs/playbook" >}})
