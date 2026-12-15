+++
date = '2026-12-14'
title = 'The workshop is a dependency-free static app'
draft = false
icon = "description"
description = 'The workshop is plain HTML, CSS and JavaScript with no build step, served by the docs site and able to open from a file.'
toc = true
weight = 1010
[params]
  status = "Accepted"
  deciders = "Repository owner"
  tags = ["workshop", "docs"]
+++

| Status | Deciders | Date |
|--------|----------|------|
| Accepted | Repository owner | 2026-12-14 |

## Context and Problem Statement

The workshop is used for live screenshare walkthroughs and for self-paced reading afterwards, and
the repository also publishes a Hugo docs site. In what form should the workshop be built and
delivered?

## Decision Drivers

- It must work offline.
- It should open straight from a clone, with nothing installed.
- It should be reachable from the docs site.

## Considered Options

No source records these being compared. They are the alternatives the decision rules out.

- A static app with no dependencies, kept inside the docs site
- An app built with a framework or bundler from npm packages
- The workshop written as ordinary Hugo content pages

## Decision Outcome

Chosen option: a static app with no dependencies, kept inside the docs site, because it meets all
three drivers.

The app is under `docs/static/workshop/`. `index.html` loads its data, engine and section files
with plain `<script>` tags. There is no bundler, no `fetch` and no network request, and no external
scripts, styles or fonts. The selector's data files are JSON assigned to a variable, so a `<script>`
tag can load them from a `file://` page and the Python tests can parse them. The docs page
(`docs/layouts/docs/workshop.html`) shows the app in an iframe and links to it full screen.

### Positive Consequences

- Opening `docs/static/workshop/index.html` in a browser runs the workshop.
- The app needs no npm dependencies, and its JavaScript tests use Node's built-in test runner
  (`Taskfile.yml`).
- A section is one file under `acts/` that registers itself.

### Negative Consequences

- Components such as polls, quizzes and steppers are written and maintained here.
- The iframe needs a script to pass deep links between the docs page and the app, and some
  browser features are limited inside it (a copy button can fail to reach the clipboard).
- The offline guarantee is only partly tested. `tests/test_workshop_engine.py` and
  `tests/test_workshop_motion.py` check the stylesheets, `index.html` and `motion.js` for outside
  references, not the other scripts.
- The claim covers the app only. The docs site around it needs Hugo and downloads its theme as
  Hugo modules.

## Pros and Cons of the Options

### Static app with no dependencies

- Good, because it runs offline and from a file.
- Bad, because everything a framework would supply is written by hand.

### Framework or bundler

- Good, because it would supply components.
- Bad, because a build step would stand between a clone and a working page.

### Hugo content pages

- Good, because the workshop would share the site's layout and search.
- Bad, because reading it would need a Hugo build or the published site.

## More Info

This record was written from the repository as it stood on the date above. The workshop is already
a static app in the commit that migrates it into this repository, and the history does not say why
it took that shape or what else was tried.

## Links

- [Workshop contributor page]({{< relref "/docs/contributing/workshop" >}})
- [The model selector is a hand-kept copy of rung]({{< relref "20261214-selector-is-a-hand-kept-copy-of-rung" >}})
