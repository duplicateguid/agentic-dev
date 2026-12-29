# Shared knowledge base — recall when planning, save when an item is done

A local OpenViking knowledge base carries findings between sessions, including sessions that
start days later, in other repos, after the original one is archived. It is reached with the `ov`
CLI. Load the `openviking` skill for the commands before the first `ov` call of a session.

Both steps below are part of routines you already follow. Neither is optional when its routine
runs, and neither runs at any other fixed moment.

## Recall is a step of planning

This extends the planning rule. Before you write or revise a plan file:

- Run one `ov find` for each distinct subject of the plan (a tool, a repo, a system), three at
  most.
- Record the outcome in the plan file as a `## Prior findings` section placed before the blocks.
  Give one line per search: the query, then either the note's URI and what it changed in the
  plan, or `nothing relevant`.
- A plan file without that section is incomplete, in the same way as a block without a model.

Results always come back, relevant or not. When every score is under about 0.77, nothing is saved
on the subject. Above that the score does not decide: look at the file names of the top three and
read a note whose name fits the subject. A recalled note is evidence, not fact. Check its date and
the versions it names, and verify it before relying on it for anything costly.

Outside planning, run one search before you research a tool, an error message or a piece of the
user's setup that the current repo and conversation do not answer.

## Capture is a step of closing a todo

This extends the todo-discipline rule. When you mark an item done, decide whether that item
produced a finding. If it did, save it in the same response as the status change. Also save a
decision at the moment the user makes it, such as an approved plan or a chosen option.

A finding is something a later session would otherwise have to rediscover:

- **Decisions**, with the reason and what was rejected.
- **Gotchas**: behaviour that cost real time to find, with the fix or workaround.
- **Research**: what the options were, what was ruled out and why.
- **Evidence that contradicts documentation**, with the version and how it was observed.
- **Facts about the user's machines and setup** that are not written down in a repo.

Search before you save. If a note on the subject exists, append a dated update to it instead of
writing a second note. If a recalled note turns out to be wrong, append a dated correction.

Do not save: task progress or status, anything the repo or its git history already records, what
a quick search or the official docs answer correctly, guesses you did not check, or any secret,
key, token or other people's personal data.

Say in one line what you saved and where. If the item produced no finding, say nothing about it.

This is separate from your own memory files, which hold how to work with this user. Findings
about tools, systems and decisions go to the knowledge base.

Only at the user's request: importing their files or directories, replacing a note's content, and
deleting anything.
