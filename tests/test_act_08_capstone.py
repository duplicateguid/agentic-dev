"""Act 08 (Capstone and adoption) content checks, split out of ``test_acts_fleet.py`` by block B0."""
import re
import unittest

from _shared import CAPSTONE, OPUS_MEDIUM, PRACTICE, SONNET_MEDIUM, SWITCH_BLOCK_BRANCH, act_text

STORY_BRANCH = "story/coupons"
CAPSTONE_STEPS = 7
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

    def test_the_coordinator_is_sonnet_and_the_planner_is_a_separate_opus(self):
        kickoff = self.step(2)
        for needle in (SONNET_MEDIUM, OPUS_MEDIUM, "separate planner"):
            with self.subTest(needle=needle):
                self.assertIn(needle, kickoff)

    def test_wave_one_runs_two_workers_on_separate_branches(self):
        wave = self.step(3)
        self.assertIn("delegates both in one turn", wave)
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
        for needle in ("git merge --ff-only block/t2", "task practice:test-story", "model and effort",
                       "git worktree remove"):
            with self.subTest(needle=needle):
                self.assertIn(needle, close)

    def test_cheat_sheet_has_two_track_columns(self):
        headers = [TH_RE.findall(row) for row in HEADER_ROW_RE.findall(self.text)]
        self.assertIn(["", "Pilot", "Fleet Commander"], headers)

    def test_commitments_name_both_tracks(self):
        self.assertIn("(Pilot)</button>", self.text)
        self.assertIn("(Fleet Commander)</button>", self.text)


if __name__ == "__main__":
    unittest.main()
