"""Act 08 (Capstone and adoption) content checks, split out of ``test_acts_fleet.py`` by block B0."""
import re
import unittest

from _shared import (
    CAPSTONE,
    FINDINGS_HEADING,
    ONE_MACHINE,
    PRACTICE,
    SWITCH_BLOCK_BRANCH,
    UNMEASURED,
    act_text,
)

STORY_BRANCH = "story/coupons"
CAPSTONE_STEPS = 7
PLAN_PATH = "~/.claude/plans/coupons.md"
BLOCKS_PATH = "~/.claude/plans/coupons.blocks.json"
COORDINATOR_START = "claude --agent coordinator --model sonnet"
AUDIT = f"rung audit --dry-run --source claude --session &lt;coordinator-session-id&gt; --blocks {BLOCKS_PATH}"
OPTION_RE = re.compile(r"<button data-ws-option([^>]*)>")
NOTE_RE = re.compile(r'data-ws-note="([^"]+)"')
PRE_RE = re.compile(r"<pre([^>]*)>")
FLOW_ITEM_RE = re.compile(r"<li>")
STEP_TITLE_RE = re.compile(r"<h4>(\d) · ([^<]+)</h4>")
HEADER_ROW_RE = re.compile(r"<thead><tr>((?:<th>[^<]*</th>)+)</tr></thead>")
TH_RE = re.compile(r"<th>([^<]*)</th>")


