"""Pilot basics (acts 00-02): registration, wording, copy buttons, links and the copyable examples."""
from html.parser import HTMLParser
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
import unittest

from _shared import (
    ENCODING,
    ONE_MACHINE,
    OPTIONAL_PACK,
    PRACTICE,
    ROOT,
    TRACK_PILOT,
    UNMEASURED,
    act_path,
    act_registration,
    has_track_goal,
    read,
    require_node,
)

OWNED_ACTS = range(0, 3)
MAX_TOTAL_MINUTES = 27
# Loads act files with a stub engine and prints what they registered, exactly as a browser sees it.
LOAD_ACTS_JS = (
    "const acts = [];"
    "global.Workshop = { registerAct: (def) => acts.push(def) };"
    "process.argv.slice(1).forEach((file) => require(file));"
    "process.stdout.write(JSON.stringify(acts));"
)
DOCS_PREFIX = "https://code.claude.com/docs/en/"
OTHER_LINKS = {"https://taskfile.dev"}
REQUIRED_SOURCES = {
    1: {"commands", "context-window", "permission-modes"},
    2: {"features-overview", "memory", "sub-agents", "skills", "hooks"},
}
RETIRED_WORDING_RE = re.compile(r"\bTrack\s+(?:I{1,3}|[123])\b|\bJunior\b|\bIntermediate\b|\bAdvanced\b")
PRACTICE_PATH_RE = re.compile(r"\bpractice/[\w./-]*[\w/]")
EASY_BUG = "practice/easy/"
PRACTICE_COMMAND = "task practice:test"
EXAMPLE_ATTR = "data-a2-example"
FILE_PATH = "file_path"
COPY_ATTR = "data-ws-copy"
SKILL_FIELDS = {
    "name", "description", "when_to_use", "argument-hint", "arguments", "disable-model-invocation",
    "user-invocable", "allowed-tools", "disallowed-tools", "model", "effort", "context", "agent",
    "hooks", "paths", "shell",
}
AGENT_FIELDS = {
    "name", "description", "tools", "disallowedTools", "model", "permissionMode", "maxTurns",
    "autoCompactWindow", "skills", "mcpServers", "hooks", "memory", "background", "omitClaudeMd",
    "effort", "isolation", "color", "initialPrompt", "experimental",
}
RULE_FIELDS = {"paths"}
FRONTMATTER_RE = re.compile(r"\A---\n(.*?)\n---\n\s*\S", re.DOTALL)
FIELD_RE = re.compile(r"^([A-Za-z_-]+):", re.MULTILINE)
HOOK_BLOCKED = 2
HOOK_ALLOWED = 0
CLAUDE_DIR = ROOT / ".claude"
RUNG_PREREQUISITE = "rung skill install"
NOTE_ATTR = "data-ws-note"
MAX_NOTE_LENGTH = 160
FILE_ATTR = "data-ws-file"
KIND_ATTR = "data-ws-kind"
PRE_KINDS = {"shell", "prompt", "file", "output"}
CALLOUT_KINDS = {"ws-kind-idea", "ws-kind-warn", "ws-kind-next"}
CAPACITOR_LAYERS = 5


class ActHtml(HTMLParser):
    """Collects the ``<pre>`` blocks and link targets of one act's HTML."""

    def __init__(self, html):
        super().__init__()
        self.pres = []
        self.links = []
        self.options = []
        self.callouts = []
        self.flows = []
        self._pre = None
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag == "pre":
            self._pre = {"attrs": dict(attrs), "text": ""}
        elif tag == "a":
            self.links.append(dict(attrs))
        attributes = dict(attrs)
        if tag == "button" and "data-ws-option" in attributes:
            self.options.append(attributes)
        if "ws-callout" in attributes.get("class", "").split():
            self.callouts.append(attributes)
        if tag == "ol" and "data-ws-flow" in attributes:
            self.flows.append(attributes)

    def handle_endtag(self, tag):
        if tag == "pre" and self._pre is not None:
            # A browser drops the newline that directly follows the opening tag.
            self._pre["text"] = self._pre["text"].removeprefix("\n")
            self.pres.append(self._pre)
            self._pre = None

    def handle_data(self, data):
        if self._pre is not None:
            self._pre["text"] += data


