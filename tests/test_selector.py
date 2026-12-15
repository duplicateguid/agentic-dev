"""Model selector data and parity-vector checks (owned by block B5).

tests/js/selector.test.js runs every vector through assets/selector.js; this module checks that the
data files describe the Haiku / Sonnet / Opus ladder and that the vectors cover every profile and every
rejection path, so a vector cannot be dropped without a failure here.
"""
import json
import re
import unittest

from _shared import ROOT, WORKSHOP, load_js_data, read

RULES_JS = WORKSHOP / "data" / "rules.js"
SCHEMA_JS = WORKSHOP / "data" / "schema.js"
VECTORS_JSON = ROOT / "tests" / "fixtures" / "selector-vectors.json"
RULES_PREFIX = "window.WORKSHOP_RULES = "
SCHEMA_PREFIX = "window.WORKSHOP_SCHEMA = "

HAIKU = "haiku"
SONNET = "sonnet"
OPUS = "opus"
LOW = "low"
MEDIUM = "medium"
HIGH = "high"
FAMILIES = (HAIKU, SONNET, OPUS)
# rung's ladder as the claude target resolves it (`rung ladder --target claude`).
LADDER = {
    "P0": (HAIKU, LOW),
    "P1": (HAIKU, LOW),
    "P2L": (HAIKU, MEDIUM),
    "P2": (SONNET, MEDIUM),
    "P3": (SONNET, HIGH),
    "P3b": (OPUS, LOW),
    "P4M": (OPUS, MEDIUM),
    "P4": (OPUS, HIGH),
}
REJECTIONS = {
    "type",
    "missing_required",
    "unexpected_field",
    "enum",
    "below_minimum",
    "above_maximum",
    "unique_items",
    "combined_override",
    "plan_writes_code",
    "plan_decompose",
}
RETIRED_TIER_RE = re.compile(r"\b(?:fast|efficient|balanced)\b|\bReasoning\b")
EXPECT = "expect"
ERROR = "error"


def rules():
    return load_js_data(RULES_JS, RULES_PREFIX)


def schema():
    return load_js_data(SCHEMA_JS, SCHEMA_PREFIX)


def vectors():
    return json.loads(read(VECTORS_JSON))


def entry_pair(data, profile):
    entry = data["ladder"][profile]
    return entry["model_family"], entry["effort"]


