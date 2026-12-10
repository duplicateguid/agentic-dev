/* Section 04 (pilot) — a parent session, focused subagents and the files that define them.
   Product behaviour below was checked against the pages cited at the foot of the act (December 2026). */
(function () {
  "use strict";

  var FENCE = "---";
  var TIERS = ["haiku", "sonnet", "opus"];
  var EFFORTS = ["low", "medium", "high"];
  var READ_TOOLS = "Read, Grep, Glob";
  var WRITER = "implementer";
  var ROLE_ATTR = "data-a04-role";
  var OK = "ok", WARN = "warn", INFO = "info";
  var LEVELS = {};
  LEVELS[OK] = "Inspector: OK";
  LEVELS[WARN] = "Inspector: check this";
  LEVELS[INFO] = "Inspector: tip";
  var ROLES = {
    researcher: {
      desc: "Read-only investigation of a codebase question. Use first on any non-trivial bug; returns a short brief.",
      model: "haiku", effort: "low", readOnly: true,
      body: ["You investigate one question and change nothing.",
        "- Search widely, but return a brief of 15 lines or fewer.",
        "- A brief holds the root cause, the files that matter and an existing pattern to copy.",
        "- Say unknown rather than guess."]
    },
    planner: {
      desc: "Turns a research brief into an ordered plan with files and proof of done. Use before implementing.",
      model: "opus", effort: "medium", readOnly: true,
      body: ["You turn a research brief into a plan.",
        "- Return ordered steps, files to touch and a definition of done as your final report.",
        "- Name the test or command that proves each step.",
        "- List open questions instead of assuming answers."]
    },
    implementer: {
      desc: "Implements an approved plan and runs the repository's own tests. Use after the plan is approved.",
      model: "sonnet", effort: "medium", readOnly: false,
      body: ["You implement exactly the approved plan and nothing more.",
        "- Start from a failing test; write one if none exists.",
        "- Validate with the repository's own test or build task until it passes.",
        "- Stop and report if the plan is ambiguous; do not guess."]
    },
    reviewer: {
      desc: "Fresh-context review of a diff. Use after implementation, before integration.",
      model: "opus", effort: "high", readOnly: true, tools: "Read, Grep, Glob, Bash",
      body: ["You review a diff you did not write and change nothing.",
        "- Read only the brief and the diff against the base branch.",
        "- Use Bash only to read the diff and run tests.",
        "- Report findings as blocking or non-blocking, each with file and line.",
        "- Check edge cases and missing tests first; ignore style nits."]
    }
  };

  function preset(role) {
    var def = ROLES[role];
    return { model: def.model, effort: def.effort, readOnly: def.readOnly, isolate: false };
  }

  /* A role that is not limited to reading omits "tools", so it inherits everything. */
  function toolsFor(role, readOnly) { return readOnly ? ROLES[role].tools || READ_TOOLS : ""; }

  /* The text of .claude/agents/<role>.md for the chosen settings. */
  function renderRole(role, choice) {
    var def = ROLES[role];
    var tools = toolsFor(role, choice.readOnly);
    var lines = [FENCE, "name: " + role, "description: " + def.desc];
    if (tools) { lines.push("tools: " + tools); }
    lines.push("model: " + choice.model, "effort: " + choice.effort);
    if (choice.isolate) { lines.push("isolation: worktree"); }
    return lines.concat(FENCE, "", def.body).join("\n") + "\n";
  }

  function toolFindings(role, choice) {
    var writes = role === WRITER;
    if (writes && choice.readOnly) {
      return [[WARN, "An implementer without Edit and Write cannot implement. Untick the read-only box."]];
    }
    if (!writes && !choice.readOnly) {
      return [[WARN, "A " + role + " should not edit files. Without a tools line it inherits every tool, Edit and Write included."]];
    }
    return [];
  }

  function modelFindings(role, choice) {
    if (role === "reviewer" && choice.model === "haiku") {
      return [[WARN, "Review has no automatic verifier behind it, so Haiku is a risky default for judgment work."]];
    }
    if (role === "researcher" && choice.model === "opus" && choice.effort === "high") {
      return [[INFO, "Read-only search rarely needs Opus at high effort; Haiku keeps exploration affordable."]];
    }
    return [];
  }

  function isolationFindings(choice) {
    return choice.isolate ? [[INFO, "The worktree branches from the remote's default branch, not your session's HEAD " +
      "(with no remote, from local HEAD). Section 07 covers the fix."]] : [];
  }

  function inspectRole(role, choice) {
    var found = toolFindings(role, choice).concat(modelFindings(role, choice), isolationFindings(choice));
    return found.length ? found : [[OK, "Looks sound: clear purpose, deliberate tools, explicit model and effort."]];
  }

  function callout(finding) {
    return '<div class="ws-callout ws-track-pilot"><b class="h">' + LEVELS[finding[0]] + "</b>" + finding[1] + "</div>";
  }

  function wireBuilder(root) {
    var box = root.querySelector("[data-a04-builder]");
    if (!box) { return; }
    function part(name) { return box.querySelector("[data-a04-" + name + "]"); }
    var tabs = box.querySelectorAll("[" + ROLE_ATTR + "]");
    var fields = { model: part("model"), effort: part("effort"), readOnly: part("readonly"), isolate: part("isolate") };
    var current = tabs[0].getAttribute(ROLE_ATTR);

    function render() {
      var choice = {
        model: fields.model.value, effort: fields.effort.value,
        readOnly: fields.readOnly.checked, isolate: fields.isolate.checked
      };
      part("path").textContent = ".claude/agents/" + current + ".md";
      part("preview").textContent = renderRole(current, choice);
      part("inspect").innerHTML = inspectRole(current, choice).map(callout).join("");
    }

    function pick(role) {
      current = role;
      var choice = preset(role);
      fields.model.value = choice.model;
      fields.effort.value = choice.effort;
      fields.readOnly.checked = choice.readOnly;
      fields.isolate.checked = choice.isolate;
      tabs.forEach(function (t) {
        var on = t.getAttribute(ROLE_ATTR) === role;
        t.setAttribute("aria-selected", String(on));
        t.classList.toggle("on", on);
      });
      render();
    }

    tabs.forEach(function (t) { t.addEventListener("click", function () { pick(t.getAttribute(ROLE_ATTR)); }); });
    Object.keys(fields).forEach(function (key) { fields[key].addEventListener("change", render); });
    pick(current);
  }

  Workshop.registerAct({
    id: "act-04",
    order: 4,
    track: "pilot",
    trackGoal: true,
    title: "Coordinating subagents & custom roles",
    kicker: "Pilot exit — one parent session, several focused subagents, explicit role boundaries",
    minutes: 15,
    optional: false,
    lib: { TIERS: TIERS, EFFORTS: EFFORTS, ROLES: ROLES, preset: preset, renderRole: renderRole, inspectRole: inspectRole },
    html: String.raw`
<style>
.a04-tabs{display:flex;flex-wrap:wrap;gap:.4rem}
</style>

<div data-ws-beat>
  <h3>Why one session stops being enough</h3>
  <p>So far one Claude Code session has done the whole job. That works while the task fits in one head. On a harder bug, one context window ends up doing four jobs, and two of them sabotage the others:</p>
  <ul>
    <li><b>Research pollutes implementation.</b> Searching 30 files for the cause leaves pages of noise in context, and the edit is then reasoned over that noise.</li>
    <li><b>Self-review is author-biased.</b> The session that wrote the diff remembers what it meant, so it reads its intent and not its code.</li>
  </ul>
  <div class="ws-callout ws-track-pilot"><b class="h">The fix is structural, not a better prompt</b>Give each job its own <b>fresh context</b>. A <b>subagent</b> works in its own window and hands back only its result. Research returns a short brief, another agent implements, and a third, which never saw that conversation, reviews.</div>
</div>

<div data-ws-beat data-ws-poll>
  <h3>Quick poll: on your last multi-step bug, where did the agent go wrong first?</h3>
  <div class="ws-options">
    <button data-ws-option>Lost the thread after a lot of searching</button>
    <button data-ws-option>Fixed the symptom, not the cause</button>
    <button data-ws-option>Said "looks good" to its own broken diff</button>
    <button data-ws-option>It went fine — the task was small</button>
  </div>
</div>

<div data-ws-beat>
  <h3>What Claude Code gives you for this</h3>
  <table>
    <thead><tr><th>Need</th><th>In Claude Code</th></tr></thead>
    <tbody>
      <tr><td><b>Fresh context</b></td><td>A subagent starts with its own window: its role prompt, your CLAUDE.md files and git status, and the brief it is given. Not your conversation.</td></tr>
      <tr><td><b>Reusable roles</b></td><td>Markdown files in <code>.claude/agents/</code>.</td></tr>
      <tr><td><b>Separate working copies</b></td><td><code>isolation: worktree</code> gives a subagent its own git worktree, so parallel writers do not collide.</td></tr>
      <tr><td><b>No babysitting</b></td><td>Subagents can run in the background; the result comes back to the parent when it is done.</td></tr>
      <tr><td><b>Approval before edits</b></td><td>Plan mode (<code>/plan</code> or Shift+Tab) has Claude propose before it changes files.</td></tr>
      <tr><td><b>Handoffs that last</b></td><td>Briefs, plans, test output and <code>git diff</code> survive the chat scroll.</td></tr>
    </tbody>
  </table>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do? You paste the same role rules into every kickoff</h3>
  <p>Your research brief says "read-only, do not edit, keep it short". So does the next one. The review brief says "fresh eyes, list findings by severity". By the fifth you are trimming the rules to save typing. What is the better move?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>Write the role down once as a subagent file.</b> Rules repeated in every brief <b>drift</b>: each copy gets edited a little, and the agent you briefed in a hurry gets the weakest version. With a file, the brief only says <i>what</i> to do, never <i>how to behave</i>.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Anatomy of a subagent file</h3>
  <p>A Markdown file with YAML frontmatter; the body is the agent's system prompt. Put it in <code>.claude/agents/</code> to share it with the project, or <code>~/.claude/agents/</code> to keep it for yourself. Only <code>name</code> and <code>description</code> are required.</p>
  <table>
    <thead><tr><th>Field</th><th>What it decides</th></tr></thead>
    <tbody>
      <tr><td><code>name</code></td><td>What you and Claude call it. Required.</td></tr>
      <tr><td><code>description</code></td><td>When Claude should delegate to it. Required.</td></tr>
      <tr><td><code>tools</code></td><td>The tools it may use. Omit it and the agent inherits them all.</td></tr>
      <tr><td><code>model</code></td><td><code>haiku</code>, <code>sonnet</code>, <code>opus</code> and others. A model Claude passes for one call wins over the file.</td></tr>
      <tr><td><code>effort</code></td><td><code>low</code>, <code>medium</code>, <code>high</code> and above, where the model supports it.</td></tr>
      <tr><td><code>isolation</code></td><td><code>worktree</code> runs it in its own git worktree.</td></tr>
    </tbody>
  </table>
  <p>There are more fields; these are the ones this section uses. A misspelled field is ignored without an error, so copy names exactly. Call a role by name ("Use the reviewer subagent…") or pick it after typing <code>@</code>.</p>
  <p><code>tools</code> narrows what a role reaches for, but it is not a sandbox: a role with <code>Bash</code> can still change files. Rules that must hold belong in a hook.</p>
</div>

<div data-ws-beat>
  <h3>The Explore trap</h3>
  <p>Claude Code ships a built-in <b>Explore</b> subagent that Claude uses to search a codebase. It cannot edit or write files, but:</p>
  <ul>
    <li><b>It runs on your session's model.</b> In an Opus session, every search is an Opus search. (From a Fable session, subscription and Console accounts get Opus instead.)</li>
    <li><b>It skips your CLAUDE.md files</b> and the git status snapshot. So does the built-in Plan agent.</li>
  </ul>
  <p>Define your own subagent with the same name. It overrides the built-in, keeps its own <code>model</code>, and like any custom subagent it loads CLAUDE.md. Save this cheap scout as <code>.claude/agents/Explore.md</code>:</p>
<pre data-ws-copy>---
name: Explore
description: Read-only codebase search. Use to find files, symbols and call paths before any change.
tools: Read, Grep, Glob
model: haiku
effort: low
---

Search the codebase and change nothing.
Answer with file paths and line numbers in 15 lines or fewer.</pre>
  <p><small>Effort applies only on models that support it. The <code>haiku</code> alias resolves to one that does on the Anthropic API, but to Haiku 4.5, which does not list it, on several other providers.</small></p>
</div>

<div data-ws-beat>
  <h3>Build your own: the role-file builder</h3>
  <p>Pick a role, tune it, then copy the file to the path shown. The inspector flags common boundary and model-choice mistakes.</p>
  <div data-a04-builder>
    <div class="a04-tabs" role="tablist">
      <button type="button" role="tab" data-a04-role="researcher" aria-selected="true" class="on">researcher</button>
      <button type="button" role="tab" data-a04-role="planner" aria-selected="false">planner</button>
      <button type="button" role="tab" data-a04-role="implementer" aria-selected="false">implementer</button>
      <button type="button" role="tab" data-a04-role="reviewer" aria-selected="false">reviewer</button>
    </div>
    <p>
      <label>Model <select data-a04-model>
        <option>haiku</option>
        <option>sonnet</option>
        <option>opus</option>
      </select></label>
      &nbsp;<label>Effort <select data-a04-effort>
        <option>low</option><option>medium</option><option>high</option>
      </select></label>
      &nbsp;<label><input type="checkbox" data-a04-readonly> Limit tools to reading (no Edit or Write)</label>
      &nbsp;<label><input type="checkbox" data-a04-isolate> Own git worktree</label>
    </p>
    <p class="mono" data-a04-path></p>
    <pre data-ws-copy><code data-a04-preview></code></pre>
    <div data-a04-inspect aria-live="polite"></div>
  </div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: which reviewer actually removes author bias?</h3>
  <div class="ws-options">
    <button data-correct="false" data-feedback="Same session, same memory of intent — that is the bias you are trying to escape.">Ask the implementing session to "now review your work carefully"</button>
    <button data-correct="false" data-feedback="A fork inherits the whole conversation, intent and all. Name the reviewer subagent instead.">Ask Claude to fork the session and have the fork review it</button>
    <button data-correct="true" data-feedback="Right — a subagent with no implementation history sees only the brief and the diff.">The reviewer subagent, given only the brief and the diff</button>
    <button data-correct="false" data-feedback="A stronger model with the same polluted context still reads intent, not code.">The same session again, switched to Opus</button>
  </div>
</div>

<div data-ws-beat data-ws-stepper>
  <h3>Walkthrough: the hard practice bug, end to end</h3>
  <p>Work in your practice clone. Save the four role files from the builder, then run <code>task practice:test</code> to see the failing test for <code>practice/hard/</code>.</p>
  <div data-ws-step>
    <p><b>1 · Parent session (coordinator), Sonnet at medium effort.</b> It does <b>not</b> search or edit. It holds the goal and the definition of done and hands out the work. These flags apply to this session only.</p>
<p>Start on a branch of its own, so the bug stays on the branch you came from:</p>
<pre data-ws-copy>git switch -c pilot-hard</pre>
<pre data-ws-copy>claude --model sonnet --effort medium</pre>
<pre data-ws-copy>You coordinate; do not search or edit files yourself.
Goal: the failing test under practice/hard/ passes and no other test regresses.</pre>
  </div>
  <div data-ws-step>
    <p><b>2 · Researcher, Haiku, low.</b> The search noise stays in the subagent; the parent sees only the brief.</p>
<pre data-ws-copy>Use the researcher subagent to find why the test under practice/hard/ fails.
Return a brief of 15 lines or fewer.</pre>
  </div>
  <div data-ws-step>
    <p><b>3 · Planner, Opus, medium.</b> You read the plan and approve it before anything changes.</p>
<pre data-ws-copy>Use the planner subagent to turn that brief into a plan.
Show me the plan and wait for my approval.</pre>
  </div>
  <div data-ws-step>
    <p><b>4 · Implementer, Sonnet, medium.</b> It gets only the brief and the approved plan.</p>
<pre data-ws-copy>Use the implementer subagent with the brief and the approved plan.
It must run the repository's own test task.</pre>
  </div>
  <div data-ws-step>
    <p><b>5 · Reviewer, Opus, high.</b> A named subagent, not a fork: it has no author intent to remember. Ask it to look hard at the edge cases.</p>
<pre data-ws-copy>Use the reviewer subagent on the diff. Give it only the brief and the base branch, my-practice.</pre>
  </div>
  <div data-ws-step>
    <p><b>6 · Fix and finish.</b> Send blocking findings back to the implementer, then check the result yourself and commit.</p>
<pre data-ws-copy>Send the blocking findings to the implementer, then show me the final diff.</pre>
    <p>Then commit only the fix and switch back to the branch you started from (<code>my-practice</code> from Section 00), so the hard bug is there again for the capstone in Section 08:</p>
<pre data-ws-copy>git add practice/hard
git commit -m "fix: practice hard bug"
git switch my-practice</pre>
    <p><small>Stopped before committing? Run <code>task practice:reset</code> before you switch; it sets your work aside in a git stash.</small></p>
  </div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do? The reviewer says the spec is ambiguous</h3>
  <p>The reviewer reports: "The plan says to handle large inputs but not whether partial results are acceptable." Do you switch the implementer to a bigger model and retry?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>No — fix the spec, not the model.</b> Ambiguity is a defect in the instructions; a bigger model just guesses more confidently. Decide yourself or go back to the planner, update the plan, and re-run the implementer on it.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Your Pilot exit checkpoint</h3>
  <p>You are done with Pilot when you have, on the hard practice bug or a real one:</p>
  <ol>
    <li>Saved researcher, planner, implementer and reviewer files in <code>.claude/agents/</code>.</li>
    <li>Run them from a parent session with explicit briefs and an approved plan.</li>
    <li>Had a <b>fresh-context</b> reviewer inspect the diff before integration.</li>
    <li>Read the final diff yourself, run the repository's own tests and committed on <code>pilot-hard</code>, then switched back.</li>
  </ol>
  <p><small>Section 07 replaces <code>planner.md</code> and <code>reviewer.md</code> with fleet versions; that is expected.</small></p>
<pre data-ws-copy><span class="code-comment"># One kickoff for the parent: role behaviour lives in the role files</span>
Coordinate this bug with subagents; do not search or edit files yourself.
1. researcher: find the root cause; return a brief of 15 lines or fewer.
2. planner: turn the brief into an ordered plan; wait for my approval.
3. implementer: execute the approved plan; run the repository's own tests.
4. reviewer: inspect the diff against the brief with fresh context.
Report each handoff as it arrives.</pre>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>Cliffhanger: now do it for a whole story</h3>
  <p>Four subagents handled one bug. Next sprint the story has <b>eight tasks</b>, some parallel, some dependent. What breaks first?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <ul>
      <li><b>The parent drowns.</b> It is routing, merging and tracking dozens of handoffs, and context rot moves up one level.</li>
      <li><b>Roles drift.</b> Your files and your teammate's disagree on what "done" means.</li>
      <li><b>Cost runs away.</b> There is no shared rule for when a cheaper model is enough.</li>
      <li><b>State gets lost.</b> Which task is running, merged or forgotten? Who cleans up?</li>
    </ul>
    <div class="ws-callout ws-track-fleet"><b class="h">Fleet Commander</b>Next you make the same shape scale: shared standards, hard-edged roles, deliberate model selection, durable state, independent review and tidy cleanup.</div>
  </div>
  <p><small>Sources, checked December 2026: <a href="https://code.claude.com/docs/en/sub-agents" target="_blank" rel="noopener">subagents</a>, <a href="https://code.claude.com/docs/en/worktrees" target="_blank" rel="noopener">worktrees</a>, <a href="https://code.claude.com/docs/en/model-config" target="_blank" rel="noopener">model configuration</a>, <a href="https://code.claude.com/docs/en/permission-modes" target="_blank" rel="noopener">permission modes</a>.</small></p>
</div>
`,
    init: wireBuilder
  });
})();
