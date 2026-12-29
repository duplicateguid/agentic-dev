"""Tests for the first step of the knowledge-base pack's setup.sh, which copies the pack's files."""

import os
import shutil
import stat
import unittest

from _knowledge_base import AUTOSTART, AUTOSTART_ENABLED, BASH, ENCODING, SCRIPT, SERVER_DIR, SMOKE, SetupTestCase

QUADLET_TARGET = ".config/containers/systemd"
USER_UNIT_TARGET = ".config/systemd/user"
PRIVATE_TARGET = ".openviking"
BIN_TARGET = ".local/bin"
SMOKE_TARGET = f"{BIN_TARGET}/ov-smoke"
CONF_TARGET = f"{PRIVATE_TARGET}/ov.conf"
# Every directory the first step creates outside ~/.openviking.
SHARED_DIRECTORIES = (
    ".config", ".config/containers", QUADLET_TARGET, ".config/systemd", USER_UNIT_TARGET, ".local", BIN_TARGET,
)
# An install whose -d applies the umask to missing parents and the mode only to
# the last directory. GNU install gives the parents 755 whatever the umask.
UMASK_INSTALL = """\
if [ "$1" = -d ]; then
  [ "$#" -eq 4 ] && [ "$2" = -m ] || exit 64
  mkdir -p "$4" && exec chmod "$3" "$4"
fi
exec "{install}" "$@"
"""
SMOKE_RAN = "smoke test ran"
INSTALLED = "Installed "
# File in the pack -> (installed path under HOME, mode).
PACK_FILES = {
    "quadlet/openviking.pod": (f"{QUADLET_TARGET}/openviking.pod", 0o644),
    "quadlet/openviking.container": (f"{QUADLET_TARGET}/openviking.container", 0o644),
    "quadlet/openviking-ollama.container": (f"{QUADLET_TARGET}/openviking-ollama.container", 0o644),
    "quadlet/openviking-data.volume": (f"{QUADLET_TARGET}/openviking-data.volume", 0o644),
    "quadlet/openviking-ollama.volume": (f"{QUADLET_TARGET}/openviking-ollama.volume", 0o644),
    f"systemd-user/{AUTOSTART}": (f"{USER_UNIT_TARGET}/{AUTOSTART}", 0o644),
    "openviking/ov.conf": (CONF_TARGET, 0o644),
    "openviking/ovcli.settings.conf": (f"{PRIVATE_TARGET}/ovcli.settings.conf", 0o644),
    "ov-smoke": (SMOKE_TARGET, 0o755),
}
# Sourced by setup.sh, so shipped but not installed.
LIBRARY_FILES = ("lib/common.sh", "lib/files.sh", "lib/keys.sh", "lib/services.sh", "lib/api.sh")
PROGRAMS = (SCRIPT.name, SMOKE)
MAX_LINES = 500
# What protects the keys, so nothing may run before it.
KEY_GUARDS = ["set -euo pipefail", "set +ax", "unset ROOT_KEY USER_KEY current wanted", "umask 077"]


def mode(path):
    return stat.S_IMODE(path.stat().st_mode)


class InstallFilesTestCase(SetupTestCase):
    def assert_installed(self):
        for source, (target, expected_mode) in PACK_FILES.items():
            with self.subTest(target=target):
                installed = self.home / target
                self.assertFalse(installed.is_symlink())
                self.assertEqual(installed.read_bytes(), (self.pack / source).read_bytes())
                self.assertEqual(mode(installed), expected_mode)
        self.assertEqual(mode(self.home / PRIVATE_TARGET), 0o700)

    def inodes(self):
        """A replaced file has another inode, even when its content is the same."""
        return {target: (self.home / target).stat().st_ino for target, _ in PACK_FILES.values()}

    def assert_shared_directories_are_public(self):
        for name in SHARED_DIRECTORIES:
            with self.subTest(name=name):
                self.assertEqual(mode(self.home / name), 0o755)

    def use_install_that_honours_umask(self):
        script = self.stub_dir / "umask-install"
        script.write_text(UMASK_INSTALL.format(install=shutil.which("install")), encoding=ENCODING)
        self.add_command("install", f'"{BASH}" "{script}"')

    def installed_lines(self, result):
        return [line.split(INSTALLED)[1] for line in result.stdout.splitlines() if INSTALLED in line]


class PackContentTests(unittest.TestCase):
    def test_every_shipped_file_is_installed_or_sourced(self):
        shipped = {str(path.relative_to(SERVER_DIR)) for path in SERVER_DIR.rglob("*") if path.is_file()}
        self.assertEqual(shipped, {*PACK_FILES, *LIBRARY_FILES, SCRIPT.name})

    def test_programs_are_executable(self):
        for name in PROGRAMS:
            with self.subTest(name=name):
                self.assertTrue(os.access(SERVER_DIR / name, os.X_OK))

    def test_library_files_are_not_executable(self):
        for name in LIBRARY_FILES:
            with self.subTest(name=name):
                self.assertEqual(mode(SERVER_DIR / name) & 0o111, 0)

    def test_scripts_stay_under_the_line_limit(self):
        for name in (*PROGRAMS, *LIBRARY_FILES):
            with self.subTest(name=name):
                lines = (SERVER_DIR / name).read_text(encoding=ENCODING).splitlines()
                self.assertLess(len(lines), MAX_LINES)

    def test_key_guards_run_before_anything_is_sourced(self):
        lines = SCRIPT.read_text(encoding=ENCODING).splitlines()
        code = [line for line in lines if line and not line.startswith("#")]
        self.assertEqual(code[:len(KEY_GUARDS)], KEY_GUARDS)
        sourced = [line for line in code if line.startswith("source ")]
        self.assertEqual(sourced, [f'source "$SCRIPT_DIR/{name}"' for name in LIBRARY_FILES])


