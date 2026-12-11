/* Section 07 (fleet) — subagents and git worktrees as a coordinated fleet; agent teams as an option.
   Claims checked against https://code.claude.com/docs/en/sub-agents, /worktrees, /agent-teams and
   /common-workflows. The star map is data plus pure helpers (exposed as def.starMap) so tests can run it. */
(function () {
  var ON = "on";
  var STAGE_PREFIX = "Stage ";
  var MAP_LABEL = "Star map of the story fleet: you, coordinator, planner, workers, queue, reviewer, integration branch and main, joined by jump routes";

  /* Two layouts of the same stars: landscape, and portrait for a narrow beat. CSS shows one of them.
     The portrait viewBox is no wider than the beat's content box on a 390px phone, so text keeps its size. */
  var STAR_MAP = {
    layouts: {
      wide: {
        width: 720,
        height: 380,
        at: {
          user: [70, 200], coord: [220, 200], plan: [220, 70], w1: [380, 70], w2: [530, 70],
          int: [440, 200], q: [330, 320], rev: [560, 320], main: [650, 200]
        },
        dust: [[30, 40], [120, 120], [300, 150], [470, 140], [610, 110], [690, 40], [100, 330], [250, 280], [450, 360], [690, 330]]
      },
      tall: {
        width: 320,
        height: 510,
        at: {
          user: [80, 40], plan: [240, 40], coord: [80, 140], q: [240, 140], w1: [80, 250], w2: [240, 250],
          int: [160, 360], rev: [70, 460], main: [240, 460]
        },
        dust: [[20, 90], [165, 70], [300, 100], [160, 200], [20, 310], [295, 320], [160, 440], [300, 500], [20, 505]]
      }
    },
    nodes: [
      { id: "user", label: "You", sub: "story + authority" },
      { id: "coord", label: "Coordinator", sub: "Sonnet / medium" },
      { id: "plan", label: "Planner", sub: "Opus / medium" },
      { id: "w1", label: "Worker A", sub: "block T1 · worktree" },
      { id: "w2", label: "Worker B", sub: "block T2 · worktree" },
      { id: "int", label: "Integration branch", sub: "story/42" },
      { id: "q", label: "Queue", sub: "T3, T4 pending" },
      { id: "rev", label: "Reviewer", sub: "Opus / high" },
      { id: "main", label: "main", sub: "one integrated change" }
    ],
    routes: [
      ["user", "coord"], ["coord", "plan"], ["coord", "int"], ["coord", "w1"], ["coord", "w2"],
      ["coord", "q"], ["w1", "int"], ["w2", "int"], ["rev", "int"], ["int", "main"]
    ],
    stages: [
      { nodes: ["user", "coord"], routes: ["user-coord"],
        text: "You hand the story to the coordinator (Sonnet / medium) with your definition of done and merge authority. Its own work is steering, state and integration: it never plans, implements or reviews inline." },
      { nodes: ["coord", "plan"], routes: ["coord-plan"],
        text: "First jump: a separate planner (Opus / medium) writes the plan file: blocks, owned paths, dependencies, verifier, model and effort per block. The coordinator adopts it as written and sends ambiguity back." },
      { nodes: ["coord", "int"], routes: ["coord-int"],
        text: "The coordinator creates story/42 from main and keeps it checked out in its own checkout. It is the one branch every block is cut from and merged back into." },
      { nodes: ["coord", "w1", "w2", "q"], routes: ["coord-w1", "coord-w2", "coord-q"],
        text: "Workers launch as background subagents with isolation: worktree and an explicit model and effort. T3 and T4 wait in the queue until their dependencies are integrated and a slot is free." },
      { nodes: ["w1", "w2", "int"], routes: ["w1-int", "w2-int"],
        text: "Each worker's first command cuts its block branch from story/42 with git switch -c and checks the base, then it commits there. A completion notification wakes the coordinator; nobody polls." },
      { nodes: ["coord", "int", "q"], routes: ["coord-int", "coord-q"],
        text: "Gate, then integrate: validation passes, the diff touches only owned paths, the head is the one reviewed. A fast-forward merge into story/42, a status update, and the next queued block starts." },
      { nodes: ["rev", "int"], routes: ["rev-int"],
        text: "A reviewer (Opus / high) with no author context reviews each risky block against its brief. Findings become new blocks, or a review-loop coordinator (Sonnet / medium) runs a bounded fix loop." },
      { nodes: ["int", "main", "coord"], routes: ["int-main"],
        text: "One integrated change goes from story/42 to main, carrying the single release-version change. Merging it is your call, not the coordinator's." },
      { nodes: ["coord", "main"], routes: [],
        text: "Close-out: compare each block's planned model and effort with what ran, confirm every block has validation and review evidence, then remove the worktrees. Only then is the fleet done." }
    ]
  };

  function routeKey(route) { return route[0] + "-" + route[1]; }

  function clampStage(index, count) {
    if (count < 1) { return 0; }
    return Math.max(0, Math.min(count - 1, index));
  }

  function lookup(ids) {
    var set = {};
    ids.forEach(function (id) { set[id] = true; });
    return set;
  }

  /* Which stars and routes are lit at a stage, its caption and its counter text. */
  function stageState(map, index) {
    var i = clampStage(index, map.stages.length);
    var stage = map.stages[i];
    return {
      index: i,
      nodes: lookup(stage.nodes),
      routes: lookup(stage.routes),
      caption: stage.text,
      counter: STAGE_PREFIX + (i + 1) + " / " + map.stages.length
    };
  }

  function escapeText(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function routeSvg(at, route) {
    var a = at[route[0]], b = at[route[1]];
    return '<line class="f7-route" data-f7-route="' + routeKey(route) + '" x1="' + a[0] + '" y1="' + a[1] +
      '" x2="' + b[0] + '" y2="' + b[1] + '"></line>';
  }

  function starSvg(node, point) {
    return '<g class="f7-star" data-f7-node="' + node.id + '" transform="translate(' + point[0] + " " + point[1] + ')">' +
      '<circle r="9"></circle><text y="-17">' + escapeText(node.label) + '</text>' +
      '<text class="f7-sub" y="29">' + escapeText(node.sub) + "</text></g>";
  }

  function layoutSvg(map, name) {
    var layout = map.layouts[name];
    var dust = layout.dust.map(function (p) { return '<circle class="f7-dust" cx="' + p[0] + '" cy="' + p[1] + '" r="1.6"></circle>'; });
    var routes = map.routes.map(function (r) { return routeSvg(layout.at, r); });
    var stars = map.nodes.map(function (n) { return starSvg(n, layout.at[n.id]); });
    return '<svg class="f7-map f7-' + name + '" viewBox="0 0 ' + layout.width + " " + layout.height +
      '" role="img" aria-label="' + MAP_LABEL + '">' + dust.join("") + routes.join("") + stars.join("") + "</svg>";
  }

  function renderStarMap(map) {
    return Object.keys(map.layouts).map(function (name) { return layoutSvg(map, name); }).join("");
  }

  function paint(box, state) {
    box.querySelectorAll("[data-f7-node]").forEach(function (n) {
      n.classList.toggle(ON, state.nodes[n.getAttribute("data-f7-node")] === true);
    });
    box.querySelectorAll("[data-f7-route]").forEach(function (r) {
      r.classList.toggle(ON, state.routes[r.getAttribute("data-f7-route")] === true);
    });
    box.querySelector("[data-f7-caption]").textContent = state.caption;
    box.querySelector("[data-f7-count]").textContent = state.counter;
  }

  Workshop.registerAct({
    id: "act-07",
    order: 7,
    track: "fleet",
    title: "Coordinated fleets: subagents, worktrees & hygiene",
    kicker: "From a few focused agents to a story-scale fleet that runs without babysitting",
    minutes: 13,
    optional: false,
    starMap: {
      data: STAR_MAP,
      routeKey: routeKey,
      clampStage: clampStage,
      stageState: stageState,
      render: renderStarMap,
      escapeText: escapeText
    },
    html: String.raw`
<style>
  .f7-map{display:block;width:100%;height:auto;margin:.4rem 0;border-radius:10px;border:1px solid var(--line);background:radial-gradient(ellipse at 30% 40%,color-mix(in srgb,var(--ws-track-fleet) 14%,var(--panel2)),var(--panel2) 70%)}
  .f7-dust{fill:var(--mute);opacity:.5}
  .f7-route{stroke:var(--line);stroke-width:2;stroke-dasharray:4 6;transition:stroke .2s}
  .f7-route.on{stroke:var(--ws-track-fleet);stroke-width:3;stroke-dasharray:none}
  .f7-star circle{fill:var(--panel);stroke:var(--mute);stroke-width:2;transition:fill .2s,stroke .2s,opacity .2s}
  .f7-star:not(.on) circle{opacity:.75}
  .f7-star.on circle{fill:var(--ws-track-fleet);stroke:var(--ws-track-fleet)}
  .f7-star text{fill:var(--mute);font-size:14px;font-weight:600;text-anchor:middle;paint-order:stroke;stroke:var(--panel2);stroke-width:3px;stroke-linejoin:round}
  .f7-star.on text{fill:var(--ink)}
  .f7-star text.f7-sub{fill:var(--mute);font-size:12px;font-weight:400}
  .f7-map.f7-tall{display:none}
  @container (max-width:34rem){.f7-map.f7-wide{display:none}.f7-map.f7-tall{display:block;max-width:22rem;margin-inline:auto}}
  .f7-src{font-size:.8rem;color:var(--mute)}
</style>

<div data-ws-beat>
  <h3>Why informal roles stop scaling</h3>
  <p>In Pilot you ran a researcher, an implementer and a reviewer for one bug. That is the right first step. At story scale three things go wrong:</p>
  <ul>
    <li><b>Roles blur.</b> The session that coordinates starts "just fixing one thing", and its context fills with code it should never have read.</li>
    <li><b>Context does not travel.</b> Every subagent starts fresh: your <code>CLAUDE.md</code> reaches most of them, but the conversation never does. Whatever the brief omits, the worker never knows.</li>
    <li><b>Name collisions.</b> Agent definitions resolve by scope: managed settings, then <code>--agents</code>, then the project's <code>.claude/agents/</code>, then your <code>~/.claude/agents/</code>, then plugins. A project <code>reviewer</code> takes precedence over your own <code>reviewer</code>.</li>
  </ul>
  <div class="ws-callout ws-track-fleet"><b class="h">The idea</b>A small set of <b>hard-edged roles</b>, each defined once in <code>.claude/agents/</code> with one job, a model, an effort and an output contract. Workers get their own git worktree so parallel edits never collide.</div>
</div>

<div data-ws-beat>
  <h3>The main path: subagents and git worktrees</h3>
  <div class="ws-tablewrap"><table>
    <thead><tr><th>Shape</th><th>How</th><th>Use it for</th></tr></thead>
    <tbody>
      <tr><td><b>Subagent, same checkout</b></td><td>A definition in <code>.claude/agents/</code>, or "use a subagent to investigate…"</td><td>Read-only research and review: only the findings come back to your context</td></tr>
      <tr><td><b>Subagent in its own worktree</b></td><td><code>isolation: worktree</code> in the definition</td><td>Parallel implementation blocks that must not trample each other's files</td></tr>
      <tr><td><b>Parallel session you drive</b></td><td><code>claude --worktree &lt;name&gt;</code>, or <code>git worktree add</code> then <code>claude</code></td><td>A long-lived worker you want to watch and steer yourself</td></tr>
      <tr><td><b>Agent team</b> (experimental)</td><td>Opt-in setting; see the optional beat at the end</td><td>Research and review where teammates must challenge each other</td></tr>
    </tbody>
  </table></div>
  <p>Subagents from your main conversation start in the background by default and report back with a completion notification in a later turn, and they can nest up to three layers deep. That is everything a coordinator needs. Keep agent teams off while you run a worktree fleet: with teams on, a worker can launch as a teammate in your own checkout (see the optional beat at the end).</p>
  <p class="f7-src">Sources: Claude Code docs: <a href="https://code.claude.com/docs/en/sub-agents" target="_blank" rel="noopener">subagents</a>, <a href="https://code.claude.com/docs/en/common-workflows" target="_blank" rel="noopener">common workflows</a> ("Run parallel sessions with worktrees", "Delegate research to subagents").</p>
</div>

<div data-ws-beat>
  <h3>Five roles, five responsibilities</h3>
  <table>
    <thead><tr><th>Role</th><th>Model / effort</th><th>One job</th><th>Never</th></tr></thead>
    <tbody>
      <tr><td><b>Coordinator</b></td><td>Sonnet / medium</td><td>Owns integration: delegates, gates, merges approved blocks, keeps state, runs the close-out</td><td>Plans, implements or reviews inline</td></tr>
      <tr><td><b>Planner</b></td><td>Opus / medium; high for elevated risk</td><td>Writes the plan: blocks, dependencies, owned paths, verifier, model and effort per block</td><td>Writes production code or integrates its own plan</td></tr>
      <tr><td><b>Worker</b></td><td>Sonnet / medium; set per block from the plan</td><td>Turns one block into a verified commit on its own branch</td><td>Edits a sibling block's owned files</td></tr>
      <tr><td><b>Review-loop coordinator</b></td><td>Sonnet / medium</td><td>Runs implement → independent review → fix, with a bounded number of cycles</td><td>Implements, reviews or fixes in its own context</td></tr>
      <tr><td><b>Reviewer</b></td><td>Opus / high</td><td>Reviews a diff against its brief with no author context</td><td>Shares the implementation conversation</td></tr>
    </tbody>
  </table>
  <div class="ws-callout ws-track-fleet"><b class="h">Why the coordinator is the cheap model</b>Cost is driven by <i>context × calls × retries</i>. The coordinator lives longest and sees the most integration churn, so it runs on Sonnet at medium effort. Deep reasoning goes to short-lived Opus sessions, the planner and the reviewer, that start with a clean context and hand back a small artifact.</div>
</div>

<div data-ws-beat>
  <h3>Role definitions you can copy</h3>
  <p>Save each as a file in <code>.claude/agents/</code>. The coordinator passes a model and effort on every delegation; a per-call model wins over the definition's, so the definition is the fallback, not the decision.</p>
  <h4>.claude/agents/fleet-worker.md</h4>
<pre data-ws-copy>---
name: fleet-worker
description: Implements exactly one approved block of a plan in its own git worktree and hands back a verified commit. Use for every implementation block a coordinator delegates.
model: sonnet
effort: medium
isolation: worktree
---

You implement one block. Your brief names the block id, goal, owned paths,
integration branch, verifier, model and effort.

1. Before any edit, cut your block branch from the integration branch,
   whatever commit your worktree started on, then confirm the base:
   git switch -c block/&lt;id&gt; &lt;integration-branch&gt;
   git merge-base --is-ancestor &lt;integration-branch&gt; HEAD
   If either command fails, stop and report "stale base".
2. Edit only the owned paths. Anything else is an escalation, not a fix.
3. Run the repository's validation task and quote its exact result.
4. Commit on your block branch. Hand back: commits, validation result,
   anything unverified, open questions.</pre>
  <h4>.claude/agents/reviewer.md</h4>
<pre data-ws-copy>---
name: reviewer
description: Reviews a diff against its brief with no access to the author's conversation. Use after a block passes validation and before it is integrated.
tools: Read, Grep, Glob, Bash
model: opus
effort: high
---

Review the diff your brief names (for example git diff story/42...block/t2)
against the brief's goal, owned paths and verifier. Do not edit files.
Report each finding as: file and line, what is wrong, why it matters, severity.
End with exactly one verdict: "ready" or "changes needed".</pre>
  <details class="ws-drawer"><summary>Coordinator and planner definitions</summary>
<pre data-ws-copy>---
name: coordinator
description: Runs an approved, block-decomposed plan. Delegates, gates and integrates; never plans, implements or reviews inline.
model: sonnet
effort: medium
---

You coordinate. You never plan, implement or review in your own context.
- The plan comes from the planner. Adopt it as written; send ambiguity back.
- Delegate each block to fleet-worker with the model and effort the plan names.
- Gate each block: validation passes, the diff touches only owned paths,
  and the reviewer's verdict is "ready" where the plan asks for review.
- Integrate with git merge --ff-only into the integration branch, in your own
  checkout. Merging the integration branch into main needs the user.
- Keep the plan's status table live. Never wait on CI inside a turn.</pre>
<pre data-ws-copy>---
name: planner
description: Turns a story into a plan of independent blocks with owned paths, dependencies, verifier, model and effort per block. Use before any implementation starts.
tools: Read, Grep, Glob, Write
model: opus
effort: medium
---

Write the plan to the file your brief names; change no other file.
For every block record: id, title, owned paths, dependencies, definition of
done, verifier, model and effort with a one-line rationale, and whether it
needs independent review. Prefer independent blocks over chains.
Record anything ambiguous as a question, never as a guess.</pre>
    <p>Run the coordinator as your main session, so it takes on that definition's model and tool restrictions: <code>claude --agent coordinator</code>.</p>
  </details>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: who writes the plan?</h3>
  <p>A coordinator receives a story with six tasks. Who decomposes it into blocks and records each block's model and effort?</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="That mixes planning into the longest-lived context in the fleet, the boundary this design protects.">The coordinator, before delegating anything</button>
    <button data-correct="true" data-feedback="Right: a separate Opus planner owns decomposition and selection rationale; the Sonnet coordinator adopts and integrates the plan.">A separate planner subagent</button>
    <button data-correct="false" data-feedback="Workers own one block each; letting each reshape the story creates inconsistent dependencies and duplicated work.">Each worker, for its own task</button>
  </div>
</div>

<div data-ws-beat data-f7-starmap>
  <h3>Story fleet: the star map</h3>
  <p>Step through one story from prompt to <code>main</code>. Each stage lights the stars that act and the jump routes the work travels.</p>
  <div data-f7-map></div>
  <div class="ws-callout ws-track-fleet" data-f7-caption aria-live="polite"></div>
  <div class="ws-stepnav"><button type="button" data-f7-prev>← Back</button> <span class="mono" data-f7-count></span> <button type="button" data-f7-next>Next →</button></div>
</div>

<div data-ws-beat>
  <h3>Trap: with a remote, an isolated worker starts from main, not from your integration branch</h3>
  <p><code>isolation: worktree</code> gives a subagent its own checkout. By default (<code>worktree.baseRef</code> is <code>"fresh"</code>) that checkout branches from the repository's <b>default branch on the remote</b> (<code>origin/HEAD</code>, usually <code>main</code>), <b>not from the parent session's HEAD</b>. It falls back to your local HEAD only when no remote is configured, or when <code>origin/HEAD</code> is not cached locally and can't be fetched.</p>
  <p>Why it breaks integration flows: you merged T1 into <code>story/42</code>, and T2 depends on T1. T2's worktree starts from <code>main</code>, so T1 is missing. Its tests fail for reasons unrelated to T2, or the worker re-implements T1 and its merge conflicts. Without a remote the same fleet happens to work, so the trap appears the day you push the repository.</p>
  <ol>
    <li><b>Cut the block branch explicitly.</b> Make it the worker's first command, so the base never depends on where the worktree started. The <code>fleet-worker</code> definition above does this:
<pre data-ws-copy>git switch -c block/t2 story/42
git merge-base --is-ancestor story/42 HEAD</pre></li>
    <li><b>Or branch every worktree from HEAD.</b> Set <code>baseRef</code> to <code>"head"</code> in <code>.claude/settings.json</code> and run the coordinator from a checkout that has the integration branch checked out. Inside a worktree, <code>"head"</code> means that worktree's HEAD. The setting cannot name a branch.
<pre data-ws-copy>{
  "worktree": {
    "baseRef": "head"
  }
}</pre></li>
    <li><b>Or create the worktree yourself</b> for a worker you drive:
<pre data-ws-copy>git worktree add ../story-42-t2 -b block/t2 story/42
cd ../story-42-t2 &amp;&amp; claude</pre></li>
  </ol>
  <p>Whichever you choose, the base check stays: a dependency is present when it is in the base <i>tree</i>, not when its merge was reported.</p>
  <div class="ws-callout ws-track-fleet"><b class="h">Related</b>An isolated subagent takes its <code>CLAUDE.md</code> and rules from your main conversation, not from its worktree's branch. A standards change committed only on <code>story/42</code> does not reach it until the main checkout has it.</div>
  <p class="f7-src">Sources: Claude Code docs: <a href="https://code.claude.com/docs/en/sub-agents" target="_blank" rel="noopener">subagents</a> (<code>isolation</code> field) and <a href="https://code.claude.com/docs/en/worktrees" target="_blank" rel="noopener">worktrees</a> ("Choose the base branch", "Isolate subagents with worktrees").</p>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: where does T2's worktree start?</h3>
  <p>The coordinator's checkout is on <code>story/42</code>, which already holds T1. It delegates T2 to a worker with <code>isolation: worktree</code>. Settings are default and the repository has a remote. Before the worker runs any command, which commit is its worktree on?</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="That needs worktree.baseRef set to &quot;head&quot;. The default is &quot;fresh&quot;.">At story/42, with T1</button>
    <button data-correct="true" data-feedback="Right: the default branches from the remote's default branch, so T1 is missing until you set baseRef to &quot;head&quot; or create the worktree yourself.">At the remote's default branch, usually main, without T1</button>
    <button data-correct="false" data-feedback="There is no such option; the base is either the default branch or, with baseRef &quot;head&quot;, the current HEAD.">At the last commit the coordinator merged anywhere</button>
  </div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do? CI is running on a worker's pull request</h3>
  <p>A worker just pushed. Checks take about eight minutes. The obvious next command is <code>gh pr checks --watch</code>.</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>Don't.</b> A foreground wait spends a model doing nothing. The same violation is spelled <code>sleep</code>, a <code>while</code> loop or a long timeout on a status command.</p>
    <ol><li>Push and record the pending check in the plan's status table.</li><li>Take <b>one</b> non-blocking reading: <code>gh pr checks</code>.</li><li><b>Schedule</b> the follow-up: <code>/loop</code> in an open CLI session, or a desktop or cloud scheduled task.</li><li>Report what is pending and end the turn.</li></ol>
    <p>Your own background subagents need no polling at all: each one's result reaches the coordinator as a completion notification.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>The plan's status table is the fleet's memory</h3>
  <p>The coordinator ends turns while workers run. When it wakes it should <b>read durable state</b>, not rely on what it remembers. The simplest home is a status table in the plan file:</p>
<pre data-ws-copy>| Block | Title               | Depends on | Status      | Evidence                          |
|-------|---------------------|------------|-------------|-----------------------------------|
| T1    | Adding retry policy | none       | integrated  | task check green; ff to 3f2c1ab   |
| T2    | Adding backoff cap  | T1         | in progress | worker turns seen; branch block/t2 |
| T3    | Documenting retries | T1, T2     | pending     |                                   |</pre>
  <ul>
    <li>Rows start pending. In progress needs evidence that work began; done needs verification evidence.</li>
    <li>A delegated block waiting for capacity is pending: a spawned session is not a started one.</li>
    <li>Cleanup is its own row: done only once the worktree is removed and nothing in it is still needed.</li>
  </ul>
</div>

<div data-ws-beat>
  <h3>Fleet hygiene: five failure modes, five checks</h3>
  <div class="ws-grid">
    <div class="ws-card"><b>1 · Liveness</b><p>A spawned worker is not a started one. Count it as active only on evidence: turns, commits, a branch.</p></div>
    <div class="ws-card"><b>2 · Capacity</b><p>Cap concurrent heavy sessions for the machine, and run one dev server or browser test at a time.</p></div>
    <div class="ws-card"><b>3 · Base freshness</b><p>Check the dependency is in the worker's base tree before it starts and again before you integrate. See the trap above.</p></div>
    <div class="ws-card"><b>4 · Merge authority</b><p>Name who merges blocks into the integration branch and who merges it into <code>main</code>. One release-version change per change set, by the integration owner.</p></div>
    <div class="ws-card"><b>5 · Verified cleanup</b><p><code>git worktree list</code>, then <code>git worktree remove</code> what is finished. Claude Code can remove a subagent's worktree right away only when it has no changes or new commits; otherwise it stays until a periodic sweep.</p></div>
  </div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do? A worker went quiet</h3>
  <p>You delegated T3 forty minutes ago. No commits, no branch, and its row says in progress.</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p>Check <b>liveness</b> first: is it waiting on a permission prompt (background subagents surface theirs in your main session), errored, or never started? A worker blocked on a question looks exactly like a slow one from the status table.</p>
    <p>Answer the prompt, or delegate again. If it stopped on ambiguity, that is a <b>spec defect</b>: fix the brief rather than reaching for a bigger model. Correct the row: it was never truly in progress.</p>
    <p>Use mechanical thresholds, not judgement: no activity after the launch window means failed to launch, re-delegate once; no new activity across two checks means stalled, send one concrete next step, then take the block back. Report evidence, or report <b>unknown</b>.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Close-out: audit selection against reality</h3>
  <ul>
    <li>Wait until every worker is finished and the integration branch has passed validation.</li>
    <li>For each block, compare the model and effort the plan chose with what its delegation actually passed.</li>
    <li>List retries, blocks with no review evidence and delegations that match no block.</li>
    <li>Fix discrepancies or record a justified override. Never replace missing evidence with a hand-written success claim.</li>
  </ul>
  <div class="ws-callout ws-track-fleet"><b class="h">Why it matters</b>A delegation with no model falls back to the definition, then <code>CLAUDE_CODE_SUBAGENT_MODEL</code>, then the main conversation's model. If nobody checks, the plan's cost story is fiction.</div>
</div>

<div data-ws-beat data-ws-optional>
  <h3>Optional and experimental: agent teams</h3>
  <p>An agent team is a lead session plus teammates: full Claude Code sessions that share a task list and message each other directly. Teams are <b>experimental and disabled by default</b>:</p>
<pre data-ws-copy>{
  "env": {
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1"
  }
}</pre>
  <ul>
    <li>Teammates load <code>CLAUDE.md</code>, MCP servers and skills like a regular session, plus the lead's spawn prompt, but not the lead's conversation.</li>
    <li>Each teammate is a separate instance, so tokens scale with team size. The docs suggest starting with 3–5 teammates and with research or review rather than parallel implementation.</li>
    <li>Two teammates editing one file overwrite each other: give each its own files.</li>
    <li>While teams are enabled, a subagent Claude names launches as a teammate, so a team can form when you did not ask for one.</li>
    <li><b>Teams and worktree fleets don't mix.</b> A named subagent that launches as a teammate runs in the main session's working directory, even when its definition sets <code>isolation: worktree</code>; only <code>isolation</code> passed on the call itself, or a fork, keeps it a subagent. For a worktree fleet, turn teams off by setting <code>CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS</code> to <code>"0"</code>.</li>
    <li>Limits today: <code>/resume</code> does not restore in-process teammates, one team per session, and teammates cannot start their own teams.</li>
  </ul>
  <div class="ws-callout ws-track-fleet"><b class="h">Plan approval is not a gate by default</b>A teammate spawned while the lead is in plan mode plans first and sends the lead an approval request. Unless you changed that teammate's permission mode after it spawned, Claude Code approves the plan as soon as the request arrives, without the lead reviewing it. Even when the lead does review, you are not asked. For a real gate use a <code>TaskCompleted</code> hook, which blocks completion when it exits with code 2, or review the change yourself before integrating it.</div>
  <p class="f7-src">Source: <a href="https://code.claude.com/docs/en/agent-teams" target="_blank" rel="noopener">Claude Code docs: agent teams</a> ("Have teammates plan before implementing", "Limitations", "Claude spawns teammates instead of subagents") and <a href="https://code.claude.com/docs/en/sub-agents" target="_blank" rel="noopener">subagents</a> ("Subagent names").</p>
</div>
`,
    init: function (root) {
      var box = root.querySelector("[data-f7-starmap]");
      if (!box) return;
      box.querySelector("[data-f7-map]").innerHTML = renderStarMap(STAR_MAP);
      var i = 0;
      function go(next) {
        var state = stageState(STAR_MAP, next);
        i = state.index;
        paint(box, state);
      }
      box.querySelector("[data-f7-prev]").addEventListener("click", function () { go(i - 1); });
      box.querySelector("[data-f7-next]").addEventListener("click", function () { go(i + 1); });
      go(0);
    }
  });
})();
