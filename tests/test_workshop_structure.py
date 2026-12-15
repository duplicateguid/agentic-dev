"""Structure contract for the workshop (block B0): wiring, act registration, files and wording."""
import json
import os
import re
import shutil
import subprocess
import tempfile
import tomllib
import unittest

from _shared import (
    ACT_FILES,
    ACTS,
    ANSWERS,
    CONTRIBUTING,
    CUSTOM_CSS,
    DOCS,
    INDEX,
    LAYOUT,
    PAGE,
    ROOT,
    TRACK_FLEET,
    TRACK_PILOT,
    WORKSHOP,
    act_registration,
    has_track_goal,
    load_js_data,
    read,
)

SCRIPT_RE = re.compile(r'<script[^>]*\ssrc="([^"]+)"')
SECTION_RE = re.compile(r'<section class="ws-act" id="act-(\d{2})" data-order="(\d+)"></section>')
ACT_COUNT = 9
PILOT_ACTS = 5
FLEET_ACTS = 4
TRACK_GOAL_ACTS = {4, 8}
STYLESHEET = "assets/workshop.css"
HUGO_CONFIG = DOCS / "hugo.toml"
FONT_KEYS = ("sans_serif_font", "secondary_font")
EMBED_RULE_RE = re.compile(r"^\.workshop-embed \{([^}]*)\}", re.MULTILINE)
EXPECTED_FILES = {
    "index.html",
    STYLESHEET,
    "assets/workshop.js",
    "assets/selector.js",
    "assets/motion.css",
    "assets/motion.js",
    "data/rules.js",
    "data/schema.js",
    *(f"acts/{name}" for name in ACT_FILES),
}
CSS_TRACK_CONTRACT = (
    "--ws-track-pilot",
    "--ws-track-fleet",
    ".ws-track-pilot",
    ".ws-track-fleet",
)
RETIRED_TRACK_RE = re.compile(
    r'track:\s*"(?:junior|intermediate|advanced|senior)"'
    r"|ws-callout\s+(?:junior|intermediate|advanced|senior)\b"
    r"|var\(--(?:junior|intermediate|advanced)\)"
)
# Plan section 4. Claude, Anthropic, Haiku, Sonnet, Opus and GitHub are allowed.
BANNED_TERMS = (
    "zentra", "brightfold", "lumen", "lumen-kit", "copilot", "ghca", "mai", "mai-code",
    "vesper", "chatterly", "buildhound", "tracklane", "paymesh",
)
BANNED_RE = re.compile(
    r"\b(?:" + "|".join(re.escape(t) for t in sorted(BANNED_TERMS, key=len, reverse=True)) + r")\b",
    re.IGNORECASE,
)
PLAYBOOK = ROOT / "playbook"
RETIRED_NAME_RE = re.compile(r"fleet-worker|delegate-block|fleet-hygiene|name:\s*planner(?![\w-])")
FLEET_ACT_FILES = ACT_FILES[PILOT_ACTS:]
CODE_RE = re.compile(r"<code>([^<]*)</code>")
# A bare hyphenated name, optionally typed as a slash command, or a playbook path.
PLAYBOOK_NAME_RE = re.compile(
    r"(?:/?([a-z][a-z0-9]*(?:-[a-z0-9]+)+)|(?:playbook/)?(?:agents|skills)/([a-z][a-z0-9-]*)(?:\.md)?)"
)
# Playbook agents, and the retired one, whose names carry no hyphen.
ROLE_WORDS = frozenset({"coordinator", "reviewer", "planner"})
# Skills the learner writes in an exercise.
LEARNER_SKILLS = frozenset({"ready-for-review"})
PRE_RE = re.compile(r"""<pre\b(?:"[^"]*"|'[^']*'|[^>"'])*>""")
PRE_KIND_RE = re.compile(r'\sdata-ws-kind="(shell|prompt|file|output)"')
PRE_FILE_RE = re.compile(r'\sdata-ws-file="[^"]+"')
CALLOUT_RE = re.compile(r'class="([^"]*\bws-callout\b[^"]*)"')
# A literal kind, or the `ws-kind-' + kind` of a callout built in script.
CALLOUT_KIND_RE = re.compile(r"\bws-kind-(?:(?:idea|warn|next)\b|' \+ )")
SCRIPTED_CALLOUT_RE = re.compile(r'\bcallout\("([^"]*)"')
CALLOUT_KIND_NAMES = frozenset({"idea", "warn", "next"})
FILE_LABEL_RE = re.compile(r"\bFile:")
RULES_FILE = WORKSHOP / "data" / "rules.js"
RULES_PREFIX = "window.WORKSHOP_RULES = "
LADDER_FIELDS = ("name", "model_family", "effort", "escalates_to")
RUNG = "rung"
RUNG_LADDER = ("ladder", "--json", "--target", "claude")
RUNG_MISSING = "rung is not on PATH (CI has no rung): the ladder is not compared"


