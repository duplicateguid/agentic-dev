"""Workshop engine and theme checks (owned by block B1).

The theme checks read the stylesheet as text: token contrast (WCAG 2.1) in both themes, the class and
variable contract the acts rely on, reduced motion, and the offline guarantee.
"""
import re
import unittest

from _shared import INDEX, WORKSHOP, read

ASSETS = WORKSHOP / "assets"
STYLESHEET = ASSETS / "workshop.css"
ENGINE = ASSETS / "workshop.js"
ENGINE_FILES = (STYLESHEET, ENGINE)

TOKEN_RE = re.compile(r"(--[\w-]+):([^;}]+)")
VAR_RE = re.compile(r"var\((--[\w-]+)\)")
HEX_RE = re.compile(r"#(?:[0-9a-fA-F]{3}){1,2}")
DARK_BLOCK = ":root{"
LIGHT_BLOCK = "[data-theme=light]{"

BG = "--bg"
PANEL = "--panel"
PANEL2 = "--panel2"
INK = "--ink"
MUTE = "--mute"
ACCENT = "--accent"
ON_ACCENT = "--on-accent"
TEAL = "--teal"
RED = "--red"
GREEN = "--green"

AA_TEXT = 4.5
AA_NON_TEXT = 3.0
SURFACES = (BG, PANEL, PANEL2)
TRACK_VARIABLES = ("--ws-track-pilot", "--ws-track-fleet")
TEXT_TOKENS = (
    INK, MUTE, ACCENT, TEAL, RED, GREEN, "--violet", "--blue",
    *TRACK_VARIABLES,
)
CONTROL_TOKENS = ("--ctl", ACCENT)
# Tinted backgrounds: (tint token, percent, base surface, text tokens drawn on it).
TINTS = (
    (ACCENT, 16, PANEL2, (INK, MUTE, TEAL, ACCENT)),
    (GREEN, 10, PANEL, (INK, GREEN)),
    (GREEN, 18, PANEL2, (INK,)),
    (RED, 18, PANEL2, (INK,)),
)
CONTRACT_CLASSES = (
    "ws-act", "ws-anchor", "ws-badge", "ws-bar", "ws-bars", "ws-callout", "ws-card", "ws-copied",
    "ws-copy", "ws-current", "ws-dim", "ws-drawer", "ws-feedback", "ws-foot", "ws-goal", "ws-grid",
    "ws-hidden", "ws-hide-optional", "ws-kicker", "ws-layout", "ws-main", "ws-notice", "ws-nw",
    "ws-options", "ws-out", "ws-rail", "ws-stepnav", "ws-tablewrap", "ws-toc", "ws-toc-k",
    "ws-toc-sec", "ws-top", "ws-track-fleet", "ws-track-pilot", "ws-trackgoal", "ws-tracks",
    "ws-trk", "ws-wide",
)
EXTERNAL_REFERENCES = ("url(", "@import", "http://", "https://")
COLOR_MIX = "color-mix("
TINT_RE = re.compile(r"color-mix\(in srgb,var\((--[\w-]+)\) (\d+)%,var\((--[\w-]+)\)\)")
STARFIELD = "body::before"
CLIPPED_CONTROL_RE = re.compile(r"^(?:button|a\b)[^{]*\{[^}]*clip-path", re.MULTILINE)
OVERVIEW = "Overview"
OLD_PANEL_NAME = "On this page"


def line_starting(css, prefix):
    """Return the one stylesheet line that starts with ``prefix``."""
    matches = [line for line in css.splitlines() if line.startswith(prefix)]
    if len(matches) != 1:
        raise AssertionError(f"expected one line starting {prefix!r}, found {len(matches)}")
    return matches[0]


def themes():
    """Return ``{name: tokens}``; the light theme inherits every token it does not override."""
    css = read(STYLESHEET)
    dark = dict(TOKEN_RE.findall(line_starting(css, DARK_BLOCK)))
    light = {**dark, **dict(TOKEN_RE.findall(line_starting(css, LIGHT_BLOCK)))}
    return {"dark": dark, "light": light}


def colour(tokens, name):
    """Resolve a token, following ``var()`` references, to an ``(r, g, b)`` tuple."""
    value = tokens[name].strip()
    reference = VAR_RE.fullmatch(value)
    if reference:
        return colour(tokens, reference.group(1))
    if not HEX_RE.fullmatch(value):
        raise AssertionError(f"{name} is not a hex colour: {value}")
    digits = value[1:]
    if len(digits) == 3:
        digits = "".join(ch * 2 for ch in digits)
    return tuple(int(digits[i:i + 2], 16) for i in (0, 2, 4))


