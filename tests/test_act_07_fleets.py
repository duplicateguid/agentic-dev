"""Act 07 (Coordinated fleets) content checks, split out of ``test_acts_fleet.py`` by block B0.

The star map's logic (assets/star-map.js) is exercised in ``tests/js/fleet-07.test.js``.
"""
import re
import unittest

from _shared import (
    DOCS_URL,
    FINDINGS_HEADING,
    FLEETS,
    OPTIONAL_PACK,
    OPUS_MEDIUM,
    ROOT,
    SONNET_MEDIUM,
    STAR_MAP_SOURCE,
    SWITCH_BLOCK_BRANCH,
    act_text,
    read,
)
from test_workshop_engine import AA_NON_TEXT, AA_TEXT, PANEL2, colour, contrast, mix, themes

OPUS_HIGH = "Opus / high"
TEAMS_HEADING = "Optional and experimental: agent teams"
ROLES_HEADING = "Five roles, five responsibilities"
PLANNING_SESSION = "Planning session"
REVIEW_LOOP = "Review-loop coordinator"
AUDIT_COMMAND = ("rung audit --dry-run --source claude --session &lt;coordinator-session-id&gt; "
                 "--blocks blocks.json")
BLOCK_FIRST_LINE = "<code>Block &lt;id&gt;</code>"

ROLE_ROW_RE = re.compile(r'<tr><th scope="row">([^<]+)</th><td>(.+?)</td>')
TAG_RE = re.compile(r"<[^>]+>")
FAMILY_SPAN_RE = re.compile(r'<span class="ws-fam ws-fam-([a-z]+)">([A-Za-z]+)</span>')
PRE_RE = re.compile(r"<pre([^>]*)>")
CALLOUT_RE = re.compile(r'<div class="ws-callout([^"]*)"')
KIND_RE = re.compile(r'data-ws-kind="([a-z]+)"')
CODE_KINDS = {"shell", "prompt", "file", "output"}
CALLOUT_KINDS = {"ws-kind-idea", "ws-kind-warn", "ws-kind-next"}
H3_RE = re.compile(r"<h3>(.+?)</h3>")
NODE_SUB_RE = re.compile(r'\{ id: "([a-z0-9]+)",[^}]*sub: "([^"]+)" \}')
STAR_RULE_RE = re.compile(r"^\s*(\.f7-star[^{]*)\{([^}]*)\}", re.MULTILINE)
MAP_TINT_RE = re.compile(r"color-mix\(in srgb,var\((--[\w-]+)\) (\d+)%,var\(--panel2\)\)")
TOKEN_VALUE_RE = re.compile(r"var\((--[\w-]+)\)")
UNLIT_LABEL = ".f7-star text"
UNLIT_SUB_LABEL = ".f7-star text.f7-sub"
LIT_LABEL = ".f7-star.on text"
UNLIT_STAR = ".f7-star circle"
UNLIT_DIMMING = ".f7-star:not(.on) circle"
LIT_STAR = ".f7-star.on circle"
NODE_FAMILY_RE = re.compile(r'\{ id: "[a-z0-9]+", family: "([a-z]+)",[^}]*sub: "([A-Za-z]+) / ')


def role_rows(text):
    """Map each row of the role table (``<th scope="row">Role</th><td>Model</td>``) to its model cell as plain text."""
    table = text[text.index(ROLES_HEADING):]
    table = table[:table.index("</table>")]
    return {role: TAG_RE.sub("", cell) for role, cell in ROLE_ROW_RE.findall(table)}


