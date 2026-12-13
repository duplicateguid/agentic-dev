---
name: fleet-checks
description: "Evidence checks for a fleet of Claude Code agents and sessions: proving a spawned block-worker or child session actually started and is moving (not merely spawned), recovering one that failed or stalled, keeping to the machine budget of heavy sessions, running frontend dev servers and UI test suites one at a time, confirming a block's base branch really contains its dependency before starting and before opening a PR, and establishing who may merge. Use this skill whenever you coordinate or work inside a fleet: spawning, steering or reconciling workers, reporting fleet or block status, rebasing onto an integration branch, starting a dev server or UI tests locally, deciding whether to merge, or when the user says they are going offline."
---

# Fleet checks

Operational checks that keep a multi-agent fleet honest. Each one exists because skipping it
has already cost a real recovery: blocks reported as running that never started, a CPU pinned
hard enough to need a reboot, blocks built on a base missing their dependency, and merges that
landed before the user could validate.

The `coordinator` agent applies all four sections; a `block-worker` applies sections 2 to 4 to
its own block. Briefs written with the `dispatch-block` skill point workers here.

## Use when

- Spawning, steering, reconciling or reporting on workers (Agent-tool subagents or separate
  Claude Code sessions)
- A worker reports "done", or a block appears to be in flight
- Any block runs a frontend dev server or a UI test suite locally
- Starting a block that depends on another block, or preparing to open or merge a PR
- The user says they are going offline, or asks for fleet status

---

## 1. Liveness: a spawned worker is not a started block

A coordinator that marks a block "delegated" and moves on is reporting what it intended, not
what happened. **Never report a block as in flight without evidence that it moved.**

### Evidence by worker type

| Worker | Started means | Evidence, cheapest first |
| --- | --- | --- |
| Agent-tool subagent (`subagent_type: block-worker`, run in the background) | The call returned an agent id and no launch error | The completion notification, which arrives on its own in a later turn; before that, its transcript (`/tasks`) shows turns beyond the brief |
| Separate desktop session (`start_session`) | The session is listed in your linked family and is live | `list_sessions` with `{"linked": true}`: its `state` (`working`, `needs_input`, `failed`, `unread`, `idle`) and `live`; turns beyond the brief in the session itself |
| Session in its own worktree (`claude` started by hand, or any of the above) | Work exists outside the session | A non-empty diff or new commits on its branch; the branch on the remote (`git ls-remote --heads origin '<branch>'`); a PR (`gh pr list --head <branch>`) |

- **Rely on notifications; do not poll.** A background subagent reports through its completion
  notification, and a child session started with `wake_when_done` continues you when it ends
  its turn or fails to start. Reading state happens at a reconciliation tick you scheduled
  (see section 4), never in a loop or after a `sleep`.
- **A launch error is a failed launch.** An Agent call that returns an error (unknown
  `subagent_type`, no tools, a concurrency limit) started nothing; a child session whose
  `state` is `failed` started nothing useful.
- **`needs_input` is not progress.** A child session waiting on an approval or a question is
  blocked on the user. Say so in the status report; do not count it as running.
- **Stalled** means the worker has turns but no new activity across two consecutive
  reconciliation ticks.

### Recovery

- **Failed launch:** re-spawn once, within the machine budget. A second failure means taking
  the block back or holding it `pending`; never leave a phantom worker in the report.
- **Stalled:** message it once (`SendMessage` to the agent id or session name) with a concrete
  next action and a definition of done. If the next tick is unchanged, take the block back or
  dispatch it to a fresh worker. An agent you stopped yourself cannot be resumed; start a new
  one.
- **No local capacity:** a cloud session (`start_session` with `target: "cloud"`, or
  `claude --cloud`) is a valid overflow **only when the user has asked for the cloud and the
  block's execution location in the plan allows it**. A block with no execution location
  defaults to a local subagent, which does not allow the cloud. Cloud sessions can also be turned off by
  the organization. Otherwise there is no overflow: hold the block `pending`.

### Status reports name the evidence

"B2: branch pushed, PR #79 open, CI running", not "B2: in progress". A block you cannot
evidence is `unknown`, and `unknown` is reported to the user, never smoothed over.

## 2. Machine budget and single-flight frontend work

