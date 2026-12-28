+++
title = "Getting Started"
description = "Open the workshop, run its site and checks locally."
icon = "rocket_launch"
draft = false
toc = true
weight = 100
+++

## Open the workshop with nothing installed

Open `docs/static/workshop/index.html` from your clone in a browser. The tools below are only
needed to build the documentation site and run the checks.

## Prerequisites

- [mise](https://mise.jdx.dev/), which installs the versions of Hugo, Dart Sass, Go and Node pinned
  in `mise.toml`: run `mise install` from the repository root
- [Task](https://taskfile.dev/installation/)
- Python 3

To use your own installs instead of the pinned ones, you need
[Hugo](https://gohugo.io/installation/) 0.170.0 or later (the theme's minimum),
[Dart Sass](https://sass-lang.com/dart-sass/) 1.80 or later with `sass` on your `PATH`, and
[Go](https://go.dev/doc/install), which Hugo uses to fetch the theme. CI uses the Hugo and Dart
Sass versions in `mise.toml`. An older Dart Sass, such as 1.77.5,
[fails the build](troubleshooting/#the-site-build-fails-with-invalid-deprecation-id).

## Run the site

From the repository root:

```bash
mise exec -- hugo server --source docs
```

Then open `http://localhost:1313/`. The workshop is embedded in the site at
`http://localhost:1313/docs/workshop/`.

The site takes its look and layouts from
[arcane-docs](https://github.com/duplicateguid/arcane-docs), which builds on Lotus Docs and is not
stored in this repository, so the first run needs network access to download it. A local build
also adds a `require` line for the theme to `docs/go.mod`. Do not commit that change: without the
line, a fresh clone builds with the newest theme release. While the line is there, your builds stay
on the release it names. `git checkout -- docs/go.mod` removes it, along with any other uncommitted
edit to that file, and the next build then needs network access to look up the newest release.

## Run the checks

```bash
mise exec -- task check
```

This runs the tests, builds the site and verifies the practice repository. The site build fails on
any Hugo warning, as it does in CI.

## More on the project

- [Tasks](tasks/): every task and when to use it
- [Repository layout](repository-layout/): what each top-level path holds
- [Troubleshooting](troubleshooting/): common failures and their causes

## Next steps

See [Configuration](../configuration/) for the settings you can change, or
[Contributing](../contributing/) before you edit anything.
