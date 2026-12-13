# Code Quality Standards

## Cognitive Complexity

All code written must have a cognitive complexity under 15 per function. Prefer early returns, guard clauses, and decomposition into smaller functions over deeply nested or branching logic.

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
