"""Motion checks: what may animate and for how long, how it is switched off and the offline guarantee."""
import re
import unittest

from _shared import INDEX, WORKSHOP, read

STYLESHEET = WORKSHOP / "assets" / "motion.css"
BASE = WORKSHOP / "assets" / "workshop.css"
ENGINE = WORKSHOP / "assets" / "workshop.js"
SCRIPT = WORKSHOP / "assets" / "motion.js"
ANIMATABLE = {"transform", "opacity", "stroke-dashoffset"}
COLOURS = {"color", "background-color", "border-color", "fill", "stroke", "box-shadow"}
DURATIONS = {"--ws-leave": 100, "--ws-t": 200, "--ws-colour": 160}
CURVES = {"--ws-ease": "cubic-bezier(.2,0,0,1)", "--ws-ease-leave": "cubic-bezier(.4,0,1,1)"}
# A transition is a property, a duration token and the curve that goes with it.
TOKENED = re.compile(r"[\w-]+ var\(--ws-(?:leave\) var\(--ws-ease-leave|(?:t|colour)\) var\(--ws-ease)\)")
ACTS = WORKSHOP / "acts"
# Section 01 alone switches a layer in one step once the layer fading out has gone, as the motion page says.
HOLD = re.compile(r"(?:visibility|transform) 0s linear var\(--ws-leave\)")
HOLDING_ACT = "01-why-agents.js"
ANIMATION_RE = re.compile(r"(?<![\w-])animation:([^;}]+)")
LITERAL_TIME_RE = re.compile(r"(?<![\w.-])\d*\.?\d+m?s\b")
# The starfield drift is the page's backdrop, not part of the motion layer.
DRIFT = "ws-drift "
RING_TIMING = "animation:ws-ring calc(var(--ws-leave) + var(--ws-t)) linear}"
HTML_RING = ".ws-pulse.on:not(svg *)::after{"
NATURAL = "[data-ws-steps=natural] .ws-steps"
STILL = ("animation:none!important", "transition:none!important")
REDUCED = "@media (prefers-reduced-motion:reduce){"
SWITCHED_OFF = ":root[data-ws-motion=off] *,"
KEYFRAMES_RE = re.compile(r"@keyframes [\w-]+\{((?:[^{}]*\{[^{}]*\})*)\}")
FRAME_RE = re.compile(r"\{([^{}]*)\}")
TRANSITION_RE = re.compile(r"(?<![\w-])transition:([^;}]+)")
DURATION_RE = re.compile(r"(--ws-[\w-]*):([\d.]+)(ms|s)\b")
CURVE_RE = re.compile(r"(--ws-ease[\w-]*):(cubic-bezier\([^)]*\))")
FALLBACK_RE = re.compile(r"var LEAVE_FALLBACK_MS = (\d+);")
EXTERNAL_RE = re.compile(r"https?://(?!www\.w3\.org)|@import|url\(")
COMMENT_RE = re.compile(r"/\*.*?\*/", re.DOTALL)
# A comma inside var(...) does not separate two transitions.
LIST_RE = re.compile(r",(?![^()]*\))")


def line_starting(css, prefix):
    return next(line for line in css.splitlines() if line.startswith(prefix))


def transitions(css):
    """Every comma-separated part of every transition, apart from the ones that turn transitions off."""
    return [part for value in TRANSITION_RE.findall(css) if not value.startswith("none") for part in LIST_RE.split(value)]


def durations(css):
    return {name: float(n) * (1000 if unit == "s" else 1) for name, n, unit in DURATION_RE.findall(css)}


class MotionStylesheetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.css = COMMENT_RE.sub("", read(STYLESHEET))
        cls.base = COMMENT_RE.sub("", read(BASE))
        cls.both = {STYLESHEET.name: cls.css, BASE.name: cls.base}

    def test_keyframes_animate_only_allowed_properties(self):
        for name, css in self.both.items():
            blocks = KEYFRAMES_RE.findall(css)
            self.assertEqual(len(blocks), css.count("@keyframes"), name)
            for block in blocks:
                for frame in FRAME_RE.findall(block):
                    properties = {d.split(":")[0].strip() for d in frame.split(";") if d.strip()}
                    with self.subTest(file=name, frame=frame):
                        self.assertLessEqual(properties, ANIMATABLE)

    def test_transitions_name_only_allowed_properties(self):
        for name, css in self.both.items():
            parts = transitions(css)
            self.assertTrue(parts, name)
            for part in parts:
                with self.subTest(file=name, transition=part):
                    self.assertIn(part.split()[0], ANIMATABLE | COLOURS)

    def test_every_transition_uses_the_tokens(self):
        for name, css in self.both.items():
            for part in transitions(css):
                with self.subTest(file=name, transition=part):
                    self.assertRegex(part, TOKENED)
                    colour = part.split()[0] in COLOURS
                    self.assertEqual("--ws-colour" in part, colour)

    def test_section_transitions_use_the_tokens_or_hold_a_faded_layer(self):
        parts = [(path.name, part) for path in sorted(ACTS.glob("*.js"))
                 for part in transitions(COMMENT_RE.sub("", read(path)))]
        self.assertTrue(any(HOLD.fullmatch(part) for _, part in parts))
        for name, part in parts:
            with self.subTest(file=name, transition=part):
                if HOLD.fullmatch(part):
                    self.assertEqual(name, HOLDING_ACT)
                    continue
                self.assertRegex(part, TOKENED)
                self.assertEqual("--ws-colour" in part, part.split()[0] in COLOURS)

    def test_no_rule_times_motion_by_hand(self):
        for name, css in self.both.items():
            values = ANIMATION_RE.findall(css) + TRANSITION_RE.findall(css)
            for value in values:
                if value.startswith(("none", DRIFT)):
                    continue
                with self.subTest(file=name, value=value):
                    self.assertIsNone(LITERAL_TIME_RE.search(value))

    def test_there_are_three_durations_and_two_curves(self):
        found = durations(self.css)
        self.assertGreaterEqual(found.pop("--ws-t-march"), 1200)
        self.assertEqual(found, DURATIONS)
        self.assertEqual(dict(CURVE_RE.findall(self.css)), CURVES)

    def test_the_fallback_timer_outlasts_the_leave(self):
        fallback = int(FALLBACK_RE.search(read(ENGINE)).group(1))
        self.assertGreater(fallback, DURATIONS["--ws-leave"])

    def test_steps_share_one_cell_and_only_the_current_one_shows(self):
        rule = line_starting(self.base, "@media screen{.ws-steps")
        for part in ("grid-area:1/1", "visibility:hidden", "opacity:0", ".on{visibility:visible;opacity:1}"):
            with self.subTest(part=part):
                self.assertIn(part, rule)

    def test_a_step_fades_out_still_and_the_next_waits_for_it(self):
        leaving = line_starting(self.css, "  [data-ws-stepper] .ws-steps > [data-ws-step].ws-leaving{")
        self.assertNotIn("transform", leaving)
        self.assertNotIn("animation", leaving)
        entering = line_starting(self.css, "  [data-ws-stepper][data-ws-dir] .ws-steps > [data-ws-step].on{")
        self.assertIn("var(--ws-t) var(--ws-ease) var(--ws-leave) backwards", entering)
        self.assertNotIn("animate(", read(SCRIPT))

    def test_lit_states_change_colour_without_redrawing(self):
        for prefix in (".ws-flow-box{", ".ws-flow-line{", ".ws-flow-head{"):
            with self.subTest(rule=prefix):
                self.assertIn("var(--ws-colour)", line_starting(self.css, prefix))
        self.assertIn("stroke-dasharray", line_starting(self.css, ".ws-flow-line{"))

    def test_the_pulse_is_a_ring_that_leaves_the_element_opaque(self):
        for prefix in (HTML_RING, ".ws-pulse.on > .ws-ring{"):
            with self.subTest(rule=prefix):
                self.assertIn(RING_TIMING, line_starting(self.css, prefix))
        self.assertNotIn(".ws-pulse.on{", self.css)

    def test_the_ring_fades_and_grows_over_its_whole_run(self):
        root = line_starting(self.css, ":root{")
        for token in ("--ws-ring-from:.8;", "--ws-ring-grow:2}"):
            with self.subTest(token=token):
                self.assertIn(token, root)

    def test_svg_groups_get_no_pseudo_element_ring(self):
        rings = [line for line in self.css.splitlines() if "::after" in line and "ws-ring" in line]
        self.assertEqual(len(rings), 1)
        self.assertTrue(rings[0].startswith(HTML_RING))

    def test_a_natural_stepper_lays_out_only_the_step_on_show(self):
        rule = line_starting(self.base, "@media screen{" + NATURAL)
        for part in (f"{NATURAL}{{position:relative}}",
                     f"{NATURAL} > [data-ws-step]:not(.on):not(.ws-leaving){{display:none}}",
                     f"{NATURAL} > [data-ws-step].ws-leaving{{position:absolute;inset:0;overflow:hidden}}"):
            with self.subTest(part=part):
                self.assertIn(part, rule)

    def test_card_rows_stretch(self):
        self.assertIn("align-items:stretch", line_starting(self.base, ".ws-grid{"))

    def test_everything_is_still_under_the_switch_and_the_system_setting(self):
        for prefix in (REDUCED, SWITCHED_OFF):
            rule = line_starting(self.css, prefix)
            for declaration in STILL:
                with self.subTest(rule=prefix, declaration=declaration):
                    self.assertIn(declaration, rule)
            for target in ("*", "*::before", "*::after"):
                self.assertIn(target, rule)

    def test_repeating_motion_runs_only_in_the_current_beat_and_pauses(self):
        repeating = [line for line in self.css.splitlines() if "infinite" in line]
        self.assertEqual(len(repeating), 1)
        self.assertIn("infinite paused", repeating[0])
        self.assertIn("animation-play-state:running", line_starting(self.css, ".ws-current "))
        self.assertIn("animation-play-state:paused", line_starting(self.css, ":root[data-ws-hidden]"))

    def test_classes_of_the_contract_exist(self):
        for name in (".ws-flow", ".ws-flow-rev", ".ws-pulse", ".ws-ring", ".ws-enter", "[data-ws-answer]", ".ws-feedback"):
            with self.subTest(name=name):
                self.assertIn(name, self.css)


class MotionWiringTests(unittest.TestCase):
    def test_nothing_is_loaded_from_outside_the_workshop(self):
        for path in (STYLESHEET, SCRIPT):
            with self.subTest(file=path.name):
                self.assertIsNone(EXTERNAL_RE.search(read(path)))

    def test_page_loads_motion_after_the_engine(self):
        page = read(INDEX)
        self.assertLess(page.index("assets/workshop.css"), page.index("assets/motion.css"))
        self.assertLess(page.index("assets/workshop.js"), page.index("assets/motion.js"))
        self.assertLess(page.index("assets/motion.js"), page.index("acts/00-opening.js"))

    def test_footer_names_the_motion_and_letter_keys(self):
        page = read(INDEX)
        self.assertIn('<kbd>M</kbd> motion <span id="ws-motion-state">', page)
        self.assertIn("choose an option", page)


if __name__ == "__main__":
    unittest.main()
