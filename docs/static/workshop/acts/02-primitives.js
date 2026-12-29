/* Section 02 (pilot) — CLAUDE.md and rules, skills, subagents and hooks. */
Workshop.registerAct({
  id: "act-02",
  order: 2,
  track: "pilot",
  title: "The four primitives",
  kicker: "Put each piece of guidance where it costs least and works best",
  minutes: 10,
  optional: false,
  html: String.raw`
<style>
.a2-fit{display:grid;grid-template-columns:minmax(0,1fr) 7rem minmax(0,1fr);grid-template-areas:"s1 hull s2" "s3 hull s4";gap:.7rem;align-items:center;margin:.8rem 0}
.a2-hull{grid-area:hull;width:100%;height:auto;fill:var(--panel2);stroke:var(--teal);stroke-width:2;stroke-linejoin:round}
.a2-slot{align-self:stretch;border:1px solid var(--ctl);border-radius:4px;padding:.6rem .8rem;background:var(--panel2)}
.a2-slot b{display:block}
.a2-slot i{display:block;font-style:normal;font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--mute)}
.a2-s1{grid-area:s1}.a2-s2{grid-area:s2}.a2-s3{grid-area:s3}.a2-s4{grid-area:s4}
@container (max-width:34rem){.a2-fit{grid-template-columns:minmax(0,1fr);grid-template-areas:"hull" "s1" "s2" "s3" "s4"}.a2-hull{max-width:5rem;justify-self:center}}
</style>

<div data-ws-beat>
  <h3>Why one giant prompt fails</h3>
  <p>The tempting move is to put every rule, playbook and warning into one long instructions file. It backfires for the reasons you saw in Section 01:</p>
  <ul>
    <li><b>It is paid on every request.</b> Text that is always loaded takes context even when it is irrelevant to the task.</li>
    <li><b>It dilutes attention.</b> The rule that matters right now competes with fifty that do not.</li>
    <li><b>It is only advice.</b> A model can read "never edit that file" and still do it.</li>
  </ul>
</div>

<div data-ws-beat>
  <h3>Fitting screen: four slots</h3>
  <p>Fit each piece of guidance into the slot whose loading rule matches it.</p>
  <div class="a2-fit">
    <div class="a2-slot a2-s1"><i>Slot 1 · always on</i><b>CLAUDE.md &amp; rules</b>Facts and conventions. Loaded each session; a rule can be limited to matching files.</div>
    <div class="a2-slot a2-s2"><i>Slot 2 · on demand</i><b>Skill</b>A procedure. Its description is always visible; the body loads when it is used.</div>
    <svg class="a2-hull" viewBox="0 0 100 160" aria-hidden="true" focusable="false">
      <path d="M50 6 L68 54 L94 96 L68 104 L62 146 L38 146 L32 104 L6 96 L32 54 Z"/>
      <path d="M50 30 L58 72 L50 118 L42 72 Z"/>
      <path d="M42 146 L46 156 M58 146 L54 156"/>
    </svg>
    <div class="a2-slot a2-s3"><i>Slot 3 · separate context</i><b>Subagent</b>A role that works in its own window and returns only its result.</div>
    <div class="a2-slot a2-s4"><i>Slot 4 · outside the model</i><b>Hook</b>A program Claude Code runs at a set event. It can block a tool call.</div>
  </div>
  <div class="ws-callout ws-kind-idea ws-track-pilot"><b class="h">Rule of thumb</b>Always true → <code>CLAUDE.md</code> or a rule. Sometimes needed → skill. Needs its own head → subagent. Must hold every time → hook.</div>
  <p><small>Source: <a href="https://code.claude.com/docs/en/features-overview" target="_blank" rel="noopener noreferrer">extend Claude Code</a>.</small></p>
</div>

<div data-ws-beat>
  <h3>Slot 1: CLAUDE.md and rules</h3>
  <p>Create the files in this section from the root of your practice clone; if Claude does not see a new one, restart the session. Keep <code>CLAUDE.md</code> short: the docs suggest under 200 lines.</p>
<pre data-ws-kind="file" data-ws-file="CLAUDE.md" data-ws-copy data-a2-example="claude-md"># Project instructions

- Run &#96;task practice:test&#96; before you say a fix is done. It covers every
  exercise: failures in the ones you are not working on are expected.
- Fix the code, not the tests.</pre>
  <p>A file in <code>.claude/rules/</code> with <code>paths</code> frontmatter loads only when Claude reads or edits a matching file. In this clone the folder already holds the playbook's rules, linked from <code>playbook/rules/</code>; add yours beside them as a new file and leave the linked ones alone:</p>
<pre data-ws-kind="file" data-ws-file=".claude/rules/practice-python.md" data-ws-copy data-a2-example="rule">---
paths:
  - "practice/**/*.py"
---

# Practice code

- Standard library only; add no dependencies.</pre>
  <p>Check what loaded: run <code>/context all</code> and look under <b>Memory files</b>. In this clone you will also see the playbook's five rule files (<code>async-execution.md</code>, <code>code-quality.md</code>, <code>planning.md</code>, <code>pr-hygiene-and-git-safety.md</code>, <code>todo-discipline.md</code>); your line is <code>CLAUDE.md</code>, and <code>practice-python.md</code> joins it once Claude reads a practice file. <code>/memory</code> opens the files for editing.</p>
  <p><small>Source: <a href="https://code.claude.com/docs/en/memory" target="_blank" rel="noopener noreferrer">memory</a>.</small></p>
</div>

<div data-ws-beat>
  <h3>Slot 2: a skill</h3>
  <p>A skill is a folder with a <code>SKILL.md</code>. The <code>description</code> is what Claude uses to decide when to apply it, so say when to use it.</p>
<pre data-ws-kind="file" data-ws-file=".claude/skills/check-fix/SKILL.md" data-ws-copy data-a2-example="skill">---
name: check-fix
description: Checks a bug fix before it is called done. Use after changing code to fix a bug.
---

1. Run &#96;task practice:test&#96; and report the result. Failures in practice
   exercises you are not working on are expected; do not try to fix them.
2. Run &#96;git status --short&#96; and &#96;git diff&#96;. List every changed file.
3. Name any change that the fix does not need.</pre>
  <p>Invoke it yourself, or let Claude load it when your request matches:</p>
<pre data-ws-kind="prompt" data-ws-copy>/check-fix</pre>
  <p><small>Source: <a href="https://code.claude.com/docs/en/skills" target="_blank" rel="noopener noreferrer">skills</a>.</small></p>
</div>

<div data-ws-beat>
  <h3>Slot 3: a subagent</h3>
  <p>A subagent is a Markdown file: <code>name</code> and <code>description</code> are required, and the body is its system prompt. It starts with a fresh context, without your conversation, which is what you want from a reviewer. The clone already has a <code>reviewer</code> agent from the playbook, used in Fleet Commander, so this one is named <code>diff-reviewer</code>.</p>
<pre data-ws-kind="file" data-ws-file=".claude/agents/diff-reviewer.md" data-ws-copy data-a2-example="agent">---
name: diff-reviewer
description: Reviews uncommitted changes with fresh eyes. Use after a fix, before committing.
tools: Read, Grep, Glob, Bash
model: sonnet
---

You review a change you did not write. Run &#96;git status --short&#96; and
&#96;git diff&#96;. Report bugs, missed edge cases and unrelated changes.
Do not edit anything.</pre>
<pre data-ws-kind="prompt" data-ws-copy="Use the diff-reviewer subagent to review my uncommitted changes.">&gt; Use the diff-reviewer subagent to review my uncommitted changes.</pre>
  <p><small>Source: <a href="https://code.claude.com/docs/en/sub-agents" target="_blank" rel="noopener noreferrer">subagents</a>.</small></p>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>Your <code>CLAUDE.md</code> says "ignore the generated folder". You ask Claude to search the code, it delegates to the built-in Explore agent, and the report is full of generated files. Why?</p>
  <button>Reveal</button>
  <div data-ws-answer><b>Explore never loaded your <code>CLAUDE.md</code>.</b> Most subagents do load it, including your own and the general-purpose one, unless a definition sets <code>omitClaudeMd: true</code>. The built-in <b>Explore</b> and <b>Plan</b> agents do not. State what a search must respect in your request, and ask Claude to include it when it delegates. <a href="https://code.claude.com/docs/en/sub-agents" target="_blank" rel="noopener noreferrer">Source</a>.</div>
</div>

<div data-ws-beat>
  <h3>Slot 4: a hook</h3>
  <p>"Fix the code, not the tests" in <code>CLAUDE.md</code> is a request. A <code>PreToolUse</code> hook is enforcement: this one blocks Claude's <code>Edit</code> and <code>Write</code> tools on test files that already exist, and still lets it add new ones. Exit code 2 blocks the call, and Claude sees the message on standard error.</p>
<pre data-ws-kind="file" data-ws-file=".claude/settings.json" data-ws-copy data-a2-example="settings">{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "python3 \"&#36;{CLAUDE_PROJECT_DIR}\"/.claude/hooks/protect-tests.py"
          }
        ]
      }
    ]
  }
}</pre>
<pre data-ws-kind="file" data-ws-file=".claude/hooks/protect-tests.py" data-ws-copy data-a2-example="hook">import json
import os
import sys

call = json.load(sys.stdin)
path = call.get("tool_input", {}).get("file_path", "")

if os.path.basename(path).startswith("test_") and os.path.exists(path):
    print("Blocked: fix the code, not the existing test.", file=sys.stderr)
    sys.exit(2)</pre>
  <p>Run <code>/hooks</code> to see that it is registered. Then test both sides: ask Claude to change an existing test (blocked), then to change some other file (allowed). It guards only those two tools, so a shell command could still change a test: your diff review stays.</p>
  <p><small>Source: <a href="https://code.claude.com/docs/en/hooks" target="_blank" rel="noopener noreferrer">hooks</a>.</small></p>
</div>

<div data-ws-beat>
  <h3>A hook in the wrong slot</h3>
  <p>The playbook's optional knowledge-base pack has Claude save what it learns so that a later session can find it. A hook at the end of each turn once asked for that, and has since been removed. In one session it fired at 24 of 34 turn ends and cost about 9% of that session's cached input.</p>
  <p>The same instruction is now a rule tied to two routines: recall when a plan is written, save when a todo is closed. The measured overhead was then well under 1% of cached input, and all 10 plans written under the rule had the section.</p>
  <div class="ws-callout ws-kind-idea ws-track-pilot"><b class="h">The lesson</b>A hook guarantees that something runs, not that the end of every turn is the moment it is useful. Pick the slot by <i>when</i> the guidance matters.</div>
  <p><small>These figures come from one machine over three days; time saved was not measured.</small></p>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: where does it go?</h3>
  <p>"Agents must never edit the existing tests." Which primitive enforces this when Claude uses its edit tools?</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="An instruction is advice the model reads; it can still be ignored.">A line in CLAUDE.md</button>
    <button data-correct="false" data-feedback="A skill may not load at all, and when it does it is still advice.">A skill</button>
    <button data-correct="true" data-feedback="Right — a PreToolUse hook can block the call. Test a blocked case and an allowed case.">A PreToolUse hook</button>
  </div>
</div>

<div data-ws-beat>
  <div class="ws-callout ws-kind-next ws-track-pilot"><b class="h">Next</b>Section 03 applies the same loading-cost lens to external tools: MCP servers versus command-line tools with a skill.</div>
</div>
`
});
