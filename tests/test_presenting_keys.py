"""The presenter's guide lists exactly the keys the workshop handles or hints at."""
import re
import unittest

from _shared import DOCS, INDEX, WORKSHOP, read

GUIDE = DOCS / "content" / "docs" / "presenting" / "_index.md"
ENGINE = WORKSHOP / "assets" / "workshop.js"
MOTION = WORKSHOP / "assets" / "motion.js"

KEY_SECTION = "Keys"
ALIASES = {"ArrowRight": "→", "ArrowLeft": "←", " ": "Space", "−": "-"}

FOOTER_RE = re.compile(r'<footer class="ws-foot">(.*?)</footer>', re.DOTALL)
KBD_RE = re.compile(r"<kbd>(.*?)</kbd>(?:–<kbd>(.*?)</kbd>)?")
CELL_KEY_RE = re.compile(r"`([^`]+)`(?:–`([^`]+)`)?")
KEYS_OBJECT_RE = re.compile(r"var KEYS = \{(.*?)\n  \};", re.DOTALL)
KEYS_ENTRY_RE = re.compile(r'(?:^|,)\s*("[^"]*"|\w+):')
DIGITS_RE = re.compile(r"/\^\[(\d)-(\d)\]\$/")
MOTION_KEY_RE = re.compile(r'toLowerCase\(\) !== "(\w)"')


def normalise(key):
    """Return the name the guide and the footer use for an engine key."""
    key = ALIASES.get(key, key)
    return key.upper() if len(key) == 1 else key


def expand(first, last=""):
    """Return the keys named by one key or by a digit range."""
    if not last:
        return {normalise(first)}
    return {str(n) for n in range(int(first), int(last) + 1)}


def footer_keys(html):
    footer = FOOTER_RE.search(html).group(1)
    return set().union(*(expand(*match) for match in KBD_RE.findall(footer)))


def engine_keys(engine, motion):
    body = KEYS_OBJECT_RE.search(engine).group(1)
    keys = {normalise(name.strip('"')) for name in KEYS_ENTRY_RE.findall(body)}
    keys |= expand(*DIGITS_RE.search(engine).groups())
    keys.add(normalise(MOTION_KEY_RE.search(motion).group(1)))
    return keys


def table_keys(markdown):
    """Return the keys in the first column of the table under the Keys heading."""
    section = markdown.split(f"\n## {KEY_SECTION}\n", 1)[1].split("\n## ", 1)[0]
    cells = [line.split("|")[1] for line in section.splitlines() if line.startswith("| `")]
    return set().union(*(expand(*match) for cell in cells for match in CELL_KEY_RE.findall(cell)))


class PresentingKeysTest(unittest.TestCase):
    def setUp(self):
        self.documented = table_keys(read(GUIDE))
        self.footer = footer_keys(read(INDEX))
        self.engine = engine_keys(read(ENGINE), read(MOTION))

    def test_every_documented_key_exists(self):
        self.assertEqual(set(), self.documented - (self.footer | self.engine))

    def test_every_workshop_key_is_documented(self):
        self.assertEqual(set(), (self.footer | self.engine) - self.documented)

    def test_parsers_read_the_keys(self):
        cases = (
            ("footer", self.footer, {"→", "Space", "←", "0", "8", "A", "C", "-"}),
            ("engine", self.engine, {"→", "Space", "K", "T", "M", "O", "=", "_", "4"}),
            ("table", self.documented, {"→", "0", "5", "8", "B", "-"}),
        )
        for name, keys, expected in cases:
            with self.subTest(name):
                self.assertLessEqual(expected, keys)


if __name__ == "__main__":
    unittest.main()
