#!/usr/bin/env python3
"""Invariants of the OpenViking quadlet units, autostart unit and server config.

Nothing here starts a container or touches the user's systemd manager: the units
are parsed as text and passed through Podman's quadlet generator, which in dry-run
mode only prints the services it would write. It gets an empty HOME and PATH.

Run with: python3 -m unittest discover -s tests -v
"""

import json
import re
import subprocess
import tempfile
import unittest
from collections import defaultdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
SERVER_DIR = REPO_ROOT / "playbook" / "optional" / "knowledge-base" / "server"
QUADLET_DIR = SERVER_DIR / "quadlet"
USER_UNIT_DIR = SERVER_DIR / "systemd-user"
SERVER_CONFIG = SERVER_DIR / "openviking" / "ov.conf"

ENCODING = "utf-8"

POD_UNIT = "openviking.pod"
SERVER_UNIT = "openviking.container"
OLLAMA_UNIT = "openviking-ollama.container"
DATA_VOLUME_UNIT = "openviking-data.volume"
OLLAMA_VOLUME_UNIT = "openviking-ollama.volume"
CONTAINER_UNITS = (SERVER_UNIT, OLLAMA_UNIT)
ALL_UNITS = {POD_UNIT, *CONTAINER_UNITS, DATA_VOLUME_UNIT, OLLAMA_VOLUME_UNIT}

SERVER_NAME = "openviking"
OLLAMA_NAME = "openviking-ollama"
DATA_VOLUME_NAME = "openviking-data"
OLLAMA_VOLUME_NAME = OLLAMA_NAME

POD_SERVICE = "openviking-pod.service"
SERVER_SERVICE = "openviking.service"
OLLAMA_SERVICE = "openviking-ollama.service"
AUTOSTART_SERVICE = "openviking-autostart.service"

SECRET_NAME = "openviking-root-key"
VOLUME_KIND = "volume"
SECRET_ENV = "OPENVIKING_ROOT_API_KEY"
CAPPED_SLICE = "user.slice"
READY_URL = "http://127.0.0.1:1933/ready"
OLLAMA_ADDRESS = "127.0.0.1:11434"

UNIT = "Unit"
CONTAINER = "Container"
SERVICE = "Service"
INSTALL = "Install"
POD = "Pod"

CONTAINER_NAME = "ContainerName"
VOLUME_NAME = "VolumeName"
VOLUME = "Volume"
PUBLISH_PORT = "PublishPort"
ENVIRONMENT = "Environment"
HEALTH_CMD = "HealthCmd"
BINDS_TO = "BindsTo"
RESTART = "Restart"
ON_FAILURE = "on-failure"
DIRECT = "direct"
EXEC_CONDITION = "ExecCondition"
WANTED_BY = "WantedBy"
START_LIMIT_INTERVAL = "StartLimitIntervalSec"
START_LIMIT_BURST = "StartLimitBurst"
RESTART_SEC = "RestartSec"
RESTART_MODE = "RestartMode"
AFTER = "After"
WANTS = "Wants"
REQUIRES = "Requires"
EXEC_START = "ExecStart"

# Name and tag are fixed here; the digest only has to be present and well formed.
EXPECTED_IMAGE_TAGS = {
    SERVER_UNIT: "ghcr.io/volcengine/openviking:v0.5.10",
    OLLAMA_UNIT: "docker.io/ollama/ollama:0.40.25",
}
DIGEST_PATTERN = "@sha256:[0-9a-f]{64}"

GENERATOR = Path("/usr/lib/systemd/system-generators/podman-system-generator")
# The first release whose pod units know ExitPolicy=. CI images can carry Podman 4,
# whose generator knows no pod units at all.
MIN_PODMAN = (5, 6)
GENERATED_UNIT_HEADER = re.compile(r"^---(\S+)---$", re.MULTILINE)


def parse_unit(text):
    """Parse unit text into {section: {key: [values]}}, keeping repeated keys."""
    sections = defaultdict(lambda: defaultdict(list))
    current = None
    for line in map(str.strip, text.splitlines()):
        if not line or line[0] in "#;":
            continue
        if line.startswith("["):
            current = sections[line.strip("[]")]
            continue
        key, _, value = line.partition("=")
        current[key].append(value)
    return sections


def load_unit(path):
    return parse_unit(path.read_text(encoding=ENCODING))


def words(unit, section, key):
    """All whitespace-separated words across every occurrence of a key."""
    return " ".join(unit[section][key]).split()


def run_generator(*args, unit_dir=""):
    """Run the quadlet generator with nothing of the user's environment; return its output."""
    with tempfile.TemporaryDirectory() as home:
        env = {"HOME": home, "XDG_RUNTIME_DIR": home, "PATH": home, "QUADLET_UNIT_DIRS": str(unit_dir)}
        result = subprocess.run(
            [str(GENERATOR), *args], env=env, capture_output=True, text=True, check=True
        )
    return result.stdout


