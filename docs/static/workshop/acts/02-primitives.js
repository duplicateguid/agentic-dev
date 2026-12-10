/* Section 02 (pilot) — four guidance primitives. */
Workshop.registerAct({
  id: "act-02",
  order: 2,
  track: "pilot",
  title: "The four primitives",
  kicker: "Put each piece of guidance where it costs least and works best",
  minutes: 6,
  optional: false,
  html: String.raw`
<div data-ws-beat>
  <h3>Why one giant prompt fails</h3>
  <p>The tempting move is to paste every rule, playbook and warning into one long prompt (or one huge instructions file). It backfires for the reasons you saw in Section 01:</p>
  <ul>
    <li><b>It is paid every turn.</b> Text that is always loaded eats context budget even when it is irrelevant to the task at hand.</li>
    <li><b>It dilutes attention.</b> The rule that matters right now competes with fifty that do not.</li>
    <li><b>It is only advice.</b> A model can read "never force-push the main branch" and still do it. Prose is not enforcement.</li>
  </ul>
  <div class="ws-callout ws-track-pilot"><b class="h">The idea</b>Agent environments usually offer four places to put guidance, under different names. Each has a different <i>loading rule</i>, <i>isolation boundary</i> and <i>cost</i>. Choosing the right one is most of the craft.</div>
</div>

<div data-ws-beat>
  <h3>The four primitives</h3>
  <div class="ws-grid">
    <div class="ws-card"><b>1 · Standing instructions</b><br><small>Always on or path-scoped</small><p>Short rules loaded automatically at session start or when matching files are involved. Use for stable coding standards, ownership boundaries and validation expectations.</p><p><small>Cost: context whenever loaded. Keep them short and check which files your client actually discovers.</small></p></div>
    <div class="ws-card"><b>2 · On-demand playbooks</b><br><small>Lazy-loaded; often called skills</small><p>A procedure whose short description is visible before its details. Use for occasional workflows such as release preparation or CI failure triage.</p><p><small>Cost: a description until selected; the full procedure only when needed.</small></p></div>
    <div class="ws-card"><b>3 · Custom agent roles</b><br><small>Isolated persona and context</small><p>A named role with its own prompt, permissions, model choice and separate context. Use when a role should not share the author's working memory — especially a fresh-eyes reviewer.</p><p><small>Cost: a separate session and an explicit handoff.</small></p></div>
    <div class="ws-card"><b>4 · Deterministic hooks</b><br><small>Enforcement outside the model</small><p>A program run before or after a tool call that can allow, deny or audit it. Use for operations that must never happen, such as destructive shared-branch commands.</p><p><small>Cost: operational maintenance rather than prompt tokens. Install deliberately and test both denial and allowance.</small></p></div>
  </div>
  <div class="ws-callout ws-track-pilot"><b class="h">Rule of thumb</b>Always true → standing instruction. Sometimes needed → on-demand playbook. Needs its own head → custom role. Must <i>never</i> happen → deterministic hook.</div>
</div>

<div data-ws-beat>
  <h3>Names and loading rules vary — the trade-offs do not</h3>
  <p>Your client may use different filenames, directories or event names. Before relying on a primitive, answer four questions:</p>
  <ol>
    <li><b>When is it loaded?</b> At startup, by path, by description match, or only after explicit invocation?</li>
    <li><b>Who inherits it?</b> A child session or nested sub-agent may have a different discovery path from its parent.</li>
    <li><b>What can it change?</b> Read-only advice, tool permissions, repository files, or the tool call itself?</li>
    <li><b>How do you verify it?</b> Prefer the client's discovery report plus a behavioural check over assuming that a file exists.</li>
  </ol>
  <details class="ws-drawer"><summary>A fifth, softer pattern: generators</summary>
    <p>A playbook is normally reused as written. A <b>generator</b> is a prompt or program that interviews the user, inspects the environment and produces a personalized procedure. Use one when the output must differ per person, repository or client version. Treat generated guidance as a draft: review it, test it and keep the result small.</p>
  </details>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: where does it go?</h3>
  <p>"Agents must never run a destructive whole-tree reset in this repository." Which primitive can actually guarantee it?</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="An instruction is advice the model reads — it can still be ignored or forgotten after context rot.">A standing instruction</button>
    <button data-correct="false" data-feedback="An on-demand playbook may not load at all; nothing forces it to be consulted.">An on-demand playbook</button>
    <button data-correct="true" data-feedback="Right — a pre-tool hook can deny the operation deterministically. Test a blocked case and a benign case.">A deterministic guardrail hook</button>
  </div>
</div>

<div data-ws-beat>
  <div class="ws-callout ws-track-pilot"><b class="h">Next</b>Section 03 applies the same loading-cost lens to external systems: tool-protocol servers versus command-line tools with on-demand guidance.</div>
</div>
`,
  init: function () {}
});
