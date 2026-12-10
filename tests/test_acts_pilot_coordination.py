"""Pilot coordination (acts 03-04) structure and wording checks (block B3)."""
import html
import re
import unittest

from _shared import PRACTICE, TRACK_PILOT, act_path, act_registration, has_track_goal, read

TOOLS_ACT = 3
ROLES_ACT = 4
OWNED_ACTS = (TOOLS_ACT, ROLES_ACT)
MAX_MINUTES = 22
HARD_PATH = "practice/hard/"
BASE_BRANCH = "my-practice"

MINUTES_RE = re.compile(r"^\s*minutes:\s*(\d+),", re.MULTILINE)
PRE_RE = re.compile(r"<pre([^>]*)>(.*?)</pre>", re.DOTALL)
STRING_RAW_RE = re.compile(r"html: String\.raw`(.*?)`,\s*\n", re.DOTALL)
OLD_TRACKS_RE = re.compile(r"\bTrack (?:I{1,3})\b|\b(?:Junior|Intermediate|Advanced)\b")
DOCS_LINK_RE = re.compile(r'href="(https://[^"]+)"')
DOCS_PREFIX = "https://code.claude.com/docs/en/"
FRONTMATTER_RE = re.compile(r"\A---\n(.*?)\n---\n", re.DOTALL)
AGENT_KEYS = {"name", "description", "tools", "model", "effort", "isolation"}
SKILL_KEYS = {"name", "description", "allowed-tools"}
REQUIRED_KEYS = {"name", "description"}


def act_html(order):
    """Return an act file's HTML template."""
    return STRING_RAW_RE.search(read(act_path(order))).group(1)


def frontmatter_blocks(order):
    """Return the key sets of the copyable files with frontmatter in an act."""
    blocks = []
    for _, body in PRE_RE.findall(act_html(order)):
        match = FRONTMATTER_RE.match(html.unescape(body))
        if match:
            blocks.append({line.split(":", 1)[0] for line in match.group(1).splitlines()})
    return blocks


class PilotCoordinationActTests(unittest.TestCase):
    def test_owned_acts_register_on_the_pilot_track(self):
        for order in OWNED_ACTS:
            with self.subTest(order=order):
                self.assertEqual(
                    act_registration(act_path(order)),
                    (f"{order:02d}", order, TRACK_PILOT),
                )

    def test_only_the_last_pilot_act_shows_the_track_goal(self):
        self.assertFalse(has_track_goal(act_path(TOOLS_ACT)))
        self.assertIn("trackGoal: true,", read(act_path(ROLES_ACT)))

    def test_acts_fit_their_time_box(self):
        total = sum(int(MINUTES_RE.search(read(act_path(order))).group(1)) for order in OWNED_ACTS)
        self.assertLessEqual(total, MAX_MINUTES)

    def test_prose_names_no_retired_track(self):
        for order in OWNED_ACTS:
            with self.subTest(order=order):
                self.assertIsNone(OLD_TRACKS_RE.search(read(act_path(order))))

    def test_every_code_block_is_copyable(self):
        for order in OWNED_ACTS:
            blocks = PRE_RE.findall(act_html(order))
            self.assertTrue(blocks)
            for attributes, body in blocks:
                with self.subTest(order=order, body=body[:40]):
                    self.assertIn("data-ws-copy", attributes)

    def test_each_act_cites_the_claude_code_docs(self):
        for order in OWNED_ACTS:
            links = DOCS_LINK_RE.findall(act_html(order))
            with self.subTest(order=order):
                self.assertTrue(links)
                self.assertEqual(len(links), len(set(links)), "a page is cited twice")
                self.assertTrue(all(link.startswith(DOCS_PREFIX) for link in links))

    def test_tool_act_shows_the_commands_and_deferred_schemas(self):
        page = act_html(TOOLS_ACT)
        for needle in ("/mcp", "/context", "deferred", "SKILL.md", "Pilot midpoint checkpoint"):
            with self.subTest(needle=needle):
                self.assertIn(needle, page)
        self.assertNotIn("Turn-0", page)

    def test_walkthrough_uses_the_hard_practice_path(self):
        self.assertIn(HARD_PATH, act_html(ROLES_ACT))
        self.assertIn(HARD_PATH, read(PRACTICE / "README.md"))

    def test_walkthrough_leaves_the_hard_bug_for_the_capstone(self):
        page = act_html(ROLES_ACT)
        steps = ("git switch -c pilot-hard", "git add practice/hard", f"git switch {BASE_BRANCH}")
        positions = [page.index(step) for step in steps]
        self.assertEqual(positions, sorted(positions))
        self.assertIn(f"git switch -c {BASE_BRANCH}", read(act_path(0)))

    def test_roles_act_warns_about_the_built_in_explore_agent(self):
        page = act_html(ROLES_ACT)
        for needle in ("built-in <b>Explore</b>", "CLAUDE.md", ".claude/agents/Explore.md"):
            with self.subTest(needle=needle):
                self.assertIn(needle, page)

    def test_copyable_frontmatter_uses_only_documented_keys(self):
        cases = ((TOOLS_ACT, SKILL_KEYS), (ROLES_ACT, AGENT_KEYS))
        for order, allowed in cases:
            blocks = frontmatter_blocks(order)
            self.assertTrue(blocks, order)
            for keys in blocks:
                with self.subTest(order=order, keys=sorted(keys)):
                    self.assertLessEqual(REQUIRED_KEYS, keys)
                    self.assertLessEqual(keys, allowed)


if __name__ == "__main__":
    unittest.main()
