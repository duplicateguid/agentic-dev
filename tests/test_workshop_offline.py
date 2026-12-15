"""Nothing in the workshop loads from outside its own folder (owned by block FU3).

Every file under ``docs/static/workshop`` is read, so a new one is covered without editing this module.
A load is anything the browser fetches by itself: a tag's ``src``, a ``<link href>``, a CSS ``url()`` or
``@import``, or a script's request. Its address has to be a literal one inside the workshop; an address
built at run time cannot be checked and fails too. Ordinary links a reader clicks (``<a href>``) are
allowed, as are addresses that are only text, such as a schema id or an XML namespace.
"""
from pathlib import Path
import re
import tempfile
import unittest

from _shared import ENCODING, WORKSHOP

# A scheme followed by //, any http(s) address, or a protocol-relative one.
OUTSIDE_RE = re.compile(r"^\s*(?:https?:|(?:[a-z][a-z0-9+.-]*:)?//)", re.IGNORECASE)
# Left in an address by a template or a string concatenation.
BUILT_RE = re.compile(r"\$\{|[\"'`]")
LITERAL_RE = re.compile(r"^([\"'`])(.*)\1$", re.DOTALL)

# An argument or value in code: a whole string literal, or else the start of an expression.
CODE_VALUE = r"(\"[^\"\n]*\"|'[^'\n]*'|`[^`]*`|[^\s\"'`),;][^),;\n]*)"

TAG_RE = re.compile(
    r"<(?:script|link|img|image|source|track|input|iframe|frame|video|audio|embed|object|use|base)\b"
    r"(?:\"[^\"]*\"|'[^']*'|[^<>\"'])*>",
    re.IGNORECASE,
)
ATTRIBUTE_RE = re.compile(
    r"(?<![\w-])(src|srcset|href|data|poster)\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)", re.IGNORECASE
)
SRCSET = "srcset"

# Each pattern captures the address a style or script loads.
CODE_LOADS = (
    r"(?<![\w-])url\(\s*(\"[^\"]*\"|'[^']*'|[^)]*?)\s*\)",
    r"@import\s+(\"[^\"]*\"|'[^']*')",
    r"(?<![\w-])(?:fetch|import|importScripts|sendBeacon)\(\s*" + CODE_VALUE,
    r"\bnew\s+(?:WebSocket|EventSource|Worker|SharedWorker|Audio|FontFace)\(\s*" + CODE_VALUE,
    r"\.open\(\s*[\"'](?:GET|POST|PUT|PATCH|DELETE|HEAD)[\"']\s*,\s*" + CODE_VALUE,
    r"\.(?:src|srcset|poster)\s*=(?!=)\s*" + CODE_VALUE,
    r"setAttribute\(\s*[\"'](?:src|srcset|poster)[\"']\s*,\s*" + CODE_VALUE,
    r"(?m:^\s*(?:import|export)\b[^;\"'()]*?(\"[^\"\n]*\"|'[^'\n]*'))",
    # A link element made by a script takes its address later, so it is refused outright.
    r"createElement\(\s*([\"']link[\"'])",
)
CODE_LOAD_RES = tuple(re.compile(pattern) for pattern in CODE_LOADS)
LINK_ELEMENT = "link"


def is_outside(address):
    """Return whether a tag's or a literal's address leaves the workshop, or cannot be checked."""
    return bool(OUTSIDE_RE.search(address) or BUILT_RE.search(address))


def unquote(value):
    """Return the text of a quoted value, or ``None`` when it is not one literal."""
    match = LITERAL_RE.match(value.strip())
    return None if match is None else match.group(2)


def tag_addresses(text):
    """Yield every address a loading tag names."""
    for tag in TAG_RE.findall(text):
        for name, value in ATTRIBUTE_RE.findall(tag):
            literal = unquote(value)
            address = value if literal is None else literal
            if name.lower() == SRCSET:
                yield from (part.strip() for part in address.split(","))
            else:
                yield address


def code_values(text):
    """Yield every value a style or script loads, as written."""
    for pattern in CODE_LOAD_RES:
        yield from pattern.findall(text)


def is_outside_code(value):
    """Return whether a value written in code loads from outside, or is not a checkable literal."""
    literal = unquote(value)
    if literal is None:
        # CSS allows url(relative/path) without quotes; a bare name or a call is an expression.
        return not re.match(r"^(?:\.{0,2}/(?!/)|#|data:|[\w-]+[/.][\w./-]*$)", value)
    return literal == LINK_ELEMENT or is_outside(literal)


