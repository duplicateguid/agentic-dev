+++
title = "Repository layout"
description = "What each top-level path in the repository holds."
icon = "account_tree"
draft = false
toc = true
weight = 120
+++

| Path | What it holds |
|------|---------------|
| `.claude/` | This repository's Claude Code configuration: its rules, agents and skills are links into `playbook/`, so sessions here run under it |
| `.github/` | The CI, commit lint, Pages publishing and release workflows, their scripts and the toolchain setup action |
| `answers/` | Spoilers: the facilitators' answers to the practice exercises, kept out of the docs site |
| `docs/` | The Hugo site, using the [arcane-docs](https://github.com/duplicateguid/arcane-docs) theme (a Hugo module that builds on [Lotus Docs](https://github.com/colinwilson/lotusdocs), imported in `docs/hugo.toml`): pages in `content/`, the workshop page's layout in `layouts/` and its styles in `assets/`, and the workshop app in `static/workshop/` |
| `playbook/` | Shareable Claude Code rules, agents and skills, with their installer, `install.py` |
| `practice/` | The practice repository: `easy/`, `hard/`, the capstone `story/` and the maintainers' `tools/` |
| `tests/` | Python `unittest` suites, with the Node tests in `js/` and test data in `fixtures/` |
| `.gitignore` | Paths Git ignores, including the site build output |
| `LICENSE` | The Apache License 2.0 |
| `README.md` | The repository's front page |
| `Taskfile.yml` | The [tasks](../tasks/) for testing, building and installing |
| `mise.toml` | The Node, Go, Hugo and Dart Sass versions |

## Inside `docs/static/workshop/`

| Path | What it holds |
|------|---------------|
| `index.html` | The page that loads the app |
| `acts/` | One file for each section of the workshop |
| `assets/` | The engine, motion layer, model selector, section 07's star map and styles |
| `data/` | The model selector's rules and schema |

The [Contributing](../../contributing/) guides explain how to change each part.
