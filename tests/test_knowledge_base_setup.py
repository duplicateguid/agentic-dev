"""Tests for the setup steps of the knowledge-base pack's setup.sh, in the sandbox of _knowledge_base."""

import json
import os
import re
import shutil
import unittest

from _knowledge_base import (
    API,
    ATTRS,
    AUTOSTART_ENABLED,
    ENCODING,
    EVENTS_FIRST_RUN,
    NEW_OLLAMA_IMAGE,
    NEW_SERVER_IMAGE,
    OLLAMA,
    OLLAMA_CTR,
    OLLAMA_IMAGE,
    OTHER_ROOT_KEY,
    POD,
    SERVER,
    SERVER_CTR,
    SERVER_DIR,
    SERVER_IMAGE,
    SMOKE,
    TIMEOUT_VAR,
    USER_KEY_PATH,
    VOLUMES,
    WAIT_ATTEMPTS,
    WAIT_VAR,
    WHOAMI_PATH,
    SetupTestCase,
    initial_state,
)

NEW_KEY_WARNING = "New keyring entry"
MISSING_FROM_PACK = "is missing from the knowledge-base pack"


class ArgumentTests(SetupTestCase):
    def test_rejected_arguments_print_usage_and_do_nothing(self):
        for args in (["--bogus"], ["extra"], ["--delete-volumes"], ["--dry-run", "--bogus"]):
            with self.subTest(args=args):
                result = self.fail_with("Usage:", *args)
                self.assertEqual(result.returncode, 2)
                self.assert_events()

    def test_help(self):
        self.assertIn("Usage:", self.succeed("--help").stdout)


class DryRunTests(SetupTestCase):
    def assert_no_commands_ran(self):
        ran = {line.split()[0] for line in self.argv_log.read_text(encoding=ENCODING).splitlines()}
        self.assertLessEqual(ran, {"dirname", "id"})

    def test_setup_prints_every_step_in_order_without_acting(self):
        shutil.rmtree(self.home)
        self.home.mkdir()
        output = self.succeed("--dry-run").stdout
        words = (
            "into place", "required commands", "root key once", "Podman secret", "daemon-reload", "ollama pull",
            "/ready", "Create account", "ov binary", "ovcli.conf", SMOKE,
        )
        lines = re.findall(r"^ +\d+\. .*$", output, re.MULTILINE)
        self.assertEqual(len(lines), len(words))
        for word, line in zip(words, lines):
            self.assertIn(word, line)
        self.assertEqual(list(self.home.iterdir()), [])
        self.assert_no_commands_ran()

    def test_teardown(self):
        for args, mentions_volumes in ((["--teardown"], False), (["--teardown", "--delete-volumes"], True)):
            with self.subTest(args=args):
                output = self.succeed("--dry-run", *args).stdout
                self.assertIn("Stop openviking.service", output)
                self.assertEqual("Delete the volumes" in output, mentions_volumes)
                self.assert_no_commands_ran()


class SetupTests(SetupTestCase):
    def test_first_run_does_every_step_in_order(self):
        result = self.succeed()
        self.assert_events(*EVENTS_FIRST_RUN)
        self.assert_config_works()
        state = self.state()
        self.assertRegex(state["keyring"][ATTRS], r"\Aovrk_[0-9a-f]{64}\Z")
        self.assertTrue(state["secret"] == state["keyring"][ATTRS])
        self.assertCountEqual(state["images"], [SERVER_IMAGE, OLLAMA_IMAGE])
        self.assertTrue(os.access(self.cli_bin, os.X_OK))
        self.assertIn(NEW_KEY_WARNING, result.stderr)
        self.assertIn(f"ov health lang=en conf={self.cli_conf}", self.argv_log.read_text(encoding=ENCODING))

    def test_rerun_changes_nothing(self):
        self.set_up_once()
        before = self.state()
        config = self.cli_conf.read_bytes()
        result = self.succeed()
        self.assert_events("smoke test ran")
        self.assertEqual({**self.state(), "events": []}, {**before, "ready_delay": before["ready_delay"] - 1})
        self.assertTrue(self.cli_conf.read_bytes() == config)
        self.assertNotIn(NEW_KEY_WARNING, result.stderr)

    def test_xtrace_does_not_expose_keys(self):
        self.succeed(bash_args=("-x",))

    def assert_keys_not_exported(self, bash_args):
        """Runs with the script's key variables already exported by the caller."""
        names = ("ROOT_KEY", "USER_KEY", "current", "wanted")
        inherited = {"bash_args": bash_args, "extra_env": dict.fromkeys(names, "inherited")}
        self.succeed(**inherited)
        self.succeed(**inherited)
        self.cli_conf.write_text('{"api_key":"a.b.c"}', encoding=ENCODING)
        self.succeed(**inherited)
        environments = self.env_log.read_text(encoding=ENCODING)
        self.assertIn("STUB_DIR", environments)
        for name in names:
            self.assertNotRegex(environments, rf"(?m)^(declare -x|export) {name}\b")

    def test_keys_stay_out_of_child_environments_when_names_are_exported(self):
        self.assert_keys_not_exported(())

    def test_keys_stay_out_of_child_environments_under_inherited_allexport(self):
        self.assert_keys_not_exported(("-a",))

    def test_installed_smoke_test_runs_without_its_directory_on_path(self):
        self.succeed()
        self.assertIn("smoke test ran", self.state()["events"])

    def test_other_smoke_tests_are_ignored(self):
        home_bin = self.home / "bin"
        home_bin.mkdir()
        for directory in (home_bin, self.bin):
            self.add_command(SMOKE, f'"{shutil.which("false")}"', directory)
        self.succeed()
        self.assertIn("smoke test ran", self.state()["events"])


