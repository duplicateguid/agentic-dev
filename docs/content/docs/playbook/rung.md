+++
title = "Model selection with rung"
description = "How rung picks the model and effort for delegated work, escalates and audits."
icon = "stairs"
draft = false
toc = true
weight = 163
+++

The [playbook](../) takes the model and effort for every delegated block from `rung`, a command-line
program. It computes the choice from rules, so ask it instead of keeping a copy of a model table.
The `rung` skill teaches a session how to use it.

## Get rung

`rung` is at [github.com/duplicateguid/rung](https://github.com/duplicateguid/rung). Its releases
carry a Linux amd64 binary only. With the [GitHub CLI](https://cli.github.com/) signed in,
download it into a directory on your `PATH`, here `~/.local/bin`:

```bash
gh release download --repo duplicateguid/rung --pattern rung --dir ~/.local/bin
chmod +x ~/.local/bin/rung
```

Or build it with Go:

```bash
go install github.com/duplicateguid/rung/projects/rung@latest
```

A Go build reports its version as `dev` and does not update itself. The playbook installer needs a
version number, so it rejects such a build: to [install the playbook](../install/), use the release
binary.

Check the version, then install the skill:

```bash
rung --version
rung skill install
```

To upgrade an installed release binary, run `rung update`.

## Descriptors

A descriptor is a JSON description of one block of work: the kind of work, whether it writes code,
the strongest automatic check that would catch a wrong result, how precise the spec is, how new the
work is, which risk areas it changes, how many separable parts it has, how much it must read and how
many attempts it has had.

```json
{
  "id": "B1",
  "work_kind": "implement",
  "writes_code": true,
  "verifier": "unit_tests",
  "spec_precision": "clear",
  "novelty": "adapt_pattern",
  "risk_domains": [],
  "independent_seams": 1,
  "est_context_tokens": 30000,
  "depth": 0,
  "attempt": 0
}
```

Fill the fields from the plan and the repository, not from how hard the block feels.
`rung schema request` prints the authoritative schema.

## The ladder

A profile is a rung of the ladder: a model family and an effort.

```bash
rung ladder --target claude
```

| Profile | Name | Model family | Effort | Escalates to |
|---|---|---|---|---|
| P0 | Scout | haiku | low | P2L |
| P1 | Mechanical | haiku (from mai) | low | P2L |
| P2L | Build-lite | haiku (from mai) | medium | P2 |
| P2 | Build | sonnet | medium | P3 |
| P3 | Build+ (verifiable) | sonnet | high | P4 |
| P3b | Judge-lite (no verifier) | opus | low | P4M |
| P4M | Reason-lite | opus | medium | P4 |
| P4 | Reason | opus | high | human |

`--target claude` maps families that Claude Code cannot spawn onto ones it can, which is what
`haiku (from mai)` shows. These rows come from the built-in rules; a user config file can replace
them, and `rung config show` prints the rules in effect.

Fable is not on the ladder, so `rung` never selects it. The playbook uses it only when a person asks
for it.

## Select

| Command | Gives |
|---------|-------|
| `rung select < block.json` | The full result as JSON, for one descriptor or an array |
| `rung table --file blocks.json` | One row per block |
| `rung plan --file blocks.json` | The blocks as a plan, with titles, dependencies and pull request targets |

`--file` takes an array. For the two blocks of the [worked example](../running-a-fleet/),
`rung table --file blocks.json --target claude` gives:

| ID | Pattern | Unit | Location | Profile | Model family | Effort | Review | Next on failure | Rule |
|---|---|---|---|---|---|---|---|---|---|
| B1 | single | child_session | local | P2 | sonnet | medium | no | P3 | R8.2 |
| B2 | single | child_session | local | P2 | sonnet | medium | no | P3 | R8.2 |

Pass the model family and effort on the spawn call, and record both in the plan with a sentence on
why. If `rung` is unavailable, stop and say so instead of guessing. The result also has a `pattern`:
`single` means one worker, and the others ask for a split, a review loop, a clearer spec or a person.

## Escalate after a failure

Do not pick a bigger model by hand. Keep the descriptor, add one to `attempt`, set `prior_failure`
and select again:

```json
{
  "attempt": 1,
  "prior_failure": "validation_failed"
}
```

These are the two fields that change; send the whole descriptor. For `B1` above, the result moves
from `sonnet` at medium effort (P2) to `sonnet` at high effort (P3), by rule `R0`. With
`"prior_failure": "worker_escalated_ambiguity"` the result is the pattern `refine_spec` with no
model: the spec needs work, not the model. When attempts or the ladder run out, the answer is
`human`.

## Audit

`rung audit` compares what a coordinator session spawned with what the selector calls for, and keeps
one comment on the pull request up to date. It matches spawns to blocks by the first line of each
brief, `Block <id>`.

```bash
rung audit --dry-run --source claude --session SESSION_ID \
  --blocks blocks.json --pr owner/repo#12
```

`--dry-run` posts nothing. To post, drop it: the pull request must be ready, or `--force` labels the
comment provisional. A deliberate deviation is recorded with `--overrides`. It exits with `0` when
clean, `1` on findings, `2` on an error and `10` when the pull request is not ready.
