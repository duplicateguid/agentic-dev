"""Structure contract for the workshop (block B0): wiring, act registration, files and wording."""
import re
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
    TRACK_FLEET,
    TRACK_PILOT,
    WORKSHOP,
    act_registration,
    has_track_goal,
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


if __name__ == "__main__":
    unittest.main()