class PreflightTests(SetupTestCase):
    def test_missing_prerequisites(self):
        unit = self.quadlets / "openviking.container"
        cases = (
            (self.bin / "podman", "podman is not installed"),
            (self.bin / "timeout", "timeout is not installed"),
            (unit, MISSING_FROM_PACK),
            (self.server_conf, MISSING_FROM_PACK),
        )
        for path, message in cases:
            with self.subTest(path=path.name):
                hidden = path.with_name("hidden")
                path.rename(hidden)
                self.fail_with(message)
                hidden.rename(path)
        self.assert_events(AUTOSTART_ENABLED)

    def test_unit_without_image(self):
        (self.quadlets / "openviking-ollama.container").write_text("[Container]\n", encoding=ENCODING)
        self.fail_with("No Image= line")

    def test_port_taken_by_something_else(self):
        for pod_state in ("inactive", "activating", "failed"):
            with self.subTest(pod_state=pod_state):
                self.update_state(port_taken=True, units={**self.state()["units"], POD: pod_state})
                self.fail_with("Port 1933 is in use")
                self.assert_events(AUTOSTART_ENABLED)

    def test_invalid_overrides(self):
        for name in (WAIT_VAR, TIMEOUT_VAR):
            for value in ("0", "-1", "ten", "1.5", "100000", "a[$(id)]"):
                with self.subTest(name=name, value=value):
                    result = self.fail_with(f"{name} must be", extra_env={name: value})
                    self.assertEqual(result.returncode, 2)
                    self.assert_events()

    def test_units_not_generated(self):
        self.update_state(load_state="not-found")
        self.fail_with("Quadlet did not generate")


class RootKeyTests(SetupTestCase):
    def test_locked_keyring_does_not_replace_the_key(self):
        self.update_state(keyring_error=True)
        self.fail_with("keyring is locked")
        self.assert_events(AUTOSTART_ENABLED)

    def test_dismissed_unlock_prompt_does_not_replace_the_key(self):
        self.update_state(keyring={ATTRS: OTHER_ROOT_KEY}, keyring_dismissed=True)
        self.fail_with("did not return it")
        self.assert_events(AUTOSTART_ENABLED)
        self.assertTrue(self.state()["keyring"] == {ATTRS: OTHER_ROOT_KEY})

    def test_failed_keyring_search_stops_the_run(self):
        self.update_state(fail=["busctl"])
        self.fail_with("Could not search the keyring")
        self.assert_events(AUTOSTART_ENABLED)

    def test_malformed_keyring_entry_is_refused(self):
        self.update_state(keyring={ATTRS: "something-else"})
        self.fail_with("is not a root key")
        self.assert_events(AUTOSTART_ENABLED)

    def test_lost_keyring_entry_is_restored_from_the_podman_secret(self):
        self.set_up_once()
        self.update_state(keyring={})
        self.succeed()
        self.assert_events("root key stored", "smoke test ran")
        self.assertTrue(self.state()["keyring"][ATTRS] == self.state()["secret"])

    def test_stale_podman_secret_is_replaced_and_the_server_restarted(self):
        self.set_up_once()
        self.update_state(keyring={ATTRS: OTHER_ROOT_KEY})
        self.succeed()
        self.assert_events("secret written", f"stopped {SERVER}", "server started", "smoke test ran")
        self.assertTrue(self.state()["secret"] == OTHER_ROOT_KEY)

    def test_failed_keyring_store_stops_before_the_secret(self):
        self.update_state(fail=["secret-tool store"])
        self.fail_with("Could not store the root key")
        self.assert_events(AUTOSTART_ENABLED)