def load_acts():
    """Return the definitions registered by the owned act files, in order."""
    files = [str(act_path(order)) for order in OWNED_ACTS]
    done = subprocess.run(
        [require_node(), "-e", LOAD_ACTS_JS, *files],
        capture_output=True, text=True, check=True, encoding=ENCODING,
    )
    return json.loads(done.stdout)


class ActTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.acts = load_acts()
        cls.parsed = [ActHtml(act["html"]) for act in cls.acts]

    def example(self, name):
        """Return the text of the copyable example marked ``name``."""
        found = [
            pre["text"]
            for page in self.parsed
            for pre in page.pres
            if pre["attrs"].get(EXAMPLE_ATTR) == name
        ]
        self.assertEqual(len(found), 1, f"expected one {name} example")
        return found[0]


class PilotBasicsActTests(ActTestCase):
    def test_owned_acts_register_on_the_pilot_track(self):
        for order in OWNED_ACTS:
            with self.subTest(order=order):
                self.assertEqual(
                    act_registration(act_path(order)), (f"{order:02d}", order, TRACK_PILOT)
                )

    def test_no_owned_act_sets_a_track_goal(self):
        for order in OWNED_ACTS:
            with self.subTest(order=order):
                self.assertFalse(has_track_goal(act_path(order)))

    def test_section_ids_are_kept(self):
        self.assertEqual([act["id"] for act in self.acts], [f"act-{n:02d}" for n in OWNED_ACTS])

    def test_duration_fits_the_budget(self):
        self.assertLessEqual(sum(act["minutes"] for act in self.acts), MAX_TOTAL_MINUTES)

    def test_tracks_are_named_without_numerals_or_retired_levels(self):
        for act in self.acts:
            with self.subTest(act=act["id"]):
                prose = " ".join((act["title"], act["kicker"], act["html"]))
                self.assertIsNone(RETIRED_WORDING_RE.search(prose))

    def test_retired_wording_pattern(self):
        cases = [
            ("Track I exit goal", True),
            ("your Track II checkpoint", True),
            ("Track 3", True),
            ("the Junior track", True),
            ("Intermediate", True),
            ("Pilot and Fleet Commander", False),
            ("two tracks", False),
        ]
        for text, retired in cases:
            with self.subTest(text=text):
                self.assertEqual(RETIRED_WORDING_RE.search(text) is not None, retired)

    def test_every_pre_has_a_copy_button(self):
        for act, page in zip(self.acts, self.parsed):
            for pre in page.pres:
                with self.subTest(act=act["id"], text=pre["text"][:40]):
                    self.assertIn(COPY_ATTR, pre["attrs"])


class LinkTests(ActTestCase):
    def test_practice_paths_resolve(self):
        # A path resolves if it exists, or the practice README promises it (block B6 fills it in).
        promised = read(PRACTICE / "README.md")
        mentioned = {
            path for act in self.acts for path in PRACTICE_PATH_RE.findall(act["html"])
        }
        self.assertIn(EASY_BUG, mentioned)
        for path in sorted(mentioned):
            with self.subTest(path=path):
                self.assertTrue((ROOT / path).exists() or path in promised, path)

    def test_a_hands_on_step_runs_the_practice_tests(self):
        copyable = [pre["text"] for page in self.parsed for pre in page.pres]
        self.assertIn(PRACTICE_COMMAND, copyable)

    def test_external_links_are_known_and_open_in_a_new_tab(self):
        for act, page in zip(self.acts, self.parsed):
            for link in page.links:
                href = link.get("href", "")
                with self.subTest(act=act["id"], href=href):
                    self.assertTrue(href.startswith(DOCS_PREFIX) or href in OTHER_LINKS, href)
                    self.assertEqual(link.get("target"), "_blank")
                    self.assertIn("noopener", link.get("rel", ""))

    def test_acts_cite_the_documentation_they_teach(self):
        for order, pages in REQUIRED_SOURCES.items():
            cited = {link.get("href", "") for link in self.parsed[order].links}
            for page in sorted(pages):
                with self.subTest(order=order, page=page):
                    self.assertIn(DOCS_PREFIX + page, cited)


