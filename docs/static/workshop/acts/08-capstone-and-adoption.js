/* Section 08 (fleet) — capstone on practice/story/, adoption, and the Fleet Commander exit goal. */
Workshop.registerAct({
  id: "act-08",
  order: 8,
  track: "fleet",
  trackGoal: true,
  title: "Story capstone & adoption",
  kicker: "Run a small story fleet on the practice repository, take the cheat sheet home, commit to a next step",
  minutes: 10,
  optional: false,
  html: String.raw`
<div data-ws-beat data-ws-stepper data-ws-steps="natural">
  <h3>Capstone: a story fleet on practice/story/</h3>
  <p><code>practice/story/</code> holds a three-task story for a gift counter (read its <code>README.md</code>). No task is hard on its own. What you practise is the shape: two tasks run side by side, the third has to wait until one of them is in its base tree, and the results are integrated and proved. Run it with the playbook's roles: a planning session, the <code>coordinator</code>, up to two <code>block-worker</code>s and the <code>reviewer</code>. Done means <code>task practice:test-story</code> passes on the integration branch, with evidence for every block and a clean <code>rung audit</code>.</p>
  <ol data-ws-flow>
    <li>Branch</li>
    <li>Baseline</li>
    <li>Plan · <span class="ws-fam ws-fam-opus">Opus</span></li>
    <li>Wave one · T1 and T3</li>
    <li>Integrate</li>
    <li>Wave two · T2</li>
    <li>Integrate · audit</li>
  </ol>
  <div data-ws-step>
    <h4>0 · Cut the integration branch</h4>
    <p>The story has its own test task, so it does not matter whether the Pilot bugs are fixed. From your practice branch, create the integration branch and see what fails: one till total and the coupon tests.</p>
<pre data-ws-copy data-ws-kind="shell">git switch -c story/coupons
task practice:test-story</pre>
  </div>
  <div data-ws-step>
    <h4>1 · Baseline and authority</h4>
    <p>Stay on <code>story/coupons</code>: this is the coordinator's checkout. Nothing needs installing: <code>.claude/</code> in this clone links to <code>playbook/</code>, so <code>coordinator</code>, <code>block-worker</code> and <code>reviewer</code>, the playbook rules and the <code>dispatch-block</code> and <code>fleet-checks</code> skills are already active. Check that rung and its skill are there, and that no role file of yours shadows a playbook agent: the status must be clean apart from files you created yourself.</p>
<pre data-ws-copy data-ws-kind="shell">rung --version
ls ~/.claude/skills/rung/SKILL.md
git status --short .claude playbook</pre>
    <p>Add the <code>CLAUDE.md</code> and testing rule from section 05 (validation <code>task practice:test-story</code>, rule <code>paths</code> set to <code>practice/story/**/*.py</code>; change the command in a <code>CLAUDE.md</code> you kept from section 02) and <code>"worktree": {"baseRef": "head"}</code> in <code>.claude/settings.json</code>. Commit them; this repository already ignores <code>.claude/worktrees/</code>. Leave agent teams off: with them on, a worker can launch as a teammate in this checkout instead of its worktree.</p>
<pre data-ws-copy data-ws-kind="shell">git add CLAUDE.md .claude/rules .claude/settings.json
git commit -m "chore: add story baseline"</pre>
    <p>Start a fresh session and run <code>/context all</code>: <code>CLAUDE.md</code> must be under Memory files before anything is dispatched.</p>
  </div>
  <div data-ws-step>
    <h4>2 · Plan, then coordinate</h4>
    <p><b>Plan.</b> Before you start, write down your own guess: how many blocks, which may run together, and which model each needs. Then start a separate planning session on <span class="ws-fam ws-fam-opus">Opus</span> / medium (<code>claude --model opus</code>) and give it the story:</p>
<pre data-ws-copy data-ws-kind="prompt">Plan the story in practice/story/README.md as a fleet. Read the code it touches.
Write the plan to ~/.claude/plans/coupons.md and the block descriptors to
~/.claude/plans/coupons.blocks.json. Give every block an id, title, description,
inputs, outputs, model, effort, a one-sentence rationale and its dependencies.
Integration branch: story/coupons. Prefer independent blocks over chains.
Size every block with rung table --file ~/.claude/plans/coupons.blocks.json.
Record open questions; do not implement.</pre>
    <p>Expect this shape. The planner has to find where the till total goes wrong before it can name T1's paths.</p>
    <div class="ws-tablewrap"><table>
      <thead><tr><th>Block</th><th>Owned paths in practice/story/</th><th>Depends on</th></tr></thead>
      <tbody>
        <tr><th scope="row"><b>T1</b> · till total</th><td>The module at fault and its test file</td><td>Nothing</td></tr>
        <tr><th scope="row"><b>T2</b> · coupons</th><td><code>offers.py</code>, <code>till.py</code></td><td>T1</td></tr>
        <tr><th scope="row"><b>T3</b> · shelf labels</th><td><code>LABELS.md</code>, <code>test_label_edges.py</code></td><td>Nothing</td></tr>
      </tbody>
    </table></div>
    <p>Run <code>rung table --file ~/.claude/plans/coupons.blocks.json</code> yourself and compare its model and effort column with your guess. Push back before approving if T2 runs beside T1, if T3 waits for anything, if one block does it all, or if a block's model was chosen by hand rather than by rung.</p>
    <p><b>Coordinate.</b> Once you approve the plan, start the coordinator as its own session and hand it the plan's path. It does not plan: without an approved plan it stops.</p>
<pre data-ws-copy data-ws-kind="shell">claude --agent coordinator --model sonnet</pre>
<pre data-ws-copy data-ws-kind="prompt">Run the approved plan at ~/.claude/plans/coupons.md.
Integration branch: story/coupons, checked out here. Never merge into any other branch.
The story is local: workers commit on their block branch and hand back; nobody opens a pull request.
Done: task practice:test-story passes on story/coupons, and every block has its
validation result and a reviewer verdict of "ready".</pre>
  </div>
  <div data-ws-step>
    <h4>3 · Wave one: T1 and T3 at once</h4>
    <p>They change different files and neither needs the other, so the coordinator dispatches both in one turn. T2 stays pending. The coordinator writes each brief with the <code>dispatch-block</code> skill, never by hand, and passes the model and effort the plan records on the spawn call itself. The first line of each brief is exactly <code>Block &lt;id&gt;</code>; that is how <code>rung audit</code> finds it later. Trimmed to the parts that matter here:</p>
<pre data-ws-kind="output">Block T1

Fix the cause of the failing test in practice/story/test_till.py and add a regression test.
Integration branch: story/coupons. Before any edit, cut your branch from it
and check the base:
  git switch -c block/t1 story/coupons
  git merge-base --is-ancestor story/coupons HEAD
Owned paths: the module the plan names and its test file. Edit no existing test.
Verifier: task practice:test-story, where only tests in test_coupons.py may
still fail, and the new test fails without the fix.
Model and effort: as the plan records. Commit on block/t1 and hand back:
commits, exact task output, anything unverified. Do not open a pull request.</pre>
<pre data-ws-kind="output">Block T3

Do task T3 in practice/story/README.md.
Integration branch: story/coupons. Before any edit, cut your branch from it
and check the base:
  git switch -c block/t3 story/coupons
  git merge-base --is-ancestor story/coupons HEAD
Owned paths: practice/story/LABELS.md and practice/story/test_label_edges.py.
Verifier: task practice:test-story -- -k label passes.
Model and effort: as the plan records. Commit on block/t3 and hand back:
commits, exact task output, anything unverified. Do not open a pull request.</pre>
    <p>With a remote, each block would instead push its branch and open a pull request against <code>story/coupons</code>, and the coordinator would merge that. Watch for the branch and base check as each worker's first commands, and for the coordinator ending its turn instead of waiting.</p>
  </div>
  <div data-ws-step>
    <h4>4 · Gate and integrate wave one</h4>
    <p>The <code>reviewer</code> sees only the brief and the diff, and ends with "ready" or "changes needed". On "ready", the coordinator applies the <code>fleet-checks</code> skill (base freshness, merge authority: it merges only into the integration branch) and integrates in its own checkout:</p>
<pre data-ws-copy data-ws-kind="shell">git diff --name-only story/coupons...block/t1
git merge --ff-only block/t1</pre>
    <p>The integration branch has now moved, so the second block no longer fast-forwards. Rebase it in its own worktree, run its verifier there again, then integrate. Here T3 finished second:</p>
<pre data-ws-copy data-ws-kind="shell">git worktree list
git -C &lt;path-of-t3-worktree&gt; rebase story/coupons
task --dir &lt;path-of-t3-worktree&gt; practice:test-story -- -k label
git diff --name-only story/coupons...block/t3
git merge --ff-only block/t3
task practice:test-story</pre>
    <p>Only the coupon tests should fail now. T2 can start as soon as T1 is in, whether or not T3 has finished.</p>
  </div>
  <div data-ws-step>
    <h4>5 · Wave two: T2 on a base that holds T1</h4>
    <p>A dependency is present when it is in the base <i>tree</i>. By default, with a remote, an isolated worktree starts from the remote's default branch, which has none of this story's work (section 07). <code>baseRef</code> fixes where it starts; the brief proves it. <code>dispatch-block</code> writes it the same way:</p>
<pre data-ws-kind="output">Block T2

Add the coupons described under T2 in practice/story/README.md.
Integration branch: story/coupons. Before any edit, cut your branch from it
and check that T1 is in your base:
  git switch -c block/t2 story/coupons
  git merge-base --is-ancestor block/t1 HEAD
  task practice:test-story
Only tests in test_coupons.py may fail. Anything else means T1 is missing:
stop and report "stale base".
Owned paths: practice/story/offers.py and practice/story/till.py. Edit no test.
Verifier: task practice:test-story passes.
Model and effort: as the plan records. Commit on block/t2 and hand back:
commits, exact task output, anything unverified. Do not open a pull request.</pre>
    <p>Without T1, the only ways to a passing run are to copy or work around the code T1 owns. If a T2 diff does that, the base was wrong and review must say so.</p>
  </div>
  <div data-ws-step>
    <h4>6 · Integrate, audit, clean up</h4>
    <p>Review T2, then gate and integrate it the same way, and prove the whole story on the integration branch:</p>
<pre data-ws-copy data-ws-kind="shell">git diff --name-only story/coupons...block/t2
git merge --ff-only block/t2
task practice:test-story</pre>
    <p>Then let rung compare what the coordinator spawned with what the plan prescribes. The coordinator's session id is shown by <code>/status</code> in that session, and is the name of its transcript file under <code>~/.claude/projects/</code>.</p>
<pre data-ws-copy data-ws-kind="shell">rung audit --dry-run --source claude --session &lt;coordinator-session-id&gt; --blocks ~/.claude/plans/coupons.blocks.json</pre>
    <p>Exit <code>0</code> is clean. A finding (exit <code>1</code>) is a spawn whose model or effort differs from the plan, for example T3 run on Sonnet when the plan said Haiku, or a spawn whose first line names no block. Fix it or record a justified override; list anything without validation or review evidence. Then remove finished worktrees and report anything unverified as unverified. Merging <code>story/coupons</code> anywhere else is your call, not the coordinator's.</p>
<pre data-ws-copy data-ws-kind="shell">git worktree list
git worktree remove &lt;path-of-finished-worktree&gt;</pre>
    <p>If you add guardrail hooks, test both sides: a dangerous command must be denied and a harmless one must still run. A hook complements the baseline; it does not replace tests or review.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Adopting it in your team, one proven step at a time</h3>
  <ol>
    <li><b>Baseline.</b> Commit a short <code>CLAUDE.md</code> and one path-scoped rule. Proof: <code>/context all</code> plus one behavioural probe in a fresh session.</li>
    <li><b>Install the playbook.</b> Preview with <code>task playbook:install</code>, then apply with <code>task playbook:install APPLY=1</code>, and install rung with <code>rung skill install</code>. Proof: <code>coordinator</code>, <code>block-worker</code> and <code>reviewer</code> listed by <code>/agents</code> in a fresh session.</li>
    <li><b>Independent review.</b> Use the <code>reviewer</code> on every non-trivial change. Proof: findings the author's session missed.</li>
    <li><b>A two-block story.</b> Plan in a separate session, size with rung, dispatch with <code>dispatch-block</code>, set <code>baseRef</code>. Proof: a passing base check, a fast-forward integration, and a clean <code>rung audit</code>.</li>
    <li><b>Hard limits.</b> Turn the rules that must never be broken into hooks. Proof: a denied dangerous call and an allowed harmless one.</li>
    <li><b>Scale.</b> Raise concurrency only once handoffs and audits work, within the <code>fleet-checks</code> budget. Try agent teams for research and review once the basics are routine.</li>
    <li><b>Optional, later: a knowledge base.</b> The knowledge-base pack carries findings between sessions. It needs Linux, Podman and about 7 GB; set up its server, then install it with <code>task playbook:install APPLY=1 -- --with knowledge-base</code>. Proof: a plan whose <code>## Prior findings</code> section uses a note from an earlier session. The evidence so far is one machine over three days, and time saved was not measured. <a href="../docs/playbook/knowledge-base/" target="_blank" rel="noopener">Knowledge-base pack docs</a>.</li>
  </ol>
</div>

<div data-ws-beat>
  <h3>Take-home cheat sheet</h3>
  <div class="ws-tablewrap"><table>
    <thead><tr><th></th><th>Pilot</th><th>Fleet Commander</th></tr></thead>
    <tbody>
      <tr><th scope="row">Goal</th><td>One bug in a single Claude Code session, then a harder one with separate research, plan, build and review agents</td><td>Several tasks or a whole story, integrated with evidence</td></tr>
      <tr><th scope="row">Structure</th><td>One session, then focused subagents with fresh contexts</td><td><span class="ws-fam ws-fam-opus">Opus</span> planning session, <span class="ws-fam ws-fam-sonnet">Sonnet</span> <code>coordinator</code>, <code>block-worker</code>s in their own worktrees, <span class="ws-fam ws-fam-opus">Opus</span> <code>reviewer</code></td></tr>
      <tr><th scope="row">Key moves</th><td>Give a verifier; reset polluted context; review the diff without author bias</td><td>Plan in blocks; size with rung; dispatch with <code>Block &lt;id&gt;</code> briefs; check the base; never wait inside a turn; gate and fast-forward; audit with rung and clean up</td></tr>
      <tr><th scope="row">Standards</th><td>A short <code>CLAUDE.md</code> with the validation command</td><td><code>CLAUDE.md</code>, path-scoped rules, the playbook's agents and skills, and hooks, proved with <code>/context all</code> and probes</td></tr>
      <tr><th scope="row">Proof</th><td>Repository validation plus a reviewed diff</td><td>Per-block evidence, integrated validation, <code>rung audit</code> and a cleanup check</td></tr>
    </tbody>
  </table></div>
  <div class="ws-callout ws-kind-idea ws-track-fleet"><b class="h">The invariant across both tracks</b>State intent precisely, bound the work, choose the cheapest adequate model, verify objectively, review without author bias and leave durable evidence. Tools change; those principles survive.</div>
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
    <li>Why does each role (planning session, <code>coordinator</code>, <code>block-worker</code>, <code>reviewer</code>) exist, and what context does it deliberately <i>not</i> contain?</li>
    <li>What objective check stops each implementation loop?</li>
    <li>Which failures need a better brief, which need escalation, and which need a human?</li>
    <li>What durable state lets work resume after a session ends?</li>
    <li>What evidence proves the final change is integrated, reviewed, sized as planned (<code>rung audit</code>) and safe to clean up?</li>
  </ol>
</div>

<div data-ws-beat data-ws-poll>
  <h3>Your commitment for the next two weeks</h3>
  <div class="ws-options">
    <button data-ws-option data-ws-note="Most of the room starts small: pick this week's bug and write its verifier before you open Claude Code.">Fix one bug in a single Claude Code session (Pilot)</button>
    <button data-ws-option data-ws-note="Most of the room wants a crew: write the researcher, planner and implementer files and review with the reviewer.">Fix a harder bug with separate research, plan, build and review agents (Pilot)</button>
    <button data-ws-option data-ws-note="Most of the room wants a fleet: install the playbook and rung, then plan a two-block story in a separate Opus session.">Run a two-block story with a planning session, the coordinator and a rung audit (Fleet Commander)</button>
    <button data-ws-option data-ws-note="Most of the room wants shared standards: commit one CLAUDE.md and prove it loads with /context all in a fresh session.">Commit and prove one shared standard for my team</button>
  </div>
  <p>The workshop works offline: keep it and revisit the track that matches your next task.</p>
</div>
`,
  init: function () {}
});
