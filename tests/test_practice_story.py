"""The capstone story's dependency structure, proved with the reference solutions.

The solutions are the diffs on the contributor page. Each case applies some of them to a throwaway
copy of ``practice/`` and checks which story tests still fail.
"""
import itertools
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from _shared import CONTRIBUTING, ENCODING, PRACTICE, read
from test_practice_reset import isolated_env

SOLUTIONS = CONTRIBUTING / "workshop-practice.md"
STORY = "story"
T1, T2, T3 = TASKS = ("T1", "T2", "T3")
BLOCK_RE = r"^### {task}:.*?^```diff\n(.*?)^```$"
PATCHED_RE = re.compile(r"^\+\+\+ b/practice/(\S+)$", re.MULTILINE)
FAILED_RE = re.compile(r"^(?:FAIL|ERROR): \S+ \(story\.(\w+)\.\w+\.(\w+)\)", re.MULTILINE)
TILL_TEST = ("test_till", "test_total_for_a_single_gift_wrap")
COUPON_TESTS = frozenset(
    ("test_coupons", name)
    for name in (
        "test_welcome_coupon_takes_ten_percent_off_before_tax",
        "test_staff_coupon_takes_a_quarter_off_before_tax",
        "test_receipt_shows_the_coupon_only_when_one_is_used",
        "test_an_unknown_code_is_rejected",
    )
)
SEEDED = COUPON_TESTS | {TILL_TEST}


def solution(task):
    """Return the reference diff for a task."""
    pattern = re.compile(BLOCK_RE.format(task=task), re.MULTILINE | re.DOTALL)
    return pattern.search(read(SOLUTIONS)).group(1)


def changed_files(task):
    return set(PATCHED_RE.findall(solution(task)))


class StorySolutionTests(unittest.TestCase):
    def failures_after(self, tasks):
        """Apply the tasks' diffs in order to a fresh copy and return its failing story tests."""
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            shutil.copytree(PRACTICE, root / PRACTICE.name, ignore=shutil.ignore_patterns("__pycache__"))
            for task in tasks:
                subprocess.run(
                    ["git", "apply", "-"], cwd=root, env=isolated_env(), check=True,
                    input=solution(task), capture_output=True, text=True, encoding=ENCODING,
                )
            done = subprocess.run(
                [sys.executable, "-B", "-m", "unittest", "discover", "-s", STORY, "-t", "."],
                cwd=root / PRACTICE.name, capture_output=True, text=True, encoding=ENCODING, check=False,
            )
        self.assertIn("\nRan ", done.stderr)
        return set(FAILED_RE.findall(done.stderr))

    def test_failures_after_each_set_of_solutions(self):
        cases = (
            ((), SEEDED),
            ((T1,), COUPON_TESTS),
            ((T2,), SEEDED),
            ((T3,), SEEDED),
            ((T1, T3), COUPON_TESTS),
            ((T3, T1), COUPON_TESTS),
            ((T1, T2), set()),
            ((T1, T3, T2), set()),
        )
        for tasks, expected in cases:
            with self.subTest(tasks=tasks):
                self.assertEqual(self.failures_after(tasks), set(expected))

    def test_no_two_tasks_change_the_same_file(self):
        for first, second in itertools.combinations(TASKS, 2):
            with self.subTest(tasks=(first, second)):
                self.assertTrue(changed_files(first))
                self.assertFalse(changed_files(first) & changed_files(second))

    def test_no_solution_edits_a_seeded_test(self):
        seeded_files = {f"{STORY}/{module}.py" for module, _ in SEEDED}
        for task in TASKS:
            with self.subTest(task=task):
                self.assertFalse(changed_files(task) & seeded_files)


if __name__ == "__main__":
    unittest.main()
