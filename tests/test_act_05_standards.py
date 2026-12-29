"""Act 05 (Shared standards) content checks, split out of ``test_acts_fleet.py`` by block B0.

The act-local logic (the practice tabs) is exercised in ``tests/js/fleet-05.test.js``.
"""
import re
import unittest

from _shared import (
    DOCS_URL,
    FINDINGS_HEADING,
    ONE_MACHINE,
    ROOT,
    STANDARDS,
    SUBAGENTS_SKIP_RE,
    UNMEASURED,
    act_text,
)

COPY_BLOCK = "<pre data-ws-copy"
PLAYBOOK = ROOT / "playbook"
PLAYBOOK_HEADING = "The playbook: a complete baseline"
INSTALL_COMMAND = "task playbook:install"
MAX_NOTE_CHARS = 160
LIFECYCLE_HEADING = "The lifecycle:"
MIN_COPYABLE_BLOCKS_05 = 4
PATH_RULE_RE = re.compile(r'---\npaths:\n  - "[^"]+"\n(?:  - "[^"]+"\n)*---')
SKILL_RE = re.compile(r"---\nname: [a-z-]+\ndescription: .+\n---")
CORRECT_OPTION_RE = re.compile(r'data-correct="true"[^>]*>([^<]+)<')
OPTION_RE = re.compile(r"<button data-ws-option([^>]*)>")
NOTE_RE = re.compile(r'data-ws-note="([^"]+)"')
PRE_RE = re.compile(r"<pre([^>]*)>")
KIND_RE = re.compile(r'data-ws-kind="([a-z]+)"')
CALLOUT_RE = re.compile(r'<div class="ws-callout([^"]*)"')
CODE_KINDS = {"shell", "prompt", "file", "output"}
CALLOUT_KINDS = {"ws-kind-idea", "ws-kind-warn", "ws-kind-next"}


def beat_at(text, heading):
    """Return the beat whose ``h3`` starts with ``heading``, up to the next beat."""
    start = text.index(heading)
    end = text.find("<div data-ws-beat", start)
    return text[start:end]


class SharedStandardsTests(unittest.TestCase):
    def setUp(self):
        self.text = act_text(STANDARDS)

    def test_restores_copyable_files(self):
        self.assertGreaterEqual(self.text.count(COPY_BLOCK), MIN_COPYABLE_BLOCKS_05)
        for name in ("CLAUDE.md", ".claude/rules/testing.md", ".claude/skills/ready-for-review/SKILL.md"):
            with self.subTest(name=name):
                self.assertIn(f'data-ws-kind="file" data-ws-file="{name}"', self.text)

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

    def test_playbook_beat_names_every_playbook_file(self):
        beat = beat_at(self.text, PLAYBOOK_HEADING)
        for folder in ("rules", "agents", "skills"):
            for entry in sorted((PLAYBOOK / folder).iterdir()):
                with self.subTest(entry=entry.name):
                    self.assertIn(f"<code>{folder}/{entry.name}</code>", beat)
        for name in sorted(p.name for p in (PLAYBOOK / "rules").iterdir()):
            with self.subTest(context_line=name):
                self.assertIn(f"<code>.claude/rules/{name}</code>", beat)

    def test_playbook_beat_gives_install_and_rung_skill(self):
        beat = beat_at(self.text, PLAYBOOK_HEADING)
        for needle in (f">{INSTALL_COMMAND}</pre>", f">{INSTALL_COMMAND} APPLY=1</pre>", "rung skill install"):
            with self.subTest(needle=needle):
                self.assertIn(needle, beat)

    def test_context_across_time_is_an_optional_knowledge_base(self):
        beat = beat_at(self.text, "Context does not travel across time either")
        for needle in ("<b>how to work</b>", "<b>what was found</b>", "optional", FINDINGS_HEADING,
                       ONE_MACHINE, UNMEASURED):
            with self.subTest(needle=needle):
                self.assertIn(needle, beat)

    def test_lifecycle_flow_has_one_node_per_step(self):
        beat = beat_at(self.text, LIFECYCLE_HEADING)
        flow = beat[beat.index("<ol data-ws-flow>"):beat.index("</ol>")]
        self.assertEqual(flow.count("<li>"), beat.count("<div data-ws-step>"))
        self.assertGreater(flow.count("<li>"), 0)

    def test_every_poll_option_has_a_short_note(self):
        options = OPTION_RE.findall(self.text)
        self.assertGreater(len(options), 0)
        for attrs in options:
            with self.subTest(option=attrs):
                note = NOTE_RE.search(attrs)
                self.assertIsNotNone(note)
                self.assertLessEqual(len(note.group(1)), MAX_NOTE_CHARS)

    def test_practices_use_the_new_names_and_options(self):
        self.assertNotIn("Playbooks &amp; roles", self.text)
        self.assertIn("7 · On-demand procedures &amp; roles", self.text)
        self.assertIn("from <code>rung</code>", self.text)
        for needle in ("<code>CronCreate</code>", "<code>/loop</code>", "<code>/schedule</code>"):
            with self.subTest(needle=needle):
                self.assertIn(needle, self.text)

    def test_every_code_block_and_callout_has_a_kind(self):
        for attrs in PRE_RE.findall(self.text):
            with self.subTest(pre=attrs):
                kind = KIND_RE.search(attrs)
                self.assertIsNotNone(kind)
                self.assertIn(kind.group(1), CODE_KINDS)
                if kind.group(1) == "file":
                    self.assertIn("data-ws-file=", attrs)
        for classes in CALLOUT_RE.findall(self.text):
            with self.subTest(callout=classes):
                self.assertEqual(len(CALLOUT_KINDS & set(classes.split())), 1)

    def test_tables_name_their_rows(self):
        for row in re.findall(r"<tr>(<t[hd][^>]*>)", self.text):
            with self.subTest(row=row):
                self.assertIn(row, ('<th scope="row">', "<th>"))


if __name__ == "__main__":
    unittest.main()
