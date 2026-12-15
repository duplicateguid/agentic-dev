"""Fleet Commander track checks (acts 05, 07, 08 as one track), owned by block B4 and split by block B0.

These read the act files. The per-act content checks live in ``test_act_05_standards.py``,
``test_act_07_fleets.py`` and ``test_act_08_capstone.py``. The act-local logic is exercised in
``tests/js/fleet-05.test.js`` and ``tests/js/fleet-07.test.js`` so ``task test`` reports its coverage.
"""
import re
import unittest

from _shared import (
    CAPSTONE,
    OWNED_ACTS,
    SUBAGENTS_SKIP_RE,
    TRACK_FLEET,
    act_path,
    act_registration,
    act_text,
    has_track_goal,
)

MAX_TRACK_MINUTES = 33

MINUTES_RE = re.compile(r"^\s*minutes:\s*(\d+),", re.MULTILINE)
TRACK_GOAL_TRUE_RE = re.compile(r"^\s*trackGoal:\s*true,\s*$", re.MULTILINE)
TRACK_NUMERAL_RE = re.compile(r"\bTrack\s+(?:I{1,3}|[1-3])\b")
OLD_TRACK_NAME_RE = re.compile(r"\b(?:Junior|Intermediate|Advanced)\b")
OLD_TIER_RE = re.compile(r"\b(?:balanced|reasoning)\s*/\s*(?:low|medium|high)\b")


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


if __name__ == "__main__":
    unittest.main()
