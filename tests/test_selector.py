"""Model selector checks (owned by block B5; ported unchanged in behaviour by B0, still generic tiers)."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

from _shared import ENCODING, WORKSHOP, load_js_data, require_node

RULES_JS = WORKSHOP / "data" / "rules.js"
SCHEMA_JS = WORKSHOP / "data" / "schema.js"
SELECTOR = WORKSHOP / "assets" / "selector.js"
RULES_PREFIX = "window.WORKSHOP_RULES = "
SCHEMA_PREFIX = "window.WORKSHOP_SCHEMA = "
GENERIC_TIERS = {"fast", "efficient", "balanced", "reasoning"}
IMPLEMENT = "implement"
UNIT_TESTS = "unit_tests"
REFINE_SPEC = "refine_spec"
BASE = {
    "id": "B1",
    "work_kind": "explore",
    "writes_code": False,
    "verifier": "none",
    "spec_precision": "clear",
    "novelty": "pattern_exists",
    "risk_domains": [],
    "independent_seams": 1,
    "est_context_tokens": 20000,
    "depth": 0,
    "attempt": 0,
}
RUNNER = r"""
const fs = require('fs');
const selector = require(process.argv[1]);
const rules = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const schema = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const descriptors = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(JSON.stringify(descriptors.map(descriptor => {
  try { return {result: selector.select(descriptor, rules, schema)}; }
  catch (error) {
    if (!(error instanceof selector.InvalidInput)) throw error;
    return {error: error.message};
  }
})));
"""


def variant(**changes):
    descriptor = dict(BASE)
    descriptor.update(changes)
    return descriptor


def implement(**changes):
    return variant(work_kind=IMPLEMENT, writes_code=True, verifier=UNIT_TESTS, **changes)


class SelectorDataTests(unittest.TestCase):
    def test_rules_and_schema_are_self_consistent(self):
        rules = load_js_data(RULES_JS, RULES_PREFIX)
        schema = load_js_data(SCHEMA_JS, SCHEMA_PREFIX)
        self.assertEqual(set(rules["families"]), GENERIC_TIERS)
        response_families = set(schema["$defs"]["response"]["properties"]["model_family"]["enum"])
        self.assertEqual(response_families - {None}, GENERIC_TIERS)
        self.assertIn("risk_domains", schema["$defs"]["request"]["properties"])
        self.assertIn("critical_domains", rules)
        for profile, entry in rules["ladder"].items():
            with self.subTest(profile=profile):
                self.assertIn(entry["model_family"], GENERIC_TIERS)
                self.assertIn(entry["effort"], rules["effort_order"])
                self.assertTrue(
                    entry["escalates_to"] == "human" or entry["escalates_to"] in rules["ladder"]
                )


class SelectorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.node = require_node()

    def run_selector(self, descriptors):
        with tempfile.TemporaryDirectory() as tmp:
            rules_path = Path(tmp) / "rules.json"
            schema_path = Path(tmp) / "schema.json"
            rules_path.write_text(json.dumps(load_js_data(RULES_JS, RULES_PREFIX)), encoding=ENCODING)
            schema_path.write_text(json.dumps(load_js_data(SCHEMA_JS, SCHEMA_PREFIX)), encoding=ENCODING)
            proc = subprocess.run(
                [self.node, "-e", RUNNER, str(SELECTOR), str(rules_path), str(schema_path)],
                input=json.dumps(descriptors),
                capture_output=True,
                text=True,
                check=False,
            )
        if proc.returncode != 0:
            raise AssertionError(proc.stderr)
        return json.loads(proc.stdout)

    def test_representative_selections(self):
        descriptors = [
            variant(),
            implement(),
            implement(spec_precision="ambiguous"),
            variant(
                work_kind="mechanical_edit",
                writes_code=True,
                verifier="lint_build",
                spec_precision="exact",
                needs_code_understanding=False,
            ),
            implement(risk_domains=["crypto"]),
            implement(attempt=1, prior_failure="worker_escalated_ambiguity"),
        ]
        results = [outcome["result"] for outcome in self.run_selector(descriptors)]
        self.assertEqual((results[0]["profile"], results[0]["model_family"]), ("P0", "fast"))
        self.assertEqual((results[1]["profile"], results[1]["model_family"]), ("P2", "balanced"))
        self.assertEqual(results[2]["pattern"], REFINE_SPEC)
        self.assertEqual((results[3]["profile"], results[3]["model_family"]), ("P1", "efficient"))
        self.assertEqual(results[4]["pattern"], "review_loop")
        self.assertTrue(results[4]["requires_independent_review"])
        self.assertEqual(results[5]["pattern"], REFINE_SPEC)

    def test_invalid_input_is_rejected(self):
        outcome = self.run_selector([variant(attempt=-1)])[0]
        self.assertEqual(outcome, {"error": "$.attempt: -1 is below minimum 0"})


if __name__ == "__main__":
    unittest.main()
