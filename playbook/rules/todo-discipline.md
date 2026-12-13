# Todo Discipline — The List Is Live State, Not a Report

A durable list of what is happening *right now* — a todo table, task list, or equivalent
structured tracker your client provides — is the record of in-flight work. Its value comes
entirely from being accurate **while the work is in flight** — that is what lets a session
recover after context is scrolled away, lets a coordinator see which blocks are actually
running, and lets you resume after a compaction or a restart. A list that is only correct once
the work is already finished has none of that value; it is a changelog written from memory.

## The two ways this fails

Both of these look like a well-maintained list at the end of the session. Neither one is.

1. **Retroactive backfill.** The work gets done, and *then* the todos are written up — inserted
   already marked `done`, or all flipped to `done` in a single batch at the end. The table
   becomes a summary of the past instead of a picture of the present.
2. **Insert and abandon.** A list is created up front during planning, and then execution
   proceeds entirely in context. Items sit at `pending` while their work is finished, started,
   or dropped. The list quietly describes a session that no longer exists.

## The rules are mechanical, not a matter of judgment

Stated as intent — "keep todos up to date" — this rule loses every time, because at the moment
of the decision there is always a reason to defer: the update feels like ceremony, the next
action is right there, the batch can be done at the end. So it is not a matter of intent.

- **Never insert a todo whose status is already `done`.** Recording a completed item as new is
  writing history, and it is the single clearest signature of a list being used as a report. A
  todo is created `pending` (or `in_progress` if you are starting it immediately), and it reaches
  `done` only by a later update. If you find yourself about to record finished work as a new
  `done` row, the list was not being maintained — insert it honestly and fix the habit from that
  point forward rather than backfilling the rest to match.
- **Set `in_progress` before the first tool call of that item, not after.** The transition marks
  *intent to start*, so it is worthless if it trails the work.
- **Set `done` in the same turn the work is verified**, before moving to the next item. Not at
  the end of the phase, not at the end of the session, not "once the batch is finished".
- **Exactly one item is `in_progress` at a time** in a given session. Two means the list stopped
  tracking reality. (A coordinator is the deliberate exception: see the `coordinator` agent.)
- **A status change is part of the work, never an epilogue to it.** Batch it into the same
  response as the tool calls it describes. Where your client offers a structured store (Claude
  Code's built-in task list tool), this costs one extra call alongside calls you are already
  making; where it does not, keep the same discipline in whatever freeform form is available.
- **Never mark `done` what you have not verified.** If a check is still running, the item stays
  `in_progress`. "Done" means the outcome was observed, not that the edit was made.

## Keeping the list honest as the work changes

- **Work discovered mid-session gets inserted when it is discovered**, not remembered for later.
  A plan that grew three new tasks and a list that still shows the original five have diverged.
- **Abandoned work is resolved explicitly.** If an item is no longer going to be done, mark it
  `blocked` with the reason in its description, or delete it. Leaving it `pending` forever is
  what makes old lists untrustworthy.
- **`blocked` always records why**, in the description — a blocked item with no reason cannot be
  acted on by anyone, including you after a compaction.
- **Re-read the list, don't reconstruct it from memory.** After any compaction, handoff, or long
  gap, read the task list first and let it — not recollection — tell you what is outstanding.

## Before you end a turn

Any turn that started, finished, blocked, or discovered work must leave the table matching
reality. This is a reconciliation, not a batch update — if it is routinely finding several stale
rows, the per-item rules above were not being followed and that is the thing to fix.

Ending a turn with an item still `in_progress` is correct and expected when the work is genuinely
still in flight — a scheduled CI re-check, a running worker. Ending it `in_progress` because the
status was never updated is not.

## When a list is not warranted

Do not manufacture ceremony. A single-step request, a one-file edit, or a question that is
answered by reading needs no todo list. Use one when the work has several steps worth tracking,
spans multiple turns, or will be delegated — and once you have one, the rules above are absolute.
