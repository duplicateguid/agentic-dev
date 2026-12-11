"""Work out the next release tag and its notes from the Conventional Commits since the last tag.

A breaking change bumps the major version, a ``feat`` the minor version and anything else the
patch version: every push to main changes the published workshop, so every push is a release.
With no earlier ``v*`` tag the history is bumped from 0.0.0. When HEAD is already the latest tag
(a re-run) no release is made.

Writes ``release``, ``tag`` and ``version`` to ``$GITHUB_OUTPUT`` and the notes to ``--notes-file``.
"""
import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

TAG_PREFIX = "v"
INITIAL_VERSION = (0, 0, 0)
VERSION_RE = re.compile(r"^v(\d+)\.(\d+)\.(\d+)$")
HEADER_RE = re.compile(r"^(?P<type>[a-z]+)(?:\([^)]*\))?(?P<bang>!)?: .+$")
BREAKING_FOOTER_RE = re.compile(r"^BREAKING[ -]CHANGE:", re.MULTILINE)
FIELD_SEP = "\x1f"
RECORD_SEP = "\x1e"
KIND_BREAKING = "breaking"
KIND_FEAT = "feat"
KIND_FIX = "fix"
KIND_OTHER = "other"
SECTIONS = (
    (KIND_BREAKING, "Breaking changes"),
    (KIND_FEAT, "Features"),
    (KIND_FIX, "Fixes"),
    (KIND_OTHER, "Other changes"),
)
SHORT_SHA = 7


def parse_version(tag):
    """The (major, minor, patch) of a ``vX.Y.Z`` tag, or None for any other tag."""
    match = VERSION_RE.match(tag)
    if not match:
        return None
    return tuple(int(part) for part in match.groups())


def format_tag(version):
    return TAG_PREFIX + ".".join(str(part) for part in version)


def classify(subject, body):
    """Which release-notes section a commit belongs to."""
    match = HEADER_RE.match(subject)
    if BREAKING_FOOTER_RE.search(body) or (match and match.group("bang")):
        return KIND_BREAKING
    if not match:
        return KIND_OTHER
    kind = match.group("type")
    return kind if kind in (KIND_FEAT, KIND_FIX) else KIND_OTHER


def bump(version, kinds):
    """The version after releasing commits of the given kinds."""
    major, minor, patch = version
    if KIND_BREAKING in kinds:
        return (major + 1, 0, 0)
    if KIND_FEAT in kinds:
        return (major, minor + 1, 0)
    return (major, minor, patch + 1)


def render_notes(commits, page_url=""):
    """Markdown notes grouping (sha, subject, kind) commits by section, oldest first."""
    lines = []
    for kind, title in SECTIONS:
        entries = [c for c in commits if c[2] == kind]
        if not entries:
            continue
        lines += ["", f"## {title}", ""]
        lines += [f"- {subject} (`{sha[:SHORT_SHA]}`)" for sha, subject, _ in entries]
    if page_url:
        lines += ["", f"Docs site: {page_url}"]
    return "\n".join(lines).lstrip("\n") + "\n"


def git(*args, cwd=None):
    result = subprocess.run(("git",) + args, cwd=cwd, check=True, capture_output=True, text=True)
    return result.stdout


def latest_tag(cwd=None):
    """The highest ``vX.Y.Z`` tag reachable from HEAD, or None."""
    tags = git("tag", "--merged", "HEAD", "--list", "v*", cwd=cwd).split()
    versions = [v for v in (parse_version(t) for t in tags) if v is not None]
    return format_tag(max(versions)) if versions else None


def commits_since(tag, cwd=None):
    """(sha, subject, kind) for each commit after ``tag`` (or in all history), oldest first."""
    revision = f"{tag}..HEAD" if tag else "HEAD"
    fmt = FIELD_SEP.join(("%H", "%s", "%b")) + RECORD_SEP
    raw = git("log", "--reverse", f"--format={fmt}", revision, cwd=cwd)
    commits = []
    for record in raw.split(RECORD_SEP):
        if not record.strip():
            continue
        sha, subject, body = record.strip("\n").split(FIELD_SEP)
        commits.append((sha, subject, classify(subject, body)))
    return commits


def plan_release(cwd=None, page_url=""):
    """(tag, notes) for the next release, or None when HEAD has nothing new to release."""
    previous = latest_tag(cwd)
    commits = commits_since(previous, cwd)
    if not commits:
        return None
    base = parse_version(previous) if previous else INITIAL_VERSION
    tag = format_tag(bump(base, {kind for _, _, kind in commits}))
    return tag, render_notes(commits, page_url)


def write_outputs(path, values):
    with open(path, "a", encoding="utf-8") as handle:
        for key, value in values.items():
            handle.write(f"{key}={value}\n")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--notes-file", required=True, type=Path)
    parser.add_argument("--page-url", default="")
    parser.add_argument("--output", default=os.environ.get("GITHUB_OUTPUT", os.devnull))
    args = parser.parse_args(argv)
    planned = plan_release(page_url=args.page_url)
    if planned is None:
        print("HEAD is already released; nothing to do.")
        write_outputs(args.output, {"release": "false"})
        return 0
    tag, notes = planned
    args.notes_file.write_text(notes, encoding="utf-8")
    write_outputs(args.output, {"release": "true", "tag": tag, "version": tag[len(TAG_PREFIX):]})
    print(f"Next release: {tag}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
