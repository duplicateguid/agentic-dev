"""Hold the workshop's selection rules to a snapshot of rung's.

tests/fixtures/rung-claude.json records what the rung CLI reports for the claude target, so CI needs
no rung. `task selector:snapshot` (this module with ``--write``) rewrites it from the installed rung,
and the drift test fails when rung is on PATH and the snapshot no longer matches it.
"""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from _shared import ENCODING, read
from test_selector import SNAPSHOT_JSON, entry_pair, rules, snapshot_ladder

RUNG = "rung"
WRITE_FLAG = "--write"
SNAPSHOT_TASK = "task selector:snapshot"
CONFIG_HOME_VAR = "XDG_CONFIG_HOME"
LADDER_ARGS = ("ladder", "--json", "--target", "claude")
CONFIG_ARGS = ("config", "show", "--json")
VERSION_ARGS = ("--version",)
LADDER_FIELDS = ("profile", "model_family", "effort")
RUNG_VERSION = "rung_version"
LADDER = "ladder"
RULE_IDS = "rule_ids"
NO_RUNG_REASON = "rung is not on PATH, so the snapshot cannot be compared with it"
STALE_MESSAGE = f"the rung snapshot is out of date: run `{SNAPSHOT_TASK}` and review the diff"


def run_rung(args, executable=RUNG):
    """Return what rung prints for ``args`` under its built-in rules, ignoring any user config."""
    with tempfile.TemporaryDirectory() as config_home:
        env = {**os.environ, CONFIG_HOME_VAR: config_home}
        result = subprocess.run([executable, *args], env=env, check=True,
                                capture_output=True, text=True)
    return result.stdout


def build_snapshot(run=run_rung):
    """Return the snapshot of the ladder, the ordered rule ids and the rung version."""
    ladder = json.loads(run(LADDER_ARGS))
    config = json.loads(run(CONFIG_ARGS))
    return {
        RUNG_VERSION: run(VERSION_ARGS).split()[-1],
        LADDER: [{field: entry[field] for field in LADDER_FIELDS} for entry in ladder],
        RULE_IDS: [rule["id"] for rule in config["rules"]],
    }


def write_snapshot(path=SNAPSHOT_JSON, run=run_rung):
    """Rewrite the snapshot file from rung."""
    text = json.dumps(build_snapshot(run), indent=2) + "\n"
    Path(path).write_text(text, encoding=ENCODING)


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
        ladder = snapshot_ladder()
        self.assertEqual(self.rules["ladder_order"], list(ladder))
        self.assertEqual(set(self.rules["ladder"]), set(ladder))
        for profile, expected in ladder.items():
            with self.subTest(profile=profile):
                self.assertEqual(entry_pair(self.rules, profile), expected)

    def test_rule_ids_and_their_order_equal_the_snapshot(self):
        self.assertEqual([r["id"] for r in self.rules["rules"]], self.snapshot[RULE_IDS])

    def test_every_allowed_difference_still_holds(self):
        for name, (reason, holds) in ALLOWED_DIFFERENCES.items():
            with self.subTest(difference=name):
                self.assertTrue(holds(self.rules, self.snapshot), f"no longer true: {reason}")


class SnapshotDriftTests(unittest.TestCase):
    def test_snapshot_equals_what_rung_reports_now(self):
        if shutil.which(RUNG) is None:
            print(f"skipped: {NO_RUNG_REASON}", file=sys.stderr)
            self.skipTest(NO_RUNG_REASON)
        self.assertEqual(json.loads(read(SNAPSHOT_JSON)), build_snapshot(), STALE_MESSAGE)


def fake_run(args):
    outputs = {
        LADDER_ARGS: json.dumps([{"profile": "P0", "model_family": "haiku", "effort": "low",
                                  "name": "Scout"}]),
        CONFIG_ARGS: json.dumps({"rules": [{"id": "R1"}, {"id": "R2"}]}),
        VERSION_ARGS: "rung 9.9.9\n",
    }
    return outputs[args]


FAKE_SNAPSHOT = {
    RUNG_VERSION: "9.9.9",
    LADDER: [{"profile": "P0", "model_family": "haiku", "effort": "low"}],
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
