"""Motion layer checks (block U2): what may animate, how it is switched off and the offline guarantee."""
import re
import unittest

from _shared import INDEX, WORKSHOP, read

STYLESHEET = WORKSHOP / "assets" / "motion.css"
SCRIPT = WORKSHOP / "assets" / "motion.js"
ANIMATABLE = {"transform", "opacity", "stroke-dashoffset"}
STILL = ("animation:none!important", "transition:none!important")
REDUCED = "@media (prefers-reduced-motion:reduce){"
SWITCHED_OFF = ":root[data-ws-motion=off] *,"
KEYFRAMES_RE = re.compile(r"@keyframes [\w-]+\{((?:[^{}]*\{[^{}]*\})*)\}")
FRAME_RE = re.compile(r"\{([^{}]*)\}")
TRANSITION_RE = re.compile(r"(?<![\w-])transition:([^;}]+)")
DURATION_RE = re.compile(r"(--ws-t[\w-]*):([\d.]+)(ms|s)\b")
EXTERNAL_RE = re.compile(r"https?://(?!www\.w3\.org)|@import|url\(")
COMMENT_RE = re.compile(r"/\*.*?\*/", re.DOTALL)
# A comma inside var(...) does not separate two transitions.
LIST_RE = re.compile(r",(?![^()]*\))")


def line_starting(css, prefix):
    return next(line for line in css.splitlines() if line.startswith(prefix))


class MotionStylesheetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.css = COMMENT_RE.sub("", read(STYLESHEET))

    def test_keyframes_animate_only_allowed_properties(self):
        blocks = KEYFRAMES_RE.findall(self.css)
        self.assertEqual(len(blocks), self.css.count("@keyframes"))
        for block in blocks:
            for frame in FRAME_RE.findall(block):
                properties = {d.split(":")[0].strip() for d in frame.split(";") if d.strip()}
                with self.subTest(frame=frame):
                    self.assertLessEqual(properties, ANIMATABLE)

    def test_transitions_name_only_allowed_properties(self):
        for value in TRANSITION_RE.findall(self.css):
            if value.startswith("none"):
                continue
            for part in LIST_RE.split(value):
                with self.subTest(transition=part):
                    self.assertIn(part.split()[0], ANIMATABLE)

    def test_durations_stay_within_the_limits(self):
        durations = {name: float(n) * (1000 if unit == "s" else 1) for name, n, unit in DURATION_RE.findall(self.css)}
        march = durations.pop("--ws-t-march")
        self.assertGreaterEqual(march, 1200)
        self.assertEqual(set(durations), {"--ws-t", "--ws-t-pulse"})
        for name, value in durations.items():
            with self.subTest(token=name):
                self.assertTrue(150 <= value <= 300)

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
        self.assertTrue(repeating)
        for line in repeating:
            self.assertTrue(line.startswith(".ws-current "), line)
        self.assertIn("animation-play-state:paused", line_starting(self.css, ":root[data-ws-hidden]"))

    def test_classes_of_the_contract_exist(self):
        for name in (".ws-flow", ".ws-flow-rev", ".ws-pulse", ".ws-enter", "[data-ws-answer]", ".ws-feedback"):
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
