# Sub-Agent Patterns

Guidance for spawning sub-agents to investigate, review or implement in parallel.

## Core principle

Prefer parallel over sequential. Independent work should fan out into sub-agents that run
concurrently; sequential execution is a last resort for cases where steps must happen in order.

## Model selection

Every sub-agent's model and effort come from the `rung` skill: implementation blocks,
investigation, review and mechanical sweeps alike. Set `model` explicitly on every spawn, since an
unset model inherits the parent's. Re-running a sub-agent whose result was inconclusive goes
through the `rung` skill again rather than a tier picked by judgement. Never use `fable` unless the
user asks for it. If rung is unavailable, stop and say so instead of guessing.

## Fan-out patterns

- **Per-target:** one sub-agent per host, repo or module, each running the same checks against
  its assigned target.
- **Per-concern:** split by cross-cutting concern; each sub-agent touches several targets for
  one concern.
- **Hybrid:** per-concern for broad checks, then per-target deep dives where something needs
  attention. Typical for large scopes or investigations that start broad and narrow down.

## Parallelism cap

Never spawn more than 5-6 sub-agents in one batch; process larger scopes in waves. Provisioning
has per-agent overhead, one stuck agent delays notice of the others, and rate-limit pressure
grows super-linearly. Heavy local sessions (builds, deploys, test suites) are capped lower, at 2
concurrent.

## Time-boxing and stall detection

Give every background sub-agent an explicit expected wall-clock budget. If one is still running
at 2x its budget with no intermediate output, it is stuck: cancel it, recover any on-disk
checkpoint, and continue without it. Do not add more time in the hope it finishes.

## Checkpoint to disk

Sub-agents should write raw command output to a named file on the local machine before
synthesising a report, which protects against late-stage hangs during synthesis:

```
<working-dir>/raw/<task>-<target>.txt
```

If synthesis hangs, the main agent can recover by reading `./raw/*.txt` directly. Keep this
directory covered by the rules in [`output-hygiene.md`](./output-hygiene.md).

## What each sub-agent should return

Structured findings the main agent can aggregate without reshaping:

```markdown
## Target: <name> - <role>
### Status: <healthy | degraded | critical | unreachable>

### Findings
1. [CRITICAL] <short finding>
   - Evidence: <relevant output or log lines>
   - Impact: <what this means>
2. [OK] <check name> - no issues

### Raw data collected
(Path to the checkpoint file plus key excerpts)
```

Keep severity tags consistent (`CRITICAL`, `HIGH`, `WARNING`/`MEDIUM`, `OK`, `INFO`) so
aggregation stays easy.

## Failure handling

- One sub-agent crashes: record the failure, continue with peers, and list the target as "not
  checked" in the final report.
- All sub-agents in a batch fail the same way: almost always a credential or DNS issue. Stop,
  diagnose, fix, retry.
- A sub-agent reports empty findings: check the checkpoint file. If it has data, re-synthesise
  from it; if it is empty, the sub-agent likely could not connect.
