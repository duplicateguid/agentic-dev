/* Section 01 (pilot) — the agentic loop, plan mode, context and verification. */
Workshop.registerAct({
  id: "act-01",
  order: 1,
  track: "pilot",
  title: "Why agents fail — and succeed",
  kicker: "Claude Code in the terminal · the agentic loop",
  minutes: 12,
  optional: false,
  html: String.raw`
<style>
.a1-gauge{display:flex;flex-wrap:wrap;align-items:center;gap:1rem;margin:.6rem 0}
.a1-cap{position:relative;flex:none;width:8.5rem;aspect-ratio:1}
.a1-layer{--a1-fg:var(--teal);position:absolute;inset:0;opacity:0;visibility:hidden;transform:rotate(-12deg);transition:opacity var(--ws-leave) var(--ws-ease-leave),transform 0s linear var(--ws-leave),visibility 0s linear var(--ws-leave)}
.a1-layer.a1-low{--a1-fg:var(--accent)}
.a1-layer.a1-crit{--a1-fg:var(--red)}
.a1-ring{position:absolute;inset:0;border-radius:50%;background:repeating-conic-gradient(transparent 0 12deg,var(--panel) 12deg 18deg),conic-gradient(var(--a1-fg) calc(var(--a1-charge)*1%),var(--line) 0);-webkit-mask:radial-gradient(farthest-side,transparent 60%,#000 61%);mask:radial-gradient(farthest-side,transparent 60%,#000 61%)}
.a1-read{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.2}
.a1-read b{font-size:1.5rem}
.a1-read small{color:var(--mute)}
.a1-note{flex:1 1 14rem;margin:0}
.a1-steps{flex:1 1 14rem}
[data-a1-cap]:has(.a1-s1.on) .a1-l1,[data-a1-cap]:has(.a1-s2.on) .a1-l2,[data-a1-cap]:has(.a1-s3.on) .a1-l3,[data-a1-cap]:has(.a1-s4.on) .a1-l4,[data-a1-cap]:has(.a1-s5.on) .a1-l5{opacity:1;visibility:visible;transform:none;transition:opacity var(--ws-t) var(--ws-ease) var(--ws-leave),transform var(--ws-t) var(--ws-ease) var(--ws-leave),visibility 0s linear var(--ws-leave)}
</style>

<div data-ws-beat>
  <h3>Three ways to use AI — only one of them is an agent</h3>
  <div class="ws-grid">
    <div class="ws-card"><b>Autocomplete</b><br>Predicts the next few lines. You drive every keystroke; it never runs anything.</div>
    <div class="ws-card"><b>Chat + copy-paste</b><br>Answers a question. <em>You</em> are the tool layer: you paste code in, paste errors back, apply edits by hand.</div>
    <div class="ws-card"><b>Agentic loop</b><br>Reads files, runs commands, edits, and checks its own work — repeatedly — until a goal is met or it gets stuck.</div>
  </div>
  <div class="ws-callout ws-kind-idea ws-track-pilot"><b class="h">The shift</b>With an agent your job moves from <em>typing the change</em> to <em>stating the intent and the check that proves it is done</em>. Everything in this workshop builds on that.</div>
</div>

<div data-ws-beat data-ws-stepper>
  <h3>Anatomy of the agentic loop</h3>
  <p>Step through one turn of the loop. The agent repeats it until the check passes.</p>
  <ol data-ws-flow="loop">
    <li>Perceive</li>
    <li>Plan</li>
    <li>Act</li>
    <li>Observe</li>
    <li>Verify</li>
  </ol>
  <div data-ws-step><b>1 · Perceive.</b> Read your request plus whatever is already in the context window: instructions, earlier turns, previous tool output.</div>
  <div data-ws-step><b>2 · Plan.</b> Decide the next small action — "find where the duration is computed", not "fix everything".</div>
  <div data-ws-step><b>3 · Act (tool call).</b> Search, read, edit or run a shell command. This is what chat cannot do by itself.</div>
  <div data-ws-step><b>4 · Observe.</b> The tool's output is added to the context window, and it stays there on later turns.</div>
  <div data-ws-step><b>5 · Verify.</b> Run the test, build or lint. Pass → stop. Fail → loop again with the failure as new evidence. <b>Without a verifier the loop has no honest stopping point.</b></div>
</div>

<div data-ws-beat>
  <h3>Why the Pilot track is terminal-based</h3>
  <p>The first half of the Pilot exit goal: <b>fix one bug in a single Claude Code session</b>, without silently repairing its work in an editor. You start it from your repository with:</p>
<pre data-ws-kind="shell" data-ws-copy>claude</pre>
  <div class="ws-grid">
    <div class="ws-card"><b>Watching every edit</b><br>You nudge and hand-patch. The agent never has to be right on its own, and you never learn to specify the result precisely.</div>
    <div class="ws-card"><b>Driving the loop</b><br>You say what you want, name what is out of bounds, and name the check that proves success. You review evidence rather than keystrokes.</div>
  </div>
  <div class="ws-callout ws-kind-warn ws-track-pilot"><b class="h">It is a training constraint</b>Avoiding manual edits breaks line-by-line babysitting. You review the result through the tests and <code>git diff</code>, which is how you will later review several agents.</div>
</div>

<div data-ws-beat>
  <h3>Plan mode: agree before it edits</h3>
  <p>In plan mode Claude researches and proposes a plan before starting the work. Its file edits are usually blocked until you approve; shell commands run while it explores can still change files. Three ways in:</p>
<pre data-ws-kind="shell" data-ws-copy>claude --permission-mode plan</pre>
<pre data-ws-kind="prompt" data-ws-copy>/plan find why meetings past midnight get a negative duration</pre>
  <p>Or press <kbd>Shift</kbd>+<kbd>Tab</kbd> inside a session until the status bar shows <code>plan mode on</code>. When the plan is ready, choose to approve it, approve it and review each edit yourself, or keep planning and say what to change.</p>
  <p><small>Source: <a href="https://code.claude.com/docs/en/permission-modes" target="_blank" rel="noopener noreferrer">permission modes</a>.</small></p>
</div>

<div data-ws-beat data-ws-stepper data-a1-cap>
  <h3>The context window is your capacitor</h3>
  <p>Everything the agent has seen lives in one window with a fixed size. Treat the free space as a charge that every file read and command output drains. Step through a long session.</p>
  <div class="a1-gauge">
    <div class="a1-cap">
      <span class="a1-layer a1-l1" style="--a1-charge:90" role="img" aria-label="Context capacitor: about 90 percent free"><span class="a1-ring"></span><span class="a1-read"><b>90%</b><small>free</small></span></span>
      <span class="a1-layer a1-l2" style="--a1-charge:70" role="img" aria-label="Context capacitor: about 70 percent free"><span class="a1-ring"></span><span class="a1-read"><b>70%</b><small>free</small></span></span>
      <span class="a1-layer a1-l3 a1-low" style="--a1-charge:35" role="img" aria-label="Context capacitor: about 35 percent free"><span class="a1-ring"></span><span class="a1-read"><b>35%</b><small>free</small></span></span>
      <span class="a1-layer a1-l4 a1-crit" style="--a1-charge:10" role="img" aria-label="Context capacitor: about 10 percent free"><span class="a1-ring"></span><span class="a1-read"><b>10%</b><small>free</small></span></span>
      <span class="a1-layer a1-l5" style="--a1-charge:90" role="img" aria-label="Context capacitor: back to about 90 percent free"><span class="a1-ring"></span><span class="a1-read"><b>90%</b><small>free</small></span></span>
    </div>
    <div class="a1-steps">
      <div data-ws-step class="a1-s1"><p class="a1-note"><b>Fresh session.</b> Your instructions and a few startup items are loaded already. Almost all of the window is yours.</p></div>
      <div data-ws-step class="a1-s2"><p class="a1-note"><b>After exploring.</b> Every file Claude read is in the window. This is normal, and mostly useful.</p></div>
      <div data-ws-step class="a1-s3"><p class="a1-note"><b>After a noisy log.</b> One unfiltered build log can take more room than all the source you read. Ask for the failing lines, not the whole log.</p></div>
      <div data-ws-step class="a1-s4"><p class="a1-note"><b>Late in a long session.</b> Claude Code compacts automatically as you approach the limit: the conversation is replaced by a summary, so detail is lost.</p></div>
      <div data-ws-step class="a1-s5"><p class="a1-note"><b>After <code>/clear</code>.</b> A new conversation with empty context; your project instructions still load. Restate the goal and the failing test.</p></div>
    </div>
  </div>
  <p><small>Percentages are illustrative. Measure your own session:</small></p>
<pre data-ws-kind="prompt" data-ws-copy>/context</pre>
  <p><code>/context</code> draws what is filling the window (<code>/context all</code> expands the breakdown). <code>/compact</code> summarizes to free space; <code>/clear</code> starts over, and <code>/resume</code> brings the old conversation back.</p>
  <p><small>Sources: <a href="https://code.claude.com/docs/en/commands" target="_blank" rel="noopener noreferrer">commands</a>, <a href="https://code.claude.com/docs/en/context-window" target="_blank" rel="noopener noreferrer">context window</a>.</small></p>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>Turn 40. You have pasted three 2,000-line build logs. The agent now edits files you told it not to touch. Do you (a) repeat the rule louder, or (b) something else?</p>
  <button>Reveal</button>
  <div data-ws-answer><b>Something else: <code>/clear</code>.</b> The rule is one line among thousands of lines of log. Restate the scope in two lines, point at the failing test, and paste only the relevant part of the log. A rule that must hold every time belongs in a hook (Section 02).</div>
</div>

<div data-ws-beat>
  <h3>Verifiers beat longer prompts</h3>
  <div class="ws-grid">
    <div class="ws-card"><b>Prose</b><br>"Be careful with edge cases…" — advice that gets diluted as the window fills, and the agent can believe it complied.</div>
    <div class="ws-card"><b>Verifier</b><br>A failing test, the build, the linter. Binary, cheap to re-run, and it tells the loop exactly when to stop.</div>
  </div>
  <p>Strongest to weakest: failing repro test → existing tests → build &amp; lint → a human reading it → nothing.</p>
  <div class="ws-callout ws-kind-warn ws-track-pilot"><b class="h">Author bias</b>An agent that planned, wrote and then reviews its own change in one window grades its own homework. Verifiers and a <em>fresh-context</em> review (Section 04) catch what the author cannot see.</div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>The agent broke the same edge case <b>twice</b>. Add a 30-line warning to your prompt — or a 6-line failing test?</p>
  <button>Reveal</button>
  <div data-ws-answer><b>The test.</b> Prose competes for attention; a failing test is evidence the loop must resolve. It also keeps protecting the edge case after this session is gone.</div>
</div>

<div data-ws-beat data-ws-stepper>
  <h3>Walkthrough: one bug, end-to-end, in one session</h3>
  <p>A made-up booking project: a meeting that runs past midnight gets a negative duration. The transcripts are abridged and illustrative, so your screen will differ.</p>
  <div data-ws-step><b>1 · Start in plan mode and state the symptom.</b>
<pre data-ws-kind="shell" data-ws-copy="claude --permission-mode plan">$ claude --permission-mode plan</pre>
<pre data-ws-kind="prompt" data-ws-copy="A meeting that runs past midnight gets a negative duration. Find the cause and propose a fix. Do not change anything yet.">&gt; A meeting that runs past midnight gets a negative duration.
  Find the cause and propose a fix. Do not change anything yet.

⏺ Search(pattern: "duration", path: "booking")
  ⎿  Found 3 files
⏺ Read(booking/duration.py)
  ⎿  Read 24 lines
⏺ Bash(python3 -m unittest -q)
  ⎿  Ran 12 tests — OK</pre>
  All tests pass, so no test covers midnight yet: there is no verifier for this bug.</div>
  <div data-ws-step><b>2 · Read the plan, then approve it.</b>
<pre data-ws-kind="prompt" data-ws-copy="Add a failing test for a meeting from 23:30 to 00:15 before you change any code.">Plan
  1. Add a test: 23:30 to 00:15 is 45 minutes.
  2. In booking/duration.py, roll the end over to the next day
     when it is earlier than the start.
  3. Run the tests.

&gt; Add a failing test for a meeting from 23:30 to 00:15 before
  you change any code.</pre>
  Choose to keep planning and say that. You corrected the order while it was still cheap; then approve, reviewing each edit.</div>
  <div data-ws-step><b>3 · Watch it fail, then pass.</b>
<pre data-ws-kind="shell" data-ws-copy="python3 -m unittest -q">⏺ Update(tests/test_duration.py)
⏺ Bash(python3 -m unittest -q)
  ⎿  FAILED (failures=1)
⏺ Update(booking/duration.py)
⏺ Bash(python3 -m unittest -q)
  ⎿  Ran 13 tests — OK</pre>
  Failing first proves the test can see the bug. If the repository defines its own test task, ask for that one.</div>
  <div data-ws-step><b>4 · Review the diff yourself.</b>
<pre data-ws-kind="shell" data-ws-copy>git status --short &amp;&amp; git --no-pager diff</pre>
  Run it in a second terminal, or type <code>/diff</code> in the session. Two files are expected — the fix and the test. Anything else is a question for the agent.</div>
  <div data-ws-step><b>5 · Commit, then clear.</b>
<pre data-ws-kind="prompt" data-ws-copy='Commit as "fix(booking): handle meetings that cross midnight".'>&gt; Commit as "fix(booking): handle meetings that cross midnight".</pre>
<pre data-ws-kind="prompt" data-ws-copy>/clear</pre>
  The next task starts with a full capacitor.</div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>Step 4 shows <b>seven</b> changed paths, including a lockfile and a config you never mentioned. Tests pass. Ship it?</p>
  <button>Reveal</button>
  <div data-ws-answer><b>No — ask why first.</b> Green tests prove the bug is fixed, not that nothing else changed. Ask the agent to explain each extra file, revert the unrelated ones and re-run the tests.</div>
</div>

<div data-ws-beat>
  <h3>Your turn: fix the easy bug</h3>
  <p>Hands-on, in your clone (setup in Section 00). Run the tests yourself, then start in plan mode:</p>
<pre data-ws-kind="shell" data-ws-copy>task practice:test</pre>
<pre data-ws-kind="shell" data-ws-copy>claude --permission-mode plan</pre>
<pre data-ws-kind="prompt" data-ws-copy="A test for practice/easy/ fails. Run task practice:test, find the cause and propose a fix. Do not edit the tests.">&gt; A test for practice/easy/ fails. Run task practice:test, find the
  cause and propose a fix. Do not edit the tests.</pre>
  <p>Approve with manual edit review, check <code>/context</code>, read the diff, and run <code>task practice:test</code> again. You are done when the failure for <code>practice/easy/</code> is gone. Failures for <code>practice/hard/</code> and <code>practice/story/</code> stay: those are the work of Sections 04 and 08.</p>
</div>

<div data-ws-beat data-ws-poll>
  <h3>Poll: what most often derails your agent sessions today?</h3>
  <div class="ws-options">
    <button data-ws-option data-ws-note="State the intent and what is out of bounds, and start in plan mode so a wrong reading costs a plan, not a diff.">Vague request — it solved the wrong problem</button>
    <button data-ws-option data-ws-note="Give the loop a verifier first: a failing test it must run, so done means the check passed.">No test or check — I could not tell if it worked</button>
    <button data-ws-option data-ws-note="The capacitor ran down; clear between tasks, keep logs out of the window and move must-hold rules into a hook.">Long session — it forgot earlier rules</button>
    <button data-ws-option data-ws-note="Name what is out of bounds, read git diff before you commit, and enforce the hard limits with a hook (Section 02).">It touched files it should not have</button>
  </div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check yourself</h3>
  <p>An agent keeps "finishing" a task that still fails in CI. The most effective next move is…</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="More prose adds noise to an already busy window.">Add a longer, more detailed prompt</button>
    <button data-correct="true" data-feedback="Right — give the loop an objective stop condition it can run itself.">Make the CI failure reproducible locally as a test the agent must run</button>
    <button data-correct="false" data-feedback="Hand-patching hides the specification and verification problem.">Take over and patch the implementation by hand</button>
  </div>
</div>
`
});
