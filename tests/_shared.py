"""Paths and helpers shared by the workshop test modules (owned by block B0)."""
import json
from pathlib import Path
import re
import shutil

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
WORKSHOP = DOCS / "static" / "workshop"
ACTS = WORKSHOP / "acts"
INDEX = WORKSHOP / "index.html"
STAR_MAP_SOURCE = WORKSHOP / "assets" / "star-map.js"
PAGE = DOCS / "content" / "docs" / "workshop.md"
LAYOUT = DOCS / "layouts" / "docs" / "workshop.html"
CUSTOM_CSS = DOCS / "assets" / "css" / "custom.css"
CONTRIBUTING = DOCS / "content" / "docs" / "contributing"
PRACTICE = ROOT / "practice"
ANSWERS = ROOT / "answers"
SCRIPTS = ROOT / ".github" / "scripts"

ENCODING = "utf-8"
TRACK_PILOT = "pilot"
TRACK_FLEET = "fleet"
ACT_FILES = (
    "00-opening.js",
    "01-why-agents.js",
    "02-primitives.js",
    "03-tool-integrations.js",
    "04-coordinated-sessions.js",
    "05-shared-standards.js",
    "06-economics-and-selection.js",
    "07-coordinated-fleets.js",
    "08-capstone-and-adoption.js",
)
ACT_RE = re.compile(
    r'Workshop\.registerAct\(\{\s*'
    r'id:\s*"act-(\d{2})",\s*'
    r'order:\s*(\d+),\s*'
    r'track:\s*"([a-z]+)"',
    re.MULTILINE,
)
TRACK_GOAL_RE = re.compile(r"^\s*trackGoal\s*:", re.MULTILINE)
JS_SUFFIX = ";\n"
NODE_MISSING = "node is not on PATH: run the suite as `mise exec -- task test`"

# Fleet Commander acts (05, 07, 08) and the strings their test modules share.
OWNED_ACTS = (5, 7, 8)
STANDARDS, FLEETS, CAPSTONE = OWNED_ACTS
SONNET_MEDIUM = "Sonnet / medium"
OPUS_MEDIUM = "Opus / medium"
SWITCH_BLOCK_BRANCH = "git switch -c block/"
DOCS_URL = "https://code.claude.com/docs/en/"
# The optional knowledge-base pack: the plan section its rule adds, and the limit stated beside its numbers.
FINDINGS_HEADING = "## Prior findings"
UNMEASURED = "time saved was not measured"
ONE_MACHINE = "one machine over three days"
OPTIONAL_PACK = "optional knowledge-base pack"
# The wrong claim the migrated act made: that subagents (in general) skip the parent's guidance.
SUBAGENTS_SKIP_RE = re.compile(
    r"sub-?agents?\s+(?:do not|don't|may not|never)\s+(?:inherit|load|see)\s+"
    r"(?:user-level|the parent's|your)?\s*(?:guidance|instructions|CLAUDE\.md)",
    re.IGNORECASE,
)


def read(path):
    """Return a file's text."""
    return Path(path).read_text(encoding=ENCODING)


def act_path(order):
    """Return the path of the act file registered at ``order`` (0-8)."""
    return ACTS / ACT_FILES[order]


def act_text(order):
    """Return the source of an act, by its number (0-8)."""
    return read(act_path(order))


def act_registration(path):
    """Return ``(id_number, order, track)`` from an act file, or ``None`` if it does not register."""
    match = ACT_RE.search(read(path))
    if match is None:
        return None
    return match.group(1), int(match.group(2)), match.group(3)


def has_track_goal(path):
    """Return whether an act file sets ``trackGoal``."""
    return TRACK_GOAL_RE.search(read(path)) is not None


def load_js_data(path, prefix):
    """Parse a ``<prefix><json>;`` data file such as ``data/rules.js``."""
    text = read(path)
    if not text.startswith(prefix) or not text.endswith(JS_SUFFIX):
        raise AssertionError(f"{path}: expected '{prefix}<json>;'")
    return json.loads(text[len(prefix):-len(JS_SUFFIX)])


def require_node():
    """Return the ``node`` executable; fail (never skip) when it is missing."""
    node = shutil.which("node")
    if node is None:
        raise AssertionError(NODE_MISSING)
    return node