def playbook_names():
    """Names of the agents and skills under ``playbook/``."""
    agents = {path.stem for path in (PLAYBOOK / "agents").glob("*.md")}
    skills = {path.name for path in (PLAYBOOK / "skills").iterdir() if path.is_dir()}
    return agents | skills


def referenced_name(code):
    """Return the playbook agent or skill name a <code> span refers to, or ``None``."""
    if code in ROLE_WORDS:
        return code
    match = PLAYBOOK_NAME_RE.fullmatch(code)
    if match is None:
        return None
    name = match.group(1) or match.group(2)
    return None if name in LEARNER_SKILLS else name


def pre_defect(tag):
    """Return what is wrong with a <pre> start tag, or ``None``."""
    kind = PRE_KIND_RE.search(tag)
    if kind is None:
        return "no data-ws-kind"
    if kind.group(1) == "file" and PRE_FILE_RE.search(tag) is None:
        return "a file block without data-ws-file"
    return None


def scanned_paths():
    """Every file the banned-terms scan covers."""
    yield from (path for path in WORKSHOP.rglob("*") if path.is_file())
    yield PAGE
    yield LAYOUT
    yield from sorted(CONTRIBUTING.glob("workshop*.md"))
    yield from sorted(ANSWERS.glob("*.md"))


class HugoPageTests(unittest.TestCase):
    def test_page_uses_workshop_layout_with_default_path(self):
        page = read(PAGE)
        self.assertIn('layout = "workshop"', page)
        self.assertNotIn("workshopPath", page)
        self.assertIn('default "workshop/index.html" .Params.workshopPath', read(LAYOUT))

    def test_embed_styles_are_present(self):
        css = read(CUSTOM_CSS)
        for selector in (".workshop-embed", ".workshop-embed-actions"):
            with self.subTest(selector=selector):
                self.assertIn(selector, css)

    def test_embed_does_not_force_a_light_frame(self):
        rule = EMBED_RULE_RE.search(read(CUSTOM_CSS)).group(1)
        self.assertIn("background: transparent;", rule)
        self.assertNotIn("color-scheme", rule)


class FontStackTests(unittest.TestCase):
    """The docs theme's default sans stacks name no generic family, so the site overrides them."""

    def setUp(self):
        self.params = tomllib.loads(read(HUGO_CONFIG))["params"]

    def test_sans_stacks_keep_the_theme_families_and_end_generic(self):
        for key in FONT_KEYS:
            with self.subTest(key=key):
                self.assertTrue(self.params[key].startswith("-apple-system, "), self.params[key])
                self.assertTrue(self.params[key].endswith(", sans-serif"), self.params[key])

    def test_no_web_fonts_are_requested(self):
        self.assertNotIn("google_fonts", self.params)


class IndexWiringTests(unittest.TestCase):
    def setUp(self):
        self.index = read(INDEX)
        self.sources = SCRIPT_RE.findall(self.index)

    def test_scripts_are_local_unique_and_exist(self):
        self.assertEqual(len(self.sources), len(set(self.sources)), "duplicate script source")
        for source in self.sources:
            with self.subTest(source=source):
                self.assertFalse(source.startswith(("http:", "https:", "//")))
                self.assertTrue((WORKSHOP / source).is_file(), source)

    def test_every_act_is_loaded_in_order(self):
        act_sources = [source for source in self.sources if source.startswith("acts/")]
        self.assertEqual(act_sources, [f"acts/{name}" for name in ACT_FILES])

    def test_engine_loads_before_acts(self):
        engine = self.sources.index("assets/workshop.js")
        first_act = self.sources.index(f"acts/{ACT_FILES[0]}")
        self.assertLess(engine, first_act)

    def test_stylesheet_is_linked(self):
        self.assertIn(f'href="{STYLESHEET}"', self.index)

    def test_index_has_one_mount_per_act(self):
        sections = [(number, int(order)) for number, order in SECTION_RE.findall(self.index)]
        self.assertEqual(sections, [(f"{n:02d}", n) for n in range(ACT_COUNT)])