class ServiceTests(SetupTestCase):
    def test_running_server_is_held_back_while_the_model_is_missing(self):
        self.set_up_once()
        self.update_state(model=False)
        self.succeed()
        self.assert_events(f"stopped {SERVER}", "model pulled", "server started", "smoke test ran")

    def test_new_server_image_restarts_the_server_and_replaces_the_cli(self):
        self.set_up_once()
        self.pin(SERVER_CTR, NEW_SERVER_IMAGE)
        self.succeed()
        self.assert_events(
            f"stopped {SERVER}", "server started", f"cli extracted from {NEW_SERVER_IMAGE}", "smoke test ran"
        )

    def test_new_ollama_image_restarts_the_pod(self):
        self.set_up_once()
        self.pin(OLLAMA_CTR, NEW_OLLAMA_IMAGE)
        self.succeed()
        self.assert_events(
            f"stopped {SERVER}", f"stopped {POD}", "ollama started", "server started", "smoke test ran"
        )

    def test_mask_left_by_a_killed_run_is_undone(self):
        self.set_up_once()
        self.update_state(masked=True, units={**self.state()["units"], SERVER: "failed"})
        self.succeed()
        self.assert_events("server started", "smoke test ran")

    def test_failures_stop_the_run(self):
        cases = (
            ("podman pull", "Could not pull"),
            ("systemctl --user daemon-reload", "daemon-reload failed"),
            (f"systemctl --user start {OLLAMA}", "Could not start"),
            ("podman exec openviking-ollama ollama list", "Ollama startup did not happen"),
            ("podman exec openviking-ollama ollama pull", "Could not pull nomic-embed-text"),
            (f"systemctl --user start {SERVER}", "Could not start"),
            ("podman cp", "No ov binary"),
            (SMOKE, "ov-smoke failed"),
        )
        for prefix, message in cases:
            with self.subTest(prefix=prefix):
                self.write_state({**initial_state(), "fail": [prefix]})
                shutil.rmtree(self.home / ".local", ignore_errors=True)
                self.fail_with(message)

    def test_readiness_wait_is_bounded(self):
        self.update_state(ready_delay=10**6)
        self.fail_with(f"Server readiness did not happen after {WAIT_ATTEMPTS} attempts")
        calls = self.argv_log.read_text(encoding=ENCODING).splitlines()
        self.assertEqual(sum(c.startswith("curl ") and c.endswith("/ready") for c in calls), WAIT_ATTEMPTS)
        self.assertNotIn("account created", self.state()["events"])


