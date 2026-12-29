#!/usr/bin/env python3
"""Unit tests for the knowledge-base pack's ov-smoke, with a stubbed `ov` and HTTP server.

Every run uses a temporary HOME, so the real ~/.openviking is never read.

Run with: python3 -m unittest discover -s tests -v
"""

import contextlib
import http.server
import importlib.machinery
import importlib.util
import io
import json
import os
import signal
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parents[1]
SERVER = REPO_ROOT / "playbook" / "optional" / "knowledge-base" / "server"
SCRIPT = SERVER / "ov-smoke"
SETTINGS = SERVER / "openviking" / "ovcli.settings.conf"
# The real interpreter, not a version-manager shim that needs PATH and HOME.
PYTHON = Path(sys.base_prefix) / "bin" / "python3"


def load_script():
    loader = importlib.machinery.SourceFileLoader("ov_smoke", str(SCRIPT))
    module = importlib.util.module_from_spec(importlib.util.spec_from_loader("ov_smoke", loader))
    # Keep __pycache__ out of the pack.
    with mock.patch.object(sys, "dont_write_bytecode", True):
        loader.exec_module(module)
    return module


ov_smoke = load_script()

# Answers like `ov`, with the path renaming done on ingest. FAKE_OV_BROKEN names
# the one command whose answer is wrong or which exits non-zero.
FAKE_OV = """#!{python}
import json, os, sys
args = sys.argv[1:]
as_json = args[:2] == ["-o", "json"]
args = args[2:] if as_json else args
command, broken = args[0], os.environ.get("FAKE_OV_BROKEN", "")
with open(os.environ["FAKE_OV_LOG"], "a") as log:
    log.write(json.dumps(args) + "\\n")
if broken == command + ":exit":
    sys.exit("boom")
if broken == command + ":garbage":
    print("not json")
    sys.exit(0)
wrong = broken == command
scratch = next((a for a in args if a.startswith("viking://")), "")
hit = {{"uri": scratch + "/router/router.md"}}
other = {{"uri": scratch + "/bread/bread.md"}}
results = {{
    "tree": [{{"uri": scratch + "/router"}}, other] + ([] if wrong else [hit]),
    "grep": {{"matches": [other if wrong else hit]}},
    "find": {{"resources": [other, hit] if wrong else [hit, other]}},
}}
if command in results:
    print(json.dumps({{"ok": True, "result": results[command]}}))
elif command == "read":
    print("nothing here" if wrong else "marker {marker}")
"""


class StubServer(http.server.BaseHTTPRequestHandler):
    statuses = {}

    def do_GET(self):
        self.send_response(self.statuses.get(self.path, 200))
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, *args):
        pass


class SmokeTestCase(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.log = self.home / "calls.log"
        self.bin = self.home / "bin"
        self.bin.mkdir()
        self.ov = self.write_fake_ov(self.bin / "ov")
        env = {"HOME": str(self.home), "PATH": str(self.bin), "FAKE_OV_LOG": str(self.log)}
        patcher = mock.patch.dict(os.environ, env, clear=True)
        patcher.start()
        self.addCleanup(patcher.stop)

    def write_fake_ov(self, path):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(FAKE_OV.format(python=PYTHON, marker=ov_smoke.MARKER))
        path.chmod(0o755)
        return path

    def write_config(self, url, path=None):
        path = path or self.home / ov_smoke.DEFAULT_CONFIG
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"url": url, "api_key": "test-only"}))
        return path

    def start_server(self, statuses=None):
        handler = type("Handler", (StubServer,), {"statuses": statuses or {}})
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        return f"http://127.0.0.1:{server.server_address[1]}"

    def run_main(self):
        self.addCleanup(signal.signal, signal.SIGTERM, signal.getsignal(signal.SIGTERM))
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = ov_smoke.main()
        return code, out.getvalue(), err.getvalue()

    def calls(self):
        if not self.log.exists():
            return []
        return [json.loads(line) for line in self.log.read_text().splitlines()]