class CopyableExampleTests(ActTestCase):
    def frontmatter_fields(self, name):
        match = FRONTMATTER_RE.match(self.example(name))
        self.assertIsNotNone(match, f"{name} needs frontmatter followed by a body")
        return set(FIELD_RE.findall(match.group(1)))

    def test_frontmatter_uses_only_documented_fields(self):
        cases = [
            ("skill", {"description"}, SKILL_FIELDS),
            ("agent", {"name", "description"}, AGENT_FIELDS),
            ("rule", {"paths"}, RULE_FIELDS),
        ]
        for name, required, documented in cases:
            with self.subTest(example=name):
                fields = self.frontmatter_fields(name)
                self.assertLessEqual(required, fields)
                self.assertLessEqual(fields, documented)

    def test_settings_register_the_hook_script_before_edits(self):
        entry = json.loads(self.example("settings"))["hooks"]["PreToolUse"][0]
        self.assertEqual(entry["matcher"], "Edit|Write")
        command = entry["hooks"][0]
        self.assertEqual(command["type"], "command")
        self.assertIn('"${CLAUDE_PROJECT_DIR}"/.claude/hooks/protect-tests.py', command["command"])

    def run_hook(self, tool_input):
        return subprocess.run(
            [sys.executable, "-c", self.example("hook")],
            input=json.dumps({"tool_input": tool_input}),
            capture_output=True, text=True, check=False, encoding=ENCODING,
        )

    def test_hook_blocks_only_edits_to_existing_tests(self):
        with tempfile.TemporaryDirectory() as tmp:
            existing_test = Path(tmp) / "test_existing.py"
            existing_code = Path(tmp) / "code.py"
            for path in (existing_test, existing_code):
                path.write_text("", encoding=ENCODING)
            cases = [
                ({FILE_PATH: str(existing_test)}, HOOK_BLOCKED),
                ({FILE_PATH: str(Path(tmp) / "test_new.py")}, HOOK_ALLOWED),
                ({FILE_PATH: str(existing_code)}, HOOK_ALLOWED),
                ({}, HOOK_ALLOWED),
            ]
            for tool_input, status in cases:
                with self.subTest(tool_input=tool_input):
                    done = self.run_hook(tool_input)
                    self.assertEqual(done.returncode, status, done.stderr)
                    self.assertEqual(bool(done.stderr), status == HOOK_BLOCKED)


def tracked_claude_paths():
    """Every path under .claude/ in the repository, relative to the root, links included."""
    if not CLAUDE_DIR.exists():
        return set()
    return {path.relative_to(ROOT).as_posix() for path in CLAUDE_DIR.rglob("*")}


class PlaybookCloneTests(ActTestCase):
    def test_every_poll_option_has_a_short_takeaway(self):
        options = [(act["id"], o) for act, page in zip(self.acts, self.parsed) for o in page.options]
        self.assertTrue(options)
        for act_id, option in options:
            with self.subTest(act=act_id, note=option.get(NOTE_ATTR)):
                note = option.get(NOTE_ATTR, "")
                self.assertTrue(note.strip())
                self.assertLessEqual(len(note), MAX_NOTE_LENGTH)

    def test_opening_names_the_rung_prerequisite(self):
        opening = self.acts[0]["html"]
        copyable = [pre["text"] for pre in self.parsed[0].pres]
        self.assertIn("0.4.0", opening)
        self.assertIn(RUNG_PREREQUISITE, copyable)

    def test_key_table_says_the_beat_keys_step_through_stages_first(self):
        self.assertIn("Next / previous beat; a walkthrough or the star map steps through its stages first",
                      self.acts[0]["html"])

    def test_opening_poll_is_a_show_of_hands(self):
        self.assertNotIn("stays in this browser", self.acts[0]["html"])

    def test_no_file_to_save_already_exists_under_claude(self):
        existing = tracked_claude_paths()
        self.assertTrue(existing, "the clone should ship .claude/")
        for act, page in zip(self.acts, self.parsed):
            for pre in page.pres:
                target = pre["attrs"].get(FILE_ATTR)
                if target is None:
                    continue
                with self.subTest(act=act["id"], file=target):
                    self.assertNotIn(target, existing)

    def test_existing_paths_check_catches_a_playbook_agent(self):
        cases = [
            (".claude/agents/reviewer.md", True),
            (".claude/rules/planning.md", True),
            (".claude/agents/diff-reviewer.md", False),
            (".claude/settings.json", False),
        ]
        existing = tracked_claude_paths()
        for path, present in cases:
            with self.subTest(path=path):
                self.assertEqual(path in existing, present)


