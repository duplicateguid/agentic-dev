# Playbook

Shareable Claude Code rules, agents and skills for planning work as blocks, running those blocks
with a fleet of agents, and checking the result. This folder is the source of truth: the
repository's own `.claude/` links to it, and you can install it into your `~/.claude`.

## Layout

| Path | Holds | Installs to |
|------|-------|-------------|
| `rules/<name>.md` | Standards loaded in every session | `<target>/rules/<name>.md` |
| `agents/<name>.md` | Agent definitions | `<target>/agents/<name>.md` |
| `skills/<name>/` | Skills: a `SKILL.md` and any references | `<target>/skills/<name>/` |
| `optional/<pack>/` | Opt-in packs: their own `rules/` and `skills/`, and anything they need | Only with `--with <pack>` |
| `install.py` | Installer (Python 3.9+, standard library only) | not installed |

## Prerequisites

The playbook picks every model with `rung`, and the installer refuses to run without it:

- `rung` 0.4.0 or later on `PATH` (`rung update` upgrades an installed copy)
- its skill at `<target>/skills/rung/SKILL.md` (`rung skill install`)

### Optional knowledge-base pack

`optional/knowledge-base/` adds a rule and a skill that let sessions search and save findings in a
local OpenViking knowledge base. Selecting it also needs:

- `ov` on `PATH`, which `optional/knowledge-base/server/setup.sh` installs
- for that setup: Linux with systemd user services, rootless Podman 5.6 or later (the pod unit uses `ExitPolicy=`), a Secret Service
  keyring with the secret-tool command and about 7 GB of disk

Run the server setup first; the installer never runs it. Then:

```bash
task playbook:install APPLY=1 -- --with knowledge-base
```

See the [knowledge-base page](../docs/content/docs/playbook/knowledge-base.md) for the full steps,
day-to-day commands and removal.

## Install

From the repository root, preview and then apply:

```bash
task playbook:install
```

```bash
task playbook:install APPLY=1
```

Pass installer options after `--`, for example `task playbook:install -- --target /path/to/config`.
You can also run `python3 playbook/install.py` directly; it applies unless given `--dry-run`.

| Option | Effect |
|--------|--------|
| `--target DIR` | Install into `DIR` instead of `~/.claude` |
| `--dry-run` | Print what would change and change nothing |
| `--force` | Replace existing files or folders that differ, moving each one to `<target>/backups/playbook-<UTC time>/<kind>/<name>` |
| `--copy` | Copy instead of symlinking |
| `--with PACK` | Also install an optional pack, such as `--with knowledge-base`. Repeatable; an unknown name is an error that lists the packs |
| `--uninstall` | Remove the links that point into this playbook |

If anything in the target already exists and differs, nothing is installed and each conflict is
listed. Running the installer again is safe. With `--force`, each `replace:` line names the backup
the old item was moved to; if placing the new item fails, the old one is moved back.

Links point at this checkout, so whatever branch is checked out is what your sessions load. Keep
the folder in place; if you move it, run the installer again with `--force`.

### Without symlinks

On Windows, symlinks need Developer Mode. Otherwise use `--copy`. Copies do not follow updates:
after pulling, run `--copy --force`. Uninstall with `--uninstall --copy`, which removes only the
copies that are still identical to the playbook's.

## Uninstall

```bash
python3 playbook/install.py --uninstall
```

Your own files are left alone.

## Personal overlays

Keep anything specific to you or your projects out of this folder. Add it beside the installed
items under different names, for example `~/.claude/rules/my-project.md`, or in your own
`~/.claude/CLAUDE.md`. The installer and uninstaller never touch names the playbook does not
ship. If a playbook item does not suit you, delete its installed link rather than editing it
through the link, which would change this checkout. A deleted link comes back the next time you
run the installer.