def generator_is_supported():
    if not GENERATOR.exists():
        return False
    version = re.match(r"(\d+)\.(\d+)", run_generator("-version"))
    return bool(version) and tuple(map(int, version.groups())) >= MIN_PODMAN


def generate_services(unit_dir):
    """Run the quadlet generator in dry-run mode; return {service name: parsed unit}."""
    output = run_generator("-user", "-dryrun", unit_dir=unit_dir)
    parts = GENERATED_UNIT_HEADER.split(output)[1:]
    return {name: parse_unit(body) for name, body in zip(parts[::2], parts[1::2])}


class QuadletSourceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.units = {path.name: load_unit(path) for path in QUADLET_DIR.glob("openviking*")}

    def test_expected_units_exist(self):
        self.assertEqual(set(self.units), ALL_UNITS)

    def test_images_are_pinned_by_tag_and_digest(self):
        for name, tag in EXPECTED_IMAGE_TAGS.items():
            with self.subTest(unit=name):
                images = self.units[name][CONTAINER]["Image"]
                self.assertEqual(len(images), 1)
                self.assertRegex(images[0], rf"\A{re.escape(tag)}{DIGEST_PATTERN}\Z")

    def test_fixed_names(self):
        cases = (
            (SERVER_UNIT, CONTAINER, CONTAINER_NAME, SERVER_NAME),
            (OLLAMA_UNIT, CONTAINER, CONTAINER_NAME, OLLAMA_NAME),
            (DATA_VOLUME_UNIT, VOLUME, VOLUME_NAME, DATA_VOLUME_NAME),
            (OLLAMA_VOLUME_UNIT, VOLUME, VOLUME_NAME, OLLAMA_VOLUME_NAME),
        )
        for name, section, key, expected in cases:
            with self.subTest(unit=name):
                self.assertEqual(self.units[name][section][key], [expected])

    def test_pod_name_is_left_to_quadlet(self):
        self.assertNotIn("PodName", self.units[POD_UNIT][POD])

    def test_only_the_server_port_is_published_and_only_on_loopback(self):
        self.assertEqual(self.units[POD_UNIT][POD][PUBLISH_PORT], ["127.0.0.1:1933:1933"])
        for name in CONTAINER_UNITS:
            with self.subTest(unit=name):
                self.assertNotIn(PUBLISH_PORT, self.units[name][CONTAINER])

    def test_no_gpu_or_other_device_access(self):
        for name in CONTAINER_UNITS:
            with self.subTest(unit=name):
                container = self.units[name][CONTAINER]
                for key in ("AddDevice", "PodmanArgs", "GlobalArgs"):
                    self.assertNotIn(key, container)

    def test_units_join_the_capped_slice(self):
        for name in (POD_UNIT, *CONTAINER_UNITS):
            with self.subTest(unit=name):
                self.assertEqual(self.units[name][SERVICE]["Slice"], [CAPPED_SLICE])

    def test_server_environment_and_secret(self):
        server = self.units[SERVER_UNIT][CONTAINER]
        self.assertEqual(server[ENVIRONMENT], ["OPENVIKING_WITH_BOT=0"])
        self.assertEqual(server["Secret"], [f"{SECRET_NAME},type=env,target={SECRET_ENV}"])

    def test_server_config_is_mounted_read_only(self):
        self.assertIn(
            "%h/.openviking/ov.conf:/app/.openviking/ov.conf:ro",
            self.units[SERVER_UNIT][CONTAINER][VOLUME],
        )

    def test_server_healthcheck_uses_ready(self):
        self.assertEqual(
            self.units[SERVER_UNIT][CONTAINER][HEALTH_CMD], [f"curl -fsS {READY_URL}"]
        )

    def test_ollama_listens_on_pod_loopback_and_reports_readiness(self):
        ollama = self.units[OLLAMA_UNIT][CONTAINER]
        self.assertEqual(ollama[ENVIRONMENT], [f"OLLAMA_HOST={OLLAMA_ADDRESS}"])
        self.assertEqual(ollama["Notify"], ["healthy"])
        self.assertTrue(ollama[HEALTH_CMD])

    def test_retries_are_bounded(self):
        for name in (POD_UNIT, *CONTAINER_UNITS):
            with self.subTest(unit=name):
                unit = self.units[name]
                window = int(unit[UNIT][START_LIMIT_INTERVAL][0])
                attempts = int(unit[UNIT][START_LIMIT_BURST][0])
                delay = int(unit[SERVICE][RESTART_SEC][0])
                # Otherwise the limit is never reached and retries go on forever.
                self.assertGreater(window, attempts * delay)

    def test_containers_restart_on_failure(self):
        # Quadlet sets this itself for pods; see the generated services.
        for name in CONTAINER_UNITS:
            with self.subTest(unit=name):
                self.assertEqual(self.units[name][SERVICE][RESTART], [ON_FAILURE])

    def test_ollama_retries_without_failing_dependent_jobs(self):
        self.assertEqual(self.units[OLLAMA_UNIT][SERVICE][RESTART_MODE], [DIRECT])
        self.assertNotIn(RESTART_MODE, self.units[POD_UNIT][SERVICE])

    def test_no_quadlet_starts_at_login_by_itself(self):
        for name, unit in self.units.items():
            with self.subTest(unit=name):
                self.assertNotIn(INSTALL, unit)


class AutostartUnitTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.unit = load_unit(USER_UNIT_DIR / AUTOSTART_SERVICE)

    def test_requires_completed_setup(self):
        self.assertEqual(
            self.unit[UNIT]["ConditionPathExists"], ["%h/.openviking/ovcli.conf"]
        )
        checks = (
            ("secret", SECRET_NAME),
            (VOLUME_KIND, OLLAMA_VOLUME_NAME),
            (VOLUME_KIND, DATA_VOLUME_NAME),
        )
        self.assertEqual(
            self.unit[SERVICE][EXEC_CONDITION],
            [f"/usr/bin/podman {kind} exists {name}" for kind, name in checks],
        )

    def test_starts_the_server_without_blocking_startup(self):
        self.assertEqual(
            self.unit[SERVICE][EXEC_START],
            [f"/usr/bin/systemctl --user start --no-block {SERVER_SERVICE}"],
        )

    def test_does_not_pull_in_the_stack_unconditionally(self):
        # Dependencies are started even when a unit's own condition fails.
        for key in (WANTS, REQUIRES, BINDS_TO):
            with self.subTest(key=key):
                self.assertNotIn(key, self.unit[UNIT])

    def test_can_be_enabled_for_automatic_start(self):
        self.assertEqual(self.unit[INSTALL][WANTED_BY], ["default.target"])


class ServerConfigTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.config = json.loads(SERVER_CONFIG.read_text(encoding=ENCODING))

    def test_no_language_model(self):
        self.assertNotIn("vlm", self.config)
        self.assertFalse(self.config["retrieval"]["enable_intent"])
        self.assertFalse(self.config["memory"]["extraction_enabled"])

    def test_root_key_is_a_reference(self):
        server = self.config["server"]
        self.assertEqual(server["auth_mode"], "api_key")
        self.assertEqual(server["root_api_key"], f"${{{SECRET_ENV}}}")

    def test_embedding_uses_the_pods_ollama(self):
        dense = self.config["embedding"]["dense"]
        self.assertEqual(dense["provider"], "ollama")
        self.assertEqual(dense["api_base"], f"http://{OLLAMA_ADDRESS}/v1")
        self.assertEqual((dense["model"], dense["dimension"]), ("nomic-embed-text", 768))

    def test_user_keys_are_hashed_at_rest(self):
        self.assertTrue(self.config["encryption"]["api_key_hashing"]["enabled"])


@unittest.skipUnless(generator_is_supported(), "needs the quadlet generator of Podman 5.6 or later")
class GeneratedServicesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.services = generate_services(QUADLET_DIR)

    def test_every_unit_generates_a_service(self):
        self.assertEqual(
            set(self.services),
            {
                POD_SERVICE,
                SERVER_SERVICE,
                OLLAMA_SERVICE,
                "openviking-data-volume.service",
                "openviking-ollama-volume.service",
            },
        )

    def test_server_requires_and_follows_ollama(self):
        for key in (REQUIRES, AFTER):
            with self.subTest(key=key):
                self.assertIn(OLLAMA_SERVICE, words(self.services[SERVER_SERVICE], UNIT, key))

    def test_neither_pod_nor_ollama_pulls_in_the_server(self):
        for name in (POD_SERVICE, OLLAMA_SERVICE):
            for key in (WANTS, REQUIRES, BINDS_TO, "Upholds"):
                with self.subTest(service=name, key=key):
                    self.assertNotIn(SERVER_SERVICE, words(self.services[name], UNIT, key))

    def test_retry_settings_survive_generation(self):
        self.assertEqual(self.services[OLLAMA_SERVICE][SERVICE][RESTART_MODE], [DIRECT])
        pod = self.services[POD_SERVICE]
        self.assertEqual(pod[SERVICE][RESTART], [ON_FAILURE])
        self.assertEqual(pod[SERVICE][RESTART_SEC], ["10"])
        self.assertEqual(pod[UNIT][START_LIMIT_BURST], ["5"])

    def test_containers_run_in_their_services_cgroup(self):
        # Slice= only covers the containers because of the split cgroups mode.
        for name in (SERVER_SERVICE, OLLAMA_SERVICE):
            with self.subTest(service=name):
                self.assertIn("--cgroups=split", words(self.services[name], SERVICE, EXEC_START))


if __name__ == "__main__":
    unittest.main()
