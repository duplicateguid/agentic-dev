/* Section 08 (fleet) — capstone on practice/story/, adoption, and the Fleet Commander exit goal. */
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
  <h3>Capstone: a story fleet on practice/story/</h3>
  <p><code>practice/story/</code> holds a three-task story for a gift counter (read its <code>README.md</code>). No task is hard on its own. What you practise is the shape: two tasks run side by side, the third has to wait until one of them is in its base tree, and the results are integrated and proved. Run it with a planner, a coordinator, up to two workers and a reviewer. Done means <code>task practice:test-story</code> passes on the integration branch, with evidence for every block.</p>
  <div data-ws-step>
    <h4>0 · Cut the integration branch</h4>
    <p>The story has its own test task, so it does not matter whether the Pilot bugs are fixed. From your practice branch, create the integration branch and see what fails: one till total and the coupon tests.</p>
<pre data-ws-copy>git switch -c story/coupons
task practice:test-story</pre>
  </div>
  <div data-ws-step>
    <h4>1 · Baseline and authority</h4>
    <p>Stay on <code>story/coupons</code>: this is the coordinator's checkout. Add the <code>CLAUDE.md</code> and testing rule from section 05 (validation <code>task practice:test-story</code>, rule <code>paths</code> set to <code>practice/story/**/*.py</code>; change the command in a <code>CLAUDE.md</code> you kept from section 02), the four role definitions from section 07, and <code>"worktree": {"baseRef": "head"}</code> in <code>.claude/settings.json</code>. Commit them; this repository already ignores <code>.claude/worktrees/</code>. Leave agent teams off: with them on, a worker can launch as a teammate in this checkout instead of its worktree.</p>
<pre data-ws-copy>git add CLAUDE.md .claude/rules .claude/agents .claude/settings.json
git commit -m "chore: add fleet baseline and roles"</pre>
    <p>Start a fresh session and run <code>/context all</code>: <code>CLAUDE.md</code> must be under Memory files before anything is delegated.</p>
  </div>
  <div data-ws-step>
    <h4>2 · Kick off the coordinator</h4>
    <p>The coordinator runs on Sonnet / medium and does not plan. It hands that to a separate planner on Opus / medium, then follows the plan.</p>
<pre data-ws-copy>claude --agent coordinator</pre>
<pre data-ws-copy>Story: the three tasks in practice/story/README.md.
Integration branch: story/coupons, checked out here. Never merge into any other branch.
Done: task practice:test-story passes on story/coupons, and every block has its
validation result and a reviewer verdict of "ready".
First delegate planning to the planner; it writes ../coupons-plan.md.
Then run the plan: at most two workers at once, model and effort as the plan says.</pre>
    <p>Expect this shape. The planner has to find where the till total goes wrong before it can name T1's paths.</p>
    <div class="ws-tablewrap"><table>
      <thead><tr><th>Block</th><th>Owned paths in practice/story/</th><th>Depends on</th></tr></thead>
      <tbody>
        <tr><td><b>T1</b> · till total</td><td>The module at fault and its test file</td><td>Nothing</td></tr>
        <tr><td><b>T2</b> · coupons</td><td><code>offers.py</code>, <code>till.py</code></td><td>T1</td></tr>
        <tr><td><b>T3</b> · shelf labels</td><td><code>LABELS.md</code>, <code>test_label_edges.py</code></td><td>Nothing</td></tr>
      </tbody>
    </table></div>
    <p>Push back if T2 runs beside T1, if T3 waits for anything, or if one block does it all.</p>
  </div>
  <div data-ws-step>
    <h4>3 · Wave one: T1 and T3 at once</h4>
    <p>They change different files and neither needs the other, so the coordinator delegates both in one turn. T2 stays pending.</p>
<pre data-ws-copy>Block T1: fix the cause of the failing test in practice/story/test_till.py
and add a regression test.
Integration branch: story/coupons. Before any edit, cut your branch from it
and check the base:
  git switch -c block/t1 story/coupons
  git merge-base --is-ancestor story/coupons HEAD
Owned paths: the module the plan names and its test file. Edit no existing test.
Verifier: task practice:test-story, where only tests in test_coupons.py may
still fail, and the new test fails without the fix.
Model and effort: from the plan. Hand back: commits, exact task output, anything unverified.</pre>
<pre data-ws-copy>Block T3: do task T3 in practice/story/README.md.
Integration branch: story/coupons. Before any edit, cut your branch from it
and check the base:
  git switch -c block/t3 story/coupons
  git merge-base --is-ancestor story/coupons HEAD
Owned paths: practice/story/LABELS.md and practice/story/test_label_edges.py.
Verifier: task practice:test-story -- -k label passes.
Model and effort: from the plan. Hand back: commits, exact task output, anything unverified.</pre>
    <p>Watch for the branch and base check as each worker's first commands, and for the coordinator ending its turn instead of waiting.</p>
  </div>
  <div data-ws-step>
    <h4>4 · Gate and integrate wave one</h4>
    <p>The reviewer sees only the brief and the diff, and ends with "ready" or "changes needed". On "ready", the coordinator gates and integrates in its own checkout:</p>
<pre data-ws-copy>git diff --name-only story/coupons...block/t1
git merge --ff-only block/t1</pre>
    <p>The integration branch has now moved, so the second block no longer fast-forwards. Rebase it in its own worktree, run its verifier there again, then integrate. Here T3 finished second:</p>
<pre data-ws-copy>git worktree list
git -C &lt;path-of-t3-worktree&gt; rebase story/coupons
task --dir &lt;path-of-t3-worktree&gt; practice:test-story -- -k label
git diff --name-only story/coupons...block/t3
git merge --ff-only block/t3
task practice:test-story</pre>
    <p>Only the coupon tests should fail now. T2 can start as soon as T1 is in, whether or not T3 has finished.</p>
  </div>
  <div data-ws-step>
    <h4>5 · Wave two: T2 on a base that holds T1</h4>
    <p>A dependency is present when it is in the base <i>tree</i>. By default, with a remote, an isolated worktree starts from the remote's default branch, which has none of this story's work (section 07). <code>baseRef</code> fixes where it starts; the brief proves it.</p>
<pre data-ws-copy>Block T2: add the coupons described under T2 in practice/story/README.md.
Integration branch: story/coupons. Before any edit, cut your branch from it
and check that T1 is in your base:
  git switch -c block/t2 story/coupons
  git merge-base --is-ancestor block/t1 HEAD
  task practice:test-story
Only tests in test_coupons.py may fail. Anything else means T1 is missing:
stop and report "stale base".
Owned paths: practice/story/offers.py and practice/story/till.py. Edit no test.
Verifier: task practice:test-story passes.
Model and effort: from the plan. Hand back: commits, exact task output, anything unverified.</pre>
    <p>Without T1, the only ways to a passing run are to copy or work around the code T1 owns. If a T2 diff does that, the base was wrong and review must say so.</p>
  </div>
  <div data-ws-step>
    <h4>6 · Integrate, audit, clean up</h4>
    <p>Review T2, then gate and integrate it the same way, and prove the whole story on the integration branch:</p>
<pre data-ws-copy>git diff --name-only story/coupons...block/t2
git merge --ff-only block/t2
task practice:test-story</pre>
    <p>Compare each block's planned model and effort with what was delegated, and list anything without validation or review evidence. Then remove finished worktrees and report anything unverified as unverified. Merging <code>story/coupons</code> anywhere else is your call, not the coordinator's.</p>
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
