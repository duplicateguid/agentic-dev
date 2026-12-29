+++
title = "The knowledge-base pack"
description = "An optional local knowledge base that Claude Code sessions search while planning and write to when they close a task."
icon = "database"
draft = false
toc = true
weight = 164
+++

The knowledge-base pack lets one session recall what an earlier one found. It runs
[OpenViking](https://github.com/volcengine/OpenViking) v0.5.10 on your own machine, and Claude Code
searches it and writes to it with the `ov` command line tool. The pack is opt-in: the
[playbook](../) installs and works without it.

## What the pack is

It lives in `playbook/optional/knowledge-base/` and has three parts:

| Part | What it is |
|------|------------|
| `rules/openviking.md` | A rule every session loads: search before writing a plan, and save a finding when closing a task that produced one. It extends the `planning` and `todo-discipline` rules |
| `skills/openviking/SKILL.md` | The `ov` commands, loaded only when Claude needs them |
| `server/` | The setup script and the `lib/` files it sources, the smoke test and the files for the local server |

The server is a rootless Podman pod with two containers: OpenViking, and Ollama serving the
`nomic-embed-text` embedding model on CPU. Keep these points in mind:

- It uses embeddings only. There is no language model and no GPU use, so OpenViking's directory
  summaries and memory extraction are off. Search, read, write and grep work.
- The API listens on `127.0.0.1:1933` only and is protected by an API key.
- No MCP server is registered. Claude calls `ov` through its shell.

[Why it is built this way]({{< relref "/docs/adrs/20261228-knowledge-base-is-an-opt-in-pack" >}}).

## Requirements

- Linux with systemd user services and rootless Podman 5.6 or later (the pod unit uses
  `ExitPolicy=`). Podman 4 does not work, because it has no pod units. It has been tested with Podman 6.2.1 and systemd 263.
- A Secret Service keyring that is unlocked when you log in, such as GNOME Keyring or KeePassXC,
  with the `secret-tool` command. The root key is stored there.
- These commands: `podman systemctl timeout secret-tool busctl curl python3 ss od install sha256sum`.
  The setup script checks for them and names one that is missing.
- Port 1933 free on the loopback address.
- About 7 GB of disk for the two images and the model, and about 1.5 GB of memory at peak. In normal
  use the two containers take about 600 MB.
- `~/.local/bin` on your `PATH`. The setup installs `ov` and `ov-smoke` there, and the playbook
  installer looks for `ov` on `PATH`.
- The playbook's own [prerequisites](../install/#prerequisites), to install the rule and skill.

## Set up the server

From the repository root, as your own user and not as root, preview the steps first:

```bash
playbook/optional/knowledge-base/server/setup.sh --dry-run
```

Then run it:

```bash
playbook/optional/knowledge-base/server/setup.sh
```

The first run downloads about 7 GB and can take a while. No key comes with the repository: they are
generated on your machine. The script skips work that is already done, so you can run it again after
a failure. It does the following:

1. Copies the server files into `~/.config/containers/systemd`, `~/.config/systemd/user`,
   `~/.openviking` and `~/.local/bin/ov-smoke`, replacing only files that differ, and enables the
   autostart unit.
2. Generates a root key and stores it in your keyring and in a Podman secret.
3. Pulls both images, pinned by tag and digest.
4. Starts Ollama and pulls the embedding model before the server starts.
5. Starts the server, then creates the account `local` and a user named after your login.
6. Copies the `ov` binary out of the server image to `~/.local/bin/ov`.
7. Writes your user key to `~/.openviking/ovcli.conf`, readable by you only.
8. Runs `ov-smoke`, which adds, searches and removes a temporary directory.

Setup has worked when the script ends after the smoke test passes. To check again later:

```bash
ov-smoke
```

After the first setup the server starts with your user session.

## Install the rule and skill

The installer never runs the server setup, so run it first. Then preview:

```bash
task playbook:install -- --with knowledge-base
```

And install:

```bash
task playbook:install APPLY=1 -- --with knowledge-base
```

This installs the default playbook items plus the pack's rule and skill. With the pack selected, the
installer stops if `ov` is not on your `PATH`. The other [installer options](../install/#install)
work as usual. If you use `--copy`, pass `--with knowledge-base` again when you update, or the
pack's copies stay old.

New sessions pick up the rule and skill; running sessions do not. Claude asks for permission the
first time it runs `ov`. Allow `ov` commands if you do not want to be asked each time.

## Day to day

| To | Run |
|----|-----|
| Start or recover the server | `systemctl --user start openviking.service` |
| Stop it | `playbook/optional/knowledge-base/server/setup.sh --teardown`. It starts again at your next login |
| Search by hand | `ov find "your question"` |
| Add your own files | `ov add-resource <dir> --to viking://resources/<name> --processing-mode vectors_only --wait` |

Sessions keep their findings under `viking://resources/findings/<topic>/`.

## Gotchas

- **Always pass `--processing-mode vectors_only`** to `ov add-resource` and `ov write`. Without it
  the server tries to call a language model that does not exist.
- **`ov find` always returns results**, relevant or not. When every score is under about 0.77,
  nothing on the subject is saved. Above that, scores of right and unrelated notes overlap, so go
  by the file name. Read a note before relying on it, and check its date and the versions it names.
- **`ov write --mode create` overwrites** an existing file. Check with `ov stat <uri>` first; it
  exits 1 when the file does not exist.
- **`ov add-resource` to an existing target replaces its contents**: files missing from the source
  are deleted.
- **`ov grep` is case-sensitive.** Pass `-i` to ignore case.
- **Do not change the image versions casually.** OpenViking v0.5.10 refuses to create an account
  without a language model, although its documentation calls one optional. The setup script passes
  an inert placeholder to get past that check, and a later version may behave differently. To
  upgrade, change the `Image=` line in both `.container` files under `server/quadlet/`, run the setup
  script again and confirm that `ov-smoke` passes.
- **The user key cannot be read back from the server.** If `~/.openviking/ovcli.conf` is lost, run
  the setup script again and it issues a new one.
- **Back up the root key.** The keyring entry "OpenViking root key" is the only copy outside Podman.

## Removing it

Stop the server and delete the knowledge base and the model. **This cannot be undone:**

```bash
playbook/optional/knowledge-base/server/setup.sh --teardown --delete-volumes
```

Disable the automatic start:

```bash
systemctl --user disable openviking-autostart.service
```

Delete the installed files, including the rule and skill:

```bash
rm -r ~/.config/containers/systemd/openviking* ~/.config/systemd/user/openviking-autostart.service \
  ~/.openviking ~/.local/state/openviking ~/.local/bin/ov ~/.local/bin/ov-smoke \
  ~/.claude/rules/openviking.md ~/.claude/skills/openviking
```

Delete the root key and reload systemd:

```bash
podman secret rm openviking-root-key
secret-tool clear service openviking type root-key
systemctl --user daemon-reload
```

The two container images stay in Podman's storage until you remove them. To drop only the rule and
skill and keep the server, delete `~/.claude/rules/openviking.md` and `~/.claude/skills/openviking`.
Running the installer without `--with` does not remove them. `--uninstall` removes the pack's links
along with the rest of the playbook's.

## What has been tested

The setup was tested on one Arch-based Linux machine, including a rebuild from empty volumes and a
restart after a reboot. Other distributions, a keyring other than GNOME Keyring and the
`--teardown` paths have not been tested.
