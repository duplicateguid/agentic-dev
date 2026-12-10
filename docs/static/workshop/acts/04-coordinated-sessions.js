/* Section 04 (pilot) — coordinated sessions and custom roles. */
Workshop.registerAct({
  id: "act-04",
  order: 4,
  track: "pilot",
  trackGoal: true,
  title: "Coordinating sessions & custom agent roles",
  kicker: "Track II — one parent session, several focused children, explicit role boundaries",
  minutes: 15,
  optional: false,
  html: String.raw`
<div data-ws-beat>
  <h3>Why one session stops being enough</h3>
  <p>In Track I you shipped a task in a single terminal session. That works while the task fits in one head. On a non-trivial bug, one window ends up doing four jobs — and two of them sabotage the others:</p>
  <ul>
    <li><b>Research pollutes implementation.</b> Searching 30 files to find the cause leaves thousands of tokens of noise in context. The edit you make afterwards is reasoned over that noise.</li>
    <li><b>Self-review is author-biased.</b> The agent that wrote the diff "remembers" what it meant, so it reads its intent, not its code. It approves the edge case it forgot.</li>
  </ul>
  <div class="ws-callout ws-track-pilot"><b class="h">The fix is structural, not a better prompt</b>Give each job its own <b>fresh context</b>. A research session returns a short brief; a different session implements; another — that never saw the implementation conversation — reviews.</div>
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
  <h3>Capabilities that make coordination work</h3>
  <p>Agent clients expose different subsets of these capabilities. You can coordinate manually when one is missing, but the handoff and verification burden moves back to you.</p>
  <table>
    <thead><tr><th>Capability</th><th>Why it matters for coordination</th></tr></thead>
    <tbody>
      <tr><td><b>Isolated working copies</b></td><td>Worktrees or equivalent isolation keep parallel children from trampling each other's files.</td></tr>
      <tr><td><b>Parent → child session tree</b></td><td>The parent delegates focused briefs and can see which research, implementation and review sessions belong together.</td></tr>
      <tr><td><b>Completion notification</b></td><td>The parent is woken when a child finishes — no busy polling or repeated status messages.</td></tr>
      <tr><td><b>Cross-session messaging</b></td><td>Children return evidence; the parent answers questions, corrects scope or routes review findings.</td></tr>
      <tr><td><b>Plan approval</b></td><td>A child can pause before writes while you approve or reject its proposed steps.</td></tr>
      <tr><td><b>Persistent artifacts and diffs</b></td><td>Briefs, plans, test output and diffs survive the chat scroll and become explicit handoffs.</td></tr>
      <tr><td><b>Archival or cleanup</b></td><td>Finished sessions and working copies are removed only after their outputs are consumed and recorded.</td></tr>
    </tbody>
  </table>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do? You paste the same role rules into every child kickoff</h3>
  <p>Your research child's kickoff says "read-only, do not edit files, return a short brief". So does the next one. The review child's says "fresh eyes, read-only, list findings by severity". By the fifth child you are trimming the rules to save typing. What is the better move?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>Write the role down once as a reusable custom role.</b> Rules repeated in every kickoff <b>drift</b>: each copy gets edited a little, and the child you briefed in a hurry gets the weakest version. A role definition is the single source of truth — the kickoff then only says <i>what</i> to do, never <i>how to behave</i>. The exact file format and discovery mechanism belong to your client.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Anatomy of a custom role</h3>
  <p>Whatever the host format, a useful role definition has five parts:</p>
  <ol>
    <li><b>Name and purpose:</b> when the role should be selected.</li>
    <li><b>Context and permissions:</b> what it may see and whether it may write.</li>
    <li><b>Model and effort:</b> the cheapest tier suitable for its judgment and verification profile.</li>
    <li><b>Boundaries:</b> what it must never do.</li>
    <li><b>Output contract:</b> the artifact or finding shape the next session needs.</li>
  </ol>
  <p class="mono">Illustrative role definition — adapt the fields to your client</p>
<pre data-ws-copy>role: reviewer
purpose: Fresh-context, read-only review after implementation
model_tier: reasoning
effort: high
permissions: read-only

Review a diff you did not write.
- Read the brief and the diff against the base branch only.
- Report findings as blocking / non-blocking, each with file:line.
- Check edge cases and missing tests first; ignore style nits.</pre>
  <div class="ws-callout ws-track-pilot"><b class="h">Keep it short</b>The purpose is what a coordinator reads to decide when to use the role — make it say <i>when</i>. The body states boundaries and output shape. Ten lines beat a page.</div>
</div>

<div data-ws-beat>
  <h3>Build your own: the role-definition inspector</h3>
  <p>Pick a role and tune it. The preview is an <b>illustrative configuration</b>, not a client-specific file to install. The inspector flags common boundary and model-choice mistakes.</p>
  <div data-a3-builder>
    <div class="ws-options" role="tablist" style="display:flex;flex-wrap:wrap;gap:.4rem">
      <button role="tab" data-a3-role="researcher" aria-selected="true" class="on">researcher</button>
      <button role="tab" data-a3-role="planner" aria-selected="false">planner</button>
      <button role="tab" data-a3-role="implementer" aria-selected="false">implementer</button>
      <button role="tab" data-a3-role="reviewer" aria-selected="false">reviewer</button>
    </div>
    <p>
      <label>Model tier <select data-a3-model>
        <option>fast</option>
        <option>efficient</option>
        <option>balanced</option>
        <option>reasoning</option>
      </select></label>
      &nbsp;<label>Effort <select data-a3-effort>
        <option>low</option><option>medium</option><option>high</option>
      </select></label>
      &nbsp;<label><input type="checkbox" data-a3-readonly> Read-only on repository files (handoff artifacts allowed)</label>
    </p>
    <p class="mono" data-a3-path></p>
    <pre data-ws-copy><code data-a3-preview></code></pre>
    <div data-a3-inspect></div>
  </div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: which reviewer actually removes author bias?</h3>
  <div class="ws-options">
    <button data-correct="false" data-feedback="Same session, same memory of intent — that is the bias you are trying to escape.">Ask the implementer session to "now review your work carefully"</button>
    <button data-correct="true" data-feedback="Right — a separate child with no implementation history sees only the brief and the diff.">A separate, read-only reviewer child that only sees the brief and the diff</button>
    <button data-correct="false" data-feedback="A bigger model with the same polluted context still reads intent, not code.">The implementer again, but on a bigger model</button>
  </div>
</div>

<div data-ws-beat data-ws-stepper>
  <h3>Walkthrough: one bug, end to end, with coordinated sessions</h3>
  <p><i>Bug: "Exports time out for accounts with more than 10k rows."</i> Map each step to the session and handoff mechanisms in your own client.</p>
  <div data-ws-step>
    <p><b>1 · Parent orchestrator.</b> Open a parent session on the repository. It does <b>not</b> search or edit. It restates the goal and definition of done ("exports of 50k rows finish; regression test added"), then delegates read-only research with a request for a short brief and completion notice.</p>
  </div>
  <div data-ws-step>
    <p><b>2 · Research child.</b> Read-only, ideally in its own working copy. It searches 30 files, reads the export service and paging helper, and returns a <b>15-line brief</b>: root cause, the two files that matter, and an existing paging pattern. The search noise stays in the child — the parent only sees the brief.</p>
  </div>
  <div data-ws-step>
    <p><b>3 · Plan child.</b> The planner turns the brief into a persistent plan artifact: steps, files, and the test that proves the fix. Review and approve that plan before implementation begins.</p>
  </div>
  <div data-ws-step>
    <p><b>4 · Implementation child.</b> The implementer gets <i>only</i> the plan and brief — a clean context. In an isolated working copy it writes the failing test first, applies the paging fix, runs the repository's own test task until green, and commits.</p>
  </div>
  <div data-ws-step>
    <p><b>5 · Fresh-context review child.</b> The reviewer never saw the implementation conversation. Reading just the brief and diff, it flags a blocking edge case: an export of <b>exactly</b> one page size returns an empty final page. It has no author intent to remember.</p>
  </div>
  <div data-ws-step>
    <p><b>6 · Fix, integrate, clean up.</b> The parent sends the finding back to implementation, which adds the boundary test and fixes it. After the pull request merges, record the evidence and clean up each child session and working copy only when nothing further is needed from it.</p>
  </div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do? The review child says "spec is ambiguous"</h3>
  <p>The reviewer reports: "The plan says 'handle large exports' but does not say whether partial results are acceptable on timeout." Do you switch the implementer to a bigger model and retry?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>No — fix the spec, not the model.</b> Ambiguity is a defect in the instructions; a bigger model just guesses more confidently. Go back to the planner (or decide yourself), update the plan with the answer, and re-run the implementer on the clarified plan.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Your Track II checkpoint</h3>
  <p>You are done with this track when you have, on a real task or bug:</p>
  <ol>
    <li>Defined reusable researcher, planner, implementer and reviewer roles in whatever form your client supports.</li>
    <li>Coordinated them through a parent session with explicit briefs and artifacts.</li>
    <li>Had a <b>fresh-context</b> reviewer inspect the diff before integration.</li>
    <li>Merged the result and cleaned up finished sessions after preserving their outputs.</li>
  </ol>
<pre data-ws-copy><span class="code-comment"># Example parent kickoff — role behaviour lives in the role definitions</span>
Coordinate this bug with separate sessions; do not search or edit yourself.
1. Research: find the root cause; return a brief of 15 lines or fewer.
2. Plan: turn the brief into an ordered plan; wait for my approval.
3. Implement: execute the approved plan; run the repository's own tests.
4. Review with fresh context: inspect the diff against the brief.
Notify me when each handoff is ready; clean up after its output is consumed.</pre>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>Cliffhanger: now do it for a whole story</h3>
  <p>Your setup handled one bug with four children. Next sprint the story has <b>eight tasks</b>, some parallel, some dependent. You would need dozens of sessions. What breaks first?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <ul>
      <li><b>The parent drowns.</b> It is now planning, routing, merging and tracking dozens of sessions — context rot moves up one level.</li>
      <li><b>Personas drift.</b> Your role definitions and your teammate's disagree on what "done" means.</li>
      <li><b>Cost runs away.</b> Every child uses your favourite big model — with no rule for when a cheaper one is enough.</li>
      <li><b>State gets lost.</b> Which child is running, merged, or forgotten? Who cleans up what?</li>
    </ul>
    <div class="ws-callout ws-track-fleet"><b class="h">Track III</b>Next you will make the same shape scale: shared standards, hard-edged roles, deterministic model selection, persistent state, independent review and fleet hygiene. These are design patterns, not assets you need to download.</div>
  </div>
</div>
`,
  init: function (root) {
    var box = root.querySelector("[data-a3-builder]");
    if (!box) return;
    var ROLES = {
      researcher: {
        desc: "Read-only investigation of a codebase question. Use first on any non-trivial bug; returns a short brief.",
        model: "fast", effort: "low", ro: true,
        body: ["Investigate a question and never open pull requests.",
          "- Search widely, but return a brief of 15 lines or fewer.",
          "- Brief = root cause, files that matter, an existing pattern to copy.",
          "- Say \"unknown\" rather than guess."]
      },
      planner: {
        desc: "Turns a research brief into an ordered plan with files and proof of done. Use before implementing.",
        model: "reasoning", effort: "medium", ro: true,
        body: ["Turn a research brief into a plan.",
          "- Write ordered steps, files touched and definition of done to a handoff artifact.",
          "- Name the test or command that proves each step.",
          "- List open questions instead of assuming answers."]
      },
      implementer: {
        desc: "Implements an approved plan in an isolated working copy and runs the repository's tests.",
        model: "balanced", effort: "medium", ro: false,
        body: ["Implement exactly the approved plan; nothing more.",
          "- Write the failing test first, then the fix.",
          "- Validate with the repository's own test/build task until green.",
          "- Stop and report if the plan is ambiguous; do not guess."]
      },
      reviewer: {
        desc: "Fresh-context, read-only review of a diff. Use after implementation, before integration.",
        model: "reasoning", effort: "high", ro: true,
        body: ["Review a diff you did not write.",
          "- Read only the brief and the diff against the base branch.",
          "- Report findings as blocking / non-blocking, each with file:line.",
          "- Check edge cases and missing tests first; ignore style nits."]
      }
    };
    var tabs = box.querySelectorAll("[data-a3-role]");
    var model = box.querySelector("[data-a3-model]");
    var effort = box.querySelector("[data-a3-effort]");
    var ro = box.querySelector("[data-a3-readonly]");
    var pre = box.querySelector("[data-a3-preview]");
    var path = box.querySelector("[data-a3-path]");
    var READ_ONLY_LINE = "Never edit repository files; write only agreed handoff artifacts.";
    var out = box.querySelector("[data-a3-inspect]");
    var current = "researcher";

    function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
    function kv(k, v) { return '<span class="code-key">' + k + '</span>: <span class="code-string">' + esc(v) + "</span>"; }

    function findings(r) {
      var f = [];
      var writes = r === "implementer";
      if (writes && ro.checked) f.push(["warn", "An implementer that cannot edit repository files cannot implement. Untick read-only."]);
      if (!writes && !ro.checked) f.push(["warn", "This role should not edit repository files. A " + r + " that writes code blurs the boundary that keeps its context clean."]);
      if (r === "reviewer" && model.value === "fast") f.push(["warn", "Review has no automatic verifier behind it — the fastest tier is a risky default for judgment work."]);
      if (r === "researcher" && model.value === "reasoning" && effort.value === "high") f.push(["info", "Read-only search rarely needs the deepest reasoning tier at high effort; a fast tier keeps exploration affordable."]);
      if (!f.length) f.push(["ok", "Looks sound: clear purpose, explicit boundaries, explicit model tier and effort."]);
      return f;
    }

    function render() {
      var r = ROLES[current];
      var body = r.body.slice();
      if (ro.checked) body.splice(1, 0, READ_ONLY_LINE);
      path.textContent = current + " role · illustrative, not a client-specific file";
      var lines = [
        kv("role", current), kv("purpose", r.desc), kv("model_tier", model.value), kv("effort", effort.value),
        kv("permissions", ro.checked ? "read-only" : "repository-write"), ""].concat(body.map(esc));
      pre.innerHTML = lines.join("\n");
      out.innerHTML = findings(current).map(function (x) {
        var label = x[0] === "ok" ? "Inspector: OK" : x[0] === "warn" ? "Inspector: check this" : "Inspector: tip";
        return '<div class="ws-callout ws-track-pilot"><b class="h">' + label + "</b>" + esc(x[1]) + "</div>";
      }).join("");
    }

    function pick(role) {
      current = role;
      var r = ROLES[role];
      model.value = r.model; effort.value = r.effort; ro.checked = r.ro;
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-a3-role") === role;
        t.setAttribute("aria-selected", String(on));
        t.classList.toggle("on", on);
      });
      render();
    }

    tabs.forEach(function (t) { t.addEventListener("click", function () { pick(t.getAttribute("data-a3-role")); }); });
    [model, effort, ro].forEach(function (el) { el.addEventListener("change", render); });
    pick(current);
  }
});