def outside_loads(text):
    """Return the addresses in ``text`` that would load from outside the workshop."""
    # Markup inside a script string has its quotes escaped.
    text = text.replace('\\"', '"').replace("\\'", "'")
    from_tags = [address for address in tag_addresses(text) if is_outside(address)]
    return from_tags + [value for value in code_values(text) if is_outside_code(value)]


def outside_loads_by_file(folder):
    """Return ``{relative path: addresses}`` for the files under ``folder`` that load from outside."""
    found = {}
    for path in sorted(Path(folder).rglob("*")):
        if not path.is_file():
            continue
        loads = outside_loads(path.read_text(encoding=ENCODING, errors="replace"))
        if loads:
            found[path.relative_to(folder).as_posix()] = loads
    return found


REFUSED = (
    '<script src="https://cdn.example/a.js"></script>',
    "<script defer src=//cdn.example/a.js></script>",
    '<SCRIPT SRC="HTTP://cdn.example/a.js"></SCRIPT>',
    '<link rel="stylesheet" href="https://fonts.example/f.css">',
    '<link rel="preload" as="font" href="//fonts.example/f.woff2">',
    '<img alt="a > b" src="https://img.example/a.png">',
    '<img srcset="a.png 1x, https://img.example/a.png 2x">',
    '<source src="https://media.example/a.mp4">',
    '<iframe src="https://example.com/"></iframe>',
    '<video poster="//img.example/a.png"></video>',
    '<object data="https://example.com/a.pdf"></object>',
    '<svg><use href="https://example.com/i.svg#a"/></svg>',
    'x.innerHTML = "<img src=\\"https://img.example/a.png\\">";',
    '<img src="${IMAGE_URL}">',
    "x.innerHTML = '<img src=\"' + url + '\">';",
    '@import "https://fonts.example/f.css";',
    "@import url(//fonts.example/f.css);",
    'a{background:url("https://img.example/a.png")}',
    "a{background:url( //img.example/a.png )}",
    'fetch("https://api.example/x")',
    "fetch(`//api.example/${id}`)",
    "fetch(endpoint)",
    'request.open("GET", "https://api.example/x")',
    'import("https://cdn.example/m.js")',
    'importScripts("//cdn.example/w.js")',
    'import thing from "https://cdn.example/m.js";',
    'navigator.sendBeacon("https://stats.example/", body)',
    'new WebSocket("wss://live.example/")',
    'new Image().src = "https://img.example/a.png"',
    "frame.src = address;",
    'el.setAttribute("src", "//img.example/a.png")',
    'document.createElement("link")',
)

ALLOWED = (
    '<a href="https://code.claude.com/docs/en/skills" target="_blank">skills</a>',
    '<a href="${PRICING_URL}">pricing</a>',
    'var PRICING_URL = "https://platform.claude.com/pricing";',
    '"$schema": "https://json-schema.org/draft/2020-12/schema"',
    'var SVG_NS = "http://www.w3.org/2000/svg";',
    '<script src="assets/workshop.js"></script>',
    '<link rel="stylesheet" href="assets/workshop.css">',
    '<img src="data:image/png;base64,AAAA">',
    '<svg><use href="#star"/></svg>',
    "a{background:url(images/a.png);mask:url(#m)}",
    'a{background:url("../a.png")}',
    '@import "motion.css";',
    'fetch("data/rules.json")',
    'if (frame.src === "https://example.com/") { done(); }',
    '<span data-src="https://example.com/">text</span>',
    "Ask it to run git fetch (and rebase).",
)


class OutsideLoadRuleTests(unittest.TestCase):
    def test_loads_from_outside_are_found(self):
        for sample in REFUSED:
            with self.subTest(sample=sample):
                self.assertTrue(outside_loads(sample))

    def test_local_loads_and_clicked_links_are_allowed(self):
        for sample in ALLOWED:
            with self.subTest(sample=sample):
                self.assertEqual([], outside_loads(sample))


class WorkshopOfflineTests(unittest.TestCase):
    def test_nothing_is_loaded_from_outside_the_workshop(self):
        self.assertEqual({}, outside_loads_by_file(WORKSHOP))

    def test_a_new_file_in_a_new_folder_is_covered(self):
        with tempfile.TemporaryDirectory() as folder:
            added = Path(folder, "extra", "new.js")
            added.parent.mkdir()
            added.write_text(REFUSED[0], encoding=ENCODING)
            self.assertEqual(["extra/new.js"], list(outside_loads_by_file(folder)))


if __name__ == "__main__":
    unittest.main()
