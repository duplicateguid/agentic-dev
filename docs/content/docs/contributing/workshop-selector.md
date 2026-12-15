+++
title = "Workshop model selector"
description = "The deterministic model selector behind the workshop's economics section."
icon = "tune"
draft = false
toc = true
weight = 330
+++

Section 06 of the workshop teaches model economics and runs a small, deterministic model selector
in the browser. Given a description of one block of work, it picks a model family (Haiku, Sonnet or
Opus), an effort level and an execution pattern, and records which rule decided. This page
documents the data the selector reads, the pricing behind the cost calculator, and the test vectors
that pin its behaviour.

## Files

| File | Contents |
| --- | --- |
| `docs/static/workshop/data/rules.js` | Selection rules, the profile ladder and every message the selector emits. |
| `docs/static/workshop/data/schema.js` | JSON Schema for the request (descriptor) and the response. |
| `docs/static/workshop/assets/selector.js` | A generic interpreter: validates the request against the schema, then evaluates the rules. No rule is hard-coded in it. |
| `docs/static/workshop/acts/06-economics-and-selection.js` | The section itself: prices, cost calculator, hull-class visual and the selector explorer. |
| `tests/fixtures/selector-vectors.json` | Parity vectors: requests and the responses or errors they must produce. |
| `tests/test_selector.py` | Checks the data files and that the vectors cover every profile and rejection path. |
| `tests/fixtures/rung-claude.json` | Snapshot of rung's ladder and rule ids for the `claude` target. |
| `tests/test_selector_rung_parity.py` | Compares `rules.js` with the snapshot, and the snapshot with an installed rung. |
| `tests/js/selector.test.js` | Runs every vector through `selector.js`, unit-tests its edges and exercises section 06's cost model and wiring. |

Both data files must keep the exact shape `window.WORKSHOP_RULES = <JSON>;` (and
`window.WORKSHOP_SCHEMA = …;`) followed by a newline: plain JSON after the prefix, so the Python
tests can parse it, loaded by a `<script>` tag so the workshop works from `file://`. `index.html`
loads them before `assets/selector.js`.

## Calling the selector

`assets/selector.js` exposes `WorkshopSelector` in the browser and `module.exports` in Node:

- `select(descriptor, rules, schema)` returns a response object or throws `InvalidInput`. `rules`
  and `schema` default to `window.WORKSHOP_RULES` and `window.WORKSHOP_SCHEMA`.
- `validate(value, schema)` checks a value against the schema subset the selector understands
  (`type`, `enum`, `minimum`, `maximum`, `required`, `properties`, `additionalProperties: false`,
  `items`, `uniqueItems`). Error messages name the JSON path, for example
  `$.attempt: -1 is below minimum 0`.

Acts call it through the engine as `ws.select(descriptor)`, which returns `null` when the selector
is not loaded and `{ error: "<message>" }` when the request is rejected.

## Model families and the ladder

`rules.families` lists the families the selector can emit, each with the effort range it accepts.
A family whose per-token price rises above a prompt size carries that size as `higher_price_over`;
when a single-session result on that family has `est_context_tokens` above it, the rationale says
so (for example `Context 120000 exceeds 100000 tokens (higher haiku price tier).`). Only Haiku has
one, matching its long-context prices in section 06; a test keeps the two in step.

Haiku runs `P0` to `P2L`, Sonnet `P2` and `P3`, and Opus `P3b` to `P4`.

```json
"families": {
  "haiku":  { "min_effort": "low", "max_effort": "max", "higher_price_over": 100000 },
  "sonnet": { "min_effort": "low", "max_effort": "max" },
  "opus":   { "min_effort": "low", "max_effort": "max" }
}
```

`rules.ladder` maps each profile to a family, an effort and the profile it escalates to after a
failure; `rules.ladder_order` lists the profiles cheapest first.

| Profile | Name | Family / effort | Escalates to |
| --- | --- | --- | --- |
| `P0` | Scout | `haiku` / `low` | `P2L` |
| `P1` | Mechanical | `haiku` / `low` | `P2L` |
| `P2L` | Build-lite | `haiku` / `medium` | `P2` |
| `P2` | Build | `sonnet` / `medium` | `P3` |
| `P3` | Build+ (verifiable) | `sonnet` / `high` | `P4` |
| `P3b` | Judge-lite (no verifier) | `opus` / `low` | `P4M` |
| `P4M` | Reason-lite | `opus` / `medium` | `P4` |
| `P4` | Reason | `opus` / `high` | `human` |