class HungUnitTests(SetupTestCase):
    SHORT = {TIMEOUT_VAR: "1"}

    def fail_hung(self, action, unit):
        """The run gives up, names the unit and, unless it was stopping, cancels it."""
        message = f"Could not {action} {unit} within 1 seconds. See: journalctl --user -u {unit}"
        self.fail_with(message, extra_env=self.SHORT)
        self.assertEqual(self.state()["units"][unit], "inactive")
        calls = self.argv_log.read_text(encoding=ENCODING).splitlines()
        self.assertIn(f"systemctl --user stop --no-block {unit}", calls)

    def test_hung_start_times_out_and_is_cancelled(self):
        # assert_clean, run by fail_with, checks that the server is unmasked.
        for unit in (OLLAMA, SERVER):
            with self.subTest(unit=unit):
                self.write_state({**initial_state(), "hang": [unit]})
                self.fail_hung("start", unit)
                self.assertNotIn("account created", self.state()["events"])

    def test_hung_restart_times_out_and_is_cancelled(self):
        self.set_up_once()
        with self.server_conf.open("a", encoding=ENCODING) as handle:
            handle.write("# changed\n")
        self.update_state(hang=[SERVER])
        self.fail_hung("restart", SERVER)

    def cancellations(self):
        calls = self.argv_log.read_text(encoding=ENCODING).splitlines()
        return [call for call in calls if call.startswith("systemctl --user stop --no-block")]

    def test_hung_stop_times_out_without_a_cancellation(self):
        self.set_up_once()
        self.update_state(hang=[f"stop {SERVER}"])
        message = f"Could not stop {SERVER} within 1 seconds. See: journalctl --user -u {SERVER}"
        self.fail_with(message, "--teardown", extra_env=self.SHORT)
        self.assertEqual(self.cancellations(), [])

    def test_failed_start_is_not_a_timeout(self):
        self.update_state(fail=[f"systemctl --user start {OLLAMA}"])
        result = self.fail_with(f"Could not start {OLLAMA}. See:")
        self.assertNotIn("seconds", result.stderr)
        self.assertEqual(self.cancellations(), [])

    def test_failed_cancellation_is_reported(self):
        self.update_state(hang=[OLLAMA], fail=["systemctl --user stop --no-block"])
        result = self.fail_with(f"Could not start {OLLAMA} within", extra_env=self.SHORT)
        self.assertIn(f"run: systemctl --user stop {OLLAMA}", result.stderr)


class ConfigChangeTests(SetupTestCase):
    SERVER_RESTART = (f"stopped {SERVER}", "server started", "smoke test ran")
    POD_RESTART = (f"stopped {SERVER}", f"stopped {POD}", "ollama started", "server started", "smoke test ran")

    def setUp(self):
        super().setUp()
        self.set_up_once()

    def rerun_twice(self, *expected):
        """The change is applied by one run; the next one does nothing."""
        for events in (expected, ("smoke test ran",)):
            self.update_state(events=[], ready_delay=2)
            self.succeed()
            self.assert_events(*events)

    def append(self, path):
        with path.open("a", encoding=ENCODING) as handle:
            handle.write("# changed\n")

    def test_changed_files_restart_what_they_affect(self):
        cases = (
            (self.server_conf, self.SERVER_RESTART),
            (self.quadlets / "openviking.container", self.SERVER_RESTART),
            (self.quadlets / "openviking-ollama.container", self.POD_RESTART),
            (self.quadlets / "openviking.pod", self.POD_RESTART),
        )
        for path, expected in cases:
            with self.subTest(path=path.name):
                self.append(path)
                self.rerun_twice(*expected)

    def test_missing_records_restart_once(self):
        for record in self.records.glob("applied-*"):
            record.unlink()
        self.rerun_twice(*self.POD_RESTART)

    def test_change_is_not_recorded_until_the_server_is_ready(self):
        self.append(self.server_conf)
        self.update_state(ready_delay=10**6)
        self.fail_with("Server readiness did not happen")
        self.rerun_twice(*self.SERVER_RESTART)

    def test_reverting_after_a_failed_apply_restarts_again(self):
        never_ready = ({"ready_delay": 10**6}, "Server readiness did not happen")
        start_fails = ({"fail": [f"systemctl --user start {SERVER}"]}, "Could not start")
        cases = (
            (self.server_conf, never_ready, self.SERVER_RESTART),
            (self.quadlets / "openviking.pod", never_ready, self.POD_RESTART),
            # The server never started, so there is none to stop.
            (self.quadlets / "openviking-ollama.container", start_fails, self.POD_RESTART[1:]),
        )
        for path, (failure, message), expected in cases:
            with self.subTest(path=path.name):
                original = path.read_bytes()
                self.append(path)
                self.update_state(**failure)
                self.fail_with(message)
                path.write_bytes(original)
                self.update_state(fail=[])
                self.rerun_twice(*expected)

    def test_stopped_stack_starts_once_with_changed_config(self):
        self.succeed("--teardown")
        self.append(self.server_conf)
        self.rerun_twice("ollama started", "server started", "smoke test ran")


