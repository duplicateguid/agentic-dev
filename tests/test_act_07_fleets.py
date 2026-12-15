"""Act 07 (Coordinated fleets) content checks, split out of ``test_acts_fleet.py`` by block B0.

The act-local logic (the star map) is exercised in ``tests/js/fleet-07.test.js``.
"""
import re
import unittest

from _shared import DOCS_URL, FLEETS, OPUS_MEDIUM, SONNET_MEDIUM, SWITCH_BLOCK_BRANCH, act_text
from test_workshop_engine import AA_NON_TEXT, AA_TEXT, PANEL2, colour, contrast, mix, themes

OPUS_HIGH = "Opus / high"
TEAMS_HEADING = "Optional and experimental: agent teams"

ROLE_ROW_RE = re.compile(r"<tr><td><b>([^<]+)</b></td><td>([^<]+)</td>")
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


def role_rows(text):
    """Map each ``<td><b>Role</b></td><td>Model</td>`` table row to its model cell."""
    return dict(ROLE_ROW_RE.findall(text))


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
