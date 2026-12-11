"""Check commit headers against Conventional Commits (the @commitlint/config-conventional rules).

Lints ``--base..--head``. When the base is missing, all zeros (a new branch) or not an ancestor of
the head (a force-push), it lints every commit since the latest ``v*`` release tag instead, or the
whole history when there is none. Merge commits and ``git revert`` headers are skipped.
"""
import argparse
import re
import subprocess
import sys

from next_version import git, latest_tag

TYPES = ("build", "chore", "ci", "docs", "feat", "fix", "perf", "refactor", "revert", "style", "test")
MAX_HEADER = 100
HEADER_RE = re.compile(r"^(?P<type>\w+)(?:\((?P<scope>[^()]*)\))?!?: (?P<subject>.*)$")
IGNORED_RE = re.compile(r'^(?:Merge |Revert ")')
ZERO_SHA_RE = re.compile(r"^0+$")


def header_problems(header):
    """Every rule the header breaks, as short messages; empty when it is valid."""
    if IGNORED_RE.match(header):
        return []
    problems = [f"header is longer than {MAX_HEADER} characters"] if len(header) > MAX_HEADER else []
    match = HEADER_RE.match(header)
    if not match:
        return problems + ['header must look like "type(scope): subject"']
    return problems + _part_problems(match.group("type"), match.group("scope"), match.group("subject"))


def _part_problems(kind, scope, subject):
    problems = []
    if kind not in TYPES:
        problems.append(f"type must be one of {', '.join(TYPES)}")
    if scope is not None and (not scope or scope != scope.lower()):
        problems.append("scope must be lower case and not empty")
    if not subject.strip():
        problems.append("subject must not be empty")
    elif subject.endswith("."):
        problems.append("subject must not end with a full stop")
    elif _sentence_or_upper_case(subject):
        problems.append("subject must not start with a capital letter (sentence case) or be all capitals")
    return problems


def _sentence_or_upper_case(subject):
    first = subject.split()[0]
    if subject.isupper():
        return True
    return first[0].isupper() and first[1:] == first[1:].lower() and len(first) > 1


def is_ancestor(base, head, cwd=None):
    result = subprocess.run(("git", "merge-base", "--is-ancestor", base, head), cwd=cwd, capture_output=True)
    return result.returncode == 0


def revision_range(base, head, cwd=None):
    """The ``git log`` range to lint; see the module docstring for the fallback."""
    if base and not ZERO_SHA_RE.match(base) and is_ancestor(base, head, cwd):
        return f"{base}..{head}"
    tag = latest_tag(cwd)
    return f"{tag}..{head}" if tag else head


def headers(revisions, cwd=None):
    """(sha, header) pairs for the commits in ``revisions``, oldest first."""
    raw = git("log", "--reverse", "--format=%H %s", revisions, cwd=cwd)
    return [tuple(line.split(" ", 1)) for line in raw.splitlines() if line]


def main(argv=None, cwd=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", default="")
    parser.add_argument("--head", default="HEAD")
    args = parser.parse_args(argv)
    revisions = revision_range(args.base, args.head, cwd)
    commits = headers(revisions, cwd)
    failures = 0
    for sha, header in commits:
        for problem in header_problems(header):
            failures += 1
            print(f"::error title=Commit {sha[:7]}::{header}: {problem}")
    print(f"Checked {len(commits)} commit(s) in {revisions}: {failures} problem(s).")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
