/* Section 08 (fleet) — capstone on practice/hard/, adoption, and the Fleet Commander exit goal. */
Workshop.registerAct({
  id: "act-08",
  order: 8,
  track: "fleet",
  trackGoal: true,
  title: "Story capstone & adoption",
  kicker: "Run a small story fleet on the practice repository, take the cheat sheet home, commit to a next step",
  minutes: 8,
  optional: false,
  html: String.raw`
<div data-ws-beat data-ws-stepper>
  <h3>Capstone: a story fleet on practice/hard/</h3>
  <p><code>practice/hard/</code> holds a bug that is too big for one context (see <code>practice/README.md</code>). Treat fixing it as a small story: a planner, a coordinator, one or two workers and a reviewer. Done means <code>task practice:test</code> passes on the integration branch, with evidence for every block.</p>
  <div data-ws-step>
    <h4>0 · Clear the easy bug first</h4>
    <p><b>Already fixed and committed the easy bug?</b> Skip this step, but still create the integration branch: from the branch that holds that commit, run <code>git switch -c story/practice-hard</code>.</p>
    <p><code>task practice:test</code> passes only when <b>both</b> seeded bugs are fixed: the one in <code>practice/easy/</code> and the one in <code>practice/hard/</code>. The fleet owns only <code>practice/hard/</code>, so fix the easy bug yourself first, in one ordinary session in this checkout, as in Pilot. Commit it before the fleet starts, so the only failing tests left belong to the story.</p>
<pre data-ws-copy>git switch -c story/practice-hard
claude</pre>
<pre data-ws-copy>Fix the seeded bug in practice/easy/ at its root cause and change nothing else.
Then run task practice:test: only tests under practice/hard/ may still fail.</pre>
<pre data-ws-copy>git add practice/easy
git commit -m "fix: practice easy bug"</pre>
  </div>
  <div data-ws-step>
    <h4>1 · Baseline and authority</h4>
    <p>Stay on <code>story/practice-hard</code>, the integration branch: this is the coordinator's checkout. Add the <code>CLAUDE.md</code> and testing rule from section 05 (validation <code>task practice:test</code>, rule <code>paths</code> set to <code>practice/hard/**/*.py</code>), the four role definitions from section 07, and <code>"worktree": {"baseRef": "head"}</code> in <code>.claude/settings.json</code>. Commit them, and add <code>.claude/worktrees/</code> to <code>.gitignore</code> so worker checkouts never show up as untracked files. Leave agent teams off: with them on, a worker can launch as a teammate in this checkout instead of its worktree.</p>
<pre data-ws-copy>git add .gitignore CLAUDE.md .claude/rules .claude/agents .claude/settings.json
git commit -m "chore: add fleet baseline and roles"</pre>
    <p>Start a fresh session and run <code>/context all</code>: <code>CLAUDE.md</code> must be under Memory files before anything is delegated.</p>
  </div>
  <div data-ws-step>
    <h4>2 · Kick off the coordinator</h4>
<pre data-ws-copy>claude --agent coordinator</pre>
<pre data-ws-copy>Story: make task practice:test pass by fixing the bug in practice/hard/ at its root cause.
Integration branch: story/practice-hard, checked out here. Never merge into main.
Done: task practice:test passes on story/practice-hard, and every block has its
validation result and, where the plan asks, a reviewer verdict of "ready".
First delegate planning to the planner; it writes ../practice-hard-plan.md.
Then run the plan: at most two workers at once, model and effort as the plan says.</pre>
    <p>Expect a plan shaped like: reproduce and locate (read-only), fix with a regression test (worker in a worktree), independent review. Push back on a plan with one giant block or a chain where blocks could run in parallel.</p>
  </div>
  <div data-ws-step>
    <h4>3 · Delegate with self-contained briefs</h4>
<pre data-ws-copy>Block T2: fix the root cause in practice/hard/ and add a regression test.
Integration branch: story/practice-hard. Before any edit, cut your branch from it
and check the base:
  git switch -c block/t2 story/practice-hard
  git merge-base --is-ancestor story/practice-hard HEAD
Owned paths: practice/hard/. Do not edit anything else.
Verifier: task practice:test passes, and the new test fails without the fix.
Model and effort: from the plan. Hand back: commits, exact task output, anything unverified.</pre>
    <p>Watch for <code>git switch -c block/t2</code> and the base check as the worker's first commands, and for the coordinator ending its turn instead of waiting.</p>
  </div>
  <div data-ws-step>
    <h4>4 · Review and integrate with evidence</h4>
    <p>The reviewer sees only the brief and the diff, and ends with "ready" or "changes needed". On "ready", the coordinator gates and integrates in its own checkout:</p>
<pre data-ws-copy>git diff --name-only story/practice-hard...block/t2
git merge --ff-only block/t2
task practice:test</pre>
  </div>
  <div data-ws-step>
    <h4>5 · Audit, report, clean up</h4>
    <p>Compare each block's planned model and effort with what was delegated, and list anything without validation or review evidence. Then remove finished worktrees and report anything unverified as unverified.</p>
<pre data-ws-copy>git worktree list
git worktree remove &lt;path-of-finished-worktree&gt;</pre>
    <p>If you add guardrail hooks, test both sides: a dangerous command must be denied and a harmless one must still run. A hook complements the baseline; it does not replace tests or review.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Adopting it in your team, one proven step at a time</h3>
  <ol>
    <li><b>Baseline.</b> Commit a short <code>CLAUDE.md</code> and one path-scoped rule. Proof: <code>/context all</code> plus one behavioural probe in a fresh session.</li>
    <li><b>Independent review.</b> Add the <code>reviewer</code> definition and use it on every non-trivial change. Proof: findings the author's session missed.</li>
    <li><b>A two-block story.</b> Add the worker, planner and coordinator definitions and set <code>baseRef</code>. Proof: a passing base check and a fast-forward integration.</li>
    <li><b>Hard limits.</b> Turn the rules that must never be broken into hooks. Proof: a denied dangerous call and an allowed harmless one.</li>
    <li><b>Scale.</b> Raise concurrency only once handoffs and audits work. Try agent teams for research and review once the basics are routine.</li>
  </ol>
</div>

<div data-ws-beat>
  <h3>Take-home cheat sheet</h3>
  <table>
    <thead><tr><th></th><th>Pilot</th><th>Fleet Commander</th></tr></thead>
    <tbody>
      <tr><td><b>Goal</b></td><td>One bug in a single Claude Code session, then a harder one with separate research, plan, build and review agents</td><td>Several tasks or a whole story, integrated with evidence</td></tr>
      <tr><td><b>Structure</b></td><td>One session, then focused subagents with fresh contexts</td><td>Sonnet coordinator, Opus planner, workers in their own worktrees, Opus reviewer</td></tr>
      <tr><td><b>Key moves</b></td><td>Give a verifier; reset polluted context; review the diff without author bias</td><td>Plan in blocks with model and effort; check the base; never wait inside a turn; gate and fast-forward; audit and clean up</td></tr>
      <tr><td><b>Standards</b></td><td>A short <code>CLAUDE.md</code> with the validation command</td><td><code>CLAUDE.md</code>, path-scoped rules, skills and hooks, proved with <code>/context all</code> and probes</td></tr>
      <tr><td><b>Proof</b></td><td>Repository validation plus a reviewed diff</td><td>Per-block evidence, integrated validation and a selection and cleanup audit</td></tr>
    </tbody>
  </table>
  <div class="ws-callout ws-track-fleet"><b class="h">The invariant across both tracks</b>State intent precisely, bound the work, choose the cheapest adequate model, verify objectively, review without author bias and leave durable evidence. Tools change; those principles survive.</div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: the coordinator ignores the team's pull-request rule. What do you investigate first?</h3>
  <div class="ws-options">
    <button data-correct="false" data-feedback="A bigger model cannot follow a rule that never reached its context.">Give the coordinator a bigger model</button>
    <button data-correct="true" data-feedback="Right: check available, discovered and applied separately. Is the rule under Memory files in a fresh session, is it path-scoped to files the coordinator never touched, and did the brief carry it to the worker that broke it?">Whether this session discovered and applied the rule</button>
    <button data-correct="false" data-feedback="A hook can enforce one prohibition, but it does not carry the whole policy or prove that the baseline loaded.">Convert every policy into a hook</button>
  </div>
</div>

<div data-ws-beat>
  <h3>Capstone review: can you defend the workflow?</h3>
  <p>Before running a real story, explain your design to a teammate and answer:</p>
  <ol>
    <li>Why does each session exist, and what context does it deliberately <i>not</i> contain?</li>
    <li>What objective check stops each implementation loop?</li>
    <li>Which failures need a better brief, which need escalation, and which need a human?</li>
    <li>What durable state lets work resume after a session ends?</li>
    <li>What evidence proves the final change is integrated, reviewed and safe to clean up?</li>
  </ol>
</div>

<div data-ws-beat data-ws-poll>
  <h3>Your commitment for the next two weeks</h3>
  <div class="ws-options">
    <button data-ws-option>Fix one bug in a single Claude Code session (Pilot)</button>
    <button data-ws-option>Fix a harder bug with separate research, plan, build and review agents (Pilot)</button>
    <button data-ws-option>Run a two-block story with a coordinator, worktrees and an audit (Fleet Commander)</button>
    <button data-ws-option>Commit and prove one shared standard for my team</button>
  </div>
  <p>The workshop works offline: keep it and revisit the track that matches your next task.</p>
</div>
`,
  init: function () {}
});
