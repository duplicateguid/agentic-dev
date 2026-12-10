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

## Publishing under a subpath

Set `baseURL` to the published address, including the path, either in `docs/hugo.toml` or on
the command line:

```bash
hugo --source docs --minify --baseURL https://example.org/agentic-dev/
```

## Workshop page options

The workshop page embeds `workshop/index.html` by default. A page that uses
`layout = "workshop"` can embed a different app by setting the `workshopPath` front matter field
to a path relative to the site root, with no leading slash (a leading slash drops the `baseURL`
subpath).
