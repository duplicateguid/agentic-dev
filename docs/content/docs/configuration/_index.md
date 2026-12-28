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
| `docs/hugo.toml` | Site title, menu, the theme import and the settings that differ from the theme's |
| `docs/go.mod` | The site's Go module name and Go version. It [names no theme release](../getting-started/#run-the-site) |
| `Taskfile.yml` | The repository's [tasks](../getting-started/tasks/), including testing, building and installing the playbook |
| `practice/Taskfile.yml` | The `practice:` tasks for the practice repository |
| `mise.toml` | The Node, Go, Hugo and Dart Sass versions for local use |
| `.github/workflows/` | CI, GitHub Pages publishing and releases (see below) |
| `.github/actions/setup-toolchain/` | The Hugo, Dart Sass, Go, Task, Node and Python versions CI installs |

## Publishing under a subpath

Set `baseURL` to the published address, including the path, either in `docs/hugo.toml` or
[on the command line](../getting-started/tasks/#building-for-another-address). Any Hugo warning
[fails the build](../getting-started/troubleshooting/#a-hugo-warning-fails-the-build).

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
