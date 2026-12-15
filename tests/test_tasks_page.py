"""The Getting Started tasks page names exactly the tasks in the Taskfiles."""
import re
import unittest

from _shared import DOCS, PRACTICE, ROOT, read

TASKFILE = "Taskfile.yml"
NAMESPACE = "practice:"
TASKS_PAGE = DOCS / "content" / "docs" / "getting-started" / "tasks.md"
TASKS_BLOCK_RE = re.compile(r"^tasks:\n(.*)\Z", re.MULTILINE | re.DOTALL)
TASK_KEY_RE = re.compile(r"^  ([a-z][a-z0-9:-]*):[ \t]*$", re.MULTILINE)
FENCE_RE = re.compile(r"^```.*?^```", re.MULTILINE | re.DOTALL)
INLINE_CODE_RE = re.compile(r"`([^`\n]+)`")
COMMAND_RE = re.compile(r"\btask ([a-z][a-z0-9:-]*)")


def taskfile_tasks(text, prefix=""):
    """Return the names declared under a Taskfile's ``tasks:`` key."""
    block = TASKS_BLOCK_RE.search(text)
    names = TASK_KEY_RE.findall(block.group(1)) if block else []
    return {prefix + name for name in names}


def page_tasks(text):
    """Return the tasks a Markdown page names in ``task NAME`` code."""
    code = FENCE_RE.findall(text) + INLINE_CODE_RE.findall(FENCE_RE.sub("", text))
    return {name for snippet in code for name in COMMAND_RE.findall(snippet)}


def declared_tasks():
    return (taskfile_tasks(read(ROOT / TASKFILE))
            | taskfile_tasks(read(PRACTICE / TASKFILE), NAMESPACE))


class TaskParsingTests(unittest.TestCase):
    def test_taskfile_tasks_reads_only_the_keys_under_tasks(self):
        cases = (
            ("env:\n  A: 1\ntasks:\n  one:\n    cmds:\n      - x\n  a:b-c:\n", {"one", "a:b-c"}),
            ("includes:\n  practice:\n    dir: x\n", set()),
        )
        for text, expected in cases:
            with self.subTest(text=text):
                self.assertEqual(taskfile_tasks(text), expected)

    def test_page_tasks_reads_only_code(self):
        cases = (
            ("Run `task check` or `mise exec -- task test`.", {"check", "test"}),
            ("```bash\ntask docs:build -- --baseURL x\n```", {"docs:build"}),
            ("A task is not a command.", set()),
        )
        for text, expected in cases:
            with self.subTest(text=text):
                self.assertEqual(page_tasks(text), expected)


class TasksPageTests(unittest.TestCase):
    def test_both_taskfiles_are_read(self):
        self.assertLessEqual({"check", "practice:reset"}, declared_tasks())

    def test_every_task_is_on_the_page(self):
        self.assertEqual(declared_tasks() - page_tasks(read(TASKS_PAGE)), set())

    def test_every_task_on_the_page_exists(self):
        self.assertEqual(page_tasks(read(TASKS_PAGE)) - declared_tasks(), set())


if __name__ == "__main__":
    unittest.main()
