+++
title = "Contributing"
description = "How to change the site and the workshop."
icon = "handshake"
draft = false
toc = true
weight = 300
+++

This section covers the development workflow and the authoring guides for the workshop.

## Making a change

1. Create a branch from `main`.
2. Make the change, with tests for new or changed code and any documentation it affects.
3. Run `mise exec -- task check` from the repository root. It must pass.
4. Commit in logical steps using [Conventional Commits](https://www.conventionalcommits.org/).
   CI rejects commits that do not follow them, and their types decide the next release version
   (see [Configuration](../configuration/#continuous-integration-and-publishing)).

See [Getting Started](../getting-started/) for the prerequisites.

## Guides
