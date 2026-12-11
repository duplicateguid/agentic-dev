"""The commit-lint script in .github/scripts, run against throwaway repositories."""
import contextlib
import importlib.util
import io
import sys
import unittest

from _shared import SCRIPTS
from test_next_version import ThrowawayRepo

sys.path.insert(0, str(SCRIPTS))
SPEC = importlib.util.spec_from_file_location("lint_commits", SCRIPTS / "lint_commits.py")
lc = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(lc)

GOOD = "feat(workshop): add an act"
BAD = "Added stuff"
ZERO_SHA = "0" * 40


class HeaderTests(unittest.TestCase):
    def test_valid_headers(self):
        for header in (
            GOOD,
            "fix: correct a typo",
            "feat(api)!: drop the old endpoint",
            "docs: describe the README layout",
            "Merge branch 'main' into topic",
            'Revert "feat: add an act"',
        ):
            with self.subTest(header=header):
                self.assertEqual(lc.header_problems(header), [])

    def test_invalid_headers(self):
        cases = {
            BAD: "type(scope): subject",
            "feature: add an act": "type must be one of",
            "feat(Workshop): add an act": "scope must be lower case",
            "feat(): add an act": "scope must be lower case",
            "feat: ": "subject must not be empty",
            "fix: correct a typo.": "full stop",
            "fix: Correct a typo": "capital letter",
            "fix: CORRECT A TYPO": "capital letter",
            "fix: " + "a" * 100: "longer than 100",
        }
        for header, expected in cases.items():
            with self.subTest(header=header):
                problems = lc.header_problems(header)
                self.assertTrue(any(expected in p for p in problems), problems)


class RangeTests(ThrowawayRepo):
    def sha(self, rev="HEAD"):
        return lc.git("rev-parse", rev, cwd=self.repo).strip()

    def lint(self, base, head="HEAD"):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = lc.main(["--base", base, "--head", head], cwd=self.repo)
        return code, out.getvalue()

    def test_a_push_lints_only_the_commits_it_added(self):
        self.commit(BAD)
        base = self.sha()
        self.commit(GOOD)
        self.assertEqual(lc.revision_range(base, "HEAD", self.repo), f"{base}..HEAD")
        code, out = self.lint(base)
        self.assertEqual(code, 0)
        self.assertIn("Checked 1 commit(s)", out)

    def test_a_bad_commit_fails_with_an_annotation(self):
        self.commit(GOOD)
        base = self.sha()
        self.commit(BAD)
        code, out = self.lint(base)
        self.assertEqual(code, 1)
        self.assertIn("::error title=Commit ", out)
        self.assertIn("1 problem(s)", out)

    def test_a_new_branch_or_force_push_lints_since_the_last_release(self):
        self.commit(BAD)
        self.run_git("tag", "v0.1.0")
        self.commit(GOOD)
        unrelated = "1" * 40
        for base in ("", ZERO_SHA, unrelated):
            with self.subTest(base=base):
                self.assertEqual(lc.revision_range(base, "HEAD", self.repo), "v0.1.0..HEAD")
        self.assertEqual(self.lint(unrelated)[0], 0)

    def test_with_no_release_the_whole_history_is_linted(self):
        self.commit(BAD)
        self.commit(GOOD)
        self.assertEqual(lc.revision_range(ZERO_SHA, "HEAD", self.repo), "HEAD")
        self.assertEqual(self.lint(ZERO_SHA)[0], 1)


if __name__ == "__main__":
    unittest.main()
