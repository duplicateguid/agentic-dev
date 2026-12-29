+++
date = '2026-12-28'
title = 'The knowledge base is an opt-in pack'
draft = false
icon = "description"
description = 'The playbook offers a local knowledge base as an opt-in pack, used through the ov CLI, with recall tied to planning and saving tied to closing a task.'
toc = true
weight = 1050
[params]
  status = "Accepted"
  deciders = "Repository owner"
  tags = ["playbook", "knowledge-base", "claude-code"]
+++

| Status | Deciders | Date |
|--------|----------|------|
| Accepted | Repository owner | 2026-12-28 |

## Context and Problem Statement

A finding made in one Claude Code session is lost to the next unless it is written down where the
next one looks. A local OpenViking server can hold such findings. How should the playbook offer it,
and when should a session use it?

## Decision Drivers

- The playbook should install and behave as before for someone who does not want a knowledge base.
  The server needs Linux, rootless Podman and about 7 GB of disk.
- Recall and saving have to happen without a person asking each time.
- The cost in tokens should be small.

## Considered Options

- An opt-in pack used through the `ov` CLI, with recall in planning and saving on closing a task
- Require the knowledge base for every install
- Detect `ov` and install the pack when it is present
- Register OpenViking's MCP server
- Prompt the session to save from an end-of-turn hook

## Decision Outcome

Chosen option: the opt-in pack.

- The pack is `playbook/optional/knowledge-base/`, selected with `--with knowledge-base`. A default
  install does not change and never looks for `ov`.
- Claude reaches the server with the `ov` CLI, guided by one rule and one skill. No MCP server is
  registered.
- The rule extends two habits the playbook already asks for. Writing a plan includes a search,
  recorded in the plan's `## Prior findings` section. Closing a task includes deciding whether it
  produced a finding, and saving it if so.

### Positive Consequences

- Nobody needs Podman or a server to use the playbook.
- A missing `## Prior findings` section shows that recall did not happen.

### Negative Consequences

- The server is set up with a separate command, and the pack has its own requirements
  ([the pack]({{< relref "/docs/playbook/knowledge-base" >}})).
- The rule loads in every session of a configuration that has the pack.
- The behaviour rests on a rule: nothing blocks a session that skips recall or saving.
- This repository's own `.claude/` does not link the pack, so its sessions do not load it.

## Evidence

Both measurements were taken on one machine, before this decision, with the rule and skill in the
author's own configuration.

| Period | Setup | Observed |
|--------|-------|----------|
| 2026-12-25, one day | End-of-turn hook | No recall across sessions. The hook fired at 24 of 34 turn ends in one session and cost about 9% of that session's cached input tokens |
| 2026-12-25 to 27, 31 sessions and 215 subagents | Recall tied to planning, saving tied to tasks | All 10 plan files had a `## Prior findings` section, with 19 lines citing a note and 13 saying nothing relevant. 38 reads of a note another session wrote, covering 20 notes and 12 reading sessions. Overhead well under 1% of cached input tokens. Server about 600 MB of memory, no GPU |

Limits of this evidence:

- It is one machine over three days, with no controlled comparison: the two periods differ in more
  than the trigger.
- **Time saved was not measured.**
- **Whether a recalled note ever misled a session was not measured.**

## Pros and Cons of the Options

### Opt-in pack

- Good, because the default install is unchanged.
- Bad, because a person has to know the pack exists and choose it.

### Require it

- Good, because every install would behave the same.
- Bad, because the playbook would stop installing where the server cannot run.

### Detect `ov`

- Good, because there would be no option to pass.
- Bad, because what gets installed would depend on what happens to be on the machine. No reason for
  rejecting it was recorded; this one is an inference.

### MCP server

- Good, because OpenViking ships one, so no skill would have to describe commands.
- Bad, because it adds a registration to keep, while a shell command needs none. The two were not
  measured against each other, and no reason for rejecting it was recorded; this one is an
  inference.

### End-of-turn hook

- Good, because it runs without depending on the session to remember.
- Bad, because it fired at most turn ends and cost about 9% of one session's cached input, with no
  recall across sessions that day. It was removed.

## Links

- [The knowledge-base pack]({{< relref "/docs/playbook/knowledge-base" >}})
- [The playbook]({{< relref "/docs/playbook" >}})