The selector emits a family, never a model ID: the response's `model_id` is always `null`, and
whoever delegates the work resolves the family to the current model (section 06 names
`claude-haiku-5-5`, `claude-sonnet-5-5` and `claude-opus-5-5`). Changing the ladder changes what
the workshop teaches: update section 06's ladder table in the same change (a test compares them).

## Keeping in step with rung

The workshop's selector is its own Claude-only copy of the rules in `rung`, which is the authority.
Section 06 ends with a beat on running `rung` itself; its example descriptor is `RUNG_BLOCKS` in
the act file, and a test runs it through the selector so the result the prose quotes stays right.
### The snapshot

`tests/fixtures/rung-claude.json` holds what rung reports for the `claude` target: the ladder
(profile, name, family, effort and escalation), the rule ids in order and the rung version it came from. The tests
hold `rules.js` to it, so CI needs no rung:

- the ladder and its order match the snapshot's;
- the rule ids and their order match;
- each difference kept on purpose (listed below) still holds.

When `rung` is on your `PATH`, one more test compares the snapshot with what that copy reports now
and fails if they differ. Without `rung`, or with a build whose version is not `X.Y.Z`, the test is
skipped and says why. To refresh the snapshot:

```bash
task selector:snapshot
```

The task reads rung's built-in rules, not your user config, and turns off rung's update check and skill
refresh. Review the diff, then bring `rules.js`,
the ladder table on this page and section 06 into line with it until `task check` passes.

The snapshot does not cover rule conditions or messages. To compare those by hand:

```bash
rung config show
rung schema request
rung select --target claude < block.json
```

`rung config show` prints rung's rules before the target mapping. For every successful vector, the
`profile`, `model_family` and `effort` should match what `rung select --target claude` returns for
the same request.

### Differences kept on purpose

| Difference | Reason |
| --- | --- |
| No `targets` section | The workshop teaches Claude only, so the ladder already has the `claude` target applied (`P1` and `P2L` are `haiku`). |
| No non-Claude family in `families` | rung's `claude` target resolves its one other family to `haiku`, so `rules.js` never names it. |
| `override.reject_combined` | It holds the text the selector shows when `pattern=decompose` is combined with `profile` or `effort`. |
| No `pricing` section | Section 06 keeps its own price table for the cost calculator. |
| Its own `version` | It versions the workshop's data format. |
| `higher_price_over` on the Haiku family, not `flag_context_over` on rule `R3.5` | The price note follows the price: it appears on any Haiku result over 100,000 tokens (for example a mechanical edit under `R5`) and not once an exploration has escalated to Sonnet. |
| Reworded rationales on `R2` and `decompose` | They say that a planning session splits the block, as the workshop teaches. |

The test keeps the same list in `ALLOWED_DIFFERENCES`.

## The request (descriptor)

`schema.$defs.request` defines it; unknown fields are rejected.

| Field | Values | Meaning |
| --- | --- | --- |
| `id` | string | Block id from the plan. |
| `work_kind` | `coordinate`, `plan`, `review`, `security_review`, `explore`, `mechanical_edit`, `docs`, `implement`, `test`, `debug` | What the block does. |
| `writes_code` | boolean | Whether it changes code (and so opens a branch). `plan` must be `false`. |
| `needs_code_understanding` | boolean, default `true` | `false` for edits that need no semantics. |
| `verifier` | `none`, `human_read`, `lint_build`, `unit_tests`, `failing_test_repro`, `integration_tests` | The strongest automatic check behind the block, weakest first. |
| `spec_precision` | `exact`, `clear`, `partial`, `ambiguous` | How well the brief is specified. |
| `novelty` | `pattern_exists`, `adapt_pattern`, `novel` | Whether the repository already has a pattern to follow. |
| `risk_domains` | unique list of `security`, `auth`, `crypto`, `secrets`, `data_migration`, `public_api`, `concurrency`, `infra_deploy`, `billing` | Elevated-risk areas the block touches. |
| `independent_seams` | integer ≥ 1 | Parts that could be built separately. |
| `est_context_tokens` | integer ≥ 0 | Estimated context the block needs. |
| `depth` | `0` or `1` | `1` inside a decomposed block; there are no nested coordinators. |
| `attempt` | integer ≥ 0 | `0` first time, then the number of failed attempts. |
| `prior_failure` | `none`, `validation_failed`, `worker_escalated_ambiguity`, `loop_cap_hit`, `review_rejected` | Why the previous attempt failed. |
| `local_only` | boolean, default `true` | `false` allows cloud execution. |
| `integration_branch` | string | Branch that pull requests target; defaults to the placeholder `integration`. |
| `user_override` | `{ pattern?, profile?, effort? }` | A person's explicit choice. `pattern` is `single` or `decompose` and cannot be combined with `profile` or `effort`. |
| `title`, `depends_on`, `parent`, `branch` | | Plan metadata; the selector ignores them. |

