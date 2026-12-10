"""Fleet Commander (acts 05, 07, 08) content checks, owned by block B4.

These read the act files. The act-local logic (act 05 tabs, act 07 star map) is exercised in
``tests/js/fleet.test.js`` so ``task test`` reports its coverage.
"""
import re
import unittest

from _shared import TRACK_FLEET, act_path, act_registration, has_track_goal, read

OWNED_ACTS = (5, 7, 8)
STANDARDS, FLEETS, CAPSTONE = OWNED_ACTS
MAX_TRACK_MINUTES = 33
MIN_COPYABLE_BLOCKS_05 = 4
SONNET_MEDIUM = "Sonnet / medium"
OPUS_MEDIUM = "Opus / medium"
OPUS_HIGH = "Opus / high"
DOCS = "https://code.claude.com/docs/en/"
COPY_BLOCK = "<pre data-ws-copy>"
SWITCH_BLOCK_BRANCH = "git switch -c block/"
TEAMS_HEADING = "Optional and experimental: agent teams"

MINUTES_RE = re.compile(r"^\s*minutes:\s*(\d+),", re.MULTILINE)
TRACK_GOAL_TRUE_RE = re.compile(r"^\s*trackGoal:\s*true,\s*$", re.MULTILINE)
TRACK_NUMERAL_RE = re.compile(r"\bTrack\s+(?:I{1,3}|[1-3])\b")
OLD_TRACK_NAME_RE = re.compile(r"\b(?:Junior|Intermediate|Advanced)\b")
OLD_TIER_RE = re.compile(r"\b(?:balanced|reasoning)\s*/\s*(?:low|medium|high)\b")
# The wrong claim the migrated act made: that subagents (in general) skip the parent's guidance.
SUBAGENTS_SKIP_RE = re.compile(
    r"sub-?agents?\s+(?:do not|don't|may not|never)\s+(?:inherit|load|see)\s+"
    r"(?:user-level|the parent's|your)?\s*(?:guidance|instructions|CLAUDE\.md)",
    re.IGNORECASE,
)
PATH_RULE_RE = re.compile(r'---\npaths:\n  - "[^"]+"\n(?:  - "[^"]+"\n)*---')
SKILL_RE = re.compile(r"---\nname: [a-z-]+\ndescription: .+\n---")
ROLE_ROW_RE = re.compile(r"<tr><td><b>([^<]+)</b></td><td>([^<]+)</td>")
HEADER_ROW_RE = re.compile(r"<thead><tr>((?:<th>[^<]*</th>)+)</tr></thead>")
TH_RE = re.compile(r"<th>([^<]*)</th>")
H3_RE = re.compile(r"<h3>(.+?)</h3>")
CORRECT_OPTION_RE = re.compile(r'data-correct="true"[^>]*>([^<]+)<')
NODE_SUB_RE = re.compile(r'\{ id: "([a-z0-9]+)",[^}]*sub: "([^"]+)" \}')
STEP_TITLE_RE = re.compile(r"<h4>(\d) · ([^<]+)</h4>")


def act_text(order):
    """Return the source of an owned act."""
    return read(act_path(order))


def role_rows(text):
    """Map each ``<td><b>Role</b></td><td>Model</td>`` table row to its model cell."""
    return dict(ROLE_ROW_RE.findall(text))


class FleetActTests(unittest.TestCase):
    def test_owned_acts_register_on_the_fleet_track(self):
        for order in OWNED_ACTS:
            with self.subTest(order=order):
                self.assertEqual(act_registration(act_path(order))[2], TRACK_FLEET)

    def test_only_the_capstone_sets_track_goal_and_it_is_the_engine_goal(self):
        for order in OWNED_ACTS:
            with self.subTest(order=order):
                self.assertEqual(has_track_goal(act_path(order)), order == CAPSTONE)
        self.assertRegex(act_text(CAPSTONE), TRACK_GOAL_TRUE_RE)

    def test_track_fits_its_time_budget(self):
        minutes = [int(MINUTES_RE.search(act_text(order)).group(1)) for order in OWNED_ACTS]
        self.assertLessEqual(sum(minutes), MAX_TRACK_MINUTES)

    def test_tracks_are_named_pilot_and_fleet_commander_only(self):
        for order in OWNED_ACTS:
            text = act_text(order)
            for pattern in (TRACK_NUMERAL_RE, OLD_TRACK_NAME_RE, OLD_TIER_RE):
                with self.subTest(order=order, pattern=pattern.pattern):
                    match = pattern.search(text)
                    self.assertIsNone(match, match.group(0) if match else "")

    def test_naming_patterns_catch_old_wording(self):
        cases = [
            (TRACK_NUMERAL_RE, "In Track II you", True),
            (TRACK_NUMERAL_RE, "Track III starts here", True),
            (TRACK_NUMERAL_RE, "Track · Pilot", False),
            (OLD_TRACK_NAME_RE, "I · Junior", True),
            (OLD_TRACK_NAME_RE, "advanced users", False),
            (OLD_TIER_RE, "balanced / medium", True),
            (OLD_TIER_RE, "Sonnet / medium", False),
            (SUBAGENTS_SKIP_RE, "Task sub-agents don't inherit user-level instructions", True),
            (SUBAGENTS_SKIP_RE, "Subagents may not inherit the parent's guidance", True),
            (SUBAGENTS_SKIP_RE, "Subagents load your CLAUDE.md", False),
        ]
        for pattern, text, matches in cases:
            with self.subTest(text=text):
                self.assertEqual(pattern.search(text) is not None, matches)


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
                self.assertIn(DOCS + page, self.text)


