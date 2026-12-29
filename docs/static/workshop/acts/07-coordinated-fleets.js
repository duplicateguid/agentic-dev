/* Section 07 (fleet) — subagents and git worktrees as a coordinated fleet; agent teams as an option.
   Claims checked against https://code.claude.com/docs/en/sub-agents, /worktrees, /agent-teams and
   /common-workflows. The star map's logic is in assets/star-map.js (exposed here as def.starMap). */
(function () {
  Workshop.registerAct({
    id: "act-07",
    order: 7,
    track: "fleet",
    title: "Coordinated fleets: roles, plans and fleet checks",
    kicker: "From a few focused agents to a story-scale fleet that runs from an approved plan, without babysitting",
    minutes: 13,
    optional: false,
    starMap: window.WorkshopStarMap.api,
    html: String.raw`
<style>
  .f7-map{display:block;width:100%;height:auto;margin:.4rem 0;border-radius:10px;border:1px solid var(--line);background:radial-gradient(ellipse at 30% 40%,color-mix(in srgb,var(--ws-track-fleet) 14%,var(--panel2)),var(--panel2) 70%)}
  [data-f7-starmap] .ws-stepnav{display:flex;gap:.4rem;align-items:center}
  .f7-dust{fill:var(--mute);opacity:.5}
  .f7-route{stroke:var(--line);stroke-width:2;stroke-dasharray:4 6;transition:stroke var(--ws-colour) var(--ws-ease)}
  .f7-route.on{stroke:var(--ws-track-fleet)}
  .f7-head{fill:var(--line);transition:fill var(--ws-colour) var(--ws-ease)}
  .f7-head.on{fill:var(--ws-track-fleet)}
  .f7-head.f7-hidden{visibility:hidden}
  .f7-star circle{fill:var(--panel);stroke:var(--mute);stroke-width:2;transition:fill var(--ws-colour) var(--ws-ease),stroke var(--ws-colour) var(--ws-ease),opacity var(--ws-t) var(--ws-ease)}
  .f7-star:not(.on) circle{opacity:.75}
  .f7-star.on circle{fill:var(--ws-track-fleet);stroke:var(--ws-track-fleet)}
  .f7-star text{fill:var(--mute);font-size:14px;font-weight:600;text-anchor:middle;paint-order:stroke;stroke:var(--panel2);stroke-width:6px;stroke-linejoin:round}
  .f7-star.on text{fill:var(--ink)}
  .f7-star text.f7-sub{fill:var(--mute);font-size:12px;font-weight:400}
  .f7-star text.f7-model{fill:var(--fam);font-weight:600}
  .f7-map.f7-tall{display:none}
  @container (max-width:34rem){.f7-map.f7-wide{display:none}.f7-map.f7-tall{display:block;max-width:22rem;margin-inline:auto}}
  [data-f7-starmap][data-ws-dir=forward]{--ws-from:var(--ws-slide)}
  [data-f7-starmap][data-ws-dir=back]{--ws-from:calc(-1 * var(--ws-slide))}
  .f7-captions{display:grid;grid-template-columns:minmax(0,1fr)}
  .f7-captions > div{grid-area:1/1;min-width:0;visibility:hidden;opacity:0}
  .f7-captions > div.on{visibility:visible;opacity:1}
  [data-f7-starmap][data-ws-dir] .f7-captions > div.on{animation:ws-slide-in var(--ws-t) var(--ws-ease) var(--ws-leave) backwards}
  [data-f7-starmap] .f7-captions > div.ws-leaving{visibility:visible;transition:opacity var(--ws-leave) var(--ws-ease-leave)}
  .f7-live{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .f7-src{font-size:.8rem;color:var(--mute)}
  @media print{.f7-captions{display:block;padding-left:1.5rem}.f7-captions > div{display:list-item;list-style:decimal;visibility:visible;opacity:1}}
</style>

<div data-ws-beat>
  <h3>Why informal roles stop scaling</h3>
  <p>In Pilot you ran a researcher, an implementer and a reviewer for one bug. That is the right first step. At story scale three things go wrong:</p>
  <ul>
    <li><b>Roles blur.</b> The session that coordinates starts "just fixing one thing", and its context fills with code it should never have read.</li>
    <li><b>Context does not travel.</b> Every subagent starts fresh: your <code>CLAUDE.md</code> reaches most of them, but the conversation never does. Whatever the brief omits, the worker never knows.</li>
    <li><b>Name collisions.</b> Agent definitions resolve by scope: managed settings, then <code>--agents</code>, then the project's <code>.claude/agents/</code>, then your <code>~/.claude/agents/</code>, then plugins. A project <code>reviewer</code> takes precedence over your own <code>reviewer</code>.</li>
  </ul>
  <div class="ws-callout ws-kind-idea ws-track-fleet"><b class="h">The idea</b>A small set of <b>hard-edged roles</b>, each with one job, a model, an effort and an output contract, working from a written plan. Workers get their own git worktree so parallel edits never collide. The playbook in this repository already defines them; this section teaches what they do.</div>
</div>

<div data-ws-beat>
  <h3>The main path: subagents and git worktrees</h3>
  <div class="ws-tablewrap"><table>
    <thead><tr><th>Shape</th><th>How</th><th>Use it for</th></tr></thead>
    <tbody>
      <tr><th scope="row">Subagent, same checkout</th><td>A definition in <code>.claude/agents/</code>, or "use a subagent to investigate…"</td><td>Read-only research and review: only the findings come back to your context</td></tr>
      <tr><th scope="row">Subagent in its own worktree</th><td><code>isolation: worktree</code> in the definition or on the call</td><td>Parallel implementation blocks that must not trample each other's files</td></tr>
      <tr><th scope="row">Parallel session you drive</th><td><code>claude --worktree &lt;name&gt;</code>, or <code>git worktree add</code> then <code>claude</code></td><td>A long-lived worker you want to watch and steer yourself</td></tr>
      <tr><th scope="row">Agent team (experimental)</th><td>Opt-in setting; see the optional beat at the end</td><td>Research and review where teammates must challenge each other</td></tr>
    </tbody>
  </table></div>
  <p>Subagents from your main conversation start in the background by default and report back with a completion notification in a later turn, and they can nest up to three layers deep. That is everything a coordinator needs. Keep agent teams off while you run a worktree fleet: with teams on, a worker can launch as a teammate in your own checkout (see the optional beat at the end).</p>
  <p class="f7-src">Sources: Claude Code docs: <a href="https://code.claude.com/docs/en/sub-agents" target="_blank" rel="noopener">subagents</a>, <a href="https://code.claude.com/docs/en/common-workflows" target="_blank" rel="noopener">common workflows</a> ("Run parallel sessions with worktrees", "Delegate research to subagents").</p>
</div>

<div data-ws-beat>
  <h3>Five roles, five responsibilities</h3>
  <div class="ws-tablewrap"><table>
    <thead><tr><th>Role</th><th>Model / effort</th><th>One job</th><th>Never</th></tr></thead>
    <tbody>
      <tr><th scope="row">Planning session</th><td><span class="ws-fam ws-fam-opus">Opus</span> / medium; high for elevated risk</td><td>Writes the plan file: blocks, dependencies, owned paths, model and effort per block from rung. You approve it</td><td>Runs the fleet or writes production code</td></tr>
      <tr><th scope="row">Coordinator</th><td><span class="ws-fam ws-fam-sonnet">Sonnet</span> / medium</td><td>Executes the approved plan: dispatches, gates, merges approved blocks, keeps state, runs the close-out</td><td>Plans, implements or reviews inline</td></tr>
      <tr><th scope="row">block-worker</th><td>Per block, as the plan records it</td><td>Turns one block into a verified commit on its own branch</td><td>Edits a sibling block's owned files</td></tr>
      <tr><th scope="row">Review-loop coordinator</th><td><span class="ws-fam ws-fam-sonnet">Sonnet</span> / medium</td><td>Runs implement → independent review → fix, with a bounded number of cycles</td><td>Implements, reviews or fixes in its own context</td></tr>
      <tr><th scope="row">Reviewer</th><td><span class="ws-fam ws-fam-opus">Opus</span> / high for risky blocks, <span class="ws-fam ws-fam-opus">Opus</span> / medium otherwise</td><td>Reviews a diff against its brief with no author context</td><td>Shares the implementation conversation</td></tr>
    </tbody>
  </table></div>
  <div class="ws-callout ws-kind-idea ws-track-fleet"><b class="h">Why the coordinator is the cheap model</b>Cost is driven by <i>context × calls × retries</i>. The coordinator lives longest and sees the most integration churn, so it runs on Sonnet at medium effort. Deep reasoning goes to short-lived Opus sessions, the planning session and the reviewer, that start with a clean context and hand back a small artifact.</div>
</div>

<div data-ws-beat>
  <h3>Roles from the playbook</h3>
  <p>Your clone already has three of these roles. <code>.claude/agents/</code> links to <code>playbook/agents/</code>, so <code>coordinator</code>, <code>block-worker</code> and <code>reviewer</code> are there in every session; nothing to copy. Do not save a file with one of those names into the clone's <code>.claude/agents/</code>: it writes through the link and replaces the playbook's own. Each file's frontmatter and the one rule that matters most:</p>
<pre data-ws-kind="output" data-ws-file="playbook/agents/coordinator.md">---
name: coordinator
description: … Executes an already-approved, block-decomposed plan without implementing or redesigning it. …
model: sonnet
effort: medium
---
- No approved plan file → stop. Ask the user to run a planning session (Opus) first.
  Do not decompose the work yourself.</pre>
<pre data-ws-kind="output" data-ws-file="playbook/agents/block-worker.md">---
name: block-worker
description: A pre-briefed implementation worker for fleet/sub-issue execution. Owns exactly one scoped block …
model: sonnet
---
Stay strictly inside your assigned scope — do not touch files, packages,
or concerns owned by sibling workers.</pre>
<pre data-ws-kind="output" data-ws-file="playbook/agents/reviewer.md">---
name: reviewer
description: A local pre-flight reviewer … against a working diff — before the PR is opened. …
model: opus
tools: Read, Grep, Glob, Bash
---
You are read-only by default. Report findings; do not fix them unless explicitly asked.</pre>
  <p>The coordinator passes a model and effort on every spawn; a per-call model wins over the definition's, so <code>model: sonnet</code> in <code>block-worker</code> is the fallback, not the decision. Planning is not an agent file: it is a session of its own. Start one on Opus at medium effort (<code>claude --model opus</code>) and give it the story:</p>
<pre data-ws-copy data-ws-kind="prompt">Plan story/42 as a fleet. Read the story below and the code it touches.
Write the plan to ~/.claude/plans/story-42.md and the block descriptors to
~/.claude/plans/story-42.blocks.json. Give every block an id, title, description,
inputs, outputs, model, effort, a one-sentence rationale and its dependencies.
Size every block with rung table --file ~/.claude/plans/story-42.blocks.json.
Prefer independent blocks over chains. Record open questions; do not implement.</pre>
  <p>Once you approve the plan, start the coordinator as its own session, so it takes on that definition's model and tool restrictions, and give it the plan's path:</p>
<pre data-ws-copy data-ws-kind="shell">claude --agent coordinator --model sonnet</pre>
</div>

<div data-ws-beat>
  <h3>The plan is the contract</h3>
  <p>Every block in the plan carries the same fields: <b>id</b>, <b>title</b>, <b>description</b>, <b>inputs</b>, <b>outputs</b>, <b>model</b>, <b>effort</b>, a one-sentence <b>rationale</b> and its <b>dependencies</b>. Model and effort come from rung (<code>rung table --file blocks.json</code>), never from judgement.</p>
  <ul>
    <li><b>No approved plan, no fleet.</b> The coordinator stops and asks for a planning session; it does not decompose the work itself.</li>
    <li><b>Material changes go back to planning.</b> Adding, removing or merging blocks, or changing ownership, dependencies, a model or the integration strategy, is re-planned and approved. Status, branch names and PR numbers are the coordinator's mechanical updates.</li>
    <li><b>Prior findings, with the optional knowledge-base pack.</b> The plan records what earlier sessions found in a <code>## Prior findings</code> section. Recall belongs to the planning session, so 196 of 215 subagents never used the knowledge base (one machine, three days; time saved not measured).</li>
  </ul>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: who writes the plan?</h3>
  <p>A coordinator receives a story with six tasks. Who decomposes it into blocks and records each block's model and effort?</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="That mixes planning into the longest-lived context in the fleet, the boundary this design protects. Without an approved plan, the coordinator stops.">The coordinator, before delegating anything</button>
    <button data-correct="true" data-feedback="Right: a separate Opus planning session writes the plan file and sizes every block with rung; the Sonnet coordinator executes it as written.">A separate planning session</button>
    <button data-correct="false" data-feedback="Workers own one block each; letting each reshape the story creates inconsistent dependencies and duplicated work.">Each worker, for its own task</button>
  </div>
</div>

<div data-ws-beat>
  <h3>Launching a block: the dispatch-block skill</h3>
  <p>The coordinator never writes a brief by hand. The <code>dispatch-block</code> skill expands a block of the plan into a brief with every section filled in: who owns what, the model, effort, rung profile and rationale, the scope and definition of done quoted from the plan, the branch and PR target, and a pointer to the standards. Its first line is exactly <code>Block &lt;id&gt;</code>: that is how <code>rung audit</code> matches a spawn to its block at close-out.</p>
<pre data-ws-kind="output">Block T2

You own block T2 (Adding backoff cap) of plan "story-42" in your-org/your-repo.

Model: sonnet, effort medium, rung profile P2 - &lt;the plan's rationale&gt;.

Scope / definition of done:
- …</pre>
  <p>It then spawns a <code>block-worker</code> with the model and effort <b>passed on the call, as the plan records them</b>; an unset model inherits the parent's, which makes the record fiction. At most 2 heavy sessions run at once; the rest stay pending.</p>
</div>

<div data-ws-beat data-f7-starmap>
  <h3>Story fleet: the star map</h3>
  <p>Step through one story from prompt to <code>main</code>. Each stage lights the stars that act, and the jump routes the work travels in the direction it moves.</p>
  <div class="ws-stepbar"><div class="ws-stepnav"><button type="button" data-f7-prev>← Back</button><span class="ws-steppos mono" data-f7-count></span><button type="button" data-f7-next>Next →</button></div></div>
  <div data-f7-map></div>
  <div class="ws-callout ws-kind-idea ws-track-fleet ws-enter" data-f7-caption>
    <div class="f7-captions" data-f7-captions aria-hidden="true"></div>
    <span class="f7-live" data-f7-live aria-live="polite"></span>
  </div>
</div>

<div data-ws-beat>
  <h3>Trap: with a remote, an isolated worker starts from main, not from your integration branch</h3>
  <p><code>isolation: worktree</code> gives a subagent its own checkout. By default (<code>worktree.baseRef</code> is <code>"fresh"</code>) that checkout branches from the repository's <b>default branch on the remote</b> (<code>origin/HEAD</code>, usually <code>main</code>), <b>not from the parent session's HEAD</b>. It falls back to your local HEAD only when no remote is configured, or when <code>origin/HEAD</code> is not cached locally and can't be fetched.</p>
  <p>Why it breaks integration flows: you merged T1 into <code>story/42</code>, and T2 depends on T1. T2's worktree starts from <code>main</code>, so T1 is missing. Its tests fail for reasons unrelated to T2, or the worker re-implements T1 and its merge conflicts. Without a remote the same fleet happens to work, so the trap appears the day you push the repository.</p>
  <ol>
    <li><b>Cut the block branch explicitly.</b> The brief names the integration branch as the base, and section 3 of the <code>fleet-checks</code> skill has the worker confirm the dependency is in its base tree before it starts. Make these its first commands, so the base never depends on where the worktree started:
<pre data-ws-copy data-ws-kind="shell">git switch -c block/t2 story/42
git merge-base --is-ancestor story/42 HEAD</pre></li>
    <li><b>Or branch every worktree from HEAD.</b> Set <code>baseRef</code> to <code>"head"</code> in <code>.claude/settings.json</code> and run the coordinator from a checkout that has the integration branch checked out. Inside a worktree, <code>"head"</code> means that worktree's HEAD. The setting cannot name a branch.
<pre data-ws-copy data-ws-kind="file" data-ws-file=".claude/settings.json">{
  "worktree": {
    "baseRef": "head"
  }
}</pre></li>
    <li><b>Or create the worktree yourself</b> for a worker you drive:
<pre data-ws-copy data-ws-kind="shell">git worktree add ../story-42-t2 -b block/t2 story/42
cd ../story-42-t2 &amp;&amp; claude</pre></li>
  </ol>
  <p>Whichever you choose, the base check stays: a dependency is present when it is in the base <i>tree</i>, not when its merge was reported.</p>
  <div class="ws-callout ws-kind-warn ws-track-fleet"><b class="h">Related</b>An isolated subagent takes its <code>CLAUDE.md</code> and rules from your main conversation, not from its worktree's branch. A standards change committed only on <code>story/42</code> does not reach it until the main checkout has it.</div>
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
    <ol><li>Push and record the pending check in the plan's status table.</li><li>Take <b>one</b> non-blocking reading: <code>gh pr checks</code>.</li><li><b>Schedule</b> the follow-up: <code>CronCreate</code> for a re-check in the session, <code>/loop</code> to repeat, <code>/schedule</code> for a cloud task.</li><li>Report what is pending and end the turn.</li></ol>
    <p>Your own background subagents need no polling at all: each one's result reaches the coordinator as a completion notification.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>The plan's status table is the fleet's memory</h3>
  <p>The coordinator ends turns while workers run. When it wakes it should <b>read durable state</b>, not rely on what it remembers. The simplest home is a status table in the plan file:</p>
<pre data-ws-kind="output">| Block | Title               | Depends on | Status      | Evidence                          |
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
  <h3>The fleet-checks skill: four checks, plus verified cleanup</h3>
  <p>The playbook's <code>fleet-checks</code> skill holds the evidence checks. The coordinator applies all four sections; a <code>block-worker</code> applies sections 2 to 4 to its own block.</p>
  <div class="ws-grid">
    <div class="ws-card"><b>1 · Liveness</b><p>A spawned worker is not a started block. Count it as in flight only on evidence: turns beyond the brief, commits, a branch, a PR. Otherwise report it as unknown.</p></div>
    <div class="ws-card"><b>2 · Machine budget</b><p>At most 2 heavy sessions at once; surplus blocks stay pending. One frontend dev server or UI test run at a time across the whole fleet.</p></div>
    <div class="ws-card"><b>3 · Base freshness</b><p>Verify the tree, not the PR: the dependency is in the base before the block starts, and the base is re-checked before the PR opens. See the trap above.</p></div>
    <div class="ws-card"><b>4 · Merge authority</b><p>Merging is never the default. A worker never merges its own block; the coordinator merges into the integration branch, and you merge it into <code>main</code>.</p></div>
    <div class="ws-card"><b>+ Verified cleanup</b><p><code>git worktree list</code>, then <code>git worktree remove</code> what is finished. Claude Code can remove a subagent's worktree right away only when it has no changes or new commits; otherwise it stays until a periodic sweep.</p></div>
  </div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do? A worker went quiet</h3>
  <p>You delegated T3 forty minutes ago. No commits, no branch, and its row says in progress.</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p>Check <b>liveness</b> first: is it waiting on a permission prompt or a question, errored, or never started? Waiting on input is not progress, and a worker blocked on a question looks exactly like a slow one from the status table.</p>
    <p>Then apply the skill's thresholds, not judgement. <b>Failed launch</b> (no evidence it ever started): spawn it again once; a second failure means taking the block back or holding it pending. <b>Stalled</b> (turns, but no new activity across two consecutive reconciliation ticks): message it once with a concrete next action and a definition of done; if the next tick is unchanged, take the block back or dispatch it to a fresh worker.</p>
    <p>If it stopped on ambiguity, that is a <b>spec defect</b>: fix the brief rather than reaching for a bigger model. Correct the row: it was never truly in progress. Report evidence, or report <b>unknown</b>.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Close-out: audit selection against reality</h3>
  <p>Once every worker has finished and the integration branch has passed validation, let rung compare what the coordinator spawned with what the selector prescribes for the plan's blocks:</p>
<pre data-ws-copy data-ws-kind="shell">rung audit --dry-run --source claude --session &lt;coordinator-session-id&gt; --blocks blocks.json</pre>
  <ul>
    <li>Each spawn is matched to its block by its first line, <code>Block &lt;id&gt;</code>; a spawn that matches no block is a finding.</li>
    <li>Exit codes: <code>0</code> clean, <code>1</code> findings, <code>2</code> error, <code>10</code> pull request not ready.</li>
    <li><code>--dry-run</code> prints the report and posts nothing. Add <code>--pr owner/repo#n</code> and drop <code>--dry-run</code> to keep one comment on the pull request up to date.</li>
    <li>Fix a discrepancy, or record a justified override. Never replace missing evidence with a hand-written success claim. Then remove the worktrees and check they are gone.</li>
  </ul>
  <div class="ws-callout ws-kind-idea ws-track-fleet"><b class="h">Why it matters</b>A delegation with no model falls back to the definition, then <code>CLAUDE_CODE_SUBAGENT_MODEL</code>, then the main conversation's model. If nobody checks, the plan's cost story is fiction.</div>
</div>

<div data-ws-beat data-ws-optional>
  <h3>Optional and experimental: agent teams</h3>
  <p>An agent team is a lead session plus teammates: full Claude Code sessions that share a task list and message each other directly. Teams are <b>experimental and disabled by default</b>:</p>
<pre data-ws-copy data-ws-kind="file" data-ws-file=".claude/settings.json">{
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
  <div class="ws-callout ws-kind-warn ws-track-fleet"><b class="h">Plan approval is not a gate by default</b>A teammate spawned while the lead is in plan mode plans first and sends the lead an approval request. Unless you changed that teammate's permission mode after it spawned, Claude Code approves the plan as soon as the request arrives, without the lead reviewing it. Even when the lead does review, you are not asked. For a real gate use a <code>TaskCompleted</code> hook, which blocks completion when it exits with code 2, or review the change yourself before integrating it.</div>
  <p class="f7-src">Source: <a href="https://code.claude.com/docs/en/agent-teams" target="_blank" rel="noopener">Claude Code docs: agent teams</a> ("Have teammates plan before implementing", "Limitations", "Claude spawns teammates instead of subagents") and <a href="https://code.claude.com/docs/en/sub-agents" target="_blank" rel="noopener">subagents</a> ("Subagent names").</p>
</div>
`,
    init: window.WorkshopStarMap.init
  });
})();
