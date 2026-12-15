"""Workshop engine and theme checks (owned by block B1).

The theme checks read the stylesheet as text: token contrast (WCAG 2.1) in both themes, the class and
variable contract the acts rely on, reduced motion, and the offline guarantee.
"""
import itertools
import math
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
VIOLET = "--violet"
BLUE = "--blue"
CURRENT = "--current"

AA_TEXT = 4.5
AA_NON_TEXT = 3.0
CHIP = "--chip"
ROW_SURFACES = ("--row", "--row-hover")
SURFACES = (BG, PANEL, PANEL2, "--panel-lift", CHIP, *ROW_SURFACES, "--head", "--grad-from", "--grad-to")
FAMILIES = ("haiku", "sonnet", "opus", "fable")
FAMILY_TOKENS = tuple(f"--fam-{name}" for name in FAMILIES)
CALLOUT_KINDS = ("idea", "warn", "next")
CODE_KINDS = ("shell", "prompt", "file", "output")
# Machado et al. (2009) full-severity dichromacy matrices, applied to linear RGB.
VISION = {
    "normal": ((1, 0, 0), (0, 1, 0), (0, 0, 1)),
    "protan": ((0.152286, 1.052583, -0.204868), (0.114503, 0.786281, 0.099216), (-0.003882, -0.048116, 1.051998)),
    "deutan": ((0.367322, 0.860646, -0.227968), (0.280085, 0.672501, 0.047413), (-0.01182, 0.04294, 0.968881)),
    "tritan": ((1.255528, -0.076749, -0.178779), (-0.078411, 0.930809, 0.147602), (0.004733, 0.691367, 0.3039)),
}
MIN_FAMILY_DISTANCE = 15.0
TRACK_VARIABLES = ("--ws-track-pilot", "--ws-track-fleet")
TEXT_TOKENS = (
    INK, MUTE, ACCENT, TEAL, RED, GREEN, VIOLET, BLUE,
    *TRACK_VARIABLES, *FAMILY_TOKENS,
)
CONTROL_TOKENS = ("--ctl", ACCENT, CURRENT)
# Controls a presenter or a finger has to hit: each rule keeps a 44px target.
HIT_AREA_RULES = (
    "button.ws-choice{", "button.ws-show-answer{", ".ws-tally button{", "button.ws-reset{", ".ws-stepmarks button{",
)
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
    "ws-trk", "ws-wide", "ws-num", "ws-fam",
    "ws-choice", "ws-interactive", "ws-kind", "ws-mark", "ws-reset", "ws-show-answer", "ws-stepmarks",
    "ws-takeaway", "ws-tally", "ws-tally-off", "ws-toggle",
    *(f"ws-fam-{name}" for name in FAMILIES),
    *(f"ws-kind-{name}" for name in CALLOUT_KINDS),
)
EXTERNAL_REFERENCES = ("url(", "@import", "http://", "https://")
COLOR_MIX = "color-mix("
TINT_RE = re.compile(r"color-mix\(in srgb,var\((--[\w-]+)\) (\d+)%,var\((--[\w-]+)\)\)")
STARFIELD = "body::before"
CLIPPED_CONTROL_RE = re.compile(r"^(?:button|a\b)[^{]*\{[^}]*clip-path", re.MULTILINE)
OVERVIEW = "Overview"
OLD_PANEL_NAME = "On this page"
SHADOW_RE = re.compile(r"box-shadow:([^;}]+)")
NO_SHADOW = "none"
NARROW_QUERY = "@media (max-width:820px){"
PRINT_QUERY = "@media print{"
CONTROL_FONT_RULE = "button,select,input{font:inherit}"
STAR_MAP_ACT = WORKSHOP / "acts" / "07-coordinated-fleets.js"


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


def shadow_list_tokens(css):
    """Return the tokens used as whole items of a multi-layer ``box-shadow`` list."""
    names = set()
    for value in SHADOW_RE.findall(css):
        items = [item.strip() for item in re.split(r",(?![^()]*\))", value)]
        if len(items) > 1:
            names.update(VAR_RE.fullmatch(item).group(1) for item in items if VAR_RE.fullmatch(item))
    return names


def lab(rgb, matrix):
    """CIE L*a*b* of ``rgb`` as seen through a colour-vision ``matrix``."""
    linear = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in (v / 255 for v in rgb)]
    r, g, b = (min(1.0, max(0.0, sum(k * v for k, v in zip(row, linear)))) for row in matrix)
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    fx, fy, fz = (t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116 for t in (x, y, z))
    return (116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz))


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


class FamilyColourTests(unittest.TestCase):
    def test_families_are_told_apart_with_common_colour_vision_deficiencies(self):
        for theme, tokens in themes().items():
            colours = [colour(tokens, name) for name in FAMILY_TOKENS]
            for vision, matrix in VISION.items():
                for first, second in itertools.combinations(range(len(colours)), 2):
                    with self.subTest(theme=theme, vision=vision, pair=(FAMILIES[first], FAMILIES[second])):
                        distance = math.dist(lab(colours[first], matrix), lab(colours[second], matrix))
                        self.assertGreaterEqual(distance, MIN_FAMILY_DISTANCE)

    def test_each_family_has_its_own_shape(self):
        css = read(STYLESHEET)
        shapes = [re.search(rf"\.ws-fam-{name}\{{--shape:([^}}]+)\}}", css).group(1) for name in FAMILIES]
        self.assertEqual(len(set(shapes)), len(FAMILIES))


