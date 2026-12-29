"""Conformance checks for the files under ``playbook/`` and their ``.claude/`` links."""
import re
import unittest

from _shared import ENCODING, ROOT, read

PLAYBOOK = ROOT / "playbook"
CLAUDE = ROOT / ".claude"

RULES = "rules"
AGENTS = "agents"
SKILLS = "skills"
RULE_GLOB = "*.md"
SKILL_FILE = "SKILL.md"
# Kind -> glob for the installable items of that kind.
ITEM_GLOBS = {RULES: RULE_GLOB, AGENTS: RULE_GLOB, SKILLS: "*"}
SKIPPED_PARTS = frozenset({"__pycache__"})
PACKS = PLAYBOOK / "optional"
# A pack's server files are installed by its setup script, not read by Claude Code.
SERVER_DIR = "server"
README = PLAYBOOK / "README.md"

# Every file under playbook/ is scanned, install.py and README.md included: none needs an
# exemption, since ``~/.claude``, ``rung update`` and ``rung skill install`` match nothing here.
BANNED_TERMS = (
    "sirius",
    "Orca",
    "Copilot",
    "/after",
    "/every",
    "/home/",
    "~/Git/",
    "udit",
    "fleet-worker",
    "delegate-block",
    "fleet-hygiene",
)
# How to drive rung belongs to the rung skill, not the playbook.
RUNG_HOW_TO = (
    "rung select",
    "rung table",
    "rung plan",
    "rung ladder",
    "rung schema",
    "work_kind",
    "est_context_tokens",
)
RUNG_SKILL_PHRASE = "`rung` skill"
MODEL_PICKERS = (
    "rules/planning.md",
    "skills/dispatch-block/SKILL.md",
    "agents/coordinator.md",
)

EXTERNAL_NAMES = frozenset({"rung"})
# ``ov`` subcommands that read like agent or skill names.
PACK_EXTERNAL_NAMES = frozenset({"add-resource"})
MODEL_ALIASES = frozenset({"haiku", "sonnet", "opus", "fable"})
NAME = r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*"
HYPHENATED_NAME = r"[a-z][a-z0-9]*(?:-[a-z0-9]+)+"
# The ways the playbook refers to an agent or a skill by name.
REFERENCE_PATTERNS = tuple(
    re.compile(pattern)
    for pattern in (
        rf"`/?({HYPHENATED_NAME})(?:`| [^`\n]*`)",
        rf"`({NAME})`\s+(?:sub-?)?(?:agent|skill)s?\b",
        rf"subagent_type:\s*[\"']?({NAME})",
    )
)

FRONTMATTER_RE = re.compile(r"\A---\n(.*?)\n---\n", re.DOTALL)
FIELD_RE = re.compile(r"^([A-Za-z_-]+):[ \t]*(.*)$", re.MULTILINE)
NAME_FIELD = "name"
DESCRIPTION_FIELD = "description"
ALNUM = "a-z0-9"


def term_pattern(term):
    """Return a case-insensitive pattern matching ``term`` as a whole word or command."""
    body = r"\s+".join(map(re.escape, term.split()))
    slash_command = term.startswith("/") and not term.endswith("/")
    if term[0].isalnum() or slash_command:
        body = rf"(?<![{ALNUM}]){body}"
    if term[-1].isalnum():
        body = rf"{body}(?![{ALNUM}])"
    return re.compile(body, re.IGNORECASE)


def find_terms(text, terms):
    """Return ``(line_number, term)`` for every occurrence of any of ``terms`` in ``text``."""
    return [
        (text.count("\n", 0, match.start()) + 1, term)
        for term in terms
        for match in term_pattern(term).finditer(text)
    ]


def playbook_files():
    """Return every file in the playbook."""
    return sorted(
        path
        for path in PLAYBOOK.rglob("*")
        if path.is_file() and not SKIPPED_PARTS.intersection(path.parts)
    )


def violations(terms):
    """Return ``file:line: term`` for every occurrence in the playbook's text or paths."""
    found = []
    for path in playbook_files():
        relative = path.relative_to(ROOT).as_posix()
        text = path.read_text(encoding=ENCODING)
        found += [f"{relative}:{line}: {term}" for line, term in find_terms(text, terms)]
        found += [f"{relative} (path): {term}" for _, term in find_terms(relative, terms)]
    return found


def items(kind, root=PLAYBOOK):
    """Return the installable items of one kind."""
    return sorted(
        path for path in (root / kind).glob(ITEM_GLOBS[kind]) if not path.name.startswith(".")
    )


def packs():
    """Return the directory of every opt-in pack."""
    return sorted(path for path in PACKS.glob("*") if path.is_dir())


def named_documents(root=PLAYBOOK):
    """Return ``(expected_name, path)`` for every agent and skill document."""
    agents = [(path.stem, path) for path in items(AGENTS, root)]
    skills = [(path.name, path / SKILL_FILE) for path in items(SKILLS, root)]
    return agents + skills


def all_named_documents():
    """Return the named documents of the playbook and of every pack."""
    return [document for root in (PLAYBOOK, *packs()) for document in named_documents(root)]