class CoordinatedFleetTests(unittest.TestCase):
    def setUp(self):
        self.text = act_text(FLEETS)
        self.star_map = read(STAR_MAP_SOURCE)
        self.teams = self.text[self.text.index(TEAMS_HEADING):]

    def test_role_table_names_the_playbook_roles_and_models(self):
        rows = role_rows(self.text)
        self.assertEqual(list(rows), [PLANNING_SESSION, "Coordinator", "block-worker", REVIEW_LOOP, "Reviewer"])
        cases = (
            ("Coordinator", SONNET_MEDIUM),
            (REVIEW_LOOP, SONNET_MEDIUM),
            (PLANNING_SESSION, OPUS_MEDIUM + "; high for elevated risk"),
            ("block-worker", "Per block, as the plan records it"),
            ("Reviewer", OPUS_HIGH + " for risky blocks, " + OPUS_MEDIUM + " otherwise"),
        )
        for role, model in cases:
            with self.subTest(role=role):
                self.assertEqual(rows[role], model)

    def test_model_names_in_the_role_table_carry_their_family(self):
        table = self.text[self.text.index(ROLES_HEADING):]
        table = table[:table.index("</table>")]
        spans = FAMILY_SPAN_RE.findall(table)
        self.assertTrue(spans)
        for family, name in spans:
            with self.subTest(name=name):
                self.assertEqual(family, name.lower())

    def test_star_map_labels_name_the_role_models(self):
        subs = dict(NODE_SUB_RE.findall(self.star_map))
        self.assertEqual(subs["coord"], SONNET_MEDIUM)
        self.assertEqual(subs["plan"], OPUS_MEDIUM)
        self.assertEqual(subs["rev"], OPUS_HIGH)
        self.assertIn('label: "Planning session"', self.star_map)

    def test_star_map_families_match_their_model_names(self):
        found = NODE_FAMILY_RE.findall(self.star_map)
        self.assertEqual(len(found), 3)
        for family, name in found:
            with self.subTest(name=name):
                self.assertEqual(family, name.lower())

    def test_coordinator_never_plans_implements_or_reviews(self):
        self.assertIn("<td>Plans, implements or reviews inline</td>", self.text)
        self.assertIn("never plans, implements or reviews inline", self.star_map)
        self.assertIn("context × calls × retries", self.text)
        self.assertIn("Why the coordinator is the cheap model", self.text)

    def test_retired_role_names_are_gone(self):
        for needle in ("fleet-worker", "name: planner", "Role definitions you can copy", "Fleet hygiene",
                       ">Planner<", '"Planner"', "planner subagent"):
            with self.subTest(needle=needle):
                self.assertNotIn(needle, self.text)

    def test_roles_come_from_the_playbook_files(self):
        for agent in ("coordinator", "block-worker", "reviewer"):
            with self.subTest(agent=agent):
                path = f"playbook/agents/{agent}.md"
                self.assertIn(f'data-ws-file="{path}"', self.text)
                self.assertIn(f"name: {agent}\n", self.text)
                self.assertTrue((ROOT / path).is_file(), path)
        for needle in ("No approved plan file → stop.", "Stay strictly inside your assigned scope",
                       "You are read-only by default.", "~/.claude/plans/story-42.md",
                       "claude --agent coordinator --model sonnet", "claude --model opus"):
            with self.subTest(needle=needle):
                self.assertIn(needle, self.text)

    def test_quoted_rules_match_the_playbook(self):
        for agent, rule in (("coordinator", "**No approved plan file → stop.** Ask the user to run a planning session (Opus) first."),
                            ("block-worker", "Stay strictly inside your assigned scope"),
                            ("reviewer", "You are **read-only by default**. Report findings; do not fix them unless explicitly asked.")):
            with self.subTest(agent=agent):
                source = (ROOT / "playbook" / "agents" / f"{agent}.md").read_text(encoding="utf-8")
                self.assertIn(rule, source.replace("\n", " "))

    def test_plan_is_the_contract(self):
        beat = self.text[self.text.index("The plan is the contract"):self.text.index("Check: who writes the plan?")]
        for field in ("id", "title", "description", "inputs", "outputs", "model", "effort", "rationale", "dependencies"):
            with self.subTest(field=field):
                self.assertIn(f"<b>{field}</b>", beat)
        for needle in ("rung table --file blocks.json", "No approved plan, no fleet.",
                       "Material changes go back to planning."):
            with self.subTest(needle=needle):
                self.assertIn(needle, beat)

    def test_plan_anatomy_names_prior_findings_as_optional(self):
        beat = self.text[self.text.index("The plan is the contract"):self.text.index("Check: who writes the plan?")]
        for needle in (OPTIONAL_PACK, FINDINGS_HEADING, "Recall belongs to the planning session",
                       "196 of 215 subagents", "one machine, three days", "time saved not measured"):
            with self.subTest(needle=needle):
                self.assertIn(needle, beat)

    def test_who_writes_the_plan_is_a_planning_session(self):
        self.assertIn('data-correct="true" data-feedback="Right: a separate Opus planning session', self.text)
        self.assertIn(">A separate planning session</button>", self.text)

    def test_dispatch_block_brief_starts_with_the_block_id(self):
        beat = self.text[self.text.index("the dispatch-block skill"):self.text.index("Story fleet: the star map")]
        self.assertIn("Its first line is exactly " + BLOCK_FIRST_LINE, beat)
        self.assertIn('<pre data-ws-kind="output">Block T2\n', beat)
        self.assertIn("passed on the call, as the plan records them", beat)

    def test_fleet_checks_beat_names_the_skill_and_its_budget(self):
        beat = self.text[self.text.index("The fleet-checks skill: four checks, plus verified cleanup"):]
        beat = beat[:beat.index("What would you do? A worker went quiet")]
        for needle in ("1 · Liveness", "2 · Machine budget", "3 · Base freshness", "4 · Merge authority",
                       "+ Verified cleanup", "At most 2 heavy sessions", "One frontend dev server or UI test run at a time"):
            with self.subTest(needle=needle):
                self.assertIn(needle, beat)

    def test_quiet_worker_uses_the_skill_thresholds(self):
        reveal = self.text[self.text.index("A worker went quiet"):self.text.index("Close-out: audit")]
        for needle in ("spawn it again once", "two consecutive reconciliation ticks", "message it once",
                       "take the block back", "<b>unknown</b>"):
            with self.subTest(needle=needle):
                self.assertIn(needle, reveal)

    def test_close_out_runs_rung_audit(self):
        beat = self.text[self.text.index("Close-out: audit"):self.text.index(TEAMS_HEADING)]
        self.assertIn(AUDIT_COMMAND, beat)
        for needle in ("<code>0</code> clean", "<code>1</code> findings", "<code>2</code> error",
                       "<code>10</code> pull request not ready", "<code>--dry-run</code> prints the report and posts nothing",
                       BLOCK_FIRST_LINE):
            with self.subTest(needle=needle):
                self.assertIn(needle, beat)

    def test_ci_reveal_names_the_scheduling_options(self):
        reveal = self.text[self.text.index("CI is running on a worker's pull request"):]
        reveal = reveal[:reveal.index("</div>")]
        for needle in ("<code>CronCreate</code>", "<code>/loop</code>", "<code>/schedule</code>"):
            with self.subTest(needle=needle):
                self.assertIn(needle, reveal)

    def test_every_code_block_and_callout_has_a_kind(self):
        for attrs in PRE_RE.findall(self.text):
            with self.subTest(pre=attrs):
                kind = KIND_RE.search(attrs)
                self.assertIsNotNone(kind)
                self.assertIn(kind.group(1), CODE_KINDS)
                if kind.group(1) == "file":
                    self.assertIn("data-ws-file=", attrs)
                if kind.group(1) == "output":
                    self.assertNotIn("data-ws-copy", attrs)
        self.assertNotIn("<h4>", self.text)
        for classes in CALLOUT_RE.findall(self.text):
            with self.subTest(callout=classes):
                self.assertEqual(len(CALLOUT_KINDS & set(classes.split())), 1)

    def test_tables_name_their_rows(self):
        for row in re.findall(r"<tr>(<t[hd][^>]*>)", self.text):
            with self.subTest(row=row):
                self.assertTrue(row == '<th scope="row">' or row == "<th>", row)

    def test_trap_is_conditional_on_a_remote_and_names_the_fallback(self):
        trap = [h for h in H3_RE.findall(self.text) if h.startswith("Trap:")]
        self.assertEqual(len(trap), 1)
        self.assertTrue(trap[0].startswith("Trap: with a remote,"), trap[0])
        for needle in ("default branch on the remote", "not from the parent session's HEAD",
                       "no remote is configured", "can't be fetched"):
            with self.subTest(needle=needle):
                self.assertIn(needle, self.text)

    def test_workarounds_cut_the_block_branch_explicitly(self):
        trap = self.text[self.text.index("Trap: with a remote,"):self.text.index("Check: where does T2")]
        self.assertIn("The brief names the integration branch as the base, and section 3 of the "
                      "<code>fleet-checks</code> skill", trap)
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

    def test_cites_the_docs_it_relies_on(self):
        for page in ("sub-agents", "worktrees", "agent-teams", "common-workflows"):
            with self.subTest(page=page):
                self.assertIn(DOCS_URL + page, self.text)


