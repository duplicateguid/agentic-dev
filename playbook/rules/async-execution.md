# Asynchronous Execution — Never Block a Turn on CI

Waiting on CI, on a merge, or on a sibling session inside a turn spends a whole turn on doing
nothing while everything that depends on that session stalls. It is never the right answer.

- **Schedule instead of polling.** For a re-check inside this session, one-shot or recurring
  (for example, reconciling open PRs and check state), use `CronCreate`. For self-paced repeats,
  use `/loop`, where `ScheduleWakeup` only sets the loop's next run: it is not a general one-shot
  wakeup. For work that should run as a cloud scheduled task, without this session, use
  `/schedule`. Cancel the schedule as soon as the work lands. If no scheduling primitive is
  available, end the turn and hand off explicitly (to the user, or to external automation such as
  a CI webhook) rather than spin-waiting.
- **Let completions wake you.** Spawn sub-agents in the background (Agent tool) or as separate Claude Code
  sessions, and let their completion notifications arrive on their own, rather than asking them
  for status.
- **Going offline is a mode switch, not a pause.** When the user says they are going offline:
  schedule the reconciliation (or note that it must happen on next contact if no scheduler is
  available), ensure every in-flight worker has an unambiguous definition of done, and do not
  spawn anything that needs a user decision to make progress.
- Report and hand back rather than idling. "Pushed, CI running, re-check scheduled for 10m" is
  a complete turn.

## The prohibition is mechanical, not a matter of judgment

The rule above was already here and was still violated, because "don't poll" reads as advice
about *intent* and it is easy to tell yourself a particular wait is the reasonable exception. It
is not advice. **Never run a foreground command whose purpose is to wait**, regardless of how it
is spelled:

- No `sleep` before a status check, no `for`/`while` loop that re-checks until a condition holds,
  no `gh run watch`, no `gh pr checks --watch`, no `--wait` flag on any CI or deployment command.
- A long initial-wait/timeout on a status command is the same violation in a different costume.
- This holds **even when the wait is expected to be short**, even when it is "the last step", and
  even when running unattended with the user away. A user should never have to abort a foreground wait.

**What to do instead, every time:**

1. Push / trigger the work.
2. Take a single non-blocking reading (`gh pr checks`, `gh run list -L 1`) — one call, no sleep.
3. **Schedule the follow-up** (`CronCreate`, `/loop` or `/schedule`, as above). Size the
   delay from how long the previous comparable run took; if there is no prior run to size
   against, use **5 minutes**.
4. Report status and **end the turn with no further tool calls.**

If the scheduled check finds the run still in flight, schedule again — do not switch to waiting
because "it must be nearly done". Cancel the schedule once the work lands.

Waiting on a *sub-agent you spawned* is the one adjacent case that is not this: a background
Agent-tool sub-agent (or a separate Claude Code session that reports back) sends a completion
notification when it finishes. Rely on that notification; do not poll its output, `sleep`, or
re-check it in a loop. If the sub-agent
has no completion signal, treat it like any other async dependency: schedule a follow-up and end
the turn.
