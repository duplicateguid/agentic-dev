import atexit
import contextlib
import io
from pathlib import Path
import tempfile
import textwrap
import unittest

import verify_practice as vp

MODULE_SOURCE = """\
def double(value):
    return value * 2
"""
TEST_SOURCE = """\
import unittest
from .{module} import double


class DoubleTests(unittest.TestCase):
    def test_right(self):
        self.assertEqual(double(2), 4)

    def test_wrong(self):
        self.assertEqual(double(2), 5)

    @unittest.skip("later")
    def test_later(self):
        pass
"""


class FixtureTree:
    """A throwaway practice tree whose package name is unique to this test."""

    def __init__(self, directory):
        self.root = Path(directory).resolve()
        suffix = "".join(c for c in self.root.name if c.isalnum())
        self.package = f"pkg_{suffix}"
        module = f"mod_{suffix}"
        folder = self.root / self.package
        folder.mkdir()
        (folder / "__init__.py").write_text("")
        self.module_path = folder / f"{module}.py"
        self.module_path.write_text(MODULE_SOURCE)
        self.test_path = folder / "test_it.py"
        self.test_path.write_text(TEST_SOURCE.format(module=module))
        self.suite = vp.Suite(self.root, self.root)

    def test_id(self, name):
        return f"{self.package}.test_it.DoubleTests.{name}"


class VerifyTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        # Not addCleanup: `trace` reads every traced source file after the tests have finished.
        atexit.register(directory.cleanup)
        self.tree = FixtureTree(directory.name)

    def run_main(self, expected):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            status = vp.main(self.tree.root, (self.tree.suite,), expected)
        return status, out.getvalue(), err.getvalue()

    def test_run_suite_reports_failures_and_skips(self):
        outcome = vp.run_suite(self.tree.suite)
        self.assertEqual(outcome.failed, {self.tree.test_id("test_wrong")})
        self.assertEqual(outcome.skipped, {self.tree.test_id("test_later")})

    def test_trace_measures_the_module(self):
        coverage = vp.trace_suite(self.tree.suite)
        self.assertEqual(coverage[str(self.tree.module_path)], 100)

    def test_main_reports_problems(self):
        status, out, err = self.run_main(frozenset())
        self.assertEqual(status, 1)
        self.assertIn("100%", out)
        self.assertIn(f"unexpected failure: {self.tree.test_id('test_wrong')}", err)
        self.assertIn("skipped test", err)

    def test_main_passes_when_only_the_expected_test_fails(self):
        source = self.tree.test_path.read_text()
        self.tree.test_path.write_text(source.replace('@unittest.skip("later")', ""))
        status, out, err = self.run_main(frozenset({self.tree.test_id("test_wrong")}))
        self.assertEqual((status, err), (0, ""))
        self.assertIn("Exactly the 1 seeded tests fail", out)


class ReportingTests(unittest.TestCase):
    def test_outcome_problems(self):
        cases = (
            ({"a"}, set(), []),
            ({"a", "b"}, set(), ["unexpected failure: b"]),
            (set(), set(), ["seeded test did not fail: a"]),
            ({"a"}, {"c"}, ["skipped test: c"]),
        )
        for failed, skipped, expected in cases:
            with self.subTest(failed=failed, skipped=skipped):
                self.assertEqual(vp.outcome_problems(failed, skipped, {"a"}), expected)

    def test_parse_summary_reads_each_row(self):
        text = textwrap.dedent("""\
            lines   cov%   module   (path)
                4   75%   one   (/x/one.py)
               12   100.0%   two   (/x/two.py)
            noise
        """)
        self.assertEqual(vp.parse_summary(text), {"/x/one.py": 75, "/x/two.py": 100})

    def test_coverage_floor(self):
        modules = [Path("/x/one.py"), Path("/x/two.py"), Path("/x/three.py")]
        coverage = {"/x/one.py": vp.MIN_COVERAGE, "/x/two.py": vp.MIN_COVERAGE - 1}
        problems = vp.coverage_problems(modules, coverage)
        self.assertEqual(len(problems), 2)
        self.assertIn("two.py (84%)", problems[0])
        self.assertIn("three.py (0%)", problems[1])
