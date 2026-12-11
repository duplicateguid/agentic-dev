+++
title = "Getting Started"
description = "Run the workshop site and its checks locally."
icon = "rocket_launch"
draft = false
toc = true
weight = 100
+++

You can read the workshop without installing anything: open `docs/static/workshop/index.html`
in a browser. The tools below are needed to build the documentation site and run the checks.

## Prerequisites

- [Hugo](https://gohugo.io/installation/), extended edition, 0.158.0 or later
- [Dart Sass](https://sass-lang.com/dart-sass/) earlier than 1.80 (CI uses 1.77.5), with `sass` on
  your `PATH`: later versions warn about the theme's `@import` rules, which fails the build
- [Go](https://go.dev/doc/install), used by Hugo to fetch the theme modules
- [Task](https://taskfile.dev/installation/)
- Python 3
- [mise](https://mise.jdx.dev/), which provides the Node version pinned in `mise.toml`

## Run the site

From the repository root:

```bash
hugo server --source docs
```

Then open `http://localhost:1313/`. The first run downloads the theme modules, so it needs
network access.

## Run the checks

```bash
mise exec -- task check
```

This runs the tests, builds the site and verifies the practice repository. The site build fails on
any Hugo warning, as it does in CI.

## Next steps

See [Configuration](../configuration/) for the settings you can change, or
[Contributing](../contributing/) before you edit anything.
