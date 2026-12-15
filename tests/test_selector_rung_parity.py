"""Hold the workshop's selection rules to a snapshot of rung's.

tests/fixtures/rung-claude.json records what the rung CLI reports for the claude target, so CI needs
no rung. `task selector:snapshot` (this module with ``--write``) rewrites it from the installed rung,
and the drift test fails when rung is on PATH and the snapshot no longer matches it.
"""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

from _shared import ENCODING, read
from test_selector import SNAPSHOT_JSON, rules

RUNG = "rung"
WRITE_FLAG = "--write"
SNAPSHOT_TASK = "task selector:snapshot"
CONFIG_HOME_VAR = "XDG_CONFIG_HOME"
# An empty config home would otherwise let each call update rung and rewrite installed skills.
QUIET_ENV = {"RUNG_NO_UPDATE_CHECK": "1", "RUNG_NO_SKILL_REFRESH": "1"}
RELEASE_RE = re.compile(r"\d+\.\d+\.\d+")
LADDER_ARGS = ("ladder", "--json", "--target", "claude")
CONFIG_ARGS = ("config", "show", "--json")
VERSION_ARGS = ("--version",)
LADDER_FIELDS = ("profile", "name", "model_family", "effort", "escalates_to")
RUNG_VERSION = "rung_version"
LADDER = "ladder"
RULE_IDS = "rule_ids"
NO_RUNG_REASON = "rung is not on PATH, so the snapshot cannot be compared with it"
UNRELEASED_REASON = "rung is not a released X.Y.Z build, so the snapshot is not compared with it"
STALE_MESSAGE = f"the rung snapshot is out of date: run `{SNAPSHOT_TASK}` and review the diff"


def run_rung(args, executable=RUNG):
    """Return what rung prints for ``args`` under its built-in rules, ignoring any user config."""
    with tempfile.TemporaryDirectory() as config_home:
        env = {**os.environ, **QUIET_ENV, CONFIG_HOME_VAR: config_home}
        result = subprocess.run([executable, *args], env=env, check=True,
                                capture_output=True, text=True)
    return result.stdout


def rung_version(run=run_rung):
    return run(VERSION_ARGS).split()[-1]


def drift_skip_reason(run=run_rung, which=shutil.which):
    """Return why the snapshot cannot be compared with rung here, or ``None`` when it can."""
    if which(RUNG) is None:
        return NO_RUNG_REASON
    if RELEASE_RE.fullmatch(rung_version(run)) is None:
        return UNRELEASED_REASON
    return None


def build_snapshot(run=run_rung):
    """Return the snapshot of the ladder, the ordered rule ids and the rung version."""
    ladder = json.loads(run(LADDER_ARGS))
    config = json.loads(run(CONFIG_ARGS))
    return {
        RUNG_VERSION: rung_version(run),
        LADDER: [{field: entry[field] for field in LADDER_FIELDS} for entry in ladder],
        RULE_IDS: [rule["id"] for rule in config["rules"]],
    }


def write_snapshot(path=SNAPSHOT_JSON, run=run_rung):
    """Rewrite the snapshot file from rung."""
    text = json.dumps(build_snapshot(run), indent=2) + "\n"
    Path(path).write_text(text, encoding=ENCODING)


def ladder_rows(data):
    """Return the ladder of ``rules.js`` in the shape the snapshot records it."""
    rows = ({"profile": p, **data["ladder"][p]} for p in data["ladder_order"])
    return [{field: row[field] for field in LADDER_FIELDS} for row in rows]


def rule(data, rule_id):
    """Return the rule with ``rule_id``."""
    return next(r for r in data["rules"] if r["id"] == rule_id)


def reworded_rationales(data):
    whys = (rule(data, "R2")["why"], data["patterns"]["decompose"]["why"])
    return all("planning session" in why for why in whys)


# Differences from rung that the workshop keeps on purpose: name -> (reason, holds in rules.js).
ALLOWED_DIFFERENCES = {
    "no targets": (
        "the workshop teaches Claude only, so the claude target is already applied to its ladder",
        lambda data, snapshot: "targets" not in data,
    ),
    "no mai family": (
        "rung's claude target resolves mai to haiku, so rules.js never names it",
        lambda data, snapshot: "mai" not in data["families"],
    ),
    "a combined-override message": (
        "rules.js holds the text the selector shows for pattern=decompose with profile or effort",
        lambda data, snapshot: "reject_combined" in data["override"],
    ),
    "no pricing": (
        "section 06 keeps its own price table for the cost calculator",
        lambda data, snapshot: "pricing" not in data,
    ),
    "its own version": (
        "rules.js versions the workshop's data format, not rung's rules",
        lambda data, snapshot: data["version"] != snapshot[RUNG_VERSION],
    ),
    "context size on the family, not on R3.5": (
        "the price note follows Haiku's long-context price on any Haiku result",
        lambda data, snapshot: "flag_context_over" not in rule(data, "R3.5")
        and "higher_price_over" in data["families"]["haiku"],
    ),
    "reworded rationales": (
        "R2 and decompose say that a planning session splits the block, as the workshop teaches",
        lambda data, snapshot: reworded_rationales(data),
    ),
}