class FreshInstallTests(InstallFilesTestCase):
    def test_every_file_is_installed_and_autostart_enabled(self):
        self.assertEqual(list(self.home.glob(".*")), [])
        self.succeed()
        self.assert_installed()
        self.assertEqual(self.state()["events"][0], AUTOSTART_ENABLED)

    def test_library_files_are_not_installed(self):
        self.succeed()
        installed = {path.name for path in self.home.rglob("*")}
        self.assertEqual(installed & {"lib", *(os.path.basename(name) for name in LIBRARY_FILES)}, set())

    def test_new_shared_directories_are_not_private(self):
        self.succeed()
        self.assert_shared_directories_are_public()

    def test_new_shared_directories_do_not_depend_on_the_install_command(self):
        self.use_install_that_honours_umask()
        self.succeed()
        self.assert_installed()
        self.assert_shared_directories_are_public()

    def test_later_files_and_directories_stay_private(self):
        self.succeed()
        self.assertEqual(mode(self.records), 0o700)
        records = list(self.records.iterdir())
        self.assertNotEqual(records, [])
        for path in records:
            with self.subTest(name=path.name):
                self.assertEqual(mode(path), 0o600)

    def test_existing_directories_keep_their_mode_except_the_private_one(self):
        for name in (BIN_TARGET, PRIVATE_TARGET):
            (self.home / name).mkdir(parents=True)
        (self.home / BIN_TARGET).chmod(0o750)
        (self.home / PRIVATE_TARGET).chmod(0o755)
        self.succeed()
        self.assertEqual(mode(self.home / BIN_TARGET), 0o750)
        self.assertEqual(mode(self.home / PRIVATE_TARGET), 0o700)

    def test_dry_run_changes_nothing(self):
        before = self.state()
        self.succeed("--dry-run")
        self.assertEqual([path.name for path in self.home.iterdir()], [])
        self.assertEqual(self.state(), before)


class StartDirectoryTests(InstallFilesTestCase):
    def succeed_from(self, directory, script, **extra_env):
        """Runs the script as a path relative to a directory."""
        command = f'cd "{directory}" && exec "$BASH" "{script}"'
        self.succeed(bash_args=("-c", command), extra_env=extra_env)
        self.assert_installed()

    def test_from_its_own_directory(self):
        self.succeed_from(self.pack, SCRIPT.name)

    def test_from_another_directory_through_a_relative_path(self):
        self.succeed_from(self.home, f"../{self.pack.name}/{SCRIPT.name}")

    def test_inherited_cdpath_does_not_redirect_it(self):
        parent = self.pack.parent
        self.succeed_from(parent, f"{self.pack.name}/{SCRIPT.name}", CDPATH=str(parent))


class RerunTests(InstallFilesTestCase):
    def setUp(self):
        super().setUp()
        self.set_up_once()

    def test_unchanged_files_are_left_alone(self):
        before = self.inodes()
        result = self.succeed()
        self.assertEqual(self.inodes(), before)
        self.assertEqual(self.installed_lines(result), [])
        self.assert_events(SMOKE_RAN)

    def test_only_a_differing_file_is_replaced(self):
        # One file per kind: each case is a whole run of the script.
        for target in (f"{QUADLET_TARGET}/openviking.pod", CONF_TARGET, SMOKE_TARGET):
            with self.subTest(target=target):
                (self.home / target).write_text("changed by hand\n", encoding=ENCODING)
                before = self.inodes()
                result = self.succeed()
                self.assert_installed()
                changed = {name for name, inode in self.inodes().items() if inode != before[name]}
                self.assertEqual(changed, {target})
                self.assertEqual(self.installed_lines(result), [str(self.home / target)])

    def test_dry_run_keeps_a_differing_file(self):
        conf = self.home / CONF_TARGET
        conf.write_text("{}", encoding=ENCODING)
        self.succeed("--dry-run")
        self.assertEqual(conf.read_text(encoding=ENCODING), "{}")

    def test_teardown_does_not_install(self):
        (self.home / SMOKE_TARGET).unlink()
        self.succeed("--teardown")
        self.assertFalse((self.home / SMOKE_TARGET).exists())

    def test_lost_mode_is_restored(self):
        (self.home / SMOKE_TARGET).chmod(0o600)
        before = self.inodes()
        self.succeed()
        self.assert_installed()
        self.assertEqual(self.inodes(), before)

    def test_link_is_replaced_by_a_file_and_its_target_kept(self):
        conf = self.home / CONF_TARGET
        elsewhere = self.home / "elsewhere.conf"
        shutil.move(conf, elsewhere)
        elsewhere.chmod(0o600)
        conf.symlink_to(elsewhere)
        self.succeed()
        self.assert_installed()
        self.assertEqual(mode(elsewhere), 0o600)

    def test_disabled_autostart_is_enabled_again(self):
        self.update_state(autostart=False)
        self.succeed()
        self.assert_events(AUTOSTART_ENABLED, SMOKE_RAN)


class FailureTests(InstallFilesTestCase):
    def test_directory_in_the_way_is_reported(self):
        blocked = self.home / CONF_TARGET
        blocked.mkdir(parents=True)
        self.fail_with(f"{blocked} is a directory")
        self.assertEqual(list(blocked.iterdir()), [])
        self.assert_events()

    def test_failed_enable_stops_the_run(self):
        self.update_state(fail=["systemctl --user enable"])
        self.fail_with(f"Could not enable {AUTOSTART}")
        self.assert_events()


if __name__ == "__main__":
    unittest.main()
