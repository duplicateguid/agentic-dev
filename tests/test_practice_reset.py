"""``task practice:reset`` stash labels, run against a throwaway repository so the real stash is untouched."""
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unittest

from _shared import ENCODING, PRACTICE

TASKFILE = "Taskfile.yml"
EXERCISE_FILES = ("easy/work.txt", "hard/work.txt", "story/work.txt")
TASK_MISSING = "task is not on PATH: run the suite as `mise exec -- task test`"
# The PID sits before the fixed-width time, so one label is never a substring of another.
LABEL_RE = re.compile(r"practice reset trunk pid (\d+) \d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$")
IDENTITY = "practice-test"


def isolated_env():
    """The environment without any inherited ``GIT_*`` setting, with a throwaway identity."""
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    for role in ("AUTHOR", "COMMITTER"):
        env[f"GIT_{role}_NAME"] = IDENTITY
        env[f"GIT_{role}_EMAIL"] = f"{IDENTITY}@example.invalid"
    env["GIT_CONFIG_GLOBAL"] = os.devnull
    return env


class ResetLabelTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = Path(tmp.name)
        shutil.copy(PRACTICE / TASKFILE, self.repo / TASKFILE)
        self.edit("committed")
        self.run_in_repo("git", "init", "--quiet", "--initial-branch=trunk")
        self.run_in_repo("git", "add", ".")
        self.run_in_repo("git", "commit", "--quiet", "-m", "baseline")

    def edit(self, text):
        for name in EXERCISE_FILES:
            path = self.repo / name
            path.parent.mkdir(exist_ok=True)
            path.write_text(text, encoding=ENCODING)

    def run_in_repo(self, *command):
        return subprocess.run(command, cwd=self.repo, env=isolated_env(), check=True,
                              capture_output=True, text=True, encoding=ENCODING).stdout

    def test_two_resets_in_quick_succession_get_different_labels(self):
        task = shutil.which("task")
        self.assertIsNotNone(task, TASK_MISSING)
        printed = []
        for attempt in ("first", "second"):
            self.edit(attempt)
            printed.append(self.run_in_repo(task, "reset"))
        labels = self.run_in_repo("git", "stash", "list", "--format=%gs").splitlines()
        matches = [LABEL_RE.search(label) for label in labels]
        self.assertEqual(len(labels), 2)
        self.assertTrue(all(matches), labels)
        self.assertEqual(len({match.group(1) for match in matches}), 2, labels)
        for output in printed:
            self.assertEqual(output.count("Your stash entry: stash@{0}"), 1, output)


if __name__ == "__main__":
    unittest.main()