class SnapshotParityTests(unittest.TestCase):
    def setUp(self):
        self.rules = rules()
        self.snapshot = json.loads(read(SNAPSHOT_JSON))

    def test_ladder_equals_the_snapshot(self):
        self.assertEqual(set(self.rules["ladder"]), set(self.rules["ladder_order"]))
        self.assertEqual(ladder_rows(self.rules), self.snapshot[LADDER])

    def test_rule_ids_and_their_order_equal_the_snapshot(self):
        self.assertEqual([r["id"] for r in self.rules["rules"]], self.snapshot[RULE_IDS])

    def test_every_allowed_difference_still_holds(self):
        for name, (reason, holds) in ALLOWED_DIFFERENCES.items():
            with self.subTest(difference=name):
                self.assertTrue(holds(self.rules, self.snapshot), f"no longer true: {reason}")


class SnapshotDriftTests(unittest.TestCase):
    def test_snapshot_equals_what_rung_reports_now(self):
        reason = drift_skip_reason()
        if reason is not None:
            print(f"skipped: {reason}", file=sys.stderr)
            self.skipTest(reason)
        self.assertEqual(json.loads(read(SNAPSHOT_JSON)), build_snapshot(), STALE_MESSAGE)


FAKE_ROW = {"profile": "P0", "name": "Scout", "model_family": "haiku", "effort": "low",
            "escalates_to": "P2L"}


def fake_run(args):
    outputs = {
        LADDER_ARGS: json.dumps([{**FAKE_ROW, "selected_family": "mai"}]),
        CONFIG_ARGS: json.dumps({"rules": [{"id": "R1"}, {"id": "R2"}]}),
        VERSION_ARGS: "rung 9.9.9\n",
    }
    return outputs[args]


FAKE_SNAPSHOT = {
    RUNG_VERSION: "9.9.9",
    LADDER: [FAKE_ROW],
    RULE_IDS: ["R1", "R2"],
}


class SnapshotWriterTests(unittest.TestCase):
    def test_build_snapshot_keeps_only_the_compared_fields(self):
        self.assertEqual(build_snapshot(fake_run), FAKE_SNAPSHOT)

    def test_write_snapshot_writes_json_ending_in_a_newline(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / SNAPSHOT_JSON.name
            write_snapshot(path, fake_run)
            text = read(path)
        self.assertTrue(text.endswith("}\n"))
        self.assertEqual(json.loads(text), FAKE_SNAPSHOT)

    def test_drift_is_compared_only_with_an_installed_release(self):
        cases = (
            (None, "rung 1.2.3", NO_RUNG_REASON),
            (RUNG, "rung dev", UNRELEASED_REASON),
            (RUNG, "rung 1.2.3-4-gabc", UNRELEASED_REASON),
            (RUNG, "rung 1.2.3", None),
        )
        for path, output, expected in cases:
            with self.subTest(path=path, output=output):
                reason = drift_skip_reason(lambda args: output, lambda name: path)
                self.assertEqual(reason, expected)

    def test_run_rung_turns_off_updates_and_skill_refresh(self):
        code = f"import os; print(*(os.environ[name] for name in {list(QUIET_ENV)}))"
        output = run_rung(("-c", code), sys.executable).split()
        self.assertEqual(output, list(QUIET_ENV.values()))

    def test_run_rung_hides_the_user_config(self):
        code = f"import os; print(os.environ['{CONFIG_HOME_VAR}'])"
        config_home = run_rung(("-c", code), sys.executable).strip()
        self.assertNotEqual(config_home, os.environ.get(CONFIG_HOME_VAR))
        self.assertFalse(Path(config_home).exists())

    def test_run_rung_raises_when_the_command_fails(self):
        with self.assertRaises(subprocess.CalledProcessError):
            run_rung(("-c", "raise SystemExit(1)"), sys.executable)


if __name__ == "__main__":
    if sys.argv[1:] == [WRITE_FLAG]:
        write_snapshot()
    else:
        unittest.main()
