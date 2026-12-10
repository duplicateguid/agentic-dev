/* Section 05 (fleet) — shared standards and behavioural verification. */
Workshop.registerAct({
  id: "act-05",
  order: 5,
  track: "fleet",
  title: "Shared standards & the seven practices",
  kicker: "Track III opens — a baseline every session can discover, not rules you remember to paste",
  minutes: 13,
  optional: false,
  html: String.raw`
<div data-ws-beat>
  <h3>Track III starts here: from one good session to a coordinated fleet</h3>
  <p>In Track II you defined roles and coordinated a handful of sessions. That works for one task. At <b>story scale</b> — a planner, coordinator, workers and reviewers — informal conventions break in predictable ways:</p>
  <ul>
    <li><b>Drift.</b> Each session gets a slightly different copy of "how we work". Worker 7 never heard the rule worker 2 followed.</li>
    <li><b>Missing inheritance.</b> A parent session's guidance may not reach child sessions or nested sub-agents; discovery rules differ by host.</li>
    <li><b>No floor.</b> Without a shared baseline, "done" means something different per session — tests optional, CI polled in a loop, release files changed by every worker.</li>
  </ul>
  <div class="ws-callout ws-track-fleet"><b class="h">The idea</b>Define a short, versioned baseline in the guidance mechanism your team already uses. Then verify that each kind of session discovers and applies it. Delegation briefs still need to be self-contained because inheritance is not universal.</div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>Why not put the whole engineering handbook in every prompt?</h3>
  <p>You have a repository handbook with architecture, release runbooks, incident response, coding standards and review policy. Why not attach all of it to every worker?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>Because relevance and loading cost matter.</b> Always-on guidance should contain only short rules that apply broadly. Long procedures belong in on-demand playbooks; risky prohibitions may need deterministic enforcement; role-specific behaviour belongs in role definitions.</p>
    <p>A baseline is a curated layer, not a document dump. Duplicating the same rule in several places also creates conflicting versions. Give each rule one authoritative home and a clear loading path.</p>
  </div>
</div>

<div data-ws-beat>
  <h3>Where guidance lives — and why scope matters</h3>
  <p>Clients commonly support a mixture of repository-scoped and user-scoped guidance, sometimes with path filters and precedence rules. The names differ; the design questions do not:</p>
  <ol>
    <li><b>Repository scope</b> is shared and reviewable with the code, but may not follow a user into another repository.</li>
    <li><b>User scope</b> travels across repositories, but can silently conflict with a repository's policy and is harder to govern.</li>
    <li><b>Path scope</b> reduces irrelevant context, but an overly narrow pattern means the rule never loads where it is needed.</li>
    <li><b>Session scope</b> is useful for a temporary constraint, but is not a durable team baseline.</li>
  </ol>
  <div class="ws-callout ws-track-fleet"><b class="h">Counter-intuitive</b>A file in the right repository is not necessarily guidance the client loads. An unsupported suffix, unscanned directory, conflicting override or old session can produce silent failure. Check the client's discovery view rather than guessing from disk.</div>
</div>

<div data-ws-beat>
  <h3>Three claims, increasing strength: Available ≠ Discovered ≠ Applied</h3>
  <table>
    <thead><tr><th>Claim</th><th>What proves it</th><th>What it does <i>not</i> prove</th></tr></thead>
    <tbody>
      <tr><td><b>Available</b></td><td>The expected version exists in the intended repository or user scope</td><td>That any client resolves it</td></tr>
      <tr><td><b>Discovered</b></td><td>The client's own resolver or diagnostics lists the expected source and scope</td><td>That a fresh session behaves accordingly</td></tr>
      <tr><td><b>Applied</b></td><td>A fresh session produces behaviour or an artifact that the baseline specifically requires</td><td>That every future session will inherit it</td></tr>
    </tbody>
  </table>
  <p>Rule of thumb: <b>never report a weaker claim in the language of a stronger one.</b> "The files are there" is not "the standards are on".</p>
</div>

<div data-ws-beat data-ws-stepper>
  <h3>The lifecycle: define → publish → discover → restart → probe → maintain</h3>
  <p>Step through a host-neutral adoption flow. Use the equivalent mechanisms in your own client; no particular filenames or commands are assumed.</p>
  <div data-ws-step>
    <h4>1 · Define a minimal baseline</h4>
    <p>Choose a handful of broadly applicable rules. For each, record the failure it prevents, the scope, the authoritative owner and an observable behaviour. Move long procedures to on-demand playbooks.</p>
  </div>
  <div data-ws-step>
    <h4>2 · Publish through a reviewable path</h4>
    <p>Version the guidance with the repository or through your team's governed configuration process. Preview changes and collisions with personal guidance. Do not silently overwrite local customizations.</p>
  </div>
  <div data-ws-step>
    <h4>3 · Check discovery, not just presence</h4>
    <p>Use client diagnostics, a dry run or an explicit resolution report. Confirm the exact source, scope and precedence. Check parent sessions, child sessions and nested agents separately if the host treats them differently.</p>
  </div>
  <div data-ws-step>
    <h4>4 · Start fresh</h4>
    <p>Guidance is commonly resolved at session start or when the relevant path is entered. Start a new session before testing. Judging a session that began before the change tells you nothing about the new baseline.</p>
  </div>
  <div data-ws-step>
    <h4>5 · Probe observable behaviour</h4>
    <p>Use a task whose expected output depends on a rule: for example, require the repository's validation task and a named regression test. Inspect the resulting commands and artifacts. A model saying "I follow the rules" is not evidence.</p>
    <div class="ws-callout ws-track-fleet"><b class="h">If you cannot observe it, say unverified</b>Avoid canary instructions whose only purpose is to force a secret phrase; they test parroting, not engineering behaviour. A behavioural probe plus direct evidence is stronger.</div>
  </div>
  <div data-ws-step>
    <h4>6 · Maintain and reconcile</h4>
    <p>Review the baseline like code. Remove obsolete rules, resolve contradictions, test updates and watch for drift between scopes. Keep a changelog so a surprising behaviour can be traced to its source.</p>
  </div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>Check: what does this evidence prove?</h3>
  <p>The client's diagnostics list the team's expected guidance source at repository scope. You have <i>not</i> started a fresh session yet.</p>
  <div class="ws-options">
    <button data-correct="false" data-feedback="Not yet — nothing has been observed in a session, and the current one began before the check.">Applied</button>
    <button data-correct="true" data-feedback="Right — the client's resolver found the expected source. Applied still needs a fresh-session behavioural probe.">Discovered</button>
    <button data-correct="false" data-feedback="It is stronger than mere presence: the client's resolver found the source.">Only available</button>
  </div>
</div>

<div data-ws-beat>
  <h3>The seven practices — what a useful baseline covers</h3>
  <p>These are <b>practice areas, not a corpus to copy</b>. Each card gives the failure it prevents, an illustrative rule and a violation to reveal. Adapt the actual policy and thresholds to your team.</p>
  <div class="ws-pillars" data-a4-pillars>
    <div class="ws-pillar-tabs" role="tablist">
      <button class="on" role="tab" data-a4-tab="0" aria-selected="true">1 · Planning &amp; delegation</button>
      <button role="tab" data-a4-tab="1" aria-selected="false">2 · Live task state</button>
      <button role="tab" data-a4-tab="2" aria-selected="false">3 · Async execution</button>
      <button role="tab" data-a4-tab="3" aria-selected="false">4 · Ownership &amp; PRs</button>
      <button role="tab" data-a4-tab="4" aria-selected="false">5 · Code quality</button>
      <button role="tab" data-a4-tab="5" aria-selected="false">6 · Repository validation</button>
      <button role="tab" data-a4-tab="6" aria-selected="false">7 · Playbooks &amp; roles</button>
    </div>

    <div role="tabpanel" data-a4-card="0">
      <h4>Planning &amp; delegation</h4>
      <p><b>Prevents:</b> one session planning, coding and reviewing everything inline; model and effort picked by habit.</p>
      <p><b>Illustrative rule:</b> decompose multi-seam work into independently verifiable blocks; keep coordination separate from implementation; record why each model tier and effort was chosen.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"The coordinator implemented two blocks itself and left model selection to each worker's default."</i></p>
        <p>Violation: role boundaries disappeared and the cost/risk decision is neither explicit nor auditable.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a4-card="1" hidden>
      <h4>Live task state</h4>
      <p><b>Prevents:</b> a task list written afterwards as a report, or created and abandoned when work changes hands.</p>
      <p><b>Illustrative rule:</b> record pending, active and completed state as work happens; link dependencies and handoffs; mark completion only with verification evidence.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"At the end of the session the agent inserted eight tasks, all marked done, with no validation links."</i></p>
        <p>Violation: retroactive bookkeeping cannot support recovery or tell a coordinator what is actually in flight.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a4-card="2" hidden>
      <h4>Asynchronous execution</h4>
      <p><b>Prevents:</b> an expensive model spending a turn doing nothing while CI or another external job runs.</p>
      <p><b>Illustrative rule:</b> take one non-blocking status reading, schedule or subscribe to a follow-up, record the outstanding check and end the turn. Escalate when the host cannot provide wake-ups.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"The agent started a blocking watch loop and kept the session open for ten minutes."</i></p>
        <p>Violation: a foreground wait wastes calls and delays other coordination. Prefer an event, scheduled reconcile or explicit human follow-up.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a4-card="3" hidden>
      <h4>Ownership &amp; pull-request hygiene</h4>
      <p><b>Prevents:</b> workers editing each other's files, destructive shared-branch operations and competing release changes.</p>
      <p><b>Illustrative rule:</b> give each block explicit file ownership and one integration target; prohibit destructive shared-branch operations; assign release-manifest changes to one integration owner.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"Three worker pull requests each changed the same release manifest and one worker reset another's branch."</i></p>
        <p>Violation: ownership and merge authority were undefined. Fix the workflow before retrying the implementation.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a4-card="4" hidden>
      <h4>Code quality</h4>
      <p><b>Prevents:</b> generated code that works once but is untested, overly complex or inconsistent with its documentation.</p>
      <p><b>Illustrative rule:</b> require tests proportional to risk, follow repository complexity and duplication standards, and assess user-facing documentation with every behaviour change.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"Added a new public option and handler; existing tests pass; no new test or documentation was added."</i></p>
        <p>Violation: new behaviour lacks a direct verifier and the public contract is stale.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a4-card="5" hidden>
      <h4>Repository validation</h4>
      <p><b>Prevents:</b> "it built on my machine" — arbitrary tool commands that miss the repository's real CI checks.</p>
      <p><b>Illustrative rule:</b> discover and run the repository's documented validation tasks; report exact commands and results; distinguish a missing check from a passing one.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"Testing: ran a compiler and unit test command I guessed; all green."</i></p>
        <p>Violation: guessed checks may omit required integration, packaging or policy gates. Use the repository's validation entry points.</p>
      </div></div>
    </div>

    <div role="tabpanel" data-a4-card="6" hidden>
      <h4>On-demand playbooks &amp; roles</h4>
      <p><b>Prevents:</b> every session carrying every procedure, and similarly named roles being confused with one another.</p>
      <p><b>Illustrative rule:</b> keep detailed procedures on demand; use unambiguous role names and versions; make delegation briefs self-contained with goal, scope, verifier and output contract.</p>
      <div data-ws-reveal><button>Spot the violation</button><div data-ws-answer>
        <p><i>"Spawned a generic worker with 'handle the PR' and assumed it inherited every parent rule."</i></p>
        <p>Violation: neither the role nor the handoff specifies scope, authority or done. Inheritance is an assumption, not a contract.</p>
      </div></div>
    </div>
  </div>
  <div class="ws-callout ws-track-fleet"><b class="h">Why layers, not one big prompt</b>Keep always-on rules short. Put detailed procedures behind relevant triggers, role behaviour in role definitions and absolute prohibitions in deterministic controls. Each layer should have one owner and one verification method.</div>
</div>

<div data-ws-beat data-ws-poll>
  <h3>Which practice would have saved your last multi-session task?</h3>
  <div class="ws-options">
    <button data-ws-option>Planning &amp; delegation</button>
    <button data-ws-option>Live task state</button>
    <button data-ws-option>Async execution</button>
    <button data-ws-option>Ownership &amp; pull-request hygiene</button>
    <button data-ws-option>Code quality / repository validation</button>
  </div>
</div>

<div data-ws-beat data-ws-optional>
  <h3>Design exercise: a baseline you could actually verify</h3>
  <p>On paper, choose three rules your multi-session work needs. For each, write:</p>
  <ol>
    <li>the failure it prevents and its authoritative scope;</li>
    <li>the layer that should carry it — standing guidance, playbook, role or hook;</li>
    <li>how you will prove it is discovered by a fresh session;</li>
    <li>the observable behaviour or artifact that proves it is applied.</li>
  </ol>
  <p>Compare designs with a partner. If a rule cannot be observed or enforced, refine it before adding it to an always-on baseline.</p>
</div>
`,
  init: function (root) {
    var box = root.querySelector("[data-a4-pillars]");
    if (!box) return;
    var tabs = box.querySelectorAll("[data-a4-tab]");
    var cards = box.querySelectorAll("[data-a4-card]");
    var current = "0";
    function show(i) {
      current = i;
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-a4-tab") === i;
        t.setAttribute("aria-selected", String(on));
        t.classList.toggle("on", on);
      });
      cards.forEach(function (c) { c.hidden = c.getAttribute("data-a4-card") !== i; });
    }
    tabs.forEach(function (t) {
      t.addEventListener("click", function () { show(t.getAttribute("data-a4-tab")); });
    });
    window.addEventListener("beforeprint", function () {
      cards.forEach(function (c) { c.hidden = false; });
    });
    window.addEventListener("afterprint", function () { show(current); });
  }
});