class SelectorDataTests(unittest.TestCase):
    def setUp(self):
        self.rules = rules()
        self.schema = schema()

    def test_families_are_haiku_sonnet_opus(self):
        self.assertEqual(tuple(self.rules["families"]), FAMILIES)
        response = self.schema["$defs"]["response"]["properties"]["model_family"]["enum"]
        self.assertEqual(response, [*FAMILIES, None])

    def test_ladder_matches_the_agreed_tier_mapping(self):
        self.assertEqual(self.rules["ladder_order"], list(LADDER))
        for profile, expected in LADDER.items():
            with self.subTest(profile=profile):
                self.assertEqual(entry_pair(self.rules, profile), expected)

    def test_ladder_entries_are_well_formed(self):
        order = self.rules["ladder_order"]
        for profile, entry in self.rules["ladder"].items():
            with self.subTest(profile=profile):
                self.assertIn(entry["model_family"], self.rules["families"])
                self.assertIn(entry["effort"], self.rules["effort_order"])
                target = entry["escalates_to"]
                self.assertTrue(target == "human" or order.index(target) > order.index(profile))

    def test_profile_enums_follow_the_ladder(self):
        request = self.schema["$defs"]["request"]["properties"]["user_override"]["properties"]
        self.assertEqual(request["profile"]["enum"], self.rules["ladder_order"])
        response = self.schema["$defs"]["response"]["properties"]["profile"]["enum"]
        self.assertEqual(response, [*self.rules["ladder_order"], None])

    def test_coordinators_run_on_sonnet_medium(self):
        patterns = self.rules["patterns"]
        for pattern in ("decompose", "review_loop"):
            with self.subTest(pattern=pattern):
                profile = patterns[pattern]["coordinator_profile"]
                self.assertEqual(entry_pair(self.rules, profile), (SONNET, MEDIUM))
        coordinate = next(r for r in self.rules["rules"] if r["id"] == "R3.1")
        self.assertEqual(entry_pair(self.rules, coordinate["then"]["profile"]), (SONNET, MEDIUM))

    def test_review_loop_uses_opus_for_implementing_and_reviewing(self):
        loop = self.rules["patterns"]["review_loop"]
        for profile in loop["implement"]["by_novelty"].values():
            self.assertEqual(entry_pair(self.rules, profile)[0], OPUS)
        self.assertEqual(entry_pair(self.rules, loop["review"]["profile"]), (OPUS, HIGH))
        self.assertEqual(entry_pair(self.rules, loop["fix"]["profile"]), (SONNET, MEDIUM))

    def test_no_generic_tier_names_remain(self):
        for path in (RULES_JS, SCHEMA_JS):
            with self.subTest(path=path.name):
                match = RETIRED_TIER_RE.search(read(path))
                self.assertIsNone(match, match.group(0) if match else "")

    def test_only_haiku_has_a_higher_price_tier(self):
        thresholds = {name: f.get("higher_price_over") for name, f in self.rules["families"].items()}
        self.assertEqual(thresholds, {HAIKU: 100000, SONNET: None, OPUS: None})
        self.assertFalse([r["id"] for r in self.rules["rules"] if "flag_context_over" in r])

    def test_rule_ids_are_unique_and_end_with_a_catch_all(self):
        ids = [rule["id"] for rule in self.rules["rules"]]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(self.rules["rules"][-1]["when"], {"all": []})


class SelectorVectorTests(unittest.TestCase):
    def setUp(self):
        self.data = vectors()
        self.vectors = self.data["vectors"]

    def test_base_descriptor_has_every_required_field(self):
        required = schema()["$defs"]["request"]["required"]
        self.assertEqual(sorted(self.data["base"]), sorted(required))

    def test_vectors_are_named_uniquely_and_expect_one_outcome(self):
        names = [vector["name"] for vector in self.vectors]
        self.assertEqual(len(names), len(set(names)))
        for vector in self.vectors:
            with self.subTest(vector=vector["name"]):
                self.assertNotEqual(EXPECT in vector, ERROR in vector)
                self.assertFalse("descriptor" in vector and "changes" in vector)
                self.assertEqual(ERROR in vector, "rejection" in vector)

    def test_every_ladder_profile_is_selected_by_a_vector(self):
        selected = {v[EXPECT].get("profile") for v in self.vectors if EXPECT in v}
        covered = {c for v in self.vectors for c in v.get("covers", [])}
        for profile in LADDER:
            with self.subTest(profile=profile):
                self.assertIn(profile, selected)
                self.assertIn(profile, covered)

    def test_vector_expectations_match_the_ladder(self):
        ladder = rules()["ladder"]
        for vector in self.vectors:
            expect = vector.get(EXPECT, {})
            if expect.get("profile") in ladder and "model_family" in expect:
                with self.subTest(vector=vector["name"]):
                    entry = ladder[expect["profile"]]
                    self.assertEqual(expect["model_family"], entry["model_family"])

    def test_every_rejection_path_has_a_vector(self):
        self.assertEqual({v["rejection"] for v in self.vectors if "rejection" in v}, REJECTIONS)

    def test_review_loop_coordinator_vector_asserts_sonnet_medium(self):
        loops = [v for v in self.vectors if "review_loop_coordinator" in v.get("covers", [])]
        self.assertTrue(loops)
        for vector in loops:
            coordinator = vector[EXPECT]["coordinator"]
            self.assertEqual((coordinator["model_family"], coordinator["effort"]), (SONNET, MEDIUM))


if __name__ == "__main__":
    unittest.main()
