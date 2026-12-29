"""Tests for ``playbook/install.py``, run against temporary source, target and PATH directories."""
import contextlib
import importlib.util
import io
import os
from pathlib import Path
import shutil
import tempfile
import unittest
from unittest import mock

from _shared import ENCODING, ROOT

_SPEC = importlib.util.spec_from_file_location("playbook_install", ROOT / "playbook" / "install.py")
installer = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(installer)

GOOD_VERSION = "rung 0.4.0 (commit: abc1234)"
RULE = "rules/planning.md"
AGENT = "agents/reviewer.md"
SKILL = "skills/fleet-checks"
SKILL_REFERENCE = SKILL + "/references/notes.md"
ITEMS = (RULE, AGENT, SKILL)
CONTENT = "playbook content\n"
MINE = "my own content\n"
COPY = "--copy"
FORCE = "--force"
DRY_RUN = "--dry-run"
UNINSTALL = "--uninstall"
WITH = "--with"
PACK = "knowledge-base"
OTHER_PACK = "other"
PACK_COMMAND = installer.PACK_COMMANDS[PACK][0]
PACK_ROOT = installer.PACKS_DIR + "/" + PACK
PACK_RULE = "rules/openviking.md"
PACK_SKILL = "skills/openviking"
OTHER_RULE = "rules/other.md"
PACK_ITEMS = (PACK_RULE, PACK_SKILL)
WITH_PACK = (WITH, PACK)


def write(path, text=CONTENT):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding=ENCODING)


