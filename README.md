# Agentic Dev

[![CI](https://github.com/duplicateguid/agentic-dev/actions/workflows/ci.yaml/badge.svg?branch=main)](https://github.com/duplicateguid/agentic-dev/actions/workflows/ci.yaml)

A hands-on workshop on agentic software engineering with Claude Code. Attendees start with a single
session fixing one bug, and finish by coordinating a fleet of agents across a whole story. The
workshop is a self-contained browser app published inside a Hugo documentation site. A small Python
practice repository with seeded bugs goes with it.

## The workshop

The workshop has two tracks of short acts. Each act mixes explanation with interactive exercises.

| Track | Acts | What you learn |
|-------|------|----------------|
| **Pilot** | 00–04 | Why agents fail and succeed, the four primitives (`CLAUDE.md`, skills, subagents and hooks), MCP servers versus CLIs with a skill, and coordinating custom subagent roles. You fix an easy bug in one session, then a hard bug with separate research, plan, build and review agents. |
| **Fleet Commander** | 05–08 | Shared standards, model economics and deterministic model selection, and coordinated fleets of subagents in worktrees. The capstone runs a fleet through a three-task story. |

| Act | Title | Track | Minutes |
|-----|-------|-------|---------|
| 00 | Opening: where are you on the curve? | Pilot | 5 |
| 01 | Why agents fail, and succeed | Pilot | 12 |
| 02 | The four primitives | Pilot | 10 |
| 03 | MCP servers vs. CLIs with a skill | Pilot | 7 |
| 04 | Coordinating subagents and custom roles | Pilot | 18 |
| 05 | Shared standards and the seven practices | Fleet Commander | 14 |
| 06 | Model economics and deterministic selection | Fleet Commander | 15 |
| 07 | Coordinated fleets: roles, plans and fleet checks | Fleet Commander | 13 |
| 08 | Story capstone and adoption | Fleet Commander | 10 |

You don't need to install anything to read the workshop: open
[`docs/static/workshop/index.html`](docs/static/workshop/index.html) in a browser.

## Repository layout

| Path | What it holds |
|------|---------------|
| `docs/` | The Hugo site, using the [Lotus Docs](https://github.com/colinwilson/lotusdocs) theme |
| `docs/static/workshop/` | The workshop app: the engine, the model selector, the acts and their data, in plain JavaScript |
| `docs/content/docs/` | Site pages: getting started, configuration, contributing guides and ADRs |
| `practice/` | The practice repository (Python standard library only): `easy/`, `hard/` and the capstone `story/` |
| `answers/` | Spoilers: the facilitators' answers to the practice exercises, kept out of the docs site |
| `playbook/` | Shareable Claude Code rules, agents and skills, with their installer |
| `.claude/` | This repository's Claude Code configuration: links to `playbook/`, so sessions here run under it |
| `tests/` | Python `unittest` and Node built-in test-runner suites for the workshop, selector and tooling |
| `.github/` | CI, GitHub Pages publishing and release workflows |
| `Taskfile.yml` | The validation tasks; `practice/Taskfile.yml` adds the `practice:` tasks |

## Getting started

Prerequisites:

- [Hugo](https://gohugo.io/installation/), extended edition, 0.158.0 or later
- [Dart Sass](https://sass-lang.com/dart-sass/) earlier than 1.80 (CI uses 1.77.5), with `sass` on
  your `PATH`: later versions warn about the theme's `@import` rules, which fails the build
- [Go](https://go.dev/doc/install), which Hugo uses to fetch the theme modules
- [Task](https://taskfile.dev/installation/)
- Python 3
- [mise](https://mise.jdx.dev/), which provides the Node version pinned in `mise.toml`

Run the site locally, then open `http://localhost:1313/`:

```bash
hugo server --source docs
```

Run every check: the tests, a docs build that fails on any Hugo warning, and the practice
verification:

```bash
mise exec -- task check
```

| Task | Does |
|------|------|
| `task test` | Python and Node tests, with Node coverage |
| `task docs:build` | Builds the site into `docs/public`, failing on any warning; add `-- --baseURL URL` to build for a subpath |
| `task check` | All of the above plus `practice:verify` |
| `task practice:test` | Runs the practice exercises; tests fail until the seeded bugs are fixed |
| `task practice:test-story` | Runs only the capstone story |
| `task practice:verify` | For maintainers: passes only when exactly the seeded tests fail |
| `task practice:reset` | Stashes your practice work and restores the exercises |

## Install the playbook

`playbook/` holds rules, agents and skills for planning work as blocks and running those blocks
with a fleet of agents. You can install it into your `~/.claude`.

Prerequisites:

- `rung` 0.4.0 or later on your `PATH` (`rung update` upgrades an installed copy)
- the `rung` skill, which ships with `rung`: run `rung skill install`
- [Task](https://taskfile.dev/installation/) and Python 3.9 or later

Preview the changes first:

```bash
task playbook:install
```

Then install:

```bash
task playbook:install APPLY=1
```

Both commands check for `rung` and its skill, and stop with the fix if either is missing.
Installer options go after `--`, for example `task playbook:install -- --target /path/to/config`.

The installed items are links into this checkout, so your sessions load whatever branch is checked
out. See [`playbook/README.md`](playbook/README.md) for the options, uninstalling and personal
overlays.

## CI, publishing and releases

- **CI** (`.github/workflows/ci.yaml`) runs on pull requests to `main` and pushes to `main`. It checks
  the commits against [Conventional Commits](https://www.conventionalcommits.org/) and runs
  `task check`.
- **Docs publishing** (`.github/workflows/pages.yaml`) deploys the site to GitHub Pages. CI runs it
  after a green build on `main`, and you can also run it by hand from the Actions tab.
- **Releases** (`.github/workflows/release.yaml`) follow each publish from `main`. The version comes
  from the commits since the last `v*` tag: a breaking change bumps the major version, a `feat` the
  minor version and anything else the patch version.

Pages must be enabled for the repository with **GitHub Actions** as the source.

## Contributing

Branch from `main`, add tests for new or changed code, run `mise exec -- task check`, and commit in
logical steps using Conventional Commits. The site's
[Contributing](docs/content/docs/contributing/_index.md) section has the authoring guides for the
workshop, its practice repository, the model selector and the theme.
