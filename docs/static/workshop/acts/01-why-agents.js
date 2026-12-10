/* Section 01 (pilot) — the agentic loop and verification. */
Workshop.registerAct({
  id: "act-01",
  order: 1,
  track: "pilot",
  title: "Why agents fail — and succeed",
  kicker: "Terminal workflow · the agentic loop",
  minutes: 15,
  optional: false,
  html: String.raw`
<div data-ws-beat>
  <h3>Three ways to use AI — only one of them is an agent</h3>
  <div class="ws-grid">
    <div class="ws-card"><b>Autocomplete</b><br>Predicts the next few lines. You drive every keystroke; it never runs anything.</div>
    <div class="ws-card"><b>Chat + copy-paste</b><br>Answers a question. <em>You</em> are the tool layer: you paste code in, paste errors back, apply edits by hand.</div>
    <div class="ws-card"><b>Agentic loop</b><br>Reads files, runs commands, edits, and checks its own work — repeatedly — until a goal is met or it gets stuck.</div>
  </div>
  <div class="ws-callout ws-track-pilot"><b class="h">The shift</b>With an agent your job moves from <em>typing the change</em> to <em>stating the intent and the check that proves it is done</em>. Everything in this workshop builds on that.</div>
</div>

<div data-ws-beat data-ws-stepper>
  <h3>Anatomy of the agentic loop</h3>
  <p>Step through one turn of the loop. The agent repeats it until the verifier passes.</p>
  <div data-ws-step><b>1 · Perceive.</b> Read the request plus whatever is already in the context window: instructions, earlier turns, previous tool output.</div>
  <div data-ws-step><b>2 · Plan.</b> Decide the next small action — "find where the account id is resolved", not "fix everything".</div>
  <div data-ws-step><b>3 · Act (tool call).</b> Run a tool: search, read, edit, or a shell command. This is what chat cannot do by itself.</div>
  <div data-ws-step><b>4 · Observe.</b> The tool's output is appended to the context window. Big outputs cost attention on <em>every</em> later turn.</div>
  <div data-ws-step><b>5 · Verify.</b> Run the test / build / lint. Pass → stop. Fail → loop again with the failure as new evidence. <b>No verifier means the loop has no honest stopping point.</b></div>
</div>

<div data-ws-beat>
  <h3>Why the Junior track is terminal-based</h3>
  <p>Your Track I exit goal: <b>finish one real task or bug end-to-end with a terminal-based coding agent, without hand-patching its work in an editor.</b></p>
  <div class="ws-grid">
    <div class="ws-card"><b>Watching every edit</b><br>You nudge and hand-patch. The agent never has to be right on its own, and you never learn to specify the result precisely.</div>
    <div class="ws-card"><b>Driving the loop</b><br>You say what you want, name the files in scope, and name the check that proves success. You review evidence rather than keystrokes.</div>
  </div>
  <div class="ws-callout ws-track-pilot"><b class="h">It is a training constraint</b>Avoiding manual edits breaks line-by-line babysitting. You review the result through the verifier and <code>git diff</code>, which is exactly how you will review multiple agents later. Use your editor for inspection if you wish — not as a silent repair mechanism.</div>
</div>

<div data-ws-beat>
  <h3>Context rot &amp; attention dilution</h3>
  <p>Everything the agent has seen lives in one context window. Step through a long session to watch raw tool output fill it.</p>
  <div data-a1-ctx>
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin:.5rem 0">
      <button type="button" data-a1-prev>← Previous</button>
      <button type="button" data-a1-next>Next →</button>
    </div>
    <p style="margin:.2rem 0;min-height:1.4em"><small data-a1-hint></small></p>
    <p aria-live="polite"><b data-a1-step></b><br><code data-a1-label></code></p>
    <div data-a1-bar>
      <div data-a1-row style="display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .6rem;margin:.35rem 0">
        <span style="flex:0 0 100%;font-size:.8rem">Instructions <b data-a1-val></b></span>
        <div style="flex:1 1 0;min-width:0;background:var(--panel2);border-radius:6px;height:22px;overflow:hidden"><div data-a1-fill style="background:var(--teal);height:100%;transform:scaleX(0);transform-origin:left;transition:transform .4s"></div></div>
      </div>
      <div data-a1-row style="display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .6rem;margin:.35rem 0">
        <span style="flex:0 0 100%;font-size:.8rem">Conversation <b data-a1-val></b></span>
        <div style="flex:1 1 0;min-width:0;background:var(--panel2);border-radius:6px;height:22px;overflow:hidden"><div data-a1-fill style="background:var(--accent);height:100%;transform:scaleX(0);transform-origin:left;transition:transform .4s"></div></div>
      </div>
      <div data-a1-row style="display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .6rem;margin:.35rem 0">
        <span style="flex:0 0 100%;font-size:.8rem">Raw tool output <b data-a1-val></b></span>
        <div style="flex:1 1 0;min-width:0;background:var(--panel2);border-radius:6px;height:22px;overflow:hidden"><div data-a1-fill style="background:var(--red);height:100%;transform:scaleX(0);transform-origin:left;transition:transform .4s"></div></div>
      </div>
    </div>
    <div class="ws-grid" style="margin-top:.8rem">
      <div class="ws-card">Instructions share<br><b data-a1-share style="font-size:1.6rem"></b></div>
      <div class="ws-card">Signal-to-noise<br><b data-a1-snr style="font-size:1.6rem"></b></div>
      <div class="ws-card" data-a1-msg aria-live="polite"></div>
    </div>
    <p><small>Illustrative numbers, not measurements. Bar length = tokens in a 140K window; % = share of the window. Signal-to-noise = (instructions + ½ conversation) ÷ raw tool output.</small></p>
  </div>
  <div class="ws-callout ws-track-pilot"><b class="h">When to reset</b>If the agent starts ignoring rules it followed earlier, do not argue with a polluted window. Start a fresh session with your client's reset mechanism and re-state the goal plus the failing test. A clean 18K context beats a confused 140K one.</div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>Turn 40. You have pasted three 2,000-line build logs. The agent now edits files you told it not to touch. Do you (a) repeat the rule louder, or (b) something else?</p>
  <button>Reveal</button>
  <div data-ws-answer><b>Start fresh.</b> The rule is still there — it is just ~3% of the tokens in the window. Re-state the scope in two lines, point at the failing test, and only paste the <em>relevant</em> 20 log lines.</div>
</div>

<div data-ws-beat>
  <h3>Verifiers beat longer prompts</h3>
  <div class="ws-grid">
    <div class="ws-card"><b>Prose</b><br>"Be careful with null account ids, remember the edge cases…" — advice that gets diluted as the window fills, and the agent can believe it complied.</div>
    <div class="ws-card"><b>Verifier</b><br>A failing test, the build, the linter. Binary, cheap to re-run, impossible to argue with. It tells the loop exactly when to stop.</div>
  </div>
  <p>Strongest to weakest: failing repro test → unit / integration tests → build &amp; lint → a human reading it → nothing.</p>
  <div class="ws-callout ws-track-pilot"><b class="h">Author bias</b>An agent that planned, wrote and then reviews its own change in one window grades its own homework — it "remembers" what it meant to do. Verifiers and a <em>fresh-context</em> review (Track II) catch what the author cannot see.</div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>The agent broke the same edge case <b>twice</b>. Add a 30-line warning to your prompt — or a 6-line failing test?</p>
  <button>Reveal</button>
  <div data-ws-answer><b>The test.</b> Prose is a suggestion that competes for attention; a failing test is evidence the loop must resolve. It also keeps protecting the edge case long after this session is gone.</div>
</div>

<div data-ws-beat data-ws-stepper>
  <h3>Walkthrough: one bug, end-to-end, from the terminal</h3>
  <p>A worked example of the Track I exit goal. Launch your preferred coding agent in the repository, then use prompts like these.</p>
  <div data-ws-step><b>1 · Pin the bug with a repro test.</b>
<pre data-ws-copy="Write a failing unit test that reproduces BUG-412 (a null account id crashes resolve). Do not fix it yet.">> Write a failing unit test that reproduces BUG-412 (a null account id crashes resolve). Do not fix it yet.</pre>
  Expect: <code>1 failing</code> — good, the bug is now pinned by a verifier.</div>
  <div data-ws-step><b>2 · Scoped fix.</b>
<pre data-ws-copy="Fix only src/account/resolve.ts so the new test passes. Do not edit any other file.">> Fix only src/account/resolve.ts so the new test passes. Do not edit any other file.</pre>
  Naming the file in scope keeps the change small and reviewable.</div>
  <div data-ws-step><b>3 · Run the repository's own validation.</b>
<pre data-ws-copy="Run the repository's own test/validation task (check the task runner configuration or README) and report the result.">> Run the repository's own test/validation task (check the task runner configuration or README) and report the result.</pre>
  Use the repository's task, not an arbitrary toolchain command — it is what CI runs.</div>
  <div data-ws-step><b>4 · Review the diff yourself.</b>
<pre data-ws-copy>git status --short &amp;&amp; git --no-pager diff</pre>
  Run this directly in a separate terminal. Two paths — the fix and the new test — are expected. Then read the diff itself; anything else is a red flag.</div>
  <div data-ws-step><b>5 · Commit and open the pull request.</b>
<pre data-ws-copy='Commit as "fix(account): handle null account id" and open a pull request.'>> Commit as "fix(account): handle null account id" and open a pull request.</pre>
  Done — you specified and verified the change rather than silently repairing it.</div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>Step 4 shows <b>seven</b> changed paths, including a lockfile and a config you never mentioned. Tests pass. Ship it?</p>
  <button>Reveal</button>
  <div data-ws-answer><b>No — ask why first.</b> Green tests prove the bug is fixed, not that nothing else changed. Ask the agent to explain each extra file, revert the unrelated ones, and re-run validation. <code>git diff</code> is your review surface.</div>
</div>

<div data-ws-beat data-ws-poll>
  <h3>Poll: what most often derails your agent sessions today?</h3>
  <div class="ws-options">
    <button data-ws-option>Vague request — it solved the wrong problem</button>
    <button data-ws-option>No test or check — I could not tell if it worked</button>
    <button data-ws-option>Long session — it forgot earlier rules</button>
    <button data-ws-option>It touched files it should not have</button>
  </div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check yourself</h3>
  <p>An agent keeps "finishing" a task that still fails in CI. The most effective next move is…</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="More prose adds noise to an already busy window.">Add a longer, more detailed prompt</button>
    <button data-correct="true" data-feedback="Right — give the loop an objective stop condition it can run itself.">Make the CI failure reproducible locally as a test the agent must run</button>
    <button data-correct="false" data-feedback="Hand-patching every edit hides the specification and verification problem.">Take over and patch the implementation by hand</button>
  </div>
</div>
`,
  init: function (root) {
    var box = root.querySelector("[data-a1-ctx]");
    if (!box) return;
    var STAGES = [
      ["Turn 1 · 8K tokens in context", 8, [60, 30, 10], "Rules dominate attention."],
      ["Turn 12 · 52K tokens", 52, [12, 38, 50], "Tool output is crowding out your rules."],
      ["Turn 35 · 140K tokens", 140, [3, 27, 70], "Bloated: instructions are ~3% of the tokens in the window."],
      ["Fresh session · 18K tokens", 18, [40, 45, 15], "Restated goal + repro test: signal restored."]
    ];
    var prev = box.querySelector("[data-a1-prev]");
    var next = box.querySelector("[data-a1-next]");
    var fills = box.querySelectorAll("[data-a1-fill]");
    var vals = box.querySelectorAll("[data-a1-val]");
    var hint = box.querySelector("[data-a1-hint]");
    var MAX_TOKENS = 140;
    var cur = 0;
    function set(i) {
      cur = i;
      var s = STAGES[i];
      box.querySelector("[data-a1-step]").textContent = "Step " + (i + 1) + " of " + STAGES.length;
      box.querySelector("[data-a1-label]").textContent = s[0];
      for (var j = 0; j < fills.length; j++) {
        fills[j].style.transform = "scaleX(" + (s[2][j] * s[1] / MAX_TOKENS / 100).toFixed(3) + ")";
        vals[j].textContent = "· " + s[2][j] + "%";
      }
      box.querySelector("[data-a1-share]").textContent = s[2][0] + "%";
      box.querySelector("[data-a1-snr]").textContent = ((s[2][0] + s[2][1] * 0.5) / s[2][2]).toFixed(1) + "×";
      box.querySelector("[data-a1-msg]").textContent = s[3];
      var focused = document.activeElement;
      prev.disabled = i === 0;
      next.disabled = i === STAGES.length - 1;
      if (focused === prev && prev.disabled) next.focus();
      if (focused === next && next.disabled) prev.focus();
      var nextLabel = i < STAGES.length - 1 ? "Next: " + STAGES[i + 1][0] : "End of session";
      hint.textContent = nextLabel;
      prev.setAttribute("aria-label", i > 0 ? "Previous: " + STAGES[i - 1][0] : "Previous");
      next.setAttribute("aria-label", nextLabel);
    }
    prev.addEventListener("click", function () { if (cur > 0) set(cur - 1); });
    next.addEventListener("click", function () { if (cur < STAGES.length - 1) set(cur + 1); });
    set(0);
  }
});
