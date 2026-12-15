+++
date = '2026-12-14'
title = 'The model selector is a hand-kept copy of rung'
draft = false
icon = "description"
description = "Section 06 runs its own copy of rung's selection rules, limited to Claude models and updated by hand."
toc = true
weight = 1020
[params]
  status = "Accepted"
  deciders = "Repository owner"
  tags = ["workshop", "rung", "models"]
+++

| Status | Deciders | Date |
|--------|----------|------|
| Accepted | Repository owner | 2026-12-14 |

## Context and Problem Statement

Section 06 of the workshop teaches model selection with a selector that runs in the browser. The
authority on selection is `rung`, a separate command-line program. Where should the browser's
selector get its rules?

## Decision Drivers

- The workshop makes no network request and opens from a file
  ([ADR]({{< relref "20261214-workshop-is-a-dependency-free-static-app" >}})), so the page cannot
  run `rung`. No source states this as the reason for the copy; it follows from that decision.
- The workshop teaches Claude Code and prices Claude models.
- What the workshop shows should agree with what `rung` returns for Claude Code.

## Considered Options

Apart from the vendor-neutral families, which the selector once used, no source records these being
weighed.

- A copy of the rules, limited to Claude models and updated by hand
- A copy with model families that belong to no vendor
- Rules generated from `rung`'s own output
- The page asking `rung` for each selection

## Decision Outcome

Chosen option: a Claude-only copy updated by hand.

`docs/static/workshop/data/rules.js` holds the rules and the ladder, and `assets/selector.js`
interprets them. The ladder is the one `rung` resolves for its `claude` target
(`rung ladder --target claude`); `rung`'s `targets` and `pricing` sections are not copied. The copy
differs on purpose in one place: the note about a higher price follows the model family instead of
the rule that matched.

### Positive Consequences

- The selector works offline, and test vectors in `tests/fixtures/selector-vectors.json` pin its
  behaviour.

### Negative Consequences

- A change in `rung` reaches the workshop only when someone copies it. A ladder change also means
  updating section 06, the selector's contributor page, the vectors and `tests/test_selector.py`.
- `tests/test_workshop_structure.py` compares the ladder with `rung ladder`, but only where `rung`
  is on `PATH`. CI has no `rung`, so the comparison is skipped there.
- That test does not compare the selection rules. The vectors check the selector against the
  copy, so a difference from `rung`'s rules is found only by running `rung select` by hand.

## Pros and Cons of the Options

### Claude-only copy updated by hand

- Good, because the page needs nothing but its own files.
- Bad, because it can drift from `rung`.

### Vendor-neutral families

The selector first used the families `fast`, `efficient`, `balanced` and `reasoning`, and was later
changed to Haiku, Sonnet and Opus.

- Good, because it would not tie the lesson to one vendor's model names.
- Bad, because a reader would have to translate each family into the model to use in Claude Code.

The history records the change but not why it was made; the drawback above is an inference.

### Rules generated from `rung`

- Good, because it would reduce copying by hand.
- Bad, because it would need a generator, which the repository does not have. The sources do not
  say whether one was considered.

### Asking `rung` from the page

- Good, because there would be no copy.
- Bad, because a static page cannot run a program, so it would need a server.

## Notes

**2026-12-14.** The text above records the position when this was accepted. Since then,
`tests/fixtures/rung-claude.json` holds a snapshot of rung's ladder and rule ids, and
`tests/test_selector_rung_parity.py` compares `rules.js` with it, including in CI. That test replaces
the ladder comparison in `tests/test_workshop_structure.py` and lists every difference kept on
purpose. Rule conditions are still compared by hand. See
[Keeping in step with rung]({{< relref "/docs/contributing/workshop-selector" >}}#keeping-in-step-with-rung).

## Links

- [Workshop model selector]({{< relref "/docs/contributing/workshop-selector" >}}): the files, the
  vectors and how to compare with `rung`
- [Models come from rung]({{< relref "20261214-model-and-effort-come-from-rung" >}})