class ActRegistrationTests(unittest.TestCase):
    def setUp(self):
        self.registrations = [act_registration(ACTS / name) for name in ACT_FILES]

    def test_every_act_registers(self):
        for name, registration in zip(ACT_FILES, self.registrations):
            with self.subTest(act=name):
                self.assertIsNotNone(registration)

    def test_acts_are_complete_and_ordered(self):
        self.assertEqual(len(self.registrations), ACT_COUNT)
        self.assertEqual([r[0] for r in self.registrations], [f"{n:02d}" for n in range(ACT_COUNT)])
        self.assertEqual([r[1] for r in self.registrations], list(range(ACT_COUNT)))

    def test_two_tracks_split_five_pilot_four_fleet(self):
        self.assertEqual(
            [r[2] for r in self.registrations],
            [TRACK_PILOT] * PILOT_ACTS + [TRACK_FLEET] * FLEET_ACTS,
        )

    def test_track_goal_only_on_the_last_act_of_each_track(self):
        for order, name in enumerate(ACT_FILES):
            with self.subTest(act=name):
                self.assertEqual(has_track_goal(ACTS / name), order in TRACK_GOAL_ACTS)

    def test_no_retired_track_ids_in_code(self):
        for path in sorted(WORKSHOP.rglob("*.js")):
            with self.subTest(path=path.relative_to(WORKSHOP)):
                match = RETIRED_TRACK_RE.search(read(path))
                self.assertIsNone(match, match.group(0) if match else "")

    def test_css_keeps_the_track_contract(self):
        css = read(WORKSHOP / STYLESHEET)
        for token in CSS_TRACK_CONTRACT:
            with self.subTest(token=token):
                self.assertIn(token, css)


class FileListTests(unittest.TestCase):
    def test_workshop_contains_exactly_the_static_course_assets(self):
        actual = {
            path.relative_to(WORKSHOP).as_posix()
            for path in WORKSHOP.rglob("*")
            if path.is_file()
        }
        self.assertEqual(actual, EXPECTED_FILES)


class BannedTermsTests(unittest.TestCase):
    def test_pattern_matches_banned_terms_only(self):
        cases = [
            ("Lumen kit", True),
            ("see lumen-kit/", True),
            ("the MAI-code client", True),
            ("ask mai.", True),
            ("GitHub Copilot", True),
            ("ZENTRA", True),
            ("Brightfold", True),
            ("main domain email", False),
            ("Claude, Anthropic, Haiku, Sonnet, Opus and GitHub", False),
            ("zentral zentraline", False),
        ]
        for text, banned in cases:
            with self.subTest(text=text):
                self.assertEqual(BANNED_RE.search(text) is not None, banned)

    def test_scan_covers_page_layout_and_contributor_pages(self):
        paths = set(scanned_paths())
        self.assertIn(PAGE, paths)
        self.assertIn(LAYOUT, paths)
        self.assertIn(CONTRIBUTING / "workshop.md", paths)

    def test_migrated_files_carry_no_banned_terms(self):
        for path in scanned_paths():
            with self.subTest(path=str(path)):
                match = BANNED_RE.search(read(path))
                self.assertIsNone(match, f"banned term: {match.group(0) if match else ''}")


class RetiredNameTests(unittest.TestCase):
    def test_pattern_matches_retired_names_only(self):
        cases = [
            ("a fleet-worker agent", True),
            ("/delegate-block 3", True),
            ("skills/fleet-hygiene", True),
            ("name: planner", True),
            ("name:planner\n", True),
            ("name: planner-notes", False),
            ("a planning session", False),
            ("block-worker and dispatch-block", False),
        ]
        for text, retired in cases:
            with self.subTest(text=text):
                self.assertEqual(RETIRED_NAME_RE.search(text) is not None, retired)

    def test_workshop_files_carry_no_retired_names(self):
        for path in sorted(p for p in WORKSHOP.rglob("*") if p.is_file()):
            with self.subTest(path=path.relative_to(WORKSHOP)):
                match = RETIRED_NAME_RE.search(read(path))
                self.assertIsNone(match, match.group(0) if match else "")