def declarations(body):
    """``{property: value}`` of a CSS rule body."""
    return dict(item.split(":", 1) for item in body.split(";") if item)


class StarMapContrastTests(unittest.TestCase):
    """Unlit and lit stars against the map's gradient, which runs from a track tint to ``--panel2``."""

    def setUp(self):
        text = act_text(FLEETS)
        self.rules = {selector.strip(): declarations(body) for selector, body in STAR_RULE_RE.findall(text)}
        tint, percent = MAP_TINT_RE.search(text).groups()
        self.tint, self.percent = tint, int(percent)

    def token(self, selector, name):
        return TOKEN_VALUE_RE.fullmatch(self.rules[selector][name]).group(1)

    def backgrounds(self, tokens):
        panel = colour(tokens, PANEL2)
        return (panel, mix(colour(tokens, self.tint), self.percent, panel))

    def assert_visible(self, selector, name, minimum, opacity=1.0):
        """Check the colour as drawn: ``opacity`` below 1 blends it into the background first."""
        for theme, tokens in themes().items():
            for background in self.backgrounds(tokens):
                with self.subTest(theme=theme, selector=selector, background=background):
                    drawn = mix(colour(tokens, self.token(selector, name)), round(opacity * 100), background)
                    ratio = contrast(drawn, background)
                    self.assertGreaterEqual(ratio, minimum, f"{theme}: {selector} is {ratio:.2f}:1")

    def test_unlit_and_lit_labels_meet_aa(self):
        for selector in (UNLIT_LABEL, UNLIT_SUB_LABEL, LIT_LABEL):
            self.assert_visible(selector, "fill", AA_TEXT)

    def test_family_coloured_labels_meet_aa(self):
        for theme, tokens in themes().items():
            for family in ("sonnet", "opus"):
                for background in self.backgrounds(tokens):
                    with self.subTest(theme=theme, family=family, background=background):
                        self.assertGreaterEqual(contrast(colour(tokens, "--fam-" + family), background), AA_TEXT)

    def test_unlit_and_lit_star_outlines_are_visible(self):
        dimmed = float(self.rules[UNLIT_DIMMING]["opacity"])
        self.assert_visible(UNLIT_STAR, "stroke", AA_NON_TEXT, dimmed)
        self.assert_visible(LIT_STAR, "stroke", AA_NON_TEXT)

    def test_only_the_unlit_circle_is_dimmed(self):
        self.assertEqual(self.rules[UNLIT_LABEL]["fill"], "var(--mute)")
        self.assertLess(float(self.rules[UNLIT_DIMMING]["opacity"]), 1)
        faded = [selector for selector, rule in self.rules.items() if "opacity" in rule]
        self.assertEqual(faded, [UNLIT_DIMMING])


if __name__ == "__main__":
    unittest.main()