**Machine budget.** At most **2 heavy sessions** run at once on the machine: local worktrees
doing builds, dev servers, local cluster deploys. This is a limit of the machine, not of any
tool. Surplus independent blocks queue as `pending`; never raise the budget to compensate for a
saturated machine, because that slows every session, the coordinator's included.

**Frontend runs are stricter still.** Concurrent frontend dev servers and UI test runs pin the
CPU hard enough to need a reboot, whatever the session budget allows.

- **At most one frontend dev server or UI test/build run on the machine at a time**, across
  every session and subagent in the fleet.
- Parallel *coding* on UI blocks is fine. The serialised resource is the **run**: for example
  `npm run dev`, `pnpm dev`, `vite`, `vitest`, a browser test runner, or a Taskfile task that
  wraps one of them.
- The coordinator owns the token: schedule UI blocks so their validation phases do not overlap,
  and tell each UI worker in its brief that it must not start a dev server or UI test run until
  told, or must finish and exit before reporting.
- Never leave a dev server running after validation. Stop it by its process id and say so in
  the report.
- If the user reports a pinned CPU or a reboot, **stop all UI work first**, confirm no stray dev
  server or test processes remain, then resume one block at a time.

## 3. Base freshness: verify the tree, not the PR

Two distinct failures, both recurring.

**Before a dependent block starts**, confirm its dependency is *present in the base tree*, not
merely reported as merged. Look for the file or symbol the dependency was supposed to add:

```bash
git fetch origin <base>
git show origin/<base>:path/to/file | grep -q '<symbol>'
```

For a local integration branch that is not pushed, check the local ref instead
(`git merge-base --is-ancestor <commit> <base>`). If the dependency is absent, the block is
**blocked**: say so immediately and name what you checked (`gh pr list --base <base>`, the
branch search, the file grep). Do not start and improvise the missing dependency; that produces
a conflicting duplicate of a sibling's work.

**Before opening or merging a PR**, re-check freshness, because sibling PRs merge while you work:

```bash
git fetch origin && git log --oneline HEAD..origin/<base>
```

Non-empty output means: rebase onto the current tip, re-run the repo's own validation task on
the *rebased* tree, and force-push **your own branch, named explicitly**:

```bash
git push --force-with-lease origin <your-branch>
```

An unqualified `git push -f` resolves to whatever branch happens to be checked out, and a
guardrail hook, if installed, denies it. Never force-push a shared branch (`main`, `master`, or
an integration branch other sessions work from). Validation results from a stale base are not
evidence. Then confirm the PR still targets the intended base: stacked work usually targets a
feature or integration branch, not the default branch.

## 4. Merge authority

Merging is never the default. Establish authority explicitly and state it in every completion
report.

| Signal from the user | What you may do |
| --- | --- |
| Nothing said, or "I'm AFK" / "heading offline" | **Open the PR, do not merge.** Report green gates and stop. Going offline removes the reviewer; it does not grant authority. |
| "I want to validate locally first" / "don't merge" | Open the PR. No merge, no further pushes, no rebases until asked. |
| "You can merge when gates are green and comments are addressed" (or an equally explicit instruction) | Merge once required checks pass on the current head *and* review threads are resolved. Prefer **rebase merge**. |
| Block worker on an integration branch | Never merge your own block into the integration branch; the coordinator does. |

**Never enable auto-merge unless the user asks for it.** The desktop app's "Merge when ready"
turns on GitHub auto-merge, which lands code without another look and requests a squash merge
by default, losing the logical commit groups a rebase merge keeps. Merge authority granted for
green PRs is authority to merge them yourself, not to turn on auto-merge.

**Parking.** Once a block is declared complete, the worker **stops**: no more pushes, rebases or
status messages until explicitly woken. Re-rebasing and re-reporting a finished block is noise
the user has to shut down by hand. If the base later advances, wait for the coordinator's go
rather than starting a rebase yourself.

**Never block a turn waiting on CI or a merge.** Push, take one non-blocking reading
(`gh pr checks`, `gh run list -L 1`), schedule the follow-up and hand back:

- `CronCreate` for a one-shot or recurring re-check inside this session (it lives with the
  session and is restored on resume);
- `/loop` to repeat a prompt on an interval, with `ScheduleWakeup` setting the next tick of a
  self-paced loop;
- `/schedule` for a cloud scheduled task that runs without this session.

Cancel the schedule once the work lands. "PR open, CI running, re-check in 10m" is a complete
turn.
