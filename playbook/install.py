#!/usr/bin/env python3
"""Install the playbook's rules, agents and skills into a Claude Code config directory.

Each item is symlinked (or copied with ``--copy``) into the target, by default ``~/.claude``.
Items under ``optional/<pack>/`` are installed only when the pack is named with ``--with``. Nothing that already exists is replaced without ``--force``, which moves what it displaces into
``<target>/backups/``, and ``--uninstall`` removes only what this playbook put there. Standard
library only.
"""
import argparse
from datetime import datetime, timezone
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

SOURCE = Path(__file__).resolve().parent
DEFAULT_TARGET = "~/.claude"

# Opt-in packs live in <source>/optional/<pack>/ and are laid out by kind like the playbook.
PACKS_DIR = "optional"
# Pack -> the command it needs on PATH, and the script in the pack that provides it.
PACK_COMMANDS = {"knowledge-base": ("ov", Path("server", "setup.sh"))}

# Kind of item -> whether each item is a directory (a skill) or a single Markdown file.
KINDS = {"rules": False, "agents": False, "skills": True}
MARKDOWN_SUFFIX = ".md"

RUNG = "rung"
MIN_RUNG = (0, 4, 0)
MIN_RUNG_TEXT = ".".join(map(str, MIN_RUNG))
RUNG_SKILL = Path("skills", RUNG, "SKILL.md")
# Only the release triple is compared, so a 0.4.0-dev-<commit> build satisfies 0.4.0.
VERSION_RE = re.compile(r"\b(\d+)\.(\d+)\.(\d+)")
VERSION_TIMEOUT_SECONDS = 30
FIX_UPDATE = "run `rung update`"
FIX_SKILL = "run `rung skill install`"
STORE_TRUE = "store_true"
BACKUPS = "backups"
BACKUP_PREFIX = "playbook-"
BACKUP_TIME_FORMAT = "%Y%m%dT%H%M%SZ"

EXIT_OK = 0
EXIT_FAILED = 1


class InstallError(Exception):
    """A reason the requested operation cannot be carried out."""


