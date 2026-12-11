"""The practice answers live in ``answers/``, outside the published docs and ``practice/``."""
import re
import unittest

from _shared import ANSWERS, DOCS, ENCODING, PRACTICE, ROOT, read

ANSWER_FILES = ("README.md", "easy.md", "hard.md", "story.md")
# A reference fix is a diff against a practice file.
PRACTICE_DIFF_RE = re.compile(r"^\+\+\+ b/practice/", re.MULTILINE)
ANSWERS_LINK = "https://github.com/duplicateguid/agentic-dev/tree/main/answers"
SPOILER = "**Spoiler:**"
PRACTICE_PAGE = DOCS / "content" / "docs" / "contributing" / "workshop-practice.md"


def text_files(root):
    for path in sorted(root.rglob("*")):
        if path.is_file() and path.suffix in {".md", ".html", ".js", ".toml"}:
            yield path


class AnswersPlacementTests(unittest.TestCase):
    def test_answer_files_exist_and_open_with_a_spoiler_warning(self):
        for name in ANSWER_FILES:
            with self.subTest(name=name):
                self.assertIn(SPOILER, read(ANSWERS / name))

    def test_every_exercise_answer_has_a_reference_diff(self):
        for name in ANSWER_FILES[1:]:
            with self.subTest(name=name):
                self.assertRegex(read(ANSWERS / name), PRACTICE_DIFF_RE)

    def test_no_reference_diff_is_published_or_left_in_practice(self):
        for root in (DOCS / "content", DOCS / "static", DOCS / "layouts", PRACTICE):
            for path in text_files(root):
                with self.subTest(path=path.relative_to(ROOT)):
                    self.assertNotRegex(path.read_text(encoding=ENCODING), PRACTICE_DIFF_RE)

    def test_the_practice_page_links_to_the_answers_folder(self):
        self.assertIn(ANSWERS_LINK, read(PRACTICE_PAGE))


if __name__ == "__main__":
    unittest.main()