class CoordinatedFleetTests(unittest.TestCase):
    def setUp(self):
        self.text = act_text(FLEETS)
        self.teams = self.text[self.text.index(TEAMS_HEADING):]

    def test_role_table_keeps_the_model_guidance(self):
        rows = role_rows(self.text)
        self.assertEqual(rows["Coordinator"], SONNET_MEDIUM)
        self.assertEqual(rows["Review-loop coordinator"], SONNET_MEDIUM)
        self.assertTrue(rows["Planner"].startswith(OPUS_MEDIUM))
        self.assertEqual(rows["Reviewer"], OPUS_HIGH)

    def test_star_map_labels_name_the_role_models(self):
        subs = dict(NODE_SUB_RE.findall(self.text))
        self.assertEqual(subs["coord"], SONNET_MEDIUM)
        self.assertEqual(subs["plan"], OPUS_MEDIUM)
        self.assertEqual(subs["rev"], OPUS_HIGH)

    def test_coordinator_never_plans_implements_or_reviews(self):
        self.assertIn("<td>Plans, implements or reviews inline</td>", self.text)
        self.assertIn("never plans, implements or reviews inline", self.text)
        self.assertIn("context × calls × retries", self.text)
        self.assertIn("Why the coordinator is the cheap model", self.text)

    def test_trap_is_conditional_on_a_remote_and_names_the_fallback(self):
        trap = [h for h in H3_RE.findall(self.text) if h.startswith("Trap:")]
        self.assertEqual(len(trap), 1)
        self.assertTrue(trap[0].startswith("Trap: with a remote,"), trap[0])
        for needle in ("default branch on the remote", "not from the parent session's HEAD",
                       "no remote is configured", "can't be fetched"):
            with self.subTest(needle=needle):
                self.assertIn(needle, self.text)

    def test_workarounds_cut_the_block_branch_explicitly(self):
        worker = self.text[self.text.index("name: fleet-worker"):self.text.index("name: reviewer")]
        self.assertIn("git switch -c block/&lt;id&gt; &lt;integration-branch&gt;", worker)
        for needle in (SWITCH_BLOCK_BRANCH + "t2 story/42", '"baseRef": "head"',
                       "git worktree add", "git merge-base --is-ancestor"):
            with self.subTest(needle=needle):
                self.assertIn(needle, self.text)

    def test_agent_teams_are_optional_experimental_and_not_gated(self):
        before = self.text[:self.text.index(TEAMS_HEADING)]
        self.assertIn("data-ws-optional", before[-60:])
        for needle in ("experimental and disabled by default", "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS",
                       "Plan approval is not a gate by default", "without the lead reviewing it"):
            with self.subTest(needle=needle):
                self.assertIn(needle, self.teams)

    def test_teammates_ignore_worktree_isolation_so_teams_stay_off(self):
        self.assertIn("runs in the main session's working directory, even when its definition sets "
                      "<code>isolation: worktree</code>", self.teams)
        self.assertIn('<code>CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS</code> to <code>"0"</code>', self.teams)
        self.assertIn("Keep agent teams off while you run a worktree fleet", self.text)

    def test_role_definitions_are_copyable(self):
        for needle in ("name: fleet-worker", "name: reviewer", "name: coordinator", "name: planner",
                       "model: sonnet", "model: opus", "effort: medium", "effort: high"):
            with self.subTest(needle=needle):
                self.assertIn(needle, self.text)

    def test_cites_the_docs_it_relies_on(self):
        for page in ("sub-agents", "worktrees", "agent-teams", "common-workflows"):
            with self.subTest(page=page):
                self.assertIn(DOCS + page, self.text)


class CapstoneTests(unittest.TestCase):
    def setUp(self):
        self.text = act_text(CAPSTONE)

    def test_capstone_runs_on_the_practice_repository(self):
        for needle in ("practice/hard/", "task practice:test", "story/practice-hard", "claude --agent coordinator"):
            with self.subTest(needle=needle):
                self.assertIn(needle, self.text)

    def test_easy_bug_is_fixed_before_the_fleet_starts(self):
        steps = STEP_TITLE_RE.findall(self.text)
        self.assertEqual(steps[0], ("0", "Clear the easy bug first"))
        setup = self.text[self.text.index("Clear the easy bug first"):self.text.index("1 · Baseline")]
        for needle in ("practice/easy/", "<b>both</b>", "git add practice/easy"):
            with self.subTest(needle=needle):
                self.assertIn(needle, setup)

    def test_worker_brief_cuts_its_block_branch(self):
        self.assertIn(SWITCH_BLOCK_BRANCH + "t2 story/practice-hard", self.text)

    def test_cheat_sheet_has_two_track_columns(self):
        headers = [TH_RE.findall(row) for row in HEADER_ROW_RE.findall(self.text)]
        self.assertIn(["", "Pilot", "Fleet Commander"], headers)

    def test_commitments_name_both_tracks(self):
        self.assertIn("(Pilot)</button>", self.text)
        self.assertIn("(Fleet Commander)</button>", self.text)


if __name__ == "__main__":
    unittest.main()