def rung_version(executable):
    """Return ``rung version`` as an integer triple, or ``None`` if it cannot be read."""
    try:
        result = subprocess.run(
            [executable, "version"],
            capture_output=True,
            text=True,
            timeout=VERSION_TIMEOUT_SECONDS,
            check=True,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    match = VERSION_RE.search(result.stdout)
    return tuple(map(int, match.groups())) if match else None


def binary_problem():
    """Return why the ``rung`` on PATH is unusable, or ``None`` if it is fine."""
    executable = shutil.which(RUNG)
    if executable is None:
        return f"{RUNG} is not on PATH: install {RUNG} {MIN_RUNG_TEXT} or later (or {FIX_UPDATE})"
    version = rung_version(executable)
    if version is None or version < MIN_RUNG:
        return f"{RUNG} {MIN_RUNG_TEXT} or later is required: {FIX_UPDATE}"
    return None


def pack_root(source, pack):
    """Return the directory that holds one pack."""
    return source / PACKS_DIR / pack


def available_packs(source):
    """Return the names of the packs the playbook ships."""
    return sorted(
        path.name
        for path in (source / PACKS_DIR).glob("*")
        if path.is_dir() and not path.name.startswith(".")
    )


def check_packs(source, packs):
    """Raise ``InstallError`` if any of ``packs`` is not one the playbook ships."""
    available = available_packs(source)
    unknown = [pack for pack in packs if pack not in available]
    if unknown:
        raise InstallError(
            f"unknown pack: {', '.join(unknown)} (available: {', '.join(available) or 'none'})"
        )


def pack_problem(source, pack):
    """Return why a selected pack cannot be used, or ``None`` if it can."""
    if pack not in PACK_COMMANDS:
        return None
    command, setup = PACK_COMMANDS[pack]
    if shutil.which(command) is not None:
        return None
    return f"{command} is not on PATH: run {pack_root(source, pack) / setup}, then install again"


def check_dependency(source, options):
    """Raise ``InstallError`` unless everything the selected items depend on is present."""
    skill = options.target / RUNG_SKILL
    problems = [binary_problem()]
    if not skill.is_file():
        problems.append(f"{skill} is missing: {FIX_SKILL}")
    problems += [pack_problem(source, pack) for pack in options.packs]
    problems = [problem for problem in problems if problem]
    if problems:
        raise InstallError("\n".join(problems))


def is_item(path, is_directory):
    """Return whether ``path`` is an installable item of the given shape."""
    if path.name.startswith("."):
        return False
    if is_directory:
        return path.is_dir()
    return path.is_file() and path.suffix == MARKDOWN_SUFFIX


def playbook_items(source, target, packs=()):
    """Return ``(source_path, destination)`` for every default item, then every pack item."""
    roots = [source, *(pack_root(source, pack) for pack in packs)]
    return [
        (path, target / kind / path.name)
        for root in roots
        for kind, is_directory in KINDS.items()
        for path in sorted((root / kind).glob("*"))
        if is_item(path, is_directory)
    ]


def links_to(destination, path):
    """Return whether ``destination`` is a symlink that points at ``path``."""
    if not destination.is_symlink():
        return False
    pointed = destination.parent / os.readlink(destination)
    return pointed.resolve() == path.resolve()


def tree(root):
    """Return the contents of a file, or of every file under a directory, keyed by path."""
    if root.is_file():
        return {".": root.read_bytes()}
    return {
        path.relative_to(root).as_posix(): path.read_bytes()
        for path in root.rglob("*")
        if path.is_file()
    }


def is_copy_of(destination, path):
    """Return whether ``destination`` is a real (not linked) identical copy of ``path``."""
    if destination.is_symlink() or not destination.exists() or not path.exists():
        return False
    return destination.is_dir() == path.is_dir() and tree(destination) == tree(path)


def is_installed(destination, path, copy):
    """Return whether ``destination`` already is what installing ``path`` would produce."""
    return is_copy_of(destination, path) if copy else links_to(destination, path)


def occupied(path):
    """Return whether anything, including a dangling symlink, is at ``path``."""
    return path.is_symlink() or path.exists()


def backup_root(target):
    """Return a fresh directory under ``<target>/backups`` named for the current UTC time."""
    stamp = datetime.now(timezone.utc).strftime(BACKUP_TIME_FORMAT)
    root = target / BACKUPS / f"{BACKUP_PREFIX}{stamp}"
    suffix = 1
    while occupied(root):
        suffix += 1
        root = target / BACKUPS / f"{BACKUP_PREFIX}{stamp}-{suffix}"
    return root


def remove(path):
    """Delete a link, file or directory without following links."""
    if path.is_dir() and not path.is_symlink():
        shutil.rmtree(path)
    else:
        path.unlink()


def place(path, destination, copy):
    """Link or copy one item to ``destination``."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    if not copy:
        try:
            destination.symlink_to(path, target_is_directory=path.is_dir())
        except OSError as error:
            raise InstallError(f"cannot link {destination} ({error}): retry with --copy") from error
    elif path.is_dir():
        shutil.copytree(path, destination)
    else:
        shutil.copy2(path, destination)


def replace(path, destination, copy, backup):
    """Move ``destination`` to ``backup``, place ``path`` there, and move it back if placing fails."""
    backup.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(destination), str(backup))
    try:
        place(path, destination, copy)
    except BaseException:
        if occupied(destination):
            remove(destination)
        shutil.move(str(backup), str(destination))
        raise


def pending_items(source, options):
    """Return the items still to install, after refusing anything unsafe to overwrite."""
    pending = []
    conflicts = []
    for path, destination in playbook_items(source, options.target, options.packs):
        # A linked parent directory could make the destination the source itself.
        if destination.parent.resolve().is_relative_to(source.resolve()):
            raise InstallError(f"{destination.parent} is inside the playbook: choose another target")
        if is_installed(destination, path, options.copy):
            continue
        if occupied(destination) and not options.force:
            conflicts.append(f"{destination} exists and differs: move it or use --force")
        pending.append((path, destination))
    if conflicts:
        raise InstallError("\n".join(conflicts))
    return pending


def install(source, options):
    """Install every item that is not installed yet.

    Refuses to change anything if any item conflicts. A failure while placing an item
    restores only that item; items already placed stay placed.
    """
    check_dependency(source, options)
    pending = pending_items(source, options)
    verb = "copy" if options.copy else "link"
    backups = backup_root(options.target)
    for path, destination in pending:
        if not occupied(destination):
            print(f"{verb}: {destination} <- {path}")
            if not options.dry_run:
                place(path, destination, options.copy)
            continue
        backup = backups / destination.parent.name / destination.name
        print(f"replace: {destination} <- {path} (backup: {backup})")
        if not options.dry_run:
            replace(path, destination, options.copy, backup)
    if not pending:
        print("nothing to install")


def is_owned(destination, path, copy):
    """Return whether uninstalling may delete ``destination``."""
    return links_to(destination, path) or (copy and is_copy_of(destination, path))


def is_from(destination, roots, kind, copy):
    """Return whether any of ``roots`` is where uninstalling may say ``destination`` came from."""
    return any(is_owned(destination, root / kind / destination.name, copy) for root in roots)


def uninstall(source, options):
    """Remove the playbook's links (and, with ``--copy``, its unmodified copies)."""
    # Every pack is searched, so removing needs no --with.
    roots = [source, *(pack_root(source, pack) for pack in available_packs(source))]
    # Walk the target, not the source, so links to since-removed items are found too.
    owned = [
        destination
        for kind in KINDS
        for destination in sorted((options.target / kind).glob("*"))
        if is_from(destination, roots, kind, options.copy)
    ]
    for destination in owned:
        print(f"remove: {destination}")
        if not options.dry_run:
            remove(destination)
    if not owned:
        print("nothing to remove")


def parse_args(argv):
    """Parse the command line."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--target", default=DEFAULT_TARGET, help="config directory (default: %(default)s)")
    parser.add_argument("--dry-run", action=STORE_TRUE, help="print what would change and change nothing")
    parser.add_argument("--force", action=STORE_TRUE, help="replace existing paths that differ, moving them to <target>/backups/")
    parser.add_argument("--copy", action=STORE_TRUE, help="copy instead of symlinking")
    parser.add_argument("--uninstall", action=STORE_TRUE, help="remove what this playbook installed")
    parser.add_argument("--with", dest="packs", action="append", default=[], metavar="PACK", help="also install an optional pack (repeatable)")
    options = parser.parse_args(argv)
    options.packs = list(dict.fromkeys(options.packs))
    options.target = Path(options.target).expanduser().absolute()
    return options


def main(argv=None, source=SOURCE):
    """Run the installer and return its exit code."""
    options = parse_args(argv)
    action = uninstall if options.uninstall else install
    try:
        check_packs(source, options.packs)
        action(source, options)
    except (InstallError, OSError) as error:
        print(f"error: {error}", file=sys.stderr)
        return EXIT_FAILED
    return EXIT_OK


if __name__ == "__main__":
    sys.exit(main())
