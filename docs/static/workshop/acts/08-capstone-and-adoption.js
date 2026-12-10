/* Section 08 (fleet) — tool-neutral story capstone and adoption. */
Workshop.registerAct({
  id: "act-08",
  order: 8,
  track: "fleet",
  trackGoal: true,
  title: "Story capstone & adoption",
  kicker: "Design and run an auditable story workflow, take the cheat sheet home, and commit to a next step",
  minutes: 8,
  optional: false,
  html: String.raw`
<div data-ws-beat data-ws-stepper>
  <h3>Story fleet launchpad</h3>
  <p>Five steps from a story to an integrated, verified change set. Use the equivalent capabilities in your own environment; no plugin, playbook library or agent pack is required.</p>
  <div data-ws-step>
    <b>1. Establish the baseline and authority.</b>
    <p>Write a one-page brief containing the story's definition of done, repository validation entry points, file ownership, merge authority, concurrency limits and cleanup policy. Identify which rules already live in repository guidance and which must be repeated in every delegation.</p>
<pre data-ws-copy>Before delegating, confirm:
- the base revision and integration target;
- required tests and repository validation;
- who may approve, merge and change release files;
- what evidence is required for completion and cleanup.</pre>
  </div>
  <div data-ws-step>
    <b>2. Plan and select deliberately.</b>
    <p>Use a separate planner to decompose the story into independently verifiable blocks with dependencies and ownership. Record each block's verifier, spec precision, novelty, risk domains, expected context, model tier and effort. Refine ambiguity before implementation.</p>
<pre data-ws-copy>For every block, record:
id · owned paths · dependencies · definition of done · verifier
risk domains · model tier + effort · selection rationale · review requirement</pre>
  </div>
  <div data-ws-step>
    <b>3. Delegate with self-contained briefs.</b>
    <p>Start workers within capacity and dependency limits. Each kickoff states the block id, goal, owned paths, plan excerpt, verifier, model/effort and output contract. Use fresh sessions for focused work and completion notifications or scheduled reconciles instead of busy waiting.</p>
<pre data-ws-copy>Block &lt;id&gt;: implement exactly the approved block.
Goal and done: &lt;observable outcome and verifier&gt;
Owned paths: &lt;paths&gt; — do not edit sibling blocks.
Validation: &lt;repository task&gt;.
Return: diff summary, exact validation results, open questions and artifacts.
Stop on ambiguity rather than guessing.</pre>
  </div>
  <div data-ws-step>
    <b>4. Review and integrate with evidence.</b>
    <p>Give risky or unverified work a fresh-context reviewer. Route findings back through a bounded fix loop. Integrate only when required checks pass, findings are resolved, the head commit is expected and the person or role has merge authority. Keep final integration as one coherent change set.</p>
  </div>
  <div data-ws-step>
    <b>5. Audit, report and clean up.</b>
    <p>Compare selected versus actual model tier and effort, record retries and overrides, and check that every block has validation and required review evidence. Archive or remove sessions and working copies only after their artifacts are preserved. Report anything unverified as unverified.</p>
    <p>If you use deterministic guardrails, test both sides: a dangerous operation must be denied and a benign operation must still be allowed. A guardrail complements instructions; it does not replace tests or review.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Take-home cheat sheet</h3>
  <table>
    <thead><tr><th></th><th>I · Junior</th><th>II · Intermediate</th><th>III · Advanced</th></tr></thead>
    <tbody>
      <tr><td><b>Goal</b></td><td>One verified task or bug</td><td>One non-trivial task with coordinated roles</td><td>Multiple tasks or an entire story with auditable integration</td></tr>
      <tr><td><b>Structure</b></td><td>One terminal-based agent session</td><td>Parent + focused research, plan, implementation and review sessions</td><td>Coordinator + planner + bounded workers + independent reviewers</td></tr>
      <tr><td><b>Key moves</b></td><td>Give a verifier; reset polluted context; review the diff</td><td>Separate contexts; make handoffs explicit; review without author bias</td><td>Select models from evidence; persist state; reconcile asynchronously; audit and clean up</td></tr>
      <tr><td><b>Guidance</b></td><td>Short standing rules and relevant on-demand playbooks</td><td>Reusable role definitions plus self-contained kickoffs</td><td>Versioned baseline, unambiguous roles, deterministic controls where needed</td></tr>
      <tr><td><b>Proof</b></td><td>Repository validation + reviewed diff</td><td>Plan approval + validation + fresh-context findings</td><td>Per-block evidence + integrated validation + selection/cleanup audit</td></tr>
    </tbody>
  </table>
  <div class="ws-callout ws-track-fleet"><b class="h">The invariant across all three tracks</b>State intent precisely, bound the work, choose the cheapest adequate reasoning, verify objectively, review without author bias and leave durable evidence. Tools change; those principles survive.</div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: a coordinator ignores the team's pull-request hygiene rule. What should you investigate first?</h3>
  <div class="ws-options">
    <button data-correct="false" data-feedback="A bigger model cannot fix guidance that was never discovered or a brief that omitted the rule.">The coordinator needs a bigger model</button>
    <button data-correct="true" data-feedback="Right — check available, discovered and applied separately; inspect inheritance and the delegation brief, then use a fresh-session behavioural probe.">Whether the baseline was discovered and applied by this kind of session</button>
    <button data-correct="false" data-feedback="A guardrail may enforce a specific prohibition, but it does not supply the whole policy or prove that guidance loaded.">Whether every policy has been converted into a guardrail</button>
  </div>
</div>

<div data-ws-beat>
  <h3>Capstone review: can you defend the workflow?</h3>
  <p>Before running a real story, explain your design to a teammate and answer these questions without naming a product feature:</p>
  <ol>
    <li>Why does each session exist, and what context does it deliberately <i>not</i> contain?</li>
    <li>What objective check stops each implementation loop?</li>
    <li>Which errors require a better spec, which require escalation, and which require a human?</li>
    <li>What durable state lets work resume after a session ends?</li>
    <li>What evidence proves the final change is integrated, reviewed and safe to clean up?</li>
  </ol>
  <p>If the answers are clear, run a small two- or three-block story first. Increase concurrency only after the handoffs and audits work.</p>
</div>

<div data-ws-beat data-ws-poll>
  <h3>Your commitment for the next two weeks</h3>
  <div class="ws-options">
    <button data-ws-option>Ship one verified task with a terminal-based agent (Track I)</button>
    <button data-ws-option>Ship one task with coordinated sessions and fresh-context review (Track II)</button>
    <button data-ws-option>Run a small story with explicit selection, state and cleanup evidence (Track III)</button>
    <button data-ws-option>Write and test one reusable role definition for my team</button>
  </div>
  <p>Keep this static workshop locally and revisit the track that matches your next task. Adapt the examples to your own client and repository rather than treating their syntax as a standard.</p>
</div>
`,
  init: function () {}
});
