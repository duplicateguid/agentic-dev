"""Sandbox for the tests of the knowledge-base pack's setup.sh.

Each test runs a copy of the pack, so that it can change the pack's files, with a
scratch HOME, a from-scratch environment and a PATH that holds one directory. That
directory has a stub for every service command (see fixtures/openviking_stub.py)
and logging wrappers for the few plain file tools the script needs. A command that
is in neither set is "not found", so nothing can reach the real keyring, podman,
systemd or network.
"""

import json
import os
import re
import shutil
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
SERVER_DIR = REPO_ROOT / "playbook" / "optional" / "knowledge-base" / "server"
SCRIPT = SERVER_DIR / "setup.sh"
STUB = REPO_ROOT / "tests" / "fixtures" / "openviking_stub.py"

ENCODING = "utf-8"
BASH = shutil.which("bash")
# The interpreter itself: sys.executable can be a version-manager shim, which
# needs a PATH the script does not get here.
PYTHON = os.path.realpath("/proc/self/exe")
STUBBED = ("systemctl", "podman", "secret-tool", "busctl", "curl", "ss", "id", "rm")
SMOKE = "ov-smoke"
FILE_TOOLS = (
    "cat", "chmod", "dirname", "head", "install", "mkdir", "mktemp", "mv", "od", "sed", "sha256sum", "timeout", "tr",
)
WAIT_VAR = "OPENVIKING_SETUP_WAIT_ATTEMPTS"
WAIT_ATTEMPTS = 5  # enough for the delays in initial_state(); the default is 90
TIMEOUT_VAR = "OPENVIKING_SETUP_UNIT_TIMEOUT"

SERVER_IMAGE = "ghcr.io/volcengine/openviking:v0.5.10@sha256:aaa"
NEW_SERVER_IMAGE = "ghcr.io/volcengine/openviking:v0.6.0@sha256:bbb"
OLLAMA_IMAGE = "docker.io/ollama/ollama:0.40.25@sha256:ccc"
NEW_OLLAMA_IMAGE = "docker.io/ollama/ollama:0.41.0@sha256:ddd"
SERVER_CTR, OLLAMA_CTR = "openviking", "openviking-ollama"
SERVER, OLLAMA = "openviking.service", "openviking-ollama.service"
POD = "openviking-pod.service"
UNITS = (POD, SERVER, OLLAMA)
VOLUMES = ["openviking-data", "openviking-ollama"]
ATTRS = "service openviking type root-key"
LOGIN = "kb-tester"  # what the stub of id answers
AUTOSTART = "openviking-autostart.service"
AUTOSTART_ENABLED = "autostart enabled"
OTHER_ROOT_KEY = "ovrk_" + "ab" * 32
API = "/api/v1/admin/accounts"
USER_KEY_PATH = f"{API}/local/users/{LOGIN}/key"
WHOAMI_PATH = "/api/v1/system/status"

EVENTS_FIRST_RUN = [
    AUTOSTART_ENABLED,
    "root key stored",
    "secret written",
    "ollama started",
    "model pulled",
    "server started",
    "account created",
    "user created",
    f"cli extracted from {SERVER_IMAGE}",
    "smoke test ran",
]


def initial_state():
    return {
        "events": [],
        "keyring": {},
        "keyring_error": False,
        "keyring_dismissed": False,
        "secret": None,
        "units": dict.fromkeys(UNITS, "inactive"),
        "load_state": "loaded",
        "autostart": False,
        "masked": False,
        "containers": {},
        "pinned": {SERVER_CTR: SERVER_IMAGE, OLLAMA_CTR: OLLAMA_IMAGE},
        "images": [],
        "volumes": list(VOLUMES),
        "model": False,
        "accounts": {},
        "issued": 0,
        "all_keys": [],
        "extracting": False,
        "port_taken": False,
        "ollama_delay": 2,
        "ready_delay": 2,
        "http_errors": {},
        "interrupt_at": "",
        "fail": [],
        "hang": [],
    }


# The home directory and stub state left by one successful first run, so that
# tests of a rerun do not each repeat it.
FIRST_RUN = {}


class SetupTestCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.home, self.bin, self.stub_dir, self.run_dir = (
            root / name for name in ("home", "bin", "stub", "run")
        )
        self.pack = root / "pack"
        for path in (self.home, self.bin, self.stub_dir, self.run_dir):
            path.mkdir()
        self.quadlets = self.pack / "quadlet"
        self.cli_conf = self.home / ".openviking" / "ovcli.conf"
        self.cli_bin = self.home / ".local" / "bin" / "ov"
        self.argv_log = self.stub_dir / "argv.log"
        self.env_log = self.stub_dir / "env.log"
        self.records = self.home / ".local" / "state" / "openviking"
        self.server_conf = self.pack / "openviking" / "ov.conf"
        self.outputs = ""
        self.write_state(initial_state())
        self.copy_pack()
        for name in STUBBED:
            self.add_command(name, f'"{PYTHON}" -I -S "{STUB}" {name}')
        for name in FILE_TOOLS:
            self.add_command(name, f'"{shutil.which(name)}"')
        self.add_command("python3", f'"{PYTHON}"')
        self.add_command("sleep", f'"{shutil.which("true")}"')

    # --- arranging ---
    def add_command(self, name, target, directory=None):
        path = (directory or self.bin) / name
        log = f"printf '%s\\n' \"{name} $*\" >>\"$STUB_DIR/argv.log\""
        log += '\nexport -p >>"$STUB_DIR/env.log"'
        path.write_text(f'#!{BASH}\n{log}\nexec {target} "$@"\n', encoding=ENCODING)
        path.chmod(0o755)

    def copy_pack(self):
        """The real pack, with test images and without the real ov-smoke.

        The real one would talk to whatever listens on the server's port.
        """
        shutil.copytree(SERVER_DIR, self.pack)
        self.add_command(SMOKE, f'"{PYTHON}" -I -S "{STUB}" {SMOKE}', self.pack)
        self.pin(SERVER_CTR, SERVER_IMAGE)
        self.pin(OLLAMA_CTR, OLLAMA_IMAGE)

    def pin(self, container, image):
        unit = self.quadlets / f"{container}.container"
        unit.write_text(f"[Container]\nImage={image}\n", encoding=ENCODING)
        self.update_state(pinned={**self.state()["pinned"], container: image})

    def state(self):
        return json.loads((self.stub_dir / "state.json").read_text(encoding=ENCODING))

    def write_state(self, state):
        (self.stub_dir / "state.json").write_text(json.dumps(state), encoding=ENCODING)

    def update_state(self, **changes):
        self.write_state({**self.state(), **changes})

    # --- acting ---
    def run_script(self, *args, bash_args=(), extra_env=None):
        env = {
            "HOME": str(self.home),
            "PATH": str(self.bin),
            "STUB_DIR": str(self.stub_dir),
            "XDG_RUNTIME_DIR": str(self.run_dir),
            "TMPDIR": str(self.run_dir),
            "DBUS_SESSION_BUS_ADDRESS": "unix:path=/nonexistent",
            "LC_ALL": "C",
            WAIT_VAR: str(WAIT_ATTEMPTS),
            **(extra_env or {}),
        }
        result = subprocess.run(
            [BASH, *bash_args, str(self.pack / SCRIPT.name), *args],
            env=env,
            cwd=self.home,
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            timeout=120,
            start_new_session=True,
            umask=0o022,  # so that the script's own umask is what protects files
            check=False,
        )
        self.outputs += result.stdout + result.stderr
        return result

    def succeed(self, *args, **kwargs):
        result = self.run_script(*args, **kwargs)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assert_clean()
        return result

    def fail_with(self, message, *args, **kwargs):
        result = self.run_script(*args, **kwargs)
        self.assertNotEqual(result.returncode, 0, result.stdout)
        self.assertIn(message, result.stderr)
        self.assertNotIn("stub: unexpected call", result.stderr)
        self.assert_clean()
        return result

    def set_up_once(self):
        """Leaves the sandbox as one successful first run does."""
        if not FIRST_RUN:
            self.succeed()
            FIRST_RUN["dir"] = tempfile.TemporaryDirectory()
            unittest.addModuleCleanup(FIRST_RUN.clear)
            unittest.addModuleCleanup(FIRST_RUN["dir"].cleanup)
            FIRST_RUN["state"] = self.state()
            shutil.copytree(self.home, FIRST_RUN["dir"].name, dirs_exist_ok=True)
        else:
            shutil.copytree(FIRST_RUN["dir"].name, self.home, dirs_exist_ok=True)
            self.write_state(FIRST_RUN["state"])
        self.update_state(events=[])

    # --- asserting ---
    def assert_clean(self):
        """No key leaked, and nothing temporary was left behind."""
        state = self.state()
        keys = [*state["all_keys"], *state["keyring"].values(), state["secret"]]
        places = self.outputs
        for log in (self.argv_log, self.env_log):
            if log.exists():
                places += log.read_text(encoding=ENCODING)
        for path in self.home.rglob("*"):
            if path.is_file() and path != self.cli_conf:
                places += path.read_text(encoding=ENCODING)
        for key in filter(None, keys):
            self.assertFalse(key in places, "a key leaked into output, arguments or a file")
        self.assertEqual(list(self.run_dir.iterdir()), [])
        self.assertEqual(self.staged_files(), [])
        self.assertFalse(state["masked"], "the server unit was left masked")
        self.assertFalse(state["extracting"], "the extraction container was left behind")

    def staged_files(self):
        """Files left half-written: the final name plus the six characters mktemp adds."""
        final = {path.name for path in self.pack.rglob("*")} | {self.cli_bin.name, self.cli_conf.name}
        return [
            path for path in self.home.rglob("*")
            if re.fullmatch(r"\.\w{6}", path.suffix) and path.stem in final
        ]

    def assert_events(self, *expected):
        self.assertEqual(self.state()["events"], list(expected))

    def assert_config_works(self):
        config = json.loads(self.cli_conf.read_text(encoding=ENCODING))
        key = self.state()["accounts"]["local"][LOGIN]
        self.assertTrue(config.pop("api_key") == key, "ovcli.conf does not hold the current key")
        self.assertEqual(config, {"url": "http://127.0.0.1:1933", "echo_command": False})
        self.assertEqual(stat.S_IMODE(self.cli_conf.stat().st_mode), 0o600)