class PlaybookNameTests(unittest.TestCase):
    def test_names_are_read_from_code_spans(self):
        cases = [
            ("block-worker", "block-worker"),
            ("/dispatch-block", "dispatch-block"),
            ("reviewer", "reviewer"),
            ("planner", "planner"),
            ("skills/fleet-checks", "fleet-checks"),
            ("playbook/agents/coordinator.md", "coordinator"),
            ("/ready-for-review", None),
            ("--dry-run", None),
            ("rung audit", None),
            ("sonnet", None),
            ("playbook/agents/", None),
        ]
        for code, name in cases:
            with self.subTest(code=code):
                self.assertEqual(referenced_name(code), name)

    def test_fleet_acts_name_only_playbook_agents_and_skills(self):
        known = playbook_names()
        found = set()
        for act in FLEET_ACT_FILES:
            for code in CODE_RE.findall(read(ACTS / act)):
                name = referenced_name(code)
                if name is None:
                    continue
                found.add(name)
                with self.subTest(act=act, code=code):
                    self.assertIn(name, known)
        self.assertIn("block-worker", found, "the scan found no playbook names")


class MarkupKindTests(unittest.TestCase):
    def test_pre_defects(self):
        cases = [
            ('<pre data-ws-kind="shell">', None),
            ('<pre data-ws-copy="a > b" data-ws-kind="prompt">', None),
            ('<pre data-ws-kind="file" data-ws-file="CLAUDE.md">', None),
            ('<pre data-ws-kind="file">', "a file block without data-ws-file"),
            ('<pre data-ws-kind="note">', "no data-ws-kind"),
            ("<pre data-ws-copy>", "no data-ws-kind"),
        ]
        for tag, defect in cases:
            with self.subTest(tag=tag):
                self.assertEqual(PRE_RE.findall(tag), [tag])
                self.assertEqual(pre_defect(tag), defect)

    def test_every_code_block_has_a_kind(self):
        for act in ACT_FILES:
            for tag in PRE_RE.findall(read(ACTS / act)):
                with self.subTest(act=act, tag=tag):
                    self.assertIsNone(pre_defect(tag))

    def test_every_callout_has_a_kind(self):
        for act in ACT_FILES:
            for classes in CALLOUT_RE.findall(read(ACTS / act)):
                with self.subTest(act=act, classes=classes):
                    self.assertRegex(classes, CALLOUT_KIND_RE)

    def test_scripted_callouts_pass_a_known_kind(self):
        for act in ACT_FILES:
            for kind in SCRIPTED_CALLOUT_RE.findall(read(ACTS / act)):
                with self.subTest(act=act, kind=kind):
                    self.assertIn(kind, CALLOUT_KIND_NAMES)

    def test_no_file_label_lines_remain(self):
        for act in ACT_FILES:
            with self.subTest(act=act):
                self.assertNotRegex(read(ACTS / act), FILE_LABEL_RE)


class LadderParityTests(unittest.TestCase):
    """data/rules.js carries the ladder rung resolves for the claude target."""

    def setUp(self):
        self.rung = shutil.which(RUNG)
        if self.rung is None:
            self.skipTest(RUNG_MISSING)

    def rung_ladder(self):
        # An empty config home, so a user's own rung rules cannot change the answer.
        with tempfile.TemporaryDirectory() as config_home:
            result = subprocess.run(
                [self.rung, *RUNG_LADDER],
                env={**os.environ, "XDG_CONFIG_HOME": config_home},
                capture_output=True,
                text=True,
                check=True,
            )
        return json.loads(result.stdout)

    def test_ladder_equals_rungs(self):
        rules = load_js_data(RULES_FILE, RULES_PREFIX)
        ours = [
            {"profile": profile, **{f: rules["ladder"][profile][f] for f in LADDER_FIELDS}}
            for profile in rules["ladder_order"]
        ]
        theirs = [
            {key: row[key] for key in ("profile", *LADDER_FIELDS)} for row in self.rung_ladder()
        ]
        self.assertEqual(ours, theirs)


if __name__ == "__main__":
    unittest.main()
