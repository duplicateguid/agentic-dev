+++
title = "Troubleshooting"
description = "Common failures when building the site and running the checks."
icon = "build"
draft = false
toc = true
weight = 130
+++

## The site build fails with `Invalid deprecation id`

**Symptom:** `task docs:build` stops with `panic: Invalid deprecation id "global-builtin".`
`hugo server` still serves the site, but warns `Invalid deprecation id`.

**Cause:** your Dart Sass is too old. The theme asks Dart Sass to silence some deprecation warnings
by name, and an older release, such as 1.77.5, does not know all of those names. The build treats
the resulting warning as an error.

**Fix:** check `sass --version`. Run the command through `mise exec --`, which uses the version
pinned in `mise.toml`, or install that version yourself.

## Hugo fails to load modules offline

**Symptom:** Hugo stops with `failed to load modules`.

**Cause:** the first run downloads the theme, which `docs/hugo.toml` imports, and the modules the
theme depends on. So does any build after `docs/go.mod` is restored, because Hugo looks up the
newest theme release. If your Go is older than the version `docs/go.mod` names, Go may also
download that toolchain.

**Fix:** build with network access.

## The theme cannot be fetched from `udit.ca`

**Symptom:** Hugo stops with `failed to load modules` although you are online, and the error names
`udit.ca/arcane-docs`, for example
`reading https://udit.ca/arcane-docs?go-get=1: 406 Not Acceptable`.

**Cause:** Hugo is fetching the theme directly from `udit.ca` instead of through Go's public module
proxy. That host refuses requests from Go releases before 1.27. Newer releases are accepted at
present, but the site does not rely on that.

**Fix:** keep the `proxy = "https://proxy.golang.org,direct"` line under `[module]` in
`docs/hugo.toml`. The `HUGO_MODULE_PROXY` environment variable overrides that line, so unset it or
give it the same value.

## A Hugo warning fails the build

**Symptom:** `task docs:build`, and so `task check`, stops with a `panic:` message that repeats a
`WARN` line.

**Cause:** the task passes `--panicOnWarning` to Hugo, so any warning stops the build, including a
deprecation raised by the theme.

**Fix:** fix what the `WARN` line names. A warning from the theme is fixed in
[arcane-docs](https://github.com/duplicateguid/arcane-docs): report it there, and do not copy the
theme's template into `docs/layouts/` or relax the build.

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
