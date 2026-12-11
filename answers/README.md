# Practice answers

> **Spoiler:** these files hold the answers to the workshop's practice exercises. If you are taking
> the workshop, close this folder: you learn by doing the exercises, not by reading the answers.

They are for facilitators and maintainers. They are kept out of the published docs site on purpose,
and out of `practice/`, so learners and their agents are less likely to stumble on them. An agent
that searches the whole repository can still find them: if a learner's session quotes one of these
files, have them start again.

| File | Exercise | Holds |
| --- | --- | --- |
| [`easy.md`](easy.md) | `practice/easy/`, Pilot single session | The cause and the reference fix. |
| [`hard.md`](hard.md) | `practice/hard/`, Pilot coordination | The cause, the reference fix, a regression test and what review should catch. |
| [`story.md`](story.md) | `practice/story/`, Fleet Commander capstone | How the three tasks depend on each other, a reference solution for each and what review should catch. |

## Changing the exercises

If you rename a seeded test or add a bug, update `SEEDED_FAILURES` in
`practice/tools/verify_practice.py` and the reference fixes here. `tests/test_practice_story.py`
applies the diffs in `story.md`, so a stale story diff fails `task check`. Keep module file names
unique across `practice/`, because `trace` reports coverage by module name.