class InstallerCase(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name).resolve()
        self.source = root / "playbook"
        self.target = root / "claude"
        self.bin = root / "bin"
        self.bin.mkdir()
        for relative in (RULE, AGENT, SKILL + "/SKILL.md", SKILL_REFERENCE):
            write(self.source / relative)
        for ignored in ("rules/.gitkeep", "rules/notes.txt", "agents/.hidden.md", "skills/stray.md"):
            write(self.source / ignored)
        write(self.target / installer.RUNG_SKILL)
        self.fake_rung(GOOD_VERSION)
        patcher = mock.patch.dict(os.environ, {"PATH": str(self.bin)})
        patcher.start()
        self.addCleanup(patcher.stop)

    def fake_rung(self, output, status=0):
        script = self.bin / installer.RUNG
        write(script, f"#!/bin/sh\necho '{output}'\nexit {status}\n")
        script.chmod(0o755)

    def run_installer(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = installer.main(["--target", str(self.target), *args], source=self.source)
        return code, out.getvalue(), err.getvalue()

    def assert_ok(self, *args):
        code, out, err = self.run_installer(*args)
        self.assertEqual((code, err), (installer.EXIT_OK, ""))
        return out

    def assert_fails(self, message, *args):
        code, _, err = self.run_installer(*args)
        self.assertEqual(code, installer.EXIT_FAILED)
        self.assertIn(message, err)

    def assert_installed(self, copy=False):
        for item in ITEMS:
            self.assertTrue(installer.is_installed(self.target / item, self.source / item, copy), item)

    def assert_nothing_installed(self):
        for item in ITEMS:
            self.assertFalse(installer.occupied(self.target / item), item)


class DependencyTests(InstallerCase):
    def test_missing_rung_fails_with_the_fix(self):
        (self.bin / installer.RUNG).unlink()
        self.assert_fails(installer.FIX_UPDATE)
        self.assert_nothing_installed()

    def test_missing_skill_fails_with_the_fix(self):
        (self.target / installer.RUNG_SKILL).unlink()
        self.assert_fails(installer.FIX_SKILL)
        self.assert_nothing_installed()

    def test_both_problems_are_reported_together(self):
        (self.bin / installer.RUNG).unlink()
        (self.target / installer.RUNG_SKILL).unlink()
        _, _, err = self.run_installer()
        self.assertIn(installer.FIX_UPDATE, err)
        self.assertIn(installer.FIX_SKILL, err)

    def test_unusable_versions_are_rejected(self):
        for output, status in (("rung 0.3.9", 0), ("rung dev", 0), (GOOD_VERSION, 1)):
            with self.subTest(output=output, status=status):
                self.fake_rung(output, status)
                self.assert_fails(installer.FIX_UPDATE)

    def test_dev_and_newer_builds_are_accepted(self):
        for output in ("rung 0.4.0-dev-abc1234 (commit: abc1234)", "rung 0.10.0", "rung 1.0.0"):
            with self.subTest(output=output):
                self.fake_rung(output)
                self.assert_ok(DRY_RUN)

    def test_uninstall_does_not_need_rung(self):
        (self.bin / installer.RUNG).unlink()
        self.assertIn("nothing to remove", self.assert_ok(UNINSTALL))


class InstallTests(InstallerCase):
    def test_links_every_item_and_skips_other_files(self):
        self.assert_ok()
        self.assert_installed()
        for ignored in ("rules/.gitkeep", "rules/notes.txt", "agents/.hidden.md", "skills/stray.md"):
            self.assertFalse((self.target / ignored).exists(), ignored)

    def test_second_run_changes_nothing(self):
        self.assert_ok()
        self.assertIn("nothing to install", self.assert_ok())

    def test_dry_run_changes_nothing(self):
        out = self.assert_ok(DRY_RUN)
        self.assertEqual(out.count("link: "), len(ITEMS))
        self.assert_nothing_installed()

    def test_a_conflict_blocks_the_whole_install(self):
        write(self.target / AGENT, MINE)
        self.assert_fails(str(self.target / AGENT))
        self.assertFalse(installer.occupied(self.target / RULE))
        self.assertEqual((self.target / AGENT).read_text(encoding=ENCODING), MINE)

    def test_an_identical_real_file_is_still_a_conflict_when_linking(self):
        write(self.target / RULE)
        self.assert_fails(FORCE)

    def test_a_foreign_dangling_link_is_a_conflict(self):
        (self.target / "rules").mkdir()
        (self.target / RULE).symlink_to("nowhere")
        self.assert_fails(FORCE)

    def backup_dirs(self):
        backups = self.target / installer.BACKUPS
        return sorted(backups.iterdir()) if backups.is_dir() else []

    def test_force_moves_files_folders_and_links_into_a_backup(self):
        write(self.target / RULE, MINE)
        write(self.target / SKILL / "SKILL.md", MINE)
        (self.target / "agents").mkdir()
        (self.target / AGENT).symlink_to("nowhere")
        out = self.assert_ok(FORCE)
        self.assert_installed()
        [backup] = self.backup_dirs()
        self.assertTrue(backup.name.startswith(installer.BACKUP_PREFIX))
        self.assertEqual(out.count("replace: "), len(ITEMS))
        self.assertIn(f"(backup: {backup / RULE})", out)
        self.assertEqual((backup / RULE).read_text(encoding=ENCODING), MINE)
        self.assertEqual((backup / SKILL / "SKILL.md").read_text(encoding=ENCODING), MINE)
        self.assertEqual(os.readlink(backup / AGENT), "nowhere")

    def test_each_forced_run_gets_its_own_backup(self):
        frozen = mock.patch.object(installer, "BACKUP_TIME_FORMAT", "same")
        frozen.start()
        self.addCleanup(frozen.stop)
        for text in (MINE, "older\n"):
            (self.target / RULE).unlink(missing_ok=True)
            write(self.target / RULE, text)
            self.assert_ok(FORCE)
        backups = self.backup_dirs()
        self.assertEqual([path.name for path in backups], ["playbook-same", "playbook-same-2"])
        self.assertEqual((backups[1] / RULE).read_text(encoding=ENCODING), "older\n")

    def test_a_failed_replacement_restores_the_original(self):
        write(self.target / RULE, MINE)
        write(self.target / SKILL / "SKILL.md", MINE)
        with mock.patch.object(shutil, "copytree", side_effect=self.partial_copytree):
            self.assert_fails("denied", FORCE, COPY)
        self.assertEqual((self.target / SKILL / "SKILL.md").read_text(encoding=ENCODING), MINE)
        self.assertFalse((self.target / SKILL / "partial").exists())
        [backup] = self.backup_dirs()
        self.assertFalse(installer.occupied(backup / SKILL))

    @staticmethod
    def partial_copytree(_source, destination):
        write(Path(destination) / "partial")
        raise PermissionError("denied")

    def test_a_failed_link_restores_the_original(self):
        write(self.target / RULE, MINE)
        with mock.patch.object(Path, "symlink_to", side_effect=OSError("denied")):
            self.assert_fails(COPY, FORCE)
        self.assertEqual((self.target / RULE).read_text(encoding=ENCODING), MINE)

    def test_force_dry_run_keeps_the_existing_file(self):
        write(self.target / RULE, MINE)
        self.assertIn("(backup: ", self.assert_ok(FORCE, DRY_RUN))
        self.assertEqual((self.target / RULE).read_text(encoding=ENCODING), MINE)
        self.assertEqual(self.backup_dirs(), [])

    def test_a_target_linked_into_the_playbook_is_refused(self):
        (self.target / "rules").symlink_to(self.source / "rules")
        self.assert_fails("inside the playbook", FORCE)
        self.assertEqual((self.source / RULE).read_text(encoding=ENCODING), CONTENT)

    def test_copy_makes_real_files_and_is_repeatable(self):
        self.assert_ok(COPY)
        self.assert_installed(copy=True)
        self.assertFalse((self.target / SKILL).is_symlink())
        self.assertIn("nothing to install", self.assert_ok(COPY))

    def test_copy_refreshes_a_stale_copy_only_with_force(self):
        self.assert_ok(COPY)
        write(self.source / SKILL_REFERENCE, "newer\n")
        self.assert_fails(FORCE, COPY)
        self.assert_ok(COPY, FORCE)
        self.assert_installed(copy=True)

    def test_copy_does_not_treat_a_link_as_a_copy(self):
        self.assert_ok()
        self.assert_fails(FORCE, COPY)

    def test_symlink_failure_suggests_copy(self):
        with mock.patch.object(Path, "symlink_to", side_effect=OSError("denied")):
            self.assert_fails(COPY)

    def test_other_file_system_errors_are_reported(self):
        with mock.patch.object(shutil, "copy2", side_effect=PermissionError("denied")):
            self.assert_fails("denied", COPY)


class UninstallTests(InstallerCase):
    def test_removes_its_links_and_nothing_else(self):
        self.assert_ok()
        write(self.target / "rules" / "mine.md", MINE)
        (self.target / "agents" / "mine.md").symlink_to("nowhere")
        out = self.assert_ok(UNINSTALL)
        self.assertEqual(out.count("remove: "), len(ITEMS))
        self.assert_nothing_installed()
        self.assertTrue((self.target / "rules" / "mine.md").is_file())
        self.assertTrue((self.target / "agents" / "mine.md").is_symlink())
        self.assertTrue((self.source / SKILL_REFERENCE).is_file())

    def test_removes_the_link_to_an_item_that_no_longer_exists(self):
        self.assert_ok()
        (self.source / RULE).unlink()
        self.assert_ok(UNINSTALL)
        self.assertFalse(installer.occupied(self.target / RULE))

    def test_dry_run_removes_nothing(self):
        self.assert_ok()
        self.assert_ok(UNINSTALL, DRY_RUN)
        self.assert_installed()

    def test_copies_are_removed_only_with_copy_and_only_when_unchanged(self):
        self.assert_ok(COPY)
        self.assert_ok(UNINSTALL)
        self.assert_installed(copy=True)
        write(self.target / RULE, MINE)
        self.assert_ok(UNINSTALL, COPY)
        self.assertTrue((self.target / RULE).is_file())
        self.assertFalse(installer.occupied(self.target / AGENT))
        self.assertFalse(installer.occupied(self.target / SKILL))


class PackTests(InstallerCase):
    def setUp(self):
        super().setUp()
        self.pack = self.source / PACK_ROOT
        for relative in (PACK_RULE, PACK_SKILL + "/SKILL.md"):
            write(self.pack / relative)
        write(self.source / installer.PACKS_DIR / OTHER_PACK / OTHER_RULE)
        self.fake_command()

    def fake_command(self):
        script = self.bin / PACK_COMMAND
        write(script, "#!/bin/sh\n")
        script.chmod(0o755)

    def assert_pack_installed(self, copy=False):
        for item in PACK_ITEMS:
            self.assertTrue(installer.is_installed(self.target / item, self.pack / item, copy), item)

    def assert_pack_absent(self):
        for item in PACK_ITEMS:
            self.assertFalse(installer.occupied(self.target / item), item)

    def test_default_install_has_no_pack_and_never_looks_for_its_command(self):
        (self.bin / PACK_COMMAND).unlink()
        with mock.patch.object(shutil, "which", wraps=shutil.which) as which:
            out = self.assert_ok()
        self.assertEqual(out.count("link: "), len(ITEMS))
        self.assertNotIn(mock.call(PACK_COMMAND), which.call_args_list)
        self.assert_installed()
        self.assert_pack_absent()

    def test_with_installs_the_pack_after_the_default_items(self):
        out = self.assert_ok(*WITH_PACK)
        self.assert_installed()
        self.assert_pack_installed()
        linked = [line.split()[1] for line in out.splitlines()]
        self.assertEqual(linked[len(ITEMS):], [str(self.target / item) for item in PACK_ITEMS])
        self.assertFalse(installer.occupied(self.target / OTHER_RULE))

    def test_with_can_be_repeated(self):
        out = self.assert_ok(*WITH_PACK, WITH, OTHER_PACK, *WITH_PACK)
        self.assertEqual(out.count("link: "), len(ITEMS) + len(PACK_ITEMS) + 1)
        self.assert_pack_installed()

    def test_a_missing_command_stops_with_the_fix(self):
        (self.bin / PACK_COMMAND).unlink()
        setup = self.pack / installer.PACK_COMMANDS[PACK][1]
        self.assert_fails(f"{PACK_COMMAND} is not on PATH: run {setup}", *WITH_PACK)
        self.assert_nothing_installed()
        self.assert_pack_absent()

    def test_a_pack_without_a_command_needs_none(self):
        (self.bin / PACK_COMMAND).unlink()
        self.assert_ok(WITH, OTHER_PACK)
        self.assertTrue((self.target / OTHER_RULE).is_symlink())

    def test_an_unknown_pack_lists_the_packs(self):
        for extra in ((), (UNINSTALL,)):
            with self.subTest(extra=extra):
                self.assert_fails(f"unknown pack: nope (available: {PACK}, {OTHER_PACK})",
                                  WITH, "nope", *extra)
                self.assert_nothing_installed()

    def test_an_unknown_pack_when_there_are_no_packs(self):
        shutil.rmtree(self.source / installer.PACKS_DIR)
        self.assert_fails("(available: none)", *WITH_PACK)

    def test_copy_installs_and_removes_real_files(self):
        self.assert_ok(COPY, *WITH_PACK)
        self.assert_pack_installed(copy=True)
        self.assertFalse((self.target / PACK_SKILL).is_symlink())
        self.assert_ok(UNINSTALL, COPY)
        self.assert_nothing_installed()
        self.assert_pack_absent()

    def test_dry_run_changes_nothing(self):
        out = self.assert_ok(DRY_RUN, *WITH_PACK)
        self.assertEqual(out.count("link: "), len(ITEMS) + len(PACK_ITEMS))
        self.assert_nothing_installed()
        self.assert_pack_absent()

    def test_a_conflicting_pack_item_blocks_the_whole_install(self):
        write(self.target / PACK_RULE, MINE)
        self.assert_fails(str(self.target / PACK_RULE), *WITH_PACK)
        self.assert_nothing_installed()

    def test_uninstall_removes_pack_links_without_a_flag_or_the_command(self):
        self.assert_ok(*WITH_PACK)
        (self.bin / PACK_COMMAND).unlink()
        out = self.assert_ok(UNINSTALL)
        self.assertEqual(out.count("remove: "), len(ITEMS) + len(PACK_ITEMS))
        self.assert_nothing_installed()
        self.assert_pack_absent()
        self.assertTrue((self.pack / PACK_RULE).is_file())


if __name__ == "__main__":
    unittest.main()
