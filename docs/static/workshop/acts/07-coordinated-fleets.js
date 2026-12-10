/* Section 07 (fleet) — generic roles, asynchronous coordination and fleet hygiene. */
Workshop.registerAct({
  id: "act-07",
  order: 7,
  track: "fleet",
  title: "Coordinated fleets & operational hygiene",
  kicker: "From isolated roles to a story-scale workflow that runs without babysitting",
  minutes: 12,
  optional: false,
  html: String.raw`
<div data-ws-beat>
  <h3>Why informal roles stop scaling</h3>
  <p>In Track II you defined a researcher, implementer and reviewer. That is the right first step. At story scale three things go wrong:</p>
  <ul>
    <li><b>Roles blur.</b> The session that coordinates also starts "just fixing one thing", and its context fills with code it should never have read.</li>
    <li><b>Standards leak.</b> Child sessions and nested sub-agents may not inherit the parent's guidance. Whatever the brief and role omit may never reach them.</li>
    <li><b>Name collisions.</b> Two roles called "reviewer" can have different permissions, models and definitions of done.</li>
  </ul>
  <div class="ws-callout ws-track-fleet"><b class="h">The idea</b>Use a small set of <b>hard-edged roles</b>, each with one job, explicit model defaults, clear output contracts and unambiguous names. Share the role design and version, then make every delegation brief self-contained.</div>
</div>

<div data-ws-beat>
  <h3>Five roles, five responsibilities</h3>
  <p>The model tiers below are illustrative starting points, not product requirements. Select against your own risk, verifier and cost constraints.</p>
  <table>
    <thead><tr><th>Role</th><th>Typical tier / effort</th><th>One job</th><th>Never</th></tr></thead>
    <tbody>
      <tr><td><b>Coordinator</b></td><td>balanced / medium</td><td>Own integration: delegate, steer, merge approved work, maintain state and run close-out checks</td><td>Plans, implements or reviews inline</td></tr>
      <tr><td><b>Planner</b></td><td>reasoning / medium; high for elevated risk</td><td>Maintain the plan, dependency graph, block descriptors and selection rationale</td><td>Writes production code or integrates its own plan</td></tr>
      <tr><td><b>Worker</b></td><td>balanced / medium; adjusted per block</td><td>Turn one well-scoped block into a verified, reviewable change</td><td>Edits a sibling block's owned files</td></tr>
      <tr><td><b>Review-loop coordinator</b></td><td>balanced / medium</td><td>Run implement → independent review → fix with a bounded cycle count</td><td>Implements, reviews and fixes in the same context</td></tr>
      <tr><td><b>Reviewer</b></td><td>reasoning / high for risky judgment</td><td>Review a diff against the brief and repository rubric without author context</td><td>Shares the implementation conversation</td></tr>
    </tbody>
  </table>
  <div class="ws-callout ws-track-fleet"><b class="h">Why the coordinator is not the deepest reasoner</b>Cost is driven by <i>context × calls × retries</i>. The coordinator lives longest and sees the most integration churn, so keep its context lean. Put deep reasoning in short-lived planner and reviewer sessions with clean handoffs.</div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: who writes the plan?</h3>
  <p>A coordinator receives a story with six tasks. Who decomposes it into blocks and records each block's model-selection inputs?</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="That mixes coordination and planning in one long-lived context, the boundary this design protects.">The coordinator, before delegating anything</button>
    <button data-correct="true" data-feedback="Right — a separate persistent planner owns decomposition and selection rationale; the coordinator integrates the approved plan.">A separate planner session</button>
    <button data-correct="false" data-feedback="Workers own one block; letting each redefine the story creates inconsistent dependencies and duplicated work.">Each worker, for its own task</button>
  </div>
</div>

<div data-ws-beat data-a6-topo>
  <h3>Story fleet: topology &amp; handoffs</h3>
  <p>Step through one story from prompt to the main branch. Each stage lights up the role that owns it and the artifact it hands on.</p>
  <div class="ws-grid" data-a6-nodes>
    <div class="ws-card" data-a6-node="user"><b>You</b><br><small>story prompt + authority</small></div>
    <div class="ws-card" data-a6-node="coord"><b>Coordinator</b><br><small>balanced / medium</small></div>
    <div class="ws-card" data-a6-node="plan"><b>Planner</b><br><small>reasoning / clean context</small></div>
    <div class="ws-card" data-a6-node="int"><b>Integration branch</b><br><small>one change set</small></div>
    <div class="ws-card" data-a6-node="w1"><b>Worker A</b><br><small>Block T1</small></div>
    <div class="ws-card" data-a6-node="w2"><b>Worker B</b><br><small>Block T2</small></div>
    <div class="ws-card" data-a6-node="q"><b>Queued</b><br><small>T3, T4 … dependencies</small></div>
    <div class="ws-card" data-a6-node="rev"><b>Reviewer</b><br><small>independent evidence</small></div>
    <div class="ws-card" data-a6-node="master"><b>Main branch</b><br><small>one integrated pull request</small></div>
  </div>
  <div class="ws-callout ws-track-fleet" data-a6-caption aria-live="polite"></div>
  <div class="ws-stepnav"><button data-a6-prev>← Back</button> <span data-a6-count></span> <button data-a6-next>Next →</button></div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do? CI is running on a worker pull request</h3>
  <p>A worker just pushed. Checks take about eight minutes. The obvious move is to keep the model in a blocking watch command until they finish.</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>Do not spend a reasoning loop waiting.</b> A foreground watch, sleep loop or repeated status poll adds calls without adding information.</p>
    <ol><li>Push and record the outstanding check.</li><li>Take <b>one</b> non-blocking reading.</li><li><b>Subscribe or schedule</b> a follow-up using your client's notification or automation capability.</li><li>Report the pending state and end the turn.</li></ol>
    <p>A coordinator can use one recurring reconcile, plus child-completion notifications, instead of separate polling loops for every worker. If your host cannot wake a session, make the pending check visible to the human rather than pretending it is complete.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Persistent task state is the fleet's memory</h3>
  <p>The coordinator ends turns while workers keep running. When it wakes, it should <b>query durable state</b>, not rely on conversational memory. A task/dependency table is one illustration; a structured plan or issue tracker can serve the same purpose.</p>
<pre data-ws-copy><span class="code-comment">-- Illustration: record work and cleanup when delegation begins</span>
INSERT INTO tasks (id, title, status) VALUES
  (<span class="code-string">'T1'</span>, <span class="code-string">'Adding retry policy'</span>, <span class="code-string">'pending'</span>),
  (<span class="code-string">'T1-merge'</span>, <span class="code-string">'Integrating T1'</span>, <span class="code-string">'pending'</span>),
  (<span class="code-string">'cleanup-T1'</span>, <span class="code-string">'Cleaning up T1 session'</span>, <span class="code-string">'pending'</span>);
INSERT INTO task_dependencies VALUES
  (<span class="code-string">'T1-merge'</span>, <span class="code-string">'T1'</span>),
  (<span class="code-string">'cleanup-T1'</span>, <span class="code-string">'T1-merge'</span>);

<span class="code-comment">-- Move to active only after evidence that work actually began</span>
UPDATE tasks SET status = <span class="code-string">'active'</span> WHERE id = <span class="code-string">'T1'</span>;</pre>
  <ul>
    <li>Create rows as pending; move them to active when work starts and done only when verified.</li>
    <li>A delegated block waiting for capacity is pending — a spawned session is not necessarily a started session.</li>
    <li>Record planner-output integration before cleaning up the planner.</li>
    <li>Cleanup is complete only after confirming the output is preserved and the session or working copy is gone.</li>
  </ul>
</div>

<div data-ws-beat>
  <h3>Fleet hygiene: five failure modes, five checks</h3>
  <div class="ws-grid">
    <div class="ws-card"><b>1 · Liveness</b><p>A spawned session is not a started one. Confirm actual turns, branch or artifact evidence before counting it as active.</p></div>
    <div class="ws-card"><b>2 · Resource capacity</b><p>Set concurrency and heavyweight-job limits appropriate to the machine. Prevent competing UI tests, builds or local services from interfering.</p></div>
    <div class="ws-card"><b>3 · Base freshness</b><p>Verify a dependency is present in the base <i>tree</i>, not merely that its pull request reports merged, before starting and integrating.</p></div>
    <div class="ws-card"><b>4 · Merge authority</b><p>Define who may merge worker changes and who may authorize the final integration. Require green checks, resolved findings and the expected head commit.</p></div>
    <div class="ws-card"><b>5 · Verified cleanup</b><p>Clean up a finished child only when its artifacts, reviews and integration evidence are no longer needed — and record that evidence.</p></div>
  </div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do? A worker went quiet</h3>
  <p>You delegated block T3 forty minutes ago. No commits, no pull request, and the task row says active.</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p>Check <b>liveness</b> first: is the session awaiting input, awaiting plan approval, errored, or never started? A worker blocked on a question looks exactly like a slow one from the task table.</p>
    <p>Answer or relay its question, or delegate again. If it hit ambiguity, that is a <b>spec defect</b>: refine the brief rather than automatically choosing a bigger model. Correct the state if it was never truly active.</p>
    <p>Define mechanical thresholds that fit your environment. For example: no meaningful activity within the expected launch window means failed to launch; no new activity across two reconcile ticks means stalled. Re-delegate once within capacity, then return the block to pending or involve a human. Status reports should cite evidence; otherwise report <b>unknown</b>.</p>
  </div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do? Every worker changed the release version</h3>
  <p>Three worker pull requests into the integration branch each update the same release manifest.</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>Stop and assign ownership.</b> A common policy is exactly one release-manifest change per integrated change set, owned by the final integration rather than each worker. The important principle is to choose one authority and make it explicit.</p>
    <p>Independent worker version bumps produce conflicts, skipped versions or a release decision made accidentally by whichever worker merges last.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Close-out: audit selection against reality</h3>
  <p>Every block was assigned a model tier and effort for a reason. The close-out audit compares that expectation with what actually ran:</p>
  <ul>
    <li>Wait until children are idle or cleaned up and integration evidence is available.</li>
    <li>Match each block to its delegation record and session telemetry using a stable block id.</li>
    <li>Report expected versus actual tier and effort, retries, unmatched delegations and cost where available.</li>
    <li>Fix discrepancies or record a justified override. Never replace missing evidence with a hand-written success claim.</li>
  </ul>
  <div class="ws-callout ws-track-fleet"><b class="h">Why it matters</b>Recorded intent is not proof of execution. If a delegation omits model or effort and silently inherits a default, the plan's cost and risk story is fiction. An audit makes that visible.</div>
</div>

<div data-ws-beat data-ws-optional>
  <h3>Design exercise: rehearsal without a fleet</h3>
  <p>Choose a three-block story and draw its coordinator, planner, workers and reviewer. For every arrow, write the artifact and evidence handed over. Then answer:</p>
  <ol>
    <li>What wakes the coordinator when a worker finishes?</li>
    <li>Where is pending/active/done state stored?</li>
    <li>Which role may merge each kind of change?</li>
    <li>What evidence permits session and working-copy cleanup?</li>
    <li>How will you compare selected and actual model tiers?</li>
  </ol>
  <p>If any answer is "the agent will remember", replace it with durable state or an explicit handoff.</p>
</div>
`,
  init: function (root) {
    var box = root.querySelector("[data-a6-topo]");
    if (!box) return;
    var stages = [
      [["user", "coord"], "You give the story to the coordinator, including your integration authority and definition of done. Its inline work is steering, state and integration — not implementation."],
      [["coord", "plan"], "First handoff: a separate planner writes the ordered plan, dependency graph and block descriptors, then records model-selection rationale. The coordinator records plan integration and planner cleanup before any worker starts."],
      [["coord", "int"], "After plan approval, the coordinator creates or adopts the integration branch from the expected base. Outstanding follow-ups now live in durable state."],
      [["coord", "w1", "w2", "q"], "Workers receive self-contained briefs with explicit model tier, effort, scope and verifier. T3 and T4 remain pending until dependencies and capacity allow them."],
      [["w1", "w2", "int"], "Each worker opens a change into the integration branch, never directly into the main branch. Completion notifications wake the coordinator where supported."],
      [["coord", "int", "q"], "On green required checks and resolved findings, the authorized coordinator integrates the expected head, updates durable state, cleans up the finished child and starts the next eligible block."],
      [["rev", "int"], "Blocks marked for independent review get a fresh-context pass against the brief and diff. Findings become new planned blocks; a bounded review loop may instead run before that block is integrated."],
      [["int", "master", "coord"], "One integrated pull request carries the complete change set and any single-owner release update. It becomes ready only when required reviews and validation finish; final merge follows your team's authority rules."],
      [["coord", "master"], "Close-out compares expected versus actual model selection, validation and cleanup evidence. Only then is the fleet done."]
    ];
    var nodes = box.querySelectorAll("[data-a6-node]");
    var cap = box.querySelector("[data-a6-caption]");
    var count = box.querySelector("[data-a6-count]");
    var i = 0;
    function render() {
      var on = stages[i][0];
      nodes.forEach(function (n) {
        var active = on.indexOf(n.getAttribute("data-a6-node")) >= 0;
        n.style.outline = active ? "2px solid var(--ws-track-fleet)" : "";
        n.style.opacity = active ? "1" : ".45";
      });
      cap.textContent = stages[i][1];
      count.textContent = "Stage " + (i + 1) + " / " + stages.length;
    }
    box.querySelector("[data-a6-prev]").addEventListener("click", function () { if (i > 0) { i--; render(); } });
    box.querySelector("[data-a6-next]").addEventListener("click", function () { if (i < stages.length - 1) { i++; render(); } });
    render();
  }
});
