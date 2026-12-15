"""Act 05 (Shared standards) content checks, split out of ``test_acts_fleet.py`` by block B0.

The act-local logic (the practice tabs) is exercised in ``tests/js/fleet-05.test.js``.
"""
import re
import unittest

from _shared import DOCS_URL, STANDARDS, SUBAGENTS_SKIP_RE, act_text

COPY_BLOCK = "<pre data-ws-copy>"
MIN_COPYABLE_BLOCKS_05 = 4
PATH_RULE_RE = re.compile(r'---\npaths:\n  - "[^"]+"\n(?:  - "[^"]+"\n)*---')
SKILL_RE = re.compile(r"---\nname: [a-z-]+\ndescription: .+\n---")
CORRECT_OPTION_RE = re.compile(r'data-correct="true"[^>]*>([^<]+)<')


class SharedStandardsTests(unittest.TestCase):
    def setUp(self):
        self.text = act_text(STANDARDS)

    def test_restores_copyable_files(self):
        self.assertGreaterEqual(self.text.count(COPY_BLOCK), MIN_COPYABLE_BLOCKS_05)
        for name in ("CLAUDE.md (repository root)", ".claude/rules/testing.md", "SKILL.md"):
            with self.subTest(name=name):
                self.assertIn(name, self.text)

    def test_rule_and_skill_examples_use_the_real_frontmatter(self):
        self.assertRegex(self.text, PATH_RULE_RE)
        self.assertRegex(self.text, SKILL_RE)

    def test_proves_discovery_with_context_and_behaviour(self):
        for needle in ("/context all", "Memory files", "InstructionsLoaded", "Available", "Discovered", "Applied"):
            with self.subTest(needle=needle):
                self.assertIn(needle, self.text)

    def test_does_not_claim_subagents_skip_claude_md(self):
        self.assertIsNone(SUBAGENTS_SKIP_RE.search(self.text))
        self.assertIn("Explore and Plan agents (and web-fetch) skip CLAUDE.md", self.text)

    def test_subagent_quiz_answer_is_explore(self):
        self.assertIn("The built-in Explore agent", CORRECT_OPTION_RE.findall(self.text))

    def test_cites_the_docs_it_relies_on(self):
        for page in ("memory", "sub-agents", "skills"):
            with self.subTest(page=page):
                self.assertIn(DOCS_URL + page, self.text)


if __name__ == "__main__":
    unittest.main()