class KnowledgeBaseHookTests(ActTestCase):
    def test_removed_hook_is_told_as_a_choice_of_slot(self):
        html = self.acts[2]["html"]
        beat = html[html.index("A hook in the wrong slot"):html.index("Check: where does it go?")]
        for needle in (OPTIONAL_PACK, "has since been removed", "24 of 34 turn ends",
                       "about 9% of that session's cached input", "all 10 plans written under the rule had the section",
                       ONE_MACHINE, UNMEASURED):
            with self.subTest(needle=needle):
                self.assertIn(needle, beat)


class MarkupConventionTests(ActTestCase):
    def test_every_pre_has_a_kind_and_file_blocks_name_their_path(self):
        for act, page in zip(self.acts, self.parsed):
            for pre in page.pres:
                attrs = pre["attrs"]
                with self.subTest(act=act["id"], text=pre["text"][:40]):
                    self.assertIn(attrs.get(KIND_ATTR), PRE_KINDS)
                    self.assertEqual(attrs.get(KIND_ATTR) == "file", bool(attrs.get(FILE_ATTR)))

    def test_every_callout_has_one_kind(self):
        for act, page in zip(self.acts, self.parsed):
            for callout in page.callouts:
                classes = set(callout["class"].split())
                with self.subTest(act=act["id"], classes=sorted(classes)):
                    self.assertEqual(len(classes & CALLOUT_KINDS), 1)

    def test_file_lines_are_replaced_by_the_kind_header(self):
        for act in self.acts:
            with self.subTest(act=act["id"]):
                self.assertNotIn("File: <code>", act["html"])

    def test_loop_anatomy_is_drawn_as_a_loop(self):
        self.assertEqual([flow.get("data-ws-flow") for flow in self.parsed[1].flows], ["loop"])

    def test_capacitor_is_one_ring_with_a_layer_per_step(self):
        html = self.acts[1]["html"]
        self.assertEqual(html.count('class="a1-cap"'), 1)
        for step in range(1, CAPACITOR_LAYERS + 1):
            with self.subTest(step=step):
                self.assertEqual(html.count(f"a1-layer a1-l{step}"), 1)
                self.assertEqual(html.count(f'class="a1-s{step}"'), 1)
                self.assertIn(f".a1-s{step}.on) .a1-l{step}", html)
        self.assertEqual(html.count('aria-label="Context capacitor:'), CAPACITOR_LAYERS)

    def test_capacitor_layers_fade_through_on_the_shared_tokens(self):
        html = self.acts[1]["html"]
        layer = next(line for line in html.splitlines() if line.startswith(".a1-layer{"))
        shown = next(line for line in html.splitlines() if line.startswith("[data-a1-cap]"))
        self.assertIn("opacity var(--ws-leave) var(--ws-ease-leave)", layer)
        self.assertIn("opacity var(--ws-t) var(--ws-ease) var(--ws-leave)", shown)
        for line in (layer, shown):
            self.assertNotRegex(line, r"var\(--ws-[\w-]+,|\d+m?s ease")


if __name__ == "__main__":
    unittest.main()