## The response

`schema.$defs.response` defines it. Every response has `id`, `pattern` (`single`, `decompose`,
`review_loop`, `refine_spec` or `human`), `profile`, `model_family`, `model_id`, `effort`,
`loop_cap`, `requires_independent_review`, `next_on_failure`, `unit` (`child_session` or
`task_agent`), `pr_target`, `execution_location` (`local` or `cloud`), `rule` and `rationale`.
`refine_spec` and `human` delegate no model, so their profile, family, effort, unit and location are
`null`.

A `review_loop` response has no single profile; instead it carries `coordinator` (the
sub-coordinator's profile, family and effort: Sonnet / medium), `steps` (implement on Opus, a
fresh-context Opus / high review, a Sonnet / medium fix), `max_cycles`, `closing_review` and
`on_exhausted`. A single session that needs an independent review of risky code carries
`review_policy` with the reviewer and fixer roles.

## How a request is decided

1. **Validate** the request against `schema.$defs.request`, then reject the combinations the schema
   cannot express: `user_override.pattern = decompose` with a profile or effort, a `plan` block
   that writes code, and a `plan` block asked to decompose.
2. **Apply defaults** from `rules.defaults`.
3. **Match rules** in `rules.rules` order with `attempt` treated as `0`; the first rule whose `when`
   holds decides.
4. **Apply the override** (rule `U0`, recorded as for example `U0(R8.2)`) when `user_override` is
   set.
5. **Escalate** (rule `R0`) when `attempt ≥ 1`: ambiguity goes back to `refine_spec`; an exhausted
   review loop, the attempt cap (`escalation.max_attempt`) or a step past `P4` goes to `human`;
   otherwise the profile steps up the ladder once per attempt, and code that reaches `P4` becomes a
   review loop.
6. **Build the response**: unit, pull-request target, execution location, review flags, the next
   step on failure and the rationale.

### Rule format

```json
{
  "id": "R5",
  "when": { "all": [
    { "field": "needs_code_understanding", "op": "eq", "value": false },
    { "field": "verifier", "op": "verifier_gte", "value": "lint_build" }
  ] },
  "then": { "pattern": "single", "profile": "P1" },
  "why": "mechanical edit that needs no code understanding and is machine-verified"
}
```

- `when` is a predicate: `{ "all": [...] }`, `{ "any": [...] }` or
  `{ "field", "op", "value" }`. `value_ref` names a top-level key of `rules` to compare against
  instead of a literal (for example `critical_domains`). `{ "all": [] }` always holds, so keep it
  on the last rule as a catch-all: rule sets are not checked when they load, and a request that
  matches no rule is rejected with `no rule matched; data/rules.js needs a catch-all rule`.
- Operators: `eq`, `in`, `not_in`, `gte`, `gt`, `intersects`, `nonempty`, `empty`, and
  `verifier_gte` / `verifier_lt`, which compare positions in `rules.verifier_order`.
- `then` sets `pattern` and optionally `profile`, `review: true` (an independent review is
  required), `review_policy`, or `code_pattern` (the pattern to use instead when the block writes
  code). A `decompose` result takes `patterns.decompose.coordinator_profile`.
- `why` becomes the rationale. `echo_inputs` appends novelty, spec precision and verifier to it.

### Other keys in `rules.js`

