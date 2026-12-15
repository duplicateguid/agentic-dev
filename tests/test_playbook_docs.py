"""The Playbook docs section names exactly the rules, agents and skills under ``playbook/``."""
import re
import unittest

from _shared import DOCS, ROOT, read

PLAYBOOK = ROOT / "playbook"
SECTION = DOCS / "content" / "docs" / "playbook"
OVERVIEW = SECTION / "_index.md"
INSTALL_PAGE = SECTION / "install.md"
RULES, AGENTS, SKILLS = "Rules", "Agents", "Skills"
MIN_RUNG_RE = re.compile(r"^MIN_RUNG = \((\d+), (\d+), (\d+)\)", re.MULTILINE)
ROW_NAME_RE = re.compile(r"^\| `([a-z0-9-]+)` \|", re.MULTILINE)
FENCE_RE = re.compile(r"^```.*?^```", re.MULTILINE | re.DOTALL)
# A code span that reads as a rule, agent or skill: a hyphenated name, maybe a slash command.
NAME_SPAN_RE = re.compile(r"`/?([a-z][a-z0-9]*(?:-[a-z0-9]+)+)(?: [A-Z][0-9]+)?`")
PATH_RE = re.compile(r"playbook/(?:rules|agents|skills)/[a-z0-9-]+(?:\.md)?")


def stems(directory):
    """Return the names of the items in a playbook directory."""
    return {path.stem for path in (PLAYBOOK / directory).iterdir() if not path.name.startswith(".")}


def shipped():
    return {RULES: stems("rules"), AGENTS: stems("agents"), SKILLS: stems("skills")}


def table_names(text, heading):
    """Return the names in the first column of the table under ``### heading``."""
    body = text.split(f"### {heading}\n", 1)[1]
    return set(ROW_NAME_RE.findall(re.split(r"^##", body, maxsplit=1, flags=re.MULTILINE)[0]))


def named_spans(text):
    """Return the names a page refers to in inline code."""
    return set(NAME_SPAN_RE.findall(FENCE_RE.sub("", text)))


def section_pages():
    return sorted(SECTION.glob("*.md"))


class ParsingTests(unittest.TestCase):
    def test_table_names_stops_at_the_next_heading(self):
        text = "### Rules\n\n| Rule | x |\n|---|---|\n| `one` | y |\n\n### Agents\n| `two` | y |\n"
        self.assertEqual(table_names(text, RULES), {"one"})

    def test_named_spans(self):
        cases = (
            ("`fleet-checks` and `/dispatch-block B1`", {"fleet-checks", "dispatch-block"}),
            ("`--dry-run`, `sonnet` and `~/.claude/rules/my-project.md`", set()),
            ("```text\n`not-read`\n```", set()),
        )
        for text, expected in cases:
            with self.subTest(text=text):
                self.assertEqual(named_spans(text), expected)


class PlaybookSectionTests(unittest.TestCase):
    def test_the_tables_name_exactly_what_the_playbook_ships(self):
        text = read(OVERVIEW)
        for heading, names in shipped().items():
            with self.subTest(heading=heading):
                self.assertTrue(names)
                self.assertEqual(table_names(text, heading), names)

    def test_no_page_names_a_rule_agent_or_skill_that_does_not_exist(self):
        known = set().union(*shipped().values())
        for page in section_pages():
            with self.subTest(page=page.name):
                self.assertEqual(named_spans(read(page)) - known, set())

    def test_playbook_paths_on_the_pages_exist(self):
        for page in section_pages():
            for path in PATH_RE.findall(read(page)):
                with self.subTest(page=page.name, path=path):
                    self.assertTrue((ROOT / path).exists())

    def test_install_page_states_the_rung_version_the_installer_requires(self):
        version = ".".join(MIN_RUNG_RE.search(read(PLAYBOOK / "install.py")).groups())
        self.assertIn(f"`rung` {version} or later", read(INSTALL_PAGE))


if __name__ == "__main__":
    unittest.main()