def luminance(rgb):
    """WCAG relative luminance."""
    channels = [c / 255 for c in rgb]
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast(first, second):
    """WCAG contrast ratio of two ``(r, g, b)`` colours."""
    high, low = sorted((luminance(first), luminance(second)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def mix(tint, percent, base):
    """``color-mix(in srgb, tint percent%, base)``."""
    return tuple(round((t * percent + b * (100 - percent)) / 100) for t, b in zip(tint, base))


class WorkshopEngineTests(unittest.TestCase):
    def test_engine_files_exist(self):
        self.assertTrue(INDEX.is_file())
        for path in ENGINE_FILES:
            with self.subTest(file=path.name):
                self.assertTrue(path.is_file())

    def test_navigation_panel_is_named_overview(self):
        self.assertIn(f'aria-label="{OVERVIEW}"', read(INDEX))
        self.assertIn(f'"{OVERVIEW}"', read(ENGINE))
        for path in (INDEX, ENGINE):
            with self.subTest(file=path.name):
                self.assertNotIn(OLD_PANEL_NAME, read(path))


class ContrastTests(unittest.TestCase):
    def assert_contrast(self, theme, foreground, background, minimum, label):
        ratio = contrast(foreground, background)
        self.assertGreaterEqual(ratio, minimum, f"{theme}: {label} is {ratio:.2f}:1")

    def test_contrast_maths(self):
        black, white = (0, 0, 0), (255, 255, 255)
        cases = [(black, white, 21.0), (white, black, 21.0), (white, white, 1.0)]
        for first, second, expected in cases:
            with self.subTest(first=first, second=second):
                self.assertAlmostEqual(contrast(first, second), expected, places=2)
        self.assertEqual(mix(white, 50, black), (128, 128, 128))

    def test_text_on_surfaces_meets_aa(self):
        for theme, tokens in themes().items():
            for text in TEXT_TOKENS:
                for surface in SURFACES:
                    with self.subTest(theme=theme, text=text, surface=surface):
                        self.assert_contrast(theme, colour(tokens, text), colour(tokens, surface),
                                             AA_TEXT, f"{text} on {surface}")

    def test_control_edges_and_focus_ring_are_visible(self):
        for theme, tokens in themes().items():
            for control in CONTROL_TOKENS:
                for surface in SURFACES:
                    with self.subTest(theme=theme, control=control, surface=surface):
                        self.assert_contrast(theme, colour(tokens, control), colour(tokens, surface),
                                             AA_NON_TEXT, f"{control} against {surface}")

    def test_text_on_active_button_meets_aa(self):
        for theme, tokens in themes().items():
            with self.subTest(theme=theme):
                self.assert_contrast(theme, colour(tokens, ON_ACCENT), colour(tokens, ACCENT),
                                     AA_TEXT, f"{ON_ACCENT} on {ACCENT}")

    def test_text_on_tinted_backgrounds_meets_aa(self):
        for theme, tokens in themes().items():
            for tint, percent, base, texts in TINTS:
                background = mix(colour(tokens, tint), percent, colour(tokens, base))
                for text in texts:
                    with self.subTest(theme=theme, text=text, tint=tint, percent=percent):
                        self.assert_contrast(theme, colour(tokens, text), background, AA_TEXT,
                                             f"{text} on {percent}% {tint} over {base}")


class ThemeContractTests(unittest.TestCase):
    def setUp(self):
        self.css = read(STYLESHEET)

    def test_component_classes_are_still_styled(self):
        for name in CONTRACT_CLASSES:
            with self.subTest(name=name):
                self.assertRegex(self.css, rf"\.{name}(?![\w-])")

    def test_every_tint_in_the_stylesheet_is_contrast_checked(self):
        used = {(tint, int(percent), base) for tint, percent, base in TINT_RE.findall(self.css)}
        self.assertEqual(len(TINT_RE.findall(self.css)), self.css.count(COLOR_MIX),
                         "a color-mix() is written in a form the contrast tests cannot read")
        self.assertEqual(used, {(tint, percent, base) for tint, percent, base, _ in TINTS})

    def test_track_variables_are_defined(self):
        for theme, tokens in themes().items():
            for name in TRACK_VARIABLES:
                with self.subTest(theme=theme, name=name):
                    self.assertIn(name, tokens)

    def test_tracks_are_visually_distinct(self):
        for theme, tokens in themes().items():
            with self.subTest(theme=theme):
                self.assertNotEqual(*(colour(tokens, name) for name in TRACK_VARIABLES))

    def test_panels_have_cut_corners_but_controls_are_not_clipped(self):
        self.assertIn("clip-path:polygon(var(--cut) 0", self.css)
        self.assertIsNone(CLIPPED_CONTROL_RE.search(self.css))

    def test_starfield_is_css_only_and_hidden_in_light_theme_and_print(self):
        self.assertIn("@keyframes ws-drift", self.css)
        self.assertIn(f"{LIGHT_BLOCK[:-1]} {STARFIELD}{{display:none}}", self.css)
        self.assertIn(STARFIELD, line_starting(self.css, "@media print{"))

    def test_reduced_motion_removes_starfield_and_transitions(self):
        rule = line_starting(self.css, "@media (prefers-reduced-motion:reduce){")
        for declaration in (
            f"{STARFIELD}{{display:none}}",
            "transition:none!important",
            "animation-iteration-count:1!important",
        ):
            with self.subTest(declaration=declaration):
                self.assertIn(declaration, rule)

    def test_nothing_is_loaded_from_outside_the_workshop(self):
        for path in (STYLESHEET, INDEX):
            for reference in EXTERNAL_REFERENCES:
                with self.subTest(file=path.name, reference=reference):
                    self.assertNotIn(reference, read(path))


if __name__ == "__main__":
    unittest.main()
