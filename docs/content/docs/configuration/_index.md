+++
title = "Configuration"
description = "The files that configure the site and its checks."
icon = "settings"
draft = false
toc = true
weight = 200
+++

## Configuration files

| File | Purpose |
|------|---------|
| `docs/hugo.toml` | Site title, theme settings, menu and minimum Hugo version |
| `docs/go.mod` | Versions of the Hugo theme modules |
| `Taskfile.yml` | The `test`, `docs:build` and `check` tasks |
| `practice/Taskfile.yml` | The `practice:` tasks for the practice repository |
| `mise.toml` | The Node version used by the tests |
| `.github/workflows/` | CI, GitHub Pages publishing and releases (see below) |
| `.github/actions/setup-toolchain/` | The Hugo, Dart Sass, Go, Task, Node and Python versions CI installs |

## Publishing under a subpath

Set `baseURL` to the published address, including the path, either in `docs/hugo.toml` or on
the command line:

```bash
task docs:build -- --baseURL https://example.org/agentic-dev/
```

`docs:build` fails on any Hugo warning, including deprecations raised by the theme. To silence one
from the theme, override its template under `docs/layouts/` (as
`docs/layouts/partials/docs/footer/flexsearch.html` does) rather than relaxing the build.

## Continuous integration and publishing

| Workflow | Runs on | Does |
|----------|---------|------|
| `ci.yaml` | Pull requests to `main` and pushes to `main` | Lints the commits, runs `task check`, then on `main` publishes the site and a release |
| `commitlint.yaml` | Called by CI | Checks the pushed or pull request commits against Conventional Commits with `.github/scripts/lint_commits.py`; after a force-push it checks every commit since the last release |
| `pages.yaml` | Called by CI on `main`, or run by hand | Builds the site for the GitHub Pages URL and deploys it |
| `release.yaml` | Called by CI after the site is deployed | Tags and publishes a GitHub release |

Releases are versioned from the commits since the last `v*` tag: a breaking change (`!` or a
`BREAKING CHANGE:` footer) bumps the major version, a `feat` the minor version and anything else
the patch version. The release notes group those commits by type. The logic lives in
`.github/scripts/next_version.py`.

GitHub Pages must be enabled for the repository with **GitHub Actions** as its source.

## Workshop page options

The workshop page embeds `workshop/index.html` by default. A page that uses
`layout = "workshop"` can embed a different app by setting the `workshopPath` front matter field
to a path relative to the site root, with no leading slash (a leading slash drops the `baseURL`
subpath).
