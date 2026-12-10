# Practice repository

Small codebases with seeded bugs for the workshop's hands-on steps.

| Path | Used in | What it holds |
| --- | --- | --- |
| `practice/easy/` | Pilot, single session | One bug to fix in a single Claude Code session. |
| `practice/hard/` | Pilot coordination and Fleet Commander capstone | A harder bug for separate research, plan, build and review agents. |

Run the practice tests from the repository root:

```bash
task practice:test
```

The tests fail until you fix the seeded bugs. `task practice:verify` is the maintainers' check
that exactly the seeded tests fail on an unfixed tree; `task check` runs it.
