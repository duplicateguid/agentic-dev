+++
title = "Troubleshooting"
description = "Common failures when building the site and running the checks."
icon = "build"
draft = false
toc = true
weight = 130
+++

## The site build fails with Sass deprecation warnings

**Symptom:** `task docs:build` fails on warnings that the theme's Sass `@import` rules are
deprecated.

**Cause:** Dart Sass 1.80 and later raise those warnings, and the build treats every warning as an
error. `.github/actions/setup-toolchain/action.yml` records the limit.

**Fix:** check `sass --version`, and put a Dart Sass earlier than 1.80 on your `PATH` (CI uses
1.77.5).

## The first run fails to load modules

**Symptom:** Hugo stops with `failed to load modules`.

**Cause:** the first run downloads the theme modules listed in `docs/go.mod`. If your Go is older
than the version that file names, Go may also download that toolchain.

**Fix:** run the first build with network access.

## A Hugo warning fails the build

**Symptom:** `task docs:build`, and so `task check`, stops with a `panic:` message that repeats a
`WARN` line.

**Cause:** the task passes `--panicOnWarning` to Hugo, so any warning stops the build, including a
deprecation raised by the theme.

**Fix:** fix what the `WARN` line names. For a warning from the theme, override its template under
`docs/layouts/`, as `docs/layouts/partials/docs/footer/flexsearch.html` does, instead of relaxing
the build.

## Node is not on PATH

**Symptom:** tests fail with a message such as ``node is not on PATH: run the suite as `mise exec
-- task test` ``.

**Cause:** Node comes from mise, at the version set in `mise.toml`.

**Fix:** prefix the command: `mise exec -- task check`.

## Practice tests fail

**Symptom:** `task practice:test` or `task practice:test-story` reports failures on a fresh clone.

**Cause:** this is intended. The exercises have seeded bugs, and their tests fail until you fix
them.

**Check:** `task practice:verify` passes on an unfixed tree only when exactly the seeded tests
fail. `task check` runs it, so your practice fix makes `task check` fail; `task practice:reset`
sets your work aside. See [Practice](../../practice/).
