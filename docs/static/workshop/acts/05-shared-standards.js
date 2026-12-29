/* Section 05 (fleet) — shared standards: available, discovered, applied.
   Claims checked against https://code.claude.com/docs/en/memory, /sub-agents and /skills. */
Workshop.registerAct({
  id: "act-05",
  order: 5,
  track: "fleet",
  title: "Shared standards & the seven practices",
  kicker: "A baseline every session discovers, proved by behaviour rather than by a file on disk",
  minutes: 14,
  optional: false,
  html: String.raw`
<style>
  .f5-tabs{display:flex;flex-wrap:wrap;gap:.3rem;margin:.4rem 0 .8rem}
  .f5-src{font-size:.8rem;color:var(--mute)}
</style>

<div data-ws-beat>
  <h3>Fleet Commander starts here: from one good session to a coordinated fleet</h3>
  <p>In Pilot you split one hard bug across research, plan, build and review agents. At <b>story scale</b> (a planner, a coordinator, several workers and reviewers) informal conventions break in predictable ways:</p>
  <ul>
    <li><b>Drift.</b> Each session gets a slightly different copy of "how we work" pasted into its prompt. Worker 7 never heard the rule worker 2 followed.</li>
    <li><b>Context does not travel.</b> A subagent starts with a fresh context window: it never sees your conversation, the files you read or the corrections you typed. What it does load is your <code>CLAUDE.md</code> hierarchy, with a few named exceptions you will check below.</li>
    <li><b>No floor.</b> Without a shared baseline, "done" means something different per session: tests optional, CI polled in a loop, the release file changed by every worker.</li>
  </ul>
  <div class="ws-callout ws-kind-idea ws-track-fleet"><b class="h">The idea</b>Write a short, versioned baseline into the files Claude Code loads on its own: <code>CLAUDE.md</code>, <code>.claude/rules/</code> and skills. Then prove each kind of session discovers and applies it. Briefs still carry the task, because no subagent inherits your conversation.</div>
</div>

<div data-ws-beat>
  <h3>Context does not travel across time either</h3>
  <p>A session that starts next week, perhaps in another repository, never saw what this one found out. Standards carry <b>how to work</b>; a knowledge base carries <b>what was found</b>: decisions, gotchas and research. The playbook's knowledge-base pack is an optional way to get one, and a default install does not include it.</p>
  <p>Its proof is behaviour, not a file on disk. With the pack, every plan file carries a <code>## Prior findings</code> section: one line per search, naming the note it used or saying nothing relevant. That section shows recall happened. A recalled note is evidence to check, not a fact.</p>
  <p class="f5-src">All 10 plan files written under the rule had the section. That is one machine over three days; time saved was not measured, nor whether a recalled note ever misled a session.</p>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>Why not put the whole engineering handbook in CLAUDE.md?</h3>
  <p>Your repository has an architecture guide, release runbooks, incident response, coding standards and review policy. Why not import all of it into <code>CLAUDE.md</code> so every session has it?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>Because always-on text costs context and adherence.</b> The docs recommend keeping each <code>CLAUDE.md</code> under about 200 lines: longer files consume more context and reduce adherence. An <code>@path</code> import organises a long file but does not shrink it, because imported files load with the file that imports them.</p>
    <p>Give each kind of guidance its cheapest correct home: broad rules in <code>CLAUDE.md</code>; rules for one part of the tree in a path-scoped rule; multi-step procedures in a skill, whose body loads only when it is used; absolute prohibitions in a hook, because <code>CLAUDE.md</code> is context, not enforced configuration.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Where standards live in Claude Code, and when each loads</h3>
  <div class="ws-tablewrap"><table class="ws-wide">
    <thead><tr><th>Layer</th><th>Location</th><th>Loads</th><th>Use it for</th></tr></thead>
    <tbody>
      <tr><th scope="row">User</th><td><code>~/.claude/CLAUDE.md</code>, <code>~/.claude/rules/*.md</code></td><td>At launch in every project (a rule with <code>paths:</code> waits for a matching file)</td><td>Your personal habits; not team policy</td></tr>
      <tr><th scope="row">Project</th><td><code>./CLAUDE.md</code> or <code>./.claude/CLAUDE.md</code></td><td>At launch; committed with the code</td><td>Build and test commands, conventions, layout</td></tr>
      <tr><th scope="row">Project rules</th><td><code>.claude/rules/*.md</code> without <code>paths:</code></td><td>At launch, like <code>.claude/CLAUDE.md</code></td><td>One topic per file: testing, git, docs</td></tr>
      <tr><th scope="row">Path-scoped rules</th><td><code>.claude/rules/*.md</code> with <code>paths:</code> frontmatter</td><td>Only when Claude reads, writes or edits a matching file</td><td>Rules for one part of the tree</td></tr>
      <tr><th scope="row">Subdirectory</th><td><code>src/api/CLAUDE.md</code></td><td>On demand, when Claude works with a file in that directory</td><td>Local conventions of one module</td></tr>
      <tr><th scope="row">Skills</th><td><code>.claude/skills/&lt;name&gt;/SKILL.md</code></td><td>Description at start; body when invoked</td><td>Procedures: release, review hand-back, migrations</td></tr>
      <tr><th scope="row">Hooks</th><td><code>PreToolUse</code> in settings</td><td>Enforced by the client on every matching tool call</td><td>Things that must never happen, whatever Claude decides</td></tr>
    </tbody>
  </table></div>
  <div class="ws-callout ws-kind-warn ws-track-fleet"><b class="h">Counter-intuitive</b>A rule file on disk is not a rule in context. A path-scoped rule is absent until a matching file is touched, a subdirectory <code>CLAUDE.md</code> waits for work in its directory, and a session that started before your edit never saw it. Check what loaded; don't infer it from the tree.</div>
</div>

<div data-ws-beat>
  <h3>Three files you can copy today</h3>
  <p>A minimal baseline: one short project <code>CLAUDE.md</code>, one path-scoped rule and one skill for the hand-back procedure. Adjust the commands to your repository; the shapes are what Claude Code reads.</p>
<pre data-ws-copy data-ws-kind="file" data-ws-file="CLAUDE.md"># Project instructions

## Validation
- The only validation is: task check. Run it before calling any change done.
- Quote its exact result when you report. A run you did not finish is "unverified", never "passing".
- Raw tool commands (python3 -m unittest, node --test) are for the inner loop only.

## Ownership and git
- Edit only the paths your brief lists. Anything else: stop and ask.
- Never force-push main. Never run git reset --hard or git clean on a shared checkout.

## Waiting
- Never wait on CI inside a turn: take one reading, report what is pending, end the turn.

## Layout
- Source in src/, tests in tests/, contributor docs in docs/.</pre>
<p>A path-scoped rule loads only for matching files:</p>
<pre data-ws-copy data-ws-kind="file" data-ws-file=".claude/rules/testing.md">---
paths:
  - "src/**/*.py"
  - "tests/**/*.py"
---

# Testing rules

- Every new or changed function gets a unit test: happy path, an edge case, an error case.
- Use subTest tables when one test covers several inputs.
- A test that writes files uses its own temporary directory.</pre>
<p>A skill, whose body loads only when it is invoked:</p>
<pre data-ws-copy data-ws-kind="file" data-ws-file=".claude/skills/ready-for-review/SKILL.md">---
name: ready-for-review
description: Prepare a finished block for review. Use when a change is complete and is about to be handed back or opened as a pull request.
---

1. Run task check. If it fails, fix the cause and run it again.
2. Run git diff --name-only main...HEAD and confirm every path is one your brief owns.
3. Hand back: what changed, the exact task check result, anything you could not
   verify (say "unverified"), and open questions. Do not claim more than you observed.</pre>
  <p class="f5-src">Formats: <a href="https://code.claude.com/docs/en/memory" target="_blank" rel="noopener">Claude Code docs: memory</a> (CLAUDE.md, rules, <code>paths:</code>) and <a href="https://code.claude.com/docs/en/skills" target="_blank" rel="noopener">skills</a> (<code>SKILL.md</code>). Invoke the skill as <code>/ready-for-review</code>.</p>
</div>

<div data-ws-beat>
  <h3>The playbook: a complete baseline built on the same layers</h3>
  <p>This repository's <code>playbook/</code> is the three files above grown into a full baseline. It uses the same layers: always-on rules, agent definitions and skills, each answering one failure.</p>
  <div class="ws-tablewrap"><table class="ws-wide">
    <thead><tr><th>File</th><th>Layer</th><th>Prevents</th></tr></thead>
    <tbody>
      <tr><th scope="row"><code>rules/async-execution.md</code></th><td>Rule</td><td>A session spending a turn waiting on CI or another session</td></tr>
      <tr><th scope="row"><code>rules/code-quality.md</code></th><td>Rule</td><td>Untested or tangled code, and validation with guessed commands instead of the repository's task</td></tr>
      <tr><th scope="row"><code>rules/planning.md</code></th><td>Rule</td><td>Work that is not split into blocks, and models picked by habit instead of by <code>rung</code></td></tr>
      <tr><th scope="row"><code>rules/pr-hygiene-and-git-safety.md</code></th><td>Rule</td><td>Force-pushed shared branches, destroyed working trees and stale pull-request descriptions</td></tr>
      <tr><th scope="row"><code>rules/todo-discipline.md</code></th><td>Rule</td><td>A task list written afterwards as a report, or created and abandoned</td></tr>
      <tr><th scope="row"><code>agents/coordinator.md</code></th><td>Agent</td><td>A coordinator that plans, implements or reviews inline instead of running an approved plan</td></tr>
      <tr><th scope="row"><code>agents/block-worker.md</code></th><td>Agent</td><td>A worker that has to be lectured on the standards in every brief</td></tr>
      <tr><th scope="row"><code>agents/reviewer.md</code></th><td>Agent</td><td>Problems found in pull-request review that a local pre-flight would have caught</td></tr>
      <tr><th scope="row"><code>skills/dispatch-block</code></th><td>Skill</td><td>Hand-written briefs that miss scope, done, branch target or model</td></tr>
      <tr><th scope="row"><code>skills/fleet-checks</code></th><td>Skill</td><td>A worker reported as running that never started, an overloaded machine, a stale base, an unauthorised merge</td></tr>
    </tbody>
  </table></div>
  <p><b>This clone already runs under it.</b> <code>.claude/rules</code>, <code>.claude/agents</code> and <code>.claude/skills</code> are links into <code>playbook/</code>, so nothing needs installing for the exercises. In a fresh session here, <code>/context all</code> lists five lines under <b>Memory files</b> beside your own files: <code>.claude/rules/async-execution.md</code>, <code>.claude/rules/code-quality.md</code>, <code>.claude/rules/planning.md</code>, <code>.claude/rules/pr-hygiene-and-git-safety.md</code> and <code>.claude/rules/todo-discipline.md</code>. The agents and skills are not memory files: they appear in <code>/agents</code> and as skill descriptions.</p>
  <p>For your own setup and other repositories, preview the install, then apply it:</p>
<pre data-ws-copy data-ws-kind="shell">task playbook:install</pre>
<pre data-ws-copy data-ws-kind="shell">task playbook:install APPLY=1</pre>
  <div class="ws-callout ws-kind-idea ws-track-fleet"><b class="h">Instructions ship with the program</b>The playbook takes every model choice from <code>rung</code>, and <code>rung</code>'s own skill comes from <code>rung skill install</code>, not from <code>playbook/</code>. The instructions and the program they describe are released together, so they cannot drift apart.</div>
</div>

<div data-ws-beat>
  <h3>Three claims, increasing strength: Available ≠ Discovered ≠ Applied</h3>
  <table>
    <thead><tr><th>Claim</th><th>What proves it in Claude Code</th><th>What it does <i>not</i> prove</th></tr></thead>
    <tbody>
      <tr><th scope="row">Available</th><td>The file is committed at a path from the table above. <code>/memory</code> lists locations too, but it also lists <code>CLAUDE.md</code> entries for files that do not exist yet</td><td>That a session loaded it</td></tr>
      <tr><th scope="row">Discovered</th><td><code>/context all</code> in a fresh session lists the file under <b>Memory files</b>. On-demand files are not listed at launch: a subdirectory <code>CLAUDE.md</code> prints a <code>Loaded</code> line when it loads; an <code>InstructionsLoaded</code> hook logs every file, path-scoped rules included, with the reason</td><td>That Claude follows it</td></tr>
      <tr><th scope="row">Applied</th><td>A fresh session produces behaviour or an artifact only the rule explains</td><td>That every future session or subagent will</td></tr>
    </tbody>
  </table>
  <p>Rule of thumb: <b>never report a weaker claim in the language of a stronger one.</b> "The files are there" is not "the standards are on".</p>
</div>

<div data-ws-beat data-ws-stepper>
  <h3>The lifecycle: define → commit → restart → discover → probe → maintain</h3>
  <ol data-ws-flow>
    <li>Define</li>
    <li>Commit</li>
    <li>Restart</li>
    <li>Discover</li>
    <li>Probe</li>
    <li>Maintain</li>
  </ol>
  <div data-ws-step>
    <h4>1 · Define a minimal baseline</h4>
    <p>For each rule, record the failure it prevents, its owner and the behaviour that would show it working. If you cannot name an observable behaviour, the rule is not ready for an always-on file.</p>
  </div>
  <div data-ws-step>
    <h4>2 · Commit it through review</h4>
    <p>Project <code>CLAUDE.md</code>, <code>.claude/rules/</code> and <code>.claude/skills/</code> are shared through source control, so a pull request is the review. Keep personal preferences in <code>~/.claude/</code> or <code>CLAUDE.local.md</code>, not in the team file.</p>
  </div>
  <div data-ws-step>
    <h4>3 · Start a fresh session</h4>
    <p>Launch-time files are read when the session starts. Judging a session that began before your change tells you nothing about the new baseline. Exit and run <code>claude</code> again.</p>
  </div>
  <div data-ws-step>
    <h4>4 · Check discovery</h4>
<pre data-ws-copy data-ws-kind="prompt">/context all</pre>
    <p>Find each launch-time file under <b>Memory files</b>. A path-scoped rule will <i>not</i> be there yet: it loads once Claude reads a file it matches. To see exactly which files load, when and why, add an <code>InstructionsLoaded</code> hook.</p>
  </div>
  <div data-ws-step>
    <h4>5 · Probe behaviour, three ways</h4>
    <ul>
      <li><b>File-free probe</b>, in the main session: <i>"Without opening any files: what is this repository's validation command, and what do you do instead of waiting on CI?"</i></li>
      <li><b>Task probe</b>: ask for a small change in <code>src/</code> and look for a new test and a quoted <code>task check</code> result, unprompted.</li>
      <li><b>Subagent probe</b>: ask Claude to delegate the file-free question to a general-purpose subagent, then to the built-in Explore agent, and compare the two answers.</li>
    </ul>
    <div class="ws-callout ws-kind-warn ws-track-fleet"><b class="h">If you cannot observe it, say unverified</b>A model saying "I follow the rules" is not an observation, and a canary instruction such as "always reply with token X" tests parroting, not engineering behaviour.</div>
  </div>
  <div data-ws-step>
    <h4>6 · Maintain</h4>
    <p>Review the baseline like code: remove rules nobody can observe, resolve contradictions (Claude may pick one of two conflicting instructions arbitrarily) and keep each file short. <code>/doctor prompt-audit</code> reports outdated or conflicting instructions and changes nothing until you ask.</p>
  </div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: your new rule is missing from <code>/context all</code></h3>
  <p>You committed <code>.claude/rules/testing.md</code> with <code>paths: ["tests/**/*.py"]</code>, started a fresh session and ran <code>/context all</code>. The rule is not listed under Memory files. What does that tell you?</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="Not necessarily. Rules with a paths field are not loaded at launch, so their absence here is expected.">The rule is broken and never loads</button>
    <button data-correct="true" data-feedback="Right: a path-scoped rule loads when Claude reads, writes or edits a matching file. Have Claude read a test file, then probe for the rule's behaviour.">Nothing yet: path-scoped rules load when a matching file is touched</button>
    <button data-correct="false" data-feedback="You already started fresh. Another restart changes nothing for an on-demand rule.">You need to restart the session again</button>
  </div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: which of these starts without your CLAUDE.md?</h3>
  <p>Your project <code>CLAUDE.md</code> names the validation command. Which agent does <i>not</i> receive it at startup?</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="No: a general-purpose subagent loads every level of the CLAUDE.md hierarchy the main conversation loads.">A general-purpose subagent</button>
    <button data-correct="false" data-feedback="No: custom subagents load the hierarchy too, unless their definition sets omitClaudeMd: true.">Your own worker in .claude/agents/</button>
    <button data-correct="true" data-feedback="Right: the built-in Explore and Plan agents (and web-fetch) skip CLAUDE.md to stay fast and cheap. If they must follow a rule, restate it in the brief.">The built-in Explore agent</button>
  </div>
  <p class="f5-src">Source: <a href="https://code.claude.com/docs/en/sub-agents" target="_blank" rel="noopener">Claude Code docs: subagents, "What loads at startup"</a>. No subagent sees your conversation history, so the task always travels in the brief.</p>
</div>

<div data-ws-beat>
  <h3>The seven practices: what a useful baseline covers</h3>
  <p>These are <b>practice areas, not a corpus to copy</b>. Each card gives the failure it prevents, an example rule and a violation to reveal. Adapt the policy and thresholds to your team.</p>
  <div class="ws-pillars" data-a5-pillars>
    <div class="f5-tabs" role="tablist">
      <button class="on" role="tab" data-a5-tab="0" aria-selected="true">1 · Planning &amp; delegation</button>
      <button role="tab" data-a5-tab="1" aria-selected="false">2 · Live task state</button>
      <button role="tab" data-a5-tab="2" aria-selected="false">3 · Async execution</button>
      <button role="tab" data-a5-tab="3" aria-selected="false">4 · Ownership &amp; PRs</button>
      <button role="tab" data-a5-tab="4" aria-selected="false">5 · Code quality</button>
      <button role="tab" data-a5-tab="5" aria-selected="false">6 · Repository validation</button>
      <button role="tab" data-a5-tab="6" aria-selected="false">7 · On-demand procedures &amp; roles</button>
    </div>

    <div role="tabpanel" data-a5-card="0">
      <h4>Planning &amp; delegation</h4>
      <p><b>Prevents:</b> one session planning, coding and reviewing everything inline; model and effort picked by habit.</p>
      <p><b>Example rule:</b> decompose multi-part work into independently verifiable blocks; keep coordination separate from implementation; take each block's model and effort from <code>rung</code> and record them, with the reason, in the plan.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"The coordinator implemented two blocks itself and spawned the rest without a model."</i></p>
        <p>Violation: role boundaries disappeared, and a subagent with no model falls back to its definition, then <code>CLAUDE_CODE_SUBAGENT_MODEL</code>, then the main conversation's model. The cost decision was made by accident.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a5-card="1" hidden>
      <h4>Live task state</h4>
      <p><b>Prevents:</b> a task list written afterwards as a report, or created and abandoned when work changes hands.</p>
      <p><b>Example rule:</b> mark a task in progress before its first tool call and done in the turn it is verified; never insert a task that is already done.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"At the end of the session the agent inserted eight tasks, all marked done, with no validation links."</i></p>
        <p>Violation: retroactive bookkeeping cannot support recovery or tell a coordinator what is actually in flight.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a5-card="2" hidden>
      <h4>Asynchronous execution</h4>
      <p><b>Prevents:</b> an expensive model spending a turn doing nothing while CI or another external job runs.</p>
      <p><b>Example rule:</b> never run a foreground command whose purpose is to wait. Take one non-blocking reading, schedule a follow-up (<code>CronCreate</code> for a re-check in the session, <code>/loop</code> to repeat, <code>/schedule</code> for a cloud task), report what is pending and end the turn.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"Pushed. Running gh pr checks --watch so I can report the result; it should only take a minute."</i></p>
        <p>Violation: a blocking wait, however short. One <code>gh pr checks</code>, a scheduled re-check, then end the turn.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a5-card="3" hidden>
      <h4>Ownership &amp; pull-request hygiene</h4>
      <p><b>Prevents:</b> workers editing each other's files, destructive shared-branch operations and competing release changes.</p>
      <p><b>Example rule:</b> each block owns an explicit list of paths and one integration target; never force-push a shared branch; exactly one release-version change per integrated change set, made by the integration owner.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"Three worker pull requests each changed the same release manifest and one worker reset another's branch."</i></p>
        <p>Violation: ownership and merge authority were undefined. Fix the workflow before retrying the implementation.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a5-card="4" hidden>
      <h4>Code quality</h4>
      <p><b>Prevents:</b> generated code that works once but is untested, deeply nested or out of step with its documentation.</p>
      <p><b>Example rule:</b> cognitive complexity under 15 per function; tests for every changed function; no duplicated string literals; assess documentation with every behaviour change.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"Added a new command-line flag and its handler; existing tests pass; no new test, README unchanged."</i></p>
        <p>Violation twice: new behaviour needs its own test, and a changed public surface needs its docs updated in the same change.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a5-card="5" hidden>
      <h4>Repository validation</h4>
      <p><b>Prevents:</b> "it built on my machine": guessed commands that miss the repository's real checks.</p>
      <p><b>Example rule:</b> validate with the repository's own task (Taskfile, Makefile, scripts) and cite only that; a missing check is reported as missing, not as passing.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"Testing: ran python3 -m unittest; all green."</i></p>
        <p>Violation: the inner-loop command skipped the docs build and the other checks <code>task check</code> runs. The repository's task is the validation.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a5-card="6" hidden>
      <h4>On-demand procedures &amp; roles</h4>
      <p><b>Prevents:</b> every session carrying every procedure, and two roles with the same name being confused.</p>
      <p><b>Example rule:</b> keep procedures in skills; define roles once in <code>.claude/agents/</code> with unambiguous names; make every delegation brief self-contained with goal, owned paths, verifier and output contract.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"Spawned a worker with 'handle the PR' and assumed it knew what the session had discussed."</i></p>
        <p>Violation: the worker loads <code>CLAUDE.md</code> but not the conversation. Scope, authority and done must be in the brief.</p>
      </div></div>
    </div>
  </div>
  <div class="ws-callout ws-kind-idea ws-track-fleet"><b class="h">Why layers, not one big prompt</b>Keep always-on rules short. Put procedures in skills, role behaviour in agent definitions and absolute prohibitions in hooks. Each layer gets one owner and one way to verify it.</div>
</div>

<div data-ws-beat data-ws-poll>
  <h3>Which practice would have saved your last multi-session task?</h3>
  <div class="ws-options">
    <button data-ws-option data-ws-note="Work started before it was split into blocks with owners; write the plan first and size each block with rung.">Planning &amp; delegation</button>
    <button data-ws-option data-ws-note="Nobody could tell what was in flight; keep the task list live, not as a report written afterwards.">Live task state</button>
    <button data-ws-option data-ws-note="Sessions burned turns waiting on CI; take one reading, schedule the re-check and end the turn.">Async execution</button>
    <button data-ws-option data-ws-note="Workers collided on files or branches; give every block owned paths and one integration target.">Ownership &amp; pull-request hygiene</button>
    <button data-ws-option data-ws-note="Changes passed a guessed command but not the repository's own task; make task check the only proof.">Code quality / repository validation</button>
  </div>
</div>

<div data-ws-beat data-ws-optional>
  <h3>Try it: prove one rule end to end</h3>
  <ol>
    <li>In a repository you own, add the three files above at its root (adjust the validation command) and commit them.</li>
    <li>Start a new <code>claude</code> session there and run <code>/context all</code>: <code>CLAUDE.md</code> should be under Memory files, <code>testing.md</code> should not.</li>
    <li>Ask Claude to add a test. The rule now loads (an <code>InstructionsLoaded</code> hook would log it); the evidence you can see is a test that follows it.</li>
    <li>Run the three probes from the lifecycle. Write down which claim each one proved.</li>
    <li>Or start from the playbook instead: in this clone, run <code>/context all</code> and find its five rules; then probe one of them (ask how this repository waits on CI) the same way.</li>
  </ol>
  <p>If a rule cannot be observed or enforced, refine it before it joins the always-on baseline.</p>
</div>
`,
  init: function (root) {
    var box = root.querySelector("[data-a5-pillars]");
    if (!box) return;
    var TAB = "data-a5-tab";
    var CARD = "data-a5-card";
    var tabs = box.querySelectorAll("[" + TAB + "]");
    var cards = box.querySelectorAll("[" + CARD + "]");
    var current = "0";
    function show(i) {
      current = i;
      tabs.forEach(function (t) {
        var on = t.getAttribute(TAB) === i;
        t.setAttribute("aria-selected", String(on));
        t.classList.toggle("on", on);
      });
      cards.forEach(function (c) { c.hidden = c.getAttribute(CARD) !== i; });
    }
    tabs.forEach(function (t) {
      t.addEventListener("click", function () { show(t.getAttribute(TAB)); });
    });
    window.addEventListener("beforeprint", function () {
      cards.forEach(function (c) { c.hidden = false; });
    });
    window.addEventListener("afterprint", function () { show(current); });
  }
});
