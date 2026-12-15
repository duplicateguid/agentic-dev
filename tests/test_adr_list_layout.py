"""The ADR list takes its link text from the page's own link title.

Since Hugo 0.169, reading ``.Params.linkTitle`` on a page that sets ``linkTitle`` warns that the
access is deprecated, and ``task docs:build`` panics on any warning.
"""
import re
import unittest

from _shared import DOCS, read

ADR_LIST = DOCS / "layouts" / "docs" / "adr-list.html"
# Hugo matches param names without regard to case, and ``index`` is the other way to read one.
PARAMS_LINK_TITLE_RE = re.compile(
    r"""\.Params\.linktitle\b|index\s+\.Params\s+["`]linktitle["`]""",
    re.IGNORECASE,
)
ADR_LINK_RE = re.compile(
    r'<a\s[^>]*class="(adr-title|adr-superseded-link)"[^>]*>(.*?)</a>',
    re.DOTALL,
)
LINK_TEXT = "{{ .LinkTitle }}"


def link_texts(template):
    """Return ``{class: body}`` for the ADR links in a template."""
    return {name: body.strip() for name, body in ADR_LINK_RE.findall(template)}


class AdrListPatternTests(unittest.TestCase):
    def test_params_link_title_pattern(self):
        cases = (
            ("{{ .Params.linkTitle }}", True),
            ("{{ with .Params.linktitle }}{{ . }}{{ end }}", True),
            ('{{ index .Params "linkTitle" }}', True),
            ("{{ .LinkTitle }}", False),
            ("{{ .Params.status }}", False),
        )
        for template, expected in cases:
            with self.subTest(template=template):
                self.assertEqual(bool(PARAMS_LINK_TITLE_RE.search(template)), expected)


class AdrListLayoutTests(unittest.TestCase):
    def test_layout_does_not_read_link_title_from_params(self):
        self.assertIsNone(PARAMS_LINK_TITLE_RE.search(read(ADR_LIST)))

    def test_both_adr_links_use_the_page_link_title(self):
        self.assertEqual(
            link_texts(read(ADR_LIST)),
            {"adr-title": LINK_TEXT, "adr-superseded-link": LINK_TEXT},
        )


if __name__ == "__main__":
    unittest.main()
