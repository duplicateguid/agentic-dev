"""The README is a table of contents whose links resolve, and the site indexes list every section."""
from pathlib import Path
import re
import tempfile
import unittest

from _shared import DOCS, ROOT, read

README = ROOT / "README.md"
CONTENT = DOCS / "content"
SECTIONS = CONTENT / "docs"
SITE_URL = "https://duplicateguid.github.io/agentic-dev/"
SECTION_PAGE = "_index.md"
MAX_LINES = 39
FENCE = "```"
TITLE = "# Agentic Dev"
# The home page redirects to the docs index, which sits one level below the logo.
HOME_PAGE = SECTIONS / SECTION_PAGE
HOME_LOGO_RE = re.compile(r'<img src="\.\./logo\.svg" alt="[^"]+"')
LOGO = DOCS / "static" / "logo.svg"
# Index page, and the prefix its links put before a section's name.
INDEXES = ((CONTENT / SECTION_PAGE, "docs/"), (SECTIONS / SECTION_PAGE, ""))
LINK_RE = re.compile(r"\]\(([^)\s]+)\)")
IMAGE_RE = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)\)")
EXTERNAL_PREFIXES = ("http://", "https://")


def links(text):
    """Return the targets of every Markdown link and image."""
    # Dropping the images first also exposes the target of a linked badge.
    images = [target for _, target in IMAGE_RE.findall(text)]
    return images + LINK_RE.findall(IMAGE_RE.sub("image", text))


def content_page(url, content=CONTENT):
    """Return the content file a site address is built from, or ``None``."""
    path = url.removeprefix(SITE_URL).split("#")[0].strip("/")
    candidates = (content / path / SECTION_PAGE, content / f"{path}.md")
    return next((page for page in candidates if page.is_file()), None)


def section_names(sections=SECTIONS):
    """Return the name of every section directory."""
    return sorted(path.name for path in sections.iterdir() if path.is_dir())


def site_links():
    return [url for url in links(read(README)) if url.startswith(SITE_URL)]


class HelperTests(unittest.TestCase):
    def test_links_finds_links_images_and_linked_badges(self):
        cases = (
            ("[a](x/) and [b](https://y)", ["x/", "https://y"]),
            ("![alt](logo.svg)", ["logo.svg"]),
            ("[![CI](badge.svg)](run)", ["badge.svg", "run"]),
            ("no links here", []),
        )
        for text, expected in cases:
            with self.subTest(text=text):
                self.assertEqual(links(text), expected)

    def test_content_page_maps_addresses_to_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            content = Path(tmp)
            (content / "docs" / "a").mkdir(parents=True)
            (content / "docs" / "a" / SECTION_PAGE).touch()
            (content / "docs" / "b.md").touch()
            cases = (
                ("docs/a/", content / "docs" / "a" / SECTION_PAGE),
                ("docs/a/#part", content / "docs" / "a" / SECTION_PAGE),
                ("docs/b/", content / "docs" / "b.md"),
                ("docs/missing/", None),
            )
            for path, expected in cases:
                with self.subTest(path=path):
                    self.assertEqual(content_page(SITE_URL + path, content), expected)


class ReadmeTests(unittest.TestCase):
    def test_every_site_link_has_a_content_page(self):
        self.assertTrue(site_links())
        for url in site_links():
            with self.subTest(url=url):
                self.assertIsNotNone(content_page(url))

    def test_every_section_is_linked(self):
        linked = set(site_links())
        for name in section_names() + ["workshop"]:
            with self.subTest(name=name):
                self.assertIn(f"{SITE_URL}docs/{name}/", linked)

    def test_every_relative_link_exists(self):
        for target in links(read(README)):
            if target.startswith(EXTERNAL_PREFIXES):
                continue
            with self.subTest(target=target):
                self.assertTrue((ROOT / target).is_file())

    def test_stays_a_short_table_of_contents(self):
        text = read(README)
        self.assertNotIn(FENCE, text)
        self.assertLessEqual(len(text.splitlines()), MAX_LINES)

    def test_logo_with_a_text_alternative_sits_above_the_title(self):
        head = read(README).split(TITLE)[0]
        alt_texts = [alt for alt, _ in IMAGE_RE.findall(head)]
        self.assertTrue(alt_texts and all(alt_texts))


class IndexPageTests(unittest.TestCase):
    def test_home_page_shows_the_logo_with_a_text_alternative(self):
        self.assertTrue(LOGO.is_file())
        self.assertRegex(read(HOME_PAGE), HOME_LOGO_RE)

    def test_both_index_pages_list_every_section(self):
        for page, prefix in INDEXES:
            targets = set(links(read(page)))
            for name in section_names():
                with self.subTest(page=page, name=name):
                    self.assertIn(f"{prefix}{name}/", targets)


if __name__ == "__main__":
    unittest.main()