class MarkupConventionTests(unittest.TestCase):
    def setUp(self):
        self.css = read(STYLESHEET)

    def test_every_code_kind_has_a_header_bar(self):
        for kind in CODE_KINDS:
            with self.subTest(kind=kind):
                self.assertIn(f"pre[data-ws-kind={kind}]::before{{content:", self.css)
        self.assertIn("attr(data-ws-file)", self.css)

    def test_table_and_chip_rules_use_the_tokens(self):
        for rule in (
            "tr:nth-child(even) > :is(td,th[scope=row]){background:var(--row)}",
            "tr:hover > :is(td,th[scope=row]){background:var(--row-hover)}",
            "code:not(pre code){background:var(--chip)",
        ):
            with self.subTest(rule=rule):
                self.assertIn(rule, self.css)

    def test_every_section_order_has_an_opener_tile(self):
        for order in range(len(re.findall(r'id="act-\d\d"', read(INDEX)))):
            with self.subTest(order=order):
                self.assertIn(f'.ws-act[data-order="{order}"]{{--ws-n:"{order:02d}"}}', self.css)


class ComponentStyleTests(unittest.TestCase):
    def setUp(self):
        self.css = read(STYLESHEET)

    def test_controls_have_a_44px_hit_area(self):
        for prefix in HIT_AREA_RULES:
            with self.subTest(rule=prefix):
                self.assertIn("min-height:44px", line_starting(self.css, prefix))

    def test_choices_show_their_letter_and_the_selected_state(self):
        self.assertIn("content:attr(data-ws-key)", line_starting(self.css, "button.ws-choice::before{"))
        self.assertIn("var(--accent)", line_starting(self.css, "button.ws-choice[aria-pressed=true]{"))

    def test_right_and_wrong_marks_style_any_choice(self):
        for prefix, token in (("button.ws-choice.right{", "var(--green)"), ("button.ws-choice.wrong{", "var(--red)")):
            with self.subTest(rule=prefix):
                self.assertIn(token, line_starting(self.css, prefix))

    def test_a_beat_scrolled_into_view_clears_the_footer(self):
        self.assertIn("scroll-margin-bottom:var(--ws-foot-h)", line_starting(self.css, "[data-ws-beat]{--cut"))
        self.assertIn("--ws-foot-h:", line_starting(self.css, DARK_BLOCK))
        self.assertIn(":root{--ws-foot-h:0px}", line_starting(self.css, NARROW_QUERY))

    def test_a_quiz_option_reserves_room_for_its_mark(self):
        option = "[data-ws-quiz] button.ws-choice"
        mark = option + " .ws-mark{"
        self.assertIn("padding-right:9.5em", line_starting(self.css, option + "{"))
        self.assertIn("position:absolute", line_starting(self.css, mark))
        narrow = line_starting(self.css, "@container (max-width:34rem){" + option)
        for part in ("padding-bottom:2.2em", mark + "left:3rem;right:auto;top:auto;bottom:.5em"):
            with self.subTest(part=part):
                self.assertIn(part, narrow)

    def test_print_shows_every_step_and_answer_without_controls(self):
        rule = line_starting(self.css, PRINT_QUERY)
        for part in ("[data-ws-step]{display:block}", "[data-ws-answer][hidden]{display:block}",
                     ".ws-stepbar,.ws-takeaways{display:none}"):
            with self.subTest(part=part):
                self.assertIn(part, rule)

    def test_the_star_map_controls_sit_in_the_hidden_step_bar(self):
        self.assertRegex(read(STAR_MAP_ACT), r'class="ws-stepbar"><div class="ws-stepnav"><button[^>]*data-f7-prev')

    def test_print_marks_the_correct_quiz_option_once(self):
        rule = line_starting(self.css, PRINT_QUERY)
        selector = '[data-ws-quiz] button:is([data-correct=true],[data-correct=""]):not(:has(.ws-mark))::after'
        self.assertIn(selector + '{content:"\\2713\\00a0 Correct"', rule)

    def test_print_shows_each_poll_note_under_its_option(self):
        rule = line_starting(self.css, PRINT_QUERY)
        self.assertIn("[data-ws-poll] button[data-ws-note]::after{content:attr(data-ws-note);display:block", rule)

    def test_controls_inherit_the_page_font(self):
        self.assertIn(CONTROL_FONT_RULE, self.css)
        self.assertNotIn("font:", line_starting(self.css, "button{"))

    def test_narrow_heading_anchor_stays_in_the_text_column(self):
        rule = line_starting(self.css, NARROW_QUERY)
        for part in (".ws-anchor{position:relative;right:auto;", ".ws-anchor.ws-copied::after{left:auto;right:0}"):
            with self.subTest(part=part):
                self.assertIn(part, rule)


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

    def test_no_theme_empties_a_token_used_in_a_shadow_list(self):
        used = shadow_list_tokens(self.css)
        self.assertIn("--lift", used)
        for theme, tokens in themes().items():
            for name in used:
                with self.subTest(theme=theme, name=name):
                    self.assertNotEqual(tokens[name].strip(), NO_SHADOW)

    def test_shadow_list_tokens_reads_only_multi_layer_lists(self):
        cases = [
            ("a{box-shadow:var(--one)}", set()),
            ("a{box-shadow:inset 1px 0 var(--ink),var(--two)}", {"--two"}),
            ("a{box-shadow:0 0 rgba(1,2,3,.1),var(--three);color:red}", {"--three"}),
        ]
        for css, expected in cases:
            with self.subTest(css=css):
                self.assertEqual(shadow_list_tokens(css), expected)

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
