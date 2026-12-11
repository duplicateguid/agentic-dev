"""The release-version script in .github/scripts, run against throwaway repositories."""
import importlib.util
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

from _shared import ENCODING, ROOT
from test_practice_reset import isolated_env

SCRIPT = ROOT / ".github" / "scripts" / "next_version.py"
SPEC = importlib.util.spec_from_file_location("next_version", SCRIPT)
nv = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(nv)

FEAT = "feat(workshop): add an act"
FIX = "fix: correct a typo"
DOCS = "docs: reword the guide"
PAGE_URL = "https://example.invalid/agentic-dev/"


class PureFunctionTests(unittest.TestCase):
    def test_parse_version_accepts_only_v_semver(self):
        self.assertEqual(nv.parse_version("v1.2.3"), (1, 2, 3))
        for tag in ("1.2.3", "v1.2", "v1.2.3-rc1", "release"):
            self.assertIsNone(nv.parse_version(tag), tag)

    def test_classify(self):
        cases = {
            (FEAT, ""): nv.KIND_FEAT,
            (FIX, ""): nv.KIND_FIX,
            (DOCS, ""): nv.KIND_OTHER,
            ("Merge branch 'x'", ""): nv.KIND_OTHER,
            ("feat!: drop the old track", ""): nv.KIND_BREAKING,
            ("refactor(x)!: rename", ""): nv.KIND_BREAKING,
            (FIX, "Text.\n\nBREAKING CHANGE: ids changed"): nv.KIND_BREAKING,
            (DOCS, "BREAKING-CHANGE: moved"): nv.KIND_BREAKING,
        }
        for (subject, body), kind in cases.items():
            self.assertEqual(nv.classify(subject, body), kind, subject)

    def test_bump(self):
        base = (1, 2, 3)
        self.assertEqual(nv.bump(base, {nv.KIND_BREAKING, nv.KIND_FEAT}), (2, 0, 0))
        self.assertEqual(nv.bump(base, {nv.KIND_FEAT, nv.KIND_FIX}), (1, 3, 0))
        self.assertEqual(nv.bump(base, {nv.KIND_FIX}), (1, 2, 4))
        self.assertEqual(nv.bump(base, {nv.KIND_OTHER}), (1, 2, 4))

    def test_render_notes_groups_sections_in_order(self):
        commits = [("a" * 40, DOCS, nv.KIND_OTHER), ("b" * 40, FEAT, nv.KIND_FEAT)]
        notes = nv.render_notes(commits, PAGE_URL)
        self.assertTrue(notes.startswith("## Features\n\n- " + FEAT + " (`bbbbbbb`)"))
        self.assertLess(notes.index("## Features"), notes.index("## Other changes"))
        self.assertNotIn("## Fixes", notes)
        self.assertTrue(notes.endswith(f"Docs site: {PAGE_URL}\n"))
        self.assertNotIn("Docs site", nv.render_notes(commits))


class ThrowawayRepo(unittest.TestCase):
    """A fresh repository on ``main`` with no commits; holds no tests itself."""

    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.repo = Path(self._tmp.name)
        self.env = isolated_env()
        self.run_git("init", "-q", "-b", "main")

    def tearDown(self):
        self._tmp.cleanup()

    def run_git(self, *args):
        subprocess.run(("git",) + args, cwd=self.repo, env=self.env, check=True, capture_output=True)

    def commit(self, message):
        self.run_git("commit", "-q", "--allow-empty", "-m", message)

    def plan(self):
        return nv.plan_release(cwd=self.repo, page_url=PAGE_URL)


class RepositoryTests(ThrowawayRepo):
    def test_first_release_bumps_from_zero(self):
        self.commit(DOCS)
        self.commit(FEAT)
        tag, notes = self.plan()
        self.assertEqual(tag, "v0.1.0")
        self.assertIn("## Other changes", notes)

    def test_release_counts_only_commits_after_the_latest_tag(self):
        self.commit(FEAT)
        self.run_git("tag", "v0.1.0")
        self.run_git("tag", "not-a-version")
        self.commit(FIX)
        tag, notes = self.plan()
        self.assertEqual(tag, "v0.1.1")
        self.assertNotIn(FEAT, notes)

    def test_highest_tag_wins_over_newest(self):
        self.commit(FEAT)
        self.run_git("tag", "v0.10.0")
        self.run_git("tag", "v0.9.0")
        self.commit(DOCS)
        self.assertEqual(nv.latest_tag(cwd=self.repo), "v0.10.0")
        self.assertEqual(self.plan()[0], "v0.10.1")

    def test_already_tagged_head_is_not_released(self):
        self.commit(FEAT)
        self.run_git("tag", "v0.1.0")
        self.assertIsNone(self.plan())


class MainTests(ThrowawayRepo):
    def run_main(self):
        notes = self.repo / "notes.md"
        output = self.repo / "output.txt"
        args = ["--notes-file", str(notes), "--output", str(output), "--page-url", PAGE_URL]
        old_cwd = Path.cwd()
        try:
            os.chdir(self.repo)
            self.assertEqual(nv.main(args), 0)
        finally:
            os.chdir(old_cwd)
        return notes, output.read_text(encoding=ENCODING)

    def test_main_writes_outputs_and_notes(self):
        self.commit(FEAT)
        notes, output = self.run_main()
        self.assertEqual(output, "release=true\ntag=v0.1.0\nversion=0.1.0\n")
        self.assertIn(FEAT, notes.read_text(encoding=ENCODING))

    def test_main_skips_a_released_head(self):
        self.commit(FEAT)
        self.run_git("tag", "v0.1.0")
        notes, output = self.run_main()
        self.assertEqual(output, "release=false\n")
        self.assertFalse(notes.exists())


if __name__ == "__main__":
    unittest.main()