class UserKeyTests(SetupTestCase):
    def setUp(self):
        super().setUp()
        self.set_up_once()

    def test_lost_or_rejected_config_gets_a_new_key(self):
        broken = (None, "not json", '{"api_key":"a.b.c"}', '{"api_key":"bad\\nX-Other: 1"}', "[]")
        for content in broken:
            with self.subTest(content=content):
                self.update_state(events=[])
                self.cli_conf.unlink()
                if content is not None:
                    self.cli_conf.write_text(content, encoding=ENCODING)
                self.succeed()
                self.assert_events("user key regenerated", "smoke test ran")
                self.assert_config_works()

    def test_key_of_another_user_is_not_accepted(self):
        admin_key = self.state()["accounts"]["local"]["admin"]
        self.cli_conf.write_text(json.dumps({"api_key": admin_key}), encoding=ENCODING)
        self.succeed()
        self.assert_config_works()

    def test_lost_data_volume_recreates_account_and_user(self):
        self.update_state(accounts={})
        self.succeed()
        self.assert_events("account created", "user created", "smoke test ran")
        self.assert_config_works()

    def test_valid_key_with_wrong_url_is_kept(self):
        config = json.loads(self.cli_conf.read_text(encoding=ENCODING))
        self.cli_conf.write_text(json.dumps({**config, "url": "http://other"}), encoding=ENCODING)
        self.succeed()
        self.assert_events("smoke test ran")
        self.assert_config_works()

    def test_loose_mode_of_a_valid_config_is_tightened(self):
        config = self.cli_conf.read_bytes()
        self.cli_conf.chmod(0o644)
        self.succeed()
        self.assert_events("smoke test ran")
        self.assertTrue(self.cli_conf.read_bytes() == config)
        self.assert_config_works()

    def test_issued_key_that_the_server_rejects_is_reported(self):
        self.cli_conf.unlink()
        self.update_state(http_errors={WHOAMI_PATH: 401})
        self.fail_with("The server does not accept the key")
        self.assert_events("user key regenerated")

    def test_server_error_while_checking_does_not_replace_the_key(self):
        self.update_state(http_errors={WHOAMI_PATH: 500})
        self.fail_with("HTTP 500 INTERNAL")
        self.assert_events()

    def test_api_errors_are_reported_without_the_body(self):
        self.cli_conf.unlink()
        for path in (f"{API}/local", USER_KEY_PATH):
            with self.subTest(path=path):
                self.update_state(http_errors={path: 500})
                self.fail_with("HTTP 500 INTERNAL")
                self.assertFalse(self.cli_conf.exists())

    def test_root_key_rejected_after_restart(self):
        self.update_state(http_errors={f"{API}/local": 401})
        self.fail_with("rejects the root key even after a restart")

    def test_interrupt_removes_responses_and_a_rerun_recovers(self):
        self.cli_conf.unlink()
        self.update_state(interrupt_at=USER_KEY_PATH)
        self.assertEqual(self.run_script().returncode, 143)
        self.assert_clean()
        self.update_state(interrupt_at="")
        self.succeed()
        self.assert_config_works()

    def test_missing_binary_is_reinstalled(self):
        self.cli_bin.unlink()
        self.succeed()
        self.assert_events(f"cli extracted from {SERVER_IMAGE}", "smoke test ran")


class TeardownTests(SetupTestCase):
    def setUp(self):
        super().setUp()
        self.set_up_once()

    def test_stops_the_pod_and_keeps_everything_else(self):
        self.succeed("--teardown")
        state = self.state()
        self.assertEqual(set(state["units"].values()), {"inactive"})
        self.assertEqual(state["volumes"], VOLUMES)
        self.assertTrue(state["secret"] and state["keyring"] and self.cli_conf.exists())

    def test_deletes_volumes_only_with_the_extra_flag_and_can_repeat(self):
        for _ in range(2):
            self.succeed("--teardown", "--delete-volumes")
            self.assertEqual(self.state()["volumes"], [])

    def test_volumes_survive_a_failed_stop(self):
        self.update_state(fail=["systemctl --user stop"])
        self.fail_with("Could not stop", "--teardown", "--delete-volumes")
        self.assertEqual(self.state()["volumes"], VOLUMES)

    def test_volume_in_use(self):
        self.update_state(fail=["podman volume rm"])
        self.fail_with("Could not delete the volume", "--teardown", "--delete-volumes")


class KeyringEntryTests(unittest.TestCase):
    def test_attributes_and_label_that_backups_rely_on(self):
        script = (SERVER_DIR / "lib" / "common.sh").read_text(encoding=ENCODING)
        self.assertIn(f"KEYRING_ATTRS=({ATTRS})", script)
        self.assertIn('KEYRING_LABEL="OpenViking root key"', script)


if __name__ == "__main__":
    unittest.main()
