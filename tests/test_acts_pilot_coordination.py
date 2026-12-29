"""Pilot coordination (acts 03-04) structure and wording checks (block B3)."""
import html
import re
import unittest

from _shared import (
    ONE_MACHINE,
    OPTIONAL_PACK,
    PRACTICE,
    ROOT,
    TRACK_PILOT,
    UNMEASURED,
    act_path,
    act_registration,
    has_track_goal,
    read,
)

TOOLS_ACT = 3
ROLES_ACT = 4
OWNED_ACTS = (TOOLS_ACT, ROLES_ACT)
MAX_MINUTES = 25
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
CODE_KINDS = {"shell", "prompt", "file", "output"}
CALLOUT_RE = re.compile(r'class="ws-callout([^"]*)"')
CALLOUT_KIND_RE = re.compile(r"\bws-kind-(?:idea|warn|next)\b")
KIND_RE = re.compile(r'data-ws-kind="([a-z]+)"')
FILE_RE = re.compile(r'data-ws-file="([^"]+)"')
OPTION_RE = re.compile(r"<button data-ws-option([^>]*)>")
NOTE_RE = re.compile(r'data-ws-note="([^"]+)"')
FLOW_RE = re.compile(r"<ol data-ws-flow[^>]*>(.*?)</ol>", re.DOTALL)
PLAYBOOK_AGENTS = ("reviewer", "coordinator", "block-worker")
MAX_NOTE = 160
WALKTHROUGH_STEPS = 6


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

    def test_tool_act_works_the_knowledge_base_example(self):
        page = act_html(TOOLS_ACT)
        start = page.index("Worked example: a knowledge base")
        beat = page[start:page.index("<div data-ws-beat", start)]
        for needle in ("ships an MCP server", OPTIONAL_PACK, "<code>ov</code>",
                       "750 tokens", "2,300 tokens", "100K tokens", "19 session families",
                       ONE_MACHINE, UNMEASURED):
            with self.subTest(needle=needle):
                self.assertIn(needle, beat)

    def test_walkthrough_uses_the_hard_practice_path(self):
        self.assertIn(HARD_PATH, act_html(ROLES_ACT))
        self.assertIn(HARD_PATH, read(PRACTICE / "README.md"))

    def test_walkthrough_flow_has_a_node_per_step_and_does_not_loop(self):
        page = act_html(ROLES_ACT)
        self.assertNotIn('data-ws-flow="loop"', page)
        nodes = FLOW_RE.search(page).group(1).count("<li>")
        self.assertEqual((nodes, page.count("<div data-ws-step>")), (WALKTHROUGH_STEPS, WALKTHROUGH_STEPS))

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

    def test_code_blocks_and_callouts_carry_a_kind(self):
        for order in OWNED_ACTS:
            page = act_html(order)
            for attributes, body in PRE_RE.findall(page):
                with self.subTest(order=order, body=body[:40]):
                    kind = KIND_RE.search(attributes)
                    self.assertIsNotNone(kind)
                    self.assertIn(kind.group(1), CODE_KINDS)
                    self.assertEqual(kind.group(1) == "file", bool(FILE_RE.search(attributes)))
            for classes in CALLOUT_RE.findall(page):
                with self.subTest(order=order, classes=classes):
                    self.assertRegex(classes, CALLOUT_KIND_RE)

    def test_no_saved_file_lands_on_a_tracked_claude_path(self):
        for order in OWNED_ACTS:
            for path in FILE_RE.findall(act_html(order)):
                if path.startswith(".claude/") and "&lt;" not in path:
                    with self.subTest(order=order, path=path):
                        self.assertFalse((ROOT / path).exists())

    def test_no_pilot_role_is_named_after_a_playbook_agent(self):
        page = act_html(ROLES_ACT)
        for name in PLAYBOOK_AGENTS:
            with self.subTest(name=name):
                self.assertNotIn(f'data-a04-role="{name}"', page)
                self.assertTrue((ROOT / ".claude" / "agents" / f"{name}.md").exists())
        self.assertNotIn("replaces <code>planner.md</code>", page)

    def test_walkthrough_reviews_with_the_playbook_reviewer(self):
        page = act_html(ROLES_ACT)
        for needle in ("Use the reviewer subagent on the diff", "playbook <code>reviewer</code>",
                       "three role files", 'ws-fam-opus">Opus</span>.</b>'):
            with self.subTest(needle=needle):
                self.assertIn(needle, page)
        nodes = re.findall(r"<li>([^<]+)</li>", FLOW_RE.search(page).group(1))
        self.assertEqual(len(nodes), page.count("<div data-ws-step>"))
        self.assertIn("Reviewer", nodes)

    def test_every_poll_option_has_a_short_takeaway(self):
        options = OPTION_RE.findall(act_html(ROLES_ACT))
        self.assertTrue(options)
        for attributes in options:
            note = NOTE_RE.search(attributes)
            with self.subTest(attributes=attributes[:40]):
                self.assertIsNotNone(note)
                self.assertLessEqual(len(html.unescape(note.group(1))), MAX_NOTE)

    def test_section_04_points_to_rung_for_model_choice(self):
        self.assertIn("section 06 gives the rule and <code>rung</code> computes it", act_html(ROLES_ACT))


if __name__ == "__main__":
    unittest.main()