| Key | Purpose |
| --- | --- |
| `version` | Data format version (see Keeping in step with rung). |
| `loop_cap` | Copied into every response. |
| `effort_order`, `verifier_order` | Orderings used for clamping and `verifier_*` comparisons. |
| `review_when_code_profiles` | Profiles that always need an independent review when they write code. |
| `critical_domains` | Risk domains that always take the review loop. |
| `unit_rules` | Which work kinds and patterns run as their own child session, and the default PR target. |
| `execution` | When a block may run in the cloud: enabled flag, allowed profiles, patterns and excluded work kinds. |
| `patterns` | Coordinator profiles for `decompose` and `review_loop`, and the review loop's steps and cycle limits. |
| `escalation`, `override` | Messages and settings for rules `R0` and `U0`. |

## Pricing and the cost calculator

Prices live in the `MODELS` table at the top of `acts/06-economics-and-selection.js`, in US dollars
per million tokens: base input, 5-minute and 1-hour cache writes, cache reads and output, plus
Haiku's higher prices for prompts over 100,000 tokens. It holds four models: Haiku, Sonnet, Opus
and Fable. Fable is off the ladder: it is not in `rules.js`, the explorer or the vectors, the
selector never picks it, and the playbook allows it only when a person asks. It has a hull card, a
price row and a place in the calculator's single-session scenario. The section's price table,
hull-class cards, price ratios, model names and model IDs are generated from that table. The cost
model is:

```text
cost per call = uncached input × input price + cache writes × write price
              + cache reads × read price + output × output price
session cost  = cost per call × calls × retries
```

The calculator treats each call's context as cache reads at the chosen hit rate and the rest as
5-minute cache writes. Scenario B's fixed sizes (30K-token Opus planning and reviewer calls, Sonnet
workers of 25 calls at 40K tokens) are in `FLEET`. The sliders, their ranges and defaults are in
`SLIDERS`; the dollar figures and the A-to-B ratio quoted in the section's prose are computed from
those defaults when the act loads, so they always match what the calculator shows.

To update prices:

1. Check the [Claude API pricing page](https://platform.claude.com/docs/en/about-claude/pricing).
2. Update `MODELS`, and set `PRICES_CHECKED` and `PRICES_CHECKED_TEXT` to the date you checked.
3. If Haiku's long-context threshold changed, update `families.haiku.higher_price_over` in
   `data/rules.js` to match.
4. Run the tests. They check that the multipliers the section's prose states (cache reads, writes,
   output) still hold and that the calculator's worked numbers still teach the same lesson (B about
   three times cheaper, and still cheaper than A on Sonnet); update the prose and the expected
   numbers in `tests/js/selector.test.js` together if they changed.

The hull classes are fixed: frigate = Haiku, cruiser = Sonnet, battleship = Opus, dreadnought =
Fable. The silhouettes share one canvas, so the classes keep their relative sizes. They are inline SVG generated by `hullSvg`, styled by the section's own `<style>` block.

## Test vectors

`tests/fixtures/selector-vectors.json` holds a `base` descriptor and a list of vectors:

```json
{
  "name": "mechanical edit verified by the build runs on Haiku / low",
  "covers": ["P1"],
  "changes": { "work_kind": "mechanical_edit", "verifier": "lint_build", "needs_code_understanding": false },
  "expect": { "profile": "P1", "model_family": "haiku", "effort": "low", "rule": "R5" }
}
```

- The request is `descriptor` verbatim, or `base` with `changes` merged in and the keys in `omit`
  removed.
- `expect` is a subset of the response: objects match recursively, arrays element by element.
  `rationale_includes` and `rationale_excludes` list substrings the rationale must or must not
  contain.
- A rejection vector has `error` (the exact message) and `rejection` (its kind) instead of
  `expect`.
- `covers` records what the vector proves.

The tests require every ladder profile to be selected by at least one vector, every rejection kind
(`type`, `missing_required`, `unexpected_field`, `enum`, `below_minimum`, `above_maximum`,
`unique_items`, `combined_override`, `plan_writes_code`, `plan_decompose`) to have one, and a vector
that asserts the review-loop coordinator runs on Sonnet / medium. Every successful response is also
validated against `schema.$defs.response`. Write expectations from the rules, not by copying the
selector's output, so a vector catches a change in behaviour.

Run everything with `mise exec -- task check`.