class MainTests(SmokeTestCase):
    def test_success_ingests_checks_and_removes_the_scratch_path(self):
        self.write_config(self.start_server() + "/")
        code, out, err = self.run_main()
        self.assertEqual((code, err), (0, ""))
        self.assertIn("OK", out)
        calls = self.calls()
        self.assertEqual([c[0] for c in calls], ["add-resource", "tree", "read", "grep", "find", "rm"])
        add, remove = calls[0], calls[-1]
        scratch = add[add.index("--to") + 1]
        self.assertTrue(scratch.startswith(ov_smoke.SCRATCH_PREFIX))
        self.assertEqual(add[add.index("--processing-mode") + 1], "vectors_only")
        self.assertEqual(remove, ["rm", scratch, "--recursive"])
        self.assertFalse(Path(add[1]).exists(), "fixture directory is left behind")

    def test_config_override_is_used(self):
        override = self.write_config(self.start_server(), self.home / "other.conf")
        with mock.patch.dict(os.environ, {ov_smoke.CONFIG_ENV: str(override)}):
            self.assertEqual(self.run_main()[0], 0)

    def test_every_failing_step_exits_1_and_still_removes_the_scratch_path(self):
        self.write_config(self.start_server())
        cases = [
            "add-resource:exit",
            "tree",
            "tree:exit",
            "tree:garbage",
            "read",
            "grep",
            "find",
            "rm:exit",
        ]
        for broken in cases:
            with self.subTest(broken=broken):
                self.log.unlink(missing_ok=True)
                with mock.patch.dict(os.environ, {"FAKE_OV_BROKEN": broken}):
                    code, out, err = self.run_main()
                self.assertEqual((code, out), (1, ""))
                self.assertIn("FAIL", err)
                self.assertEqual(self.calls()[-1][0], "rm")

    def test_cleanup_failure_does_not_hide_the_original_failure(self):
        self.write_config(self.start_server())
        with mock.patch.object(ov_smoke, "check_read", side_effect=ov_smoke.SmokeError("read broke")):
            with mock.patch.dict(os.environ, {"FAKE_OV_BROKEN": "rm:exit"}):
                code, _, err = self.run_main()
        self.assertEqual(code, 1)
        self.assertIn("could not remove", err)
        self.assertIn("FAIL: read broke", err)

    def test_interruption_removes_the_scratch_path(self):
        self.write_config(self.start_server())
        with mock.patch.object(ov_smoke, "check_read", side_effect=KeyboardInterrupt):
            with self.assertRaises(KeyboardInterrupt):
                self.run_main()
        self.assertEqual(self.calls()[-1][0], "rm")

    def test_unhealthy_server_fails_before_ov_runs(self):
        for path in ov_smoke.PROBE_PATHS:
            with self.subTest(path=path):
                self.write_config(self.start_server({path: 503}))
                code, _, err = self.run_main()
                self.assertEqual(code, 1)
                self.assertIn(f"{path} returned HTTP 503", err)
                self.assertEqual(self.calls(), [])

    def test_missing_config_fails(self):
        code, _, err = self.run_main()
        self.assertEqual(code, 1)
        self.assertIn("cannot read CLI config", err)


class HelperTests(SmokeTestCase):
    def test_server_url(self):
        cases = [
            ('{"url": "http://127.0.0.1:1/"}', "http://127.0.0.1:1"),
            ('{"api_key": "test-only"}', ov_smoke.DEFAULT_URL),
        ]
        path = self.home / "ovcli.conf"
        for content, expected in cases:
            with self.subTest(content=content):
                path.write_text(content)
                self.assertEqual(ov_smoke.server_url(path), expected)

    def test_invalid_config_does_not_echo_its_content(self):
        path = self.home / "ovcli.conf"
        path.write_text('{"api_key": "test-only-secret"')
        with self.assertRaises(ov_smoke.SmokeError) as raised:
            ov_smoke.server_url(path)
        self.assertNotIn("test-only-secret", str(raised.exception))

    def test_unreachable_server(self):
        with self.assertRaisesRegex(ov_smoke.SmokeError, "unreachable"):
            ov_smoke.probe("http://127.0.0.1:1/health")

    def test_find_ov_falls_back_to_local_bin(self):
        self.ov.unlink()
        with self.assertRaisesRegex(ov_smoke.SmokeError, "ov not found"):
            ov_smoke.find_ov()
        fallback = self.write_fake_ov(self.home / ov_smoke.FALLBACK_OV)
        self.assertEqual(ov_smoke.find_ov(), str(fallback))

    def test_run_ov_reports_an_unrunnable_binary(self):
        with self.assertRaisesRegex(ov_smoke.SmokeError, "ov tree"):
            ov_smoke.run_ov(str(self.home / "absent"), "tree")

    def test_uris_in(self):
        cases = [
            (None, []),
            ("viking://ignored", []),
            ([{"uri": "a"}, {"nested": [{"uri": "b"}]}], ["a", "b"]),
            ({"uri": 1}, []),
        ]
        for node, expected in cases:
            with self.subTest(node=node):
                self.assertEqual(ov_smoke.uris_in(node), expected)

    def test_termination_signal_raises_so_cleanup_runs(self):
        with self.assertRaises(SystemExit) as raised:
            ov_smoke.terminate(signal.SIGTERM, None)
        self.assertEqual(raised.exception.code, 128 + signal.SIGTERM)


class LanguageSettingTests(unittest.TestCase):
    def test_shipped_setting_selects_english(self):
        self.assertEqual(json.loads(SETTINGS.read_text()), {"language": "en"})


if __name__ == "__main__":
    unittest.main()