class CapstoneTests(unittest.TestCase):
    def setUp(self):
        self.text = act_text(CAPSTONE)

    def step(self, number):
        """Return the body of the capstone step with this number."""
        start = self.text.index(f"<h4>{number} · ")
        end = self.text.find("<h4>", start + 1)
        return self.text[start:end if end > 0 else len(self.text)]

    def test_capstone_runs_on_the_practice_story(self):
        for needle in ("practice/story/", "task practice:test-story", STORY_BRANCH, "claude --agent coordinator"):
            with self.subTest(needle=needle):
                self.assertIn(needle, self.text)
        self.assertNotIn("practice/hard/", self.text)
        self.assertNotIn("too big for one context", self.text)

    def test_the_capstone_stepper_keeps_natural_step_heights(self):
        self.assertIn('<div data-ws-beat data-ws-stepper data-ws-steps="natural">', self.text)

    def test_steps_run_in_order(self):
        steps = STEP_TITLE_RE.findall(self.text)
        self.assertEqual([number for number, _ in steps], [str(number) for number in range(len(steps))])
        self.assertEqual(len(steps), CAPSTONE_STEPS)

    def test_story_paths_the_act_names_exist_or_are_the_deliverables_of_t3(self):
        story = PRACTICE / "story"
        for name in ("README.md", "offers.py", "till.py", "test_till.py", "test_coupons.py"):
            with self.subTest(name=name):
                self.assertTrue((story / name).is_file())
        for name in ("LABELS.md", "test_label_edges.py"):
            with self.subTest(name=name):
                self.assertFalse((story / name).exists())
                self.assertIn(name, self.step(3))

    def test_a_separate_opus_session_plans_and_rung_sizes_it(self):
        plan = self.step(2)
        for needle in ("separate planning session", "Opus</span> / medium", PLAN_PATH, BLOCKS_PATH,
                       f"rung table --file {BLOCKS_PATH}", COORDINATOR_START):
            with self.subTest(needle=needle):
                self.assertIn(needle, plan)
        self.assertLess(plan.index("rung table"), plan.index(COORDINATOR_START))

    def test_no_step_asks_the_coordinator_to_plan(self):
        for needle in ("delegate planning", "Delegate planning", "separate planner", "coupons-plan.md"):
            with self.subTest(needle=needle):
                self.assertNotIn(needle, self.text)

    def test_role_definitions_are_not_copied_or_committed(self):
        baseline = self.step(1)
        self.assertIn("git status --short .claude playbook", baseline)
        self.assertNotIn(".claude/agents", baseline)
        for retired in ("fleet-worker", "four role definitions"):
            with self.subTest(retired=retired):
                self.assertNotIn(retired, self.text)

    def test_every_brief_starts_with_its_block_id(self):
        for step, block in ((3, "T1"), (3, "T3"), (5, "T2")):
            with self.subTest(block=block):
                body = self.step(step)
                self.assertIn(f'<pre data-ws-kind="output">Block {block}\n\n', body)
                self.assertNotIn(f"Block {block}:", body)
        self.assertIn("dispatch-block", self.step(3))

    def test_close_out_runs_the_rung_audit_before_cleanup(self):
        close = self.step(6)
        self.assertIn(AUDIT, close)
        self.assertIn("/status", close)
        self.assertLess(close.index("rung audit"), close.index("git worktree remove"))

    def test_every_poll_option_has_a_short_note(self):
        options = OPTION_RE.findall(self.text)
        self.assertEqual(len(options), 4)
        for attrs in options:
            with self.subTest(attrs=attrs):
                notes = NOTE_RE.findall(attrs)
                self.assertEqual(len(notes), 1)
                self.assertLessEqual(len(notes[0]), 160)

    def test_every_code_block_has_a_kind(self):
        for attrs in PRE_RE.findall(self.text):
            with self.subTest(attrs=attrs):
                self.assertIn("data-ws-kind=", attrs)

    def test_flow_diagram_has_a_node_per_step(self):
        start = self.text.index("<ol data-ws-flow>")
        flow = self.text[start:self.text.index("</ol>", start)]
        self.assertEqual(len(FLOW_ITEM_RE.findall(flow)), CAPSTONE_STEPS)

    def test_wave_one_runs_two_workers_on_separate_branches(self):
        wave = self.step(3)
        self.assertIn("dispatches both in one turn", wave)
        for block in ("t1", "t3"):
            with self.subTest(block=block):
                self.assertIn(f"{SWITCH_BLOCK_BRANCH}{block} {STORY_BRANCH}", wave)

    def test_the_second_block_is_rebased_before_it_fast_forwards(self):
        gate = self.step(4)
        steps = ("git merge --ff-only block/t1", f"rebase {STORY_BRANCH}", "git merge --ff-only block/t3")
        positions = [gate.index(step) for step in steps]
        self.assertEqual(positions, sorted(positions))

    def test_the_dependent_block_checks_its_base_after_wave_one(self):
        brief = self.step(5)
        for needle in (f"{SWITCH_BLOCK_BRANCH}t2 {STORY_BRANCH}", "git merge-base --is-ancestor block/t1 HEAD",
                       "remote's default branch", "stale base"):
            with self.subTest(needle=needle):
                self.assertIn(needle, brief)
        self.assertIn('"baseRef": "head"', self.step(1))

    def test_close_out_integrates_audits_and_cleans_up(self):
        close = self.step(6)
        for needle in ("git merge --ff-only block/t2", "task practice:test-story", "model or effort",
                       "git worktree remove", "rung audit"):
            with self.subTest(needle=needle):
                self.assertIn(needle, close)

    def test_knowledge_base_is_an_optional_last_adoption_step(self):
        start = self.text.index("Adopting it in your team")
        steps = self.text[start:self.text.index("</ol>", start)]
        last = steps[steps.rindex("<li>"):]
        for needle in ("Optional, later", "Linux, Podman and about 7 GB", "--with knowledge-base",
                       FINDINGS_HEADING, ONE_MACHINE, UNMEASURED,
                       'href="../docs/playbook/knowledge-base/"'):
            with self.subTest(needle=needle):
                self.assertIn(needle, last)

    def test_cheat_sheet_has_two_track_columns(self):
        headers = [TH_RE.findall(row) for row in HEADER_ROW_RE.findall(self.text)]
        self.assertIn(["", "Pilot", "Fleet Commander"], headers)

    def test_commitments_name_both_tracks(self):
        self.assertIn("(Pilot)</button>", self.text)
        self.assertIn("(Fleet Commander)</button>", self.text)


if __name__ == "__main__":
    unittest.main()