def known_names(path):
    """Return the names ``path`` may refer to: default files must not depend on a pack."""
    known = {name for name, _ in named_documents()} | EXTERNAL_NAMES
    if path != README and not path.is_relative_to(PACKS):
        return known
    pack_names = {name for name, _ in all_named_documents()} | {pack.name for pack in packs()}
    return known | pack_names | PACK_EXTERNAL_NAMES


def frontmatter(text):
    """Return the top-level frontmatter fields of a Markdown document."""
    match = FRONTMATTER_RE.match(text)
    if match is None:
        return {}
    return {key: value.strip().strip("\"'") for key, value in FIELD_RE.findall(match.group(1))}


def referenced_names(text):
    """Return every agent or skill name that ``text`` refers to."""
    found = {name for pattern in REFERENCE_PATTERNS for name in pattern.findall(text)}
    return found - MODEL_ALIASES


class MatcherTest(unittest.TestCase):
    def test_terms_match_whole_words_only(self):
        clean = "audit the rung selection before/after each run, like an orchestra"
        self.assertEqual([], find_terms(clean, BANNED_TERMS + RUNG_HOW_TO))

    def test_terms_are_found_with_their_line(self):
        cases = {
            "Ask Udit": "udit",
            "set ORCA_PANE": "Orca",
            "use `/after 5m`": "/after",
            "see /home/someone": "/home/",
            "cd ~/Git/thing": "~/Git/",
            "run rung\nselect": "rung select",
            "the work_kind field": "work_kind",
        }
        for text, term in cases.items():
            with self.subTest(text=text):
                self.assertEqual([(1, term)], find_terms(text, BANNED_TERMS + RUNG_HOW_TO))
        self.assertEqual([(2, "sirius")], find_terms("ok\nsirius", BANNED_TERMS))

    def test_references_are_recognised(self):
        text = (
            "`old-worker`, `/old-slash <n>`, the `solo` agent, subagent_type: \"typed\", "
            "a `sonnet` sub-agent, `--force`, `git push`"
        )
        self.assertEqual({"old-worker", "old-slash", "solo", "typed"}, referenced_names(text))

    def test_frontmatter_is_parsed(self):
        self.assertEqual({NAME_FIELD: "a", DESCRIPTION_FIELD: "b: c"},
                         frontmatter('---\nname: a\ndescription: "b: c"\n---\nbody\n'))
        self.assertEqual({}, frontmatter("name: a\n"))


class PlaybookTest(unittest.TestCase):
    def test_each_kind_has_items(self):
        for kind in ITEM_GLOBS:
            with self.subTest(kind=kind):
                self.assertTrue(items(kind))

    def test_agents_and_skills_have_matching_frontmatter(self):
        for name, path in all_named_documents():
            with self.subTest(path=path.relative_to(ROOT).as_posix()):
                self.assertTrue(path.is_file())
                fields = frontmatter(read(path))
                self.assertEqual(name, fields.get(NAME_FIELD))
                self.assertTrue(fields.get(DESCRIPTION_FIELD))

    def test_every_item_is_linked_from_dot_claude(self):
        for kind in ITEM_GLOBS:
            for item in items(kind):
                link = CLAUDE / kind / item.name
                with self.subTest(link=link.relative_to(ROOT).as_posix()):
                    self.assertTrue(link.is_symlink())
                    self.assertEqual(item.resolve(), link.resolve())

    def test_packs_hold_items_that_shadow_no_default_item(self):
        self.assertTrue(packs())
        for pack in packs():
            found = [(kind, item.name) for kind in ITEM_GLOBS for item in items(kind, pack)]
            with self.subTest(pack=pack.name):
                self.assertTrue(found)
                for kind, name in found:
                    self.assertFalse((PLAYBOOK / kind / name).exists(), name)

    def test_pack_items_are_not_linked_from_dot_claude(self):
        for pack in packs():
            for kind in ITEM_GLOBS:
                for item in items(kind, pack):
                    with self.subTest(item=item.relative_to(ROOT).as_posix()):
                        self.assertFalse((CLAUDE / kind / item.name).exists())

    def test_dot_claude_links_resolve_inside_the_repository(self):
        for kind in ITEM_GLOBS:
            for link in (CLAUDE / kind).iterdir():
                with self.subTest(link=link.relative_to(ROOT).as_posix()):
                    self.assertTrue(link.exists())
                    self.assertTrue(link.resolve().is_relative_to(ROOT))

    def test_referenced_agents_and_skills_exist(self):
        for path in playbook_files():
            if SERVER_DIR in path.relative_to(PLAYBOOK).parts:
                continue
            with self.subTest(path=path.relative_to(ROOT).as_posix()):
                self.assertEqual(set(), referenced_names(read(path)) - known_names(path))

    def test_banned_terms_are_absent(self):
        self.assertEqual([], violations(BANNED_TERMS))

    def test_rung_how_to_is_absent(self):
        self.assertEqual([], violations(RUNG_HOW_TO))

    def test_model_pickers_name_the_rung_skill(self):
        for relative in MODEL_PICKERS:
            with self.subTest(path=relative):
                self.assertIn(RUNG_SKILL_PHRASE, read(PLAYBOOK / relative))


if __name__ == "__main__":
    unittest.main()
