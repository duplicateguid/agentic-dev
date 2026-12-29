# Code Quality Standards

## Cognitive Complexity

All code written must have a cognitive complexity under 15 per function. Prefer early returns, guard clauses, and decomposition into smaller functions over deeply nested or branching logic.

## File Size

A source file must stay under 500 lines, and a test file under 800. An agent reads a file whole, so
a long file costs that read for every change to it, and two workers cannot edit it at the same time.

- A change that would take a file past its limit splits the file in the same change.
- A change that touches a file already past its limit splits it before making the change, as a
  separate commit that only moves code, so the move can be reviewed apart from the edit.
- Split along a responsibility (a domain, a layer, types apart from behaviour), not by line count,
  and split a test file along with its subject.
- Exempt: generated files, lock files, fixtures, data tables and vendored code.

## Unit Testing & Coverage

All code written must have corresponding unit tests. Target a minimum of 85% code coverage. Tests should cover the happy path, edge cases, and error conditions. If a function is non-trivial, it needs a test.

## No String Literal Duplication

Do not duplicate string literals in code. Extract repeated strings into named constants, variables, or configuration values. This applies to error messages, keys, URLs, format strings, and any other literal that appears more than once.

## Documentation Updates

If a git repository contains documentation (e.g. a `docs/` directory, README, or similar), assess whether significant code changes warrant documentation updates. Update docs when:

- Public APIs, CLI commands, or configuration options change
- New features or behaviors are introduced
- Existing documented behavior is modified or removed

This assessment must happen for every significant code change, even if the conclusion is that no doc update is needed.

## Validation

Never validate a change with raw toolchain commands when the repo defines its own validation
tasks (Taskfile, Makefile, scripts, CI jobs): find and use those instead, and cite only those in a
PR's Testing section. Raw commands are fine for inner-loop iteration.
