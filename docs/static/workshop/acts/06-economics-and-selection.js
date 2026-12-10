/* Section 06 (fleet) — model economics and deterministic tier selection. */
Workshop.registerAct({
  id: "act-06",
  order: 6,
  track: "fleet",
  title: "Model economics & deterministic selection",
  kicker: "Cost ≈ Context × Calls × Retries — pick the cheapest tier whose failure you can detect",
  minutes: 12,
  optional: false,
  html: String.raw`
<div data-ws-beat>
  <h3>Why story-scale fleets burn budget</h3>
  <p>Teams new to fleets assume the bill is driven by <i>which</i> model they pick. It mostly is not. Every call re-reads much of the context window, so a useful approximation is:</p>
  <div class="ws-callout ws-track-fleet"><b class="h">Cost ≈ Context × Calls × Retries</b>Per-token price and effort change the slope. A long-lived session that drags 150K tokens through 60 calls can cost more on a cheaper tier than a short fresh-context session on an expensive one.</div>
  <ul>
    <li><b>Context</b> grows every turn in a long session — review churn, CI logs and rebases — and may be re-billed on every call.</li>
    <li><b>Calls</b> grow with the length of work a single session owns.</li>
    <li><b>Retries</b> multiply both — a wrong first attempt pays for the context again.</li>
  </ul>
  <p>For this workshop's calculator, assume a <b>reasoning tier costs 2× balanced</b> and a <b>fast tier costs 1/20 balanced</b>. These are illustrative ratios, not current vendor prices. Replace them with measured price, cache and effort behaviour when making real decisions.</p>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>Predict first: which story run is cheaper?</h3>
  <p><b>A:</b> one reasoning-tier session implements a 6-task story end to end. <b>B:</b> a lean balanced-tier coordinator, separate short reasoning-tier planner and reviewers, plus balanced-tier workers per task.</p>
  <p>B uses <i>more</i> sessions and still runs the reasoning tier. Which is cheaper — and by roughly how much?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>B, often by several times.</b> A's context balloons with every task, log and review round, and every call re-pays it at the higher rate. B keeps long-lived coordination on the balanced tier and uses deeper reasoning in <i>short</i> sessions that start with focused handoffs. Try it in the calculator on the next beat.</p>
  </div>
</div>

<div data-ws-beat data-a5-calc>
  <h3>Cost calculator</h3>
  <p>Units are "balanced-token-equivalents" (in thousands). Average context is what each call carries on average; drag the sliders and watch the ratio.</p>
  <div class="ws-grid">
    <div class="ws-card">
      <b>A · one bloated reasoning-tier session</b><br>
      <label>Average context (K tokens) <input type="range" min="20" max="300" step="10" value="150" data-a5="aCtx"> <span data-a5-out="aCtx"></span></label><br>
      <label>Calls <input type="range" min="10" max="300" step="10" value="120" data-a5="aCalls"> <span data-a5-out="aCalls"></span></label><br>
      <label>Retries (multiplier) <input type="range" min="1" max="3" step="0.1" value="1.5" data-a5="aRetry"> <span data-a5-out="aRetry"></span></label>
    </div>
    <div class="ws-card">
      <b>B · lean balanced coordinator + short reasoning planner/reviewers + balanced workers</b><br>
      <label>Coordinator context (K) <input type="range" min="10" max="150" step="5" value="40" data-a5="cCtx"> <span data-a5-out="cCtx"></span></label><br>
      <label>Coordinator calls <input type="range" min="5" max="150" step="5" value="40" data-a5="cCalls"> <span data-a5-out="cCalls"></span></label><br>
      <label>Reasoning planner + reviewer calls (≈30K context each) <input type="range" min="0" max="100" step="5" value="30" data-a5="oCalls"> <span data-a5-out="oCalls"></span></label><br>
      <label>Workers (≈25 calls × 40K each) <input type="range" min="1" max="15" step="1" value="6" data-a5="workers"> <span data-a5-out="workers"></span></label><br>
      <label>Retries (multiplier) <input type="range" min="1" max="3" step="0.1" value="1.2" data-a5="bRetry"> <span data-a5-out="bRetry"></span></label>
    </div>
  </div>
  <div class="ws-bars" data-a5-bars></div>
  <p data-a5-verdict></p>
  <div class="ws-callout ws-track-fleet"><b class="h">Takeaway</b>Shrinking context and calls per session beats choosing a cheaper tier by habit. Keep coordination lean, give deep reasoning focused handoffs, and do not build a fleet for work that one short session can verify.</div>
</div>

<div data-ws-beat>
  <h3>The profile ladder: P0 → P4</h3>
  <p>Start at the <b>cheapest profile whose failure is cheaply detectable</b>, escalate on evidence, and decompose rather than raising effort on large blocks.</p>
  <table>
    <thead><tr><th>Profile</th><th>Tier / effort</th><th>Use when</th><th>Escalates to</th></tr></thead>
    <tbody>
      <tr><td><b>P0</b> Scout</td><td>fast / low</td><td>Read-only exploration, triage, log summarising</td><td>P2L</td></tr>
      <tr><td><b>P1</b> Mechanical</td><td>efficient / low</td><td>Rename, move, format, bump — build/lint verifies</td><td>P2L</td></tr>
      <tr><td><b>P2L</b> Build-lite</td><td>efficient / medium</td><td>Exact spec + existing pattern + verifier</td><td>P2</td></tr>
      <tr><td><b>P2</b> Build</td><td>balanced / medium</td><td>Default implementation and coordination</td><td>P3</td></tr>
      <tr><td><b>P3</b> Build+</td><td>balanced / high</td><td>Hard but verifiable: failing-test repro, novel logic with an oracle</td><td>P4</td></tr>
      <tr><td><b>P3b</b> Judge-lite</td><td>reasoning / low</td><td>No automatic verifier, adapting a pattern (+ review)</td><td>P4M</td></tr>
      <tr><td><b>P4M</b> Reason-lite</td><td>reasoning / medium</td><td>Planning without elevated risk, no-risk reviews, novel unverified work</td><td>P4</td></tr>
      <tr><td><b>P4</b> Reason</td><td>reasoning / high</td><td>Security review, risky reviews, risky planning</td><td>human</td></tr>
    </tbody>
  </table>
  <div class="ws-callout ws-track-fleet"><b class="h">Why effort is rationed</b>Effort buys deliberation where nothing else catches a mistake. Work behind a strong verifier often needs less — the verifier is cheaper than unstructured deliberation. Reserve exceptional effort settings for explicit human decisions.</div>
</div>

<div data-ws-beat>
  <h3>R0–R8: deterministic, first match wins</h3>
  <p>Each block gets a <b>descriptor</b>: work kind, verifier, spec precision, novelty, risk domains, independent seams, context size and attempt. Rules are evaluated top to bottom; the first match decides and its id becomes the recorded rationale.</p>
  <table>
    <thead><tr><th>Rule</th><th>When</th><th>Result</th></tr></thead>
    <tbody>
      <tr><td>R0</td><td><code>attempt ≥ 1</code></td><td>Ambiguity → <code>refine_spec</code>; otherwise step up the ladder; too many attempts or past P4 → human; an exhausted review loop → human</td></tr>
      <tr><td>R1</td><td>Spec ambiguous (not review/explore/plan)</td><td><code>refine_spec</code></td></tr>
      <tr><td>R2</td><td>Large implementation/debug/test (≥ 3 seams or &gt; 150K context)</td><td><code>decompose</code> at depth 0; <code>refine_spec</code> deeper</td></tr>
      <tr><td>R3.x</td><td>plan · coordinate · review · security review · explore</td><td>P4M/P4 · P2 · P4M/P4 · P4 · P0</td></tr>
      <tr><td>R4a/b</td><td>Code with a risk domain</td><td><code>review_loop</code>, or P3 + independent reasoning-tier review</td></tr>
      <tr><td>R5</td><td>No code understanding needed, build verifies</td><td>P1</td></tr>
      <tr><td>R6</td><td>Debug: with repro → P3; without → review loop if it writes code, else P4</td><td>P3 / <code>review_loop</code> / P4</td></tr>
      <tr><td>R7</td><td>No automatic verifier</td><td>P2 / P3b / P4M + independent review</td></tr>
      <tr><td>R8</td><td>Verified: exact+pattern → P2L; novel/partial → P3; else P2</td><td>P2L / P3 / P2</td></tr>
    </tbody>
  </table>
</div>

<div data-ws-beat>
  <h3>R4: critical vs ordinary risk, and the review loop</h3>
  <p>Some mistakes are <b>silent</b> — tests rarely catch them. <code>security</code>, <code>auth</code>, <code>crypto</code> and <code>secrets</code> are treated as critical domains here and always loop. <code>public_api</code>, <code>data_migration</code>, <code>concurrency</code>, <code>infra_deploy</code> and <code>billing</code> loop when uncertain; otherwise a balanced/high implementation receives a reasoning/high independent review.</p>
  <div data-ws-stepper>
    <div data-ws-step><b>Review-loop coordinator</b> — a balanced/medium role owns the branch, integration checks and handoffs. Its long-lived context stays lean.</div>
    <div data-ws-step><b>1 · Implement</b> — a focused worker uses the reasoning tier at medium effort for novel work and low effort otherwise.</div>
    <div data-ws-step><b>2 · Review</b> — a <i>fresh-context</i> reasoning/high reviewer sees only the diff and brief. No author bias.</div>
    <div data-ws-step><b>3 · Fix</b> — balanced/medium applies only the review findings. At most two fix cycles plus a closing review; still blocking → <b>human</b>. An exhausted loop is never blindly retried as another loop.</div>
  </div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>A worker says "the spec does not say which timezone". What is the R0 result on retry?</h3>
  <div class="ws-options">
    <button data-correct="false" data-feedback="No — a bigger model just guesses more confidently.">Step up to the next profile</button>
    <button data-correct="true" data-feedback="Right — prior_failure = worker_escalated_ambiguity → refine_spec. Ambiguity is a spec defect, not a reason for a bigger model.">refine_spec — fix the spec</button>
    <button data-correct="false" data-feedback="Not yet — a human comes after repeated attempts or when escalation passes the top profile.">Escalate straight to human</button>
  </div>
</div>

<div data-ws-beat data-a5-explorer>
  <h3>Live selector explorer</h3>
  <p>These five blocks come from decomposing one multi-task story. Pick a preset, <b>predict</b> the profile and rule, then reveal. Change any field afterwards to see what flips the result. This runs the included illustrative rules, not a mock.</p>
  <div class="ws-options" data-a5-presets></div>
  <div class="ws-grid" data-a5-ctls></div>
  <p data-a5-prompt></p>
  <button data-a5-reveal>Reveal selector result</button>
  <div data-a5-result hidden></div>
  <div class="ws-callout ws-track-fleet"><b class="h">Resolving a real model</b>The selector emits a generic <i>tier</i>. Map it to a model available in your environment, record the exact model and effort used, and make both explicit in every delegation. If either silently inherits a default, the plan and the audit disagree with reality.</div>
</div>
`,
  init: function (root) {
    initCalc(root.querySelector("[data-a5-calc]"));
    initExplorer(root.querySelector("[data-a5-explorer]"));

    function initCalc(box) {
      if (!box) return;
      var REASONING = 2, BALANCED = 1, PLANNER_CTX = 30, WORKER_CALLS = 25, WORKER_CTX = 40;
      var inputs = box.querySelectorAll("[data-a5]");
      function val(k) { return parseFloat(box.querySelector('[data-a5="' + k + '"]').value); }
      var barsBox = box.querySelector("[data-a5-bars]");
      barsBox.innerHTML = ["A · one reasoning-tier session", "B · lean mixed-tier fleet"].map(function (label) {
        return '<div class="ws-bar"><span class="t">' + label + '</span><span class="f"><i style="--p:0"></i></span><span class="n"></span></div>';
      }).join("");
      var bars = barsBox.querySelectorAll(".ws-bar");
      function bar(el, v, max) {
        el.querySelector(".f i").style.setProperty("--p", Math.max(0.01, v / max).toFixed(3));
        el.querySelector(".n").textContent = Math.round(v).toLocaleString() + "K";
      }
      function render() {
        inputs.forEach(function (i) { box.querySelector('[data-a5-out="' + i.dataset.a5 + '"]').textContent = i.value; });
        var a = val("aCtx") * val("aCalls") * REASONING * val("aRetry");
        var b = (val("cCtx") * val("cCalls") * BALANCED +
          PLANNER_CTX * val("oCalls") * REASONING +
          val("workers") * WORKER_CALLS * WORKER_CTX * BALANCED) * val("bRetry");
        var max = Math.max(a, b);
        bar(bars[0], a, max);
        bar(bars[1], b, max);
        var ratio = a / b;
        box.querySelector("[data-a5-verdict]").textContent = ratio >= 1
          ? "B is " + ratio.toFixed(1) + "× cheaper than A."
          : "A is " + (1 / ratio).toFixed(1) + "× cheaper here — small, short work does not need a fleet.";
      }
      inputs.forEach(function (i) { i.addEventListener("input", render); });
      render();
    }

    function initExplorer(box) {
      if (!box) return;
      var TIER_LABELS = { fast: "fast", efficient: "efficient", balanced: "balanced", reasoning: "reasoning" };
      var NONE = "none";
      var FIELDS = {
        work_kind: ["explore", "mechanical_edit", "docs", "implement", "test", "debug", "review", "security_review", "plan", "coordinate"],
        verifier: [NONE, "human_read", "lint_build", "unit_tests", "failing_test_repro", "integration_tests"],
        spec_precision: ["exact", "clear", "partial", "ambiguous"],
        novelty: ["pattern_exists", "adapt_pattern", "novel"],
        risk_critical: [NONE, "security", "auth", "crypto", "secrets"],
        risk_ordinary: [NONE, "data_migration", "public_api", "concurrency", "infra_deploy", "billing"],
        needs_code_understanding: ["true", "false"],
        writes_code: ["true", "false"],
        independent_seams: ["1", "2", "3", "5"],
        est_context_tokens: ["20000", "60000", "120000", "200000"],
        depth: ["0", "1"],
        attempt: ["0", "1", "2", "3"],
        prior_failure: [NONE, "validation_failed", "worker_escalated_ambiguity", "loop_cap_hit", "review_rejected"],
        override_profile: [NONE, "P0", "P1", "P2L", "P2", "P3", "P3b", "P4M", "P4"]
      };
      var INT_FIELDS = ["independent_seams", "est_context_tokens", "depth", "attempt"];
      var BASE = { needs_code_understanding: "true", writes_code: "true", independent_seams: "1", est_context_tokens: "60000", depth: "0", attempt: "0", prior_failure: NONE, novelty: "adapt_pattern", risk_critical: NONE, risk_ordinary: NONE, override_profile: NONE };
      var OUTCOME_NOTES = {
        refine_spec: "No model is delegated: the spec is the defect. Fix it, then re-run the selector.",
        human: "No model is delegated: a person decides how to proceed."
      };
      var PRESETS = [
        ["Probe the existing export code", { work_kind: "explore", writes_code: "false", verifier: "none", spec_precision: "clear", est_context_tokens: "60000" },
          "Read-only exploration. Which profile — and does it need its own branch?"],
        ["Rename the config key in docs", { work_kind: "mechanical_edit", verifier: "lint_build", spec_precision: "exact", novelty: "pattern_exists", needs_code_understanding: "false", est_context_tokens: "20000" },
          "No semantics needed, the build verifies. Cheapest useful tier?"],
        ["Add the CSV exporter (unit-tested)", { work_kind: "implement", verifier: "unit_tests", spec_precision: "clear" },
          "The everyday block. Which profile and effort?"],
        ["Sign export URLs (auth/crypto)", { work_kind: "implement", verifier: "unit_tests", spec_precision: "clear", risk_critical: "crypto" },
          "Well specified and unit-tested — but crypto. Single block or loop?"],
        ["'Make exports faster' (ambiguous)", { work_kind: "implement", verifier: "unit_tests", spec_precision: "ambiguous" },
          "Nobody agreed what 'faster' means. Would a bigger model help?"]
      ];
      var ctls = box.querySelector("[data-a5-ctls]");
      var out = box.querySelector("[data-a5-result]");
      var prompt = box.querySelector("[data-a5-prompt]");
      var presetBox = box.querySelector("[data-a5-presets]");
      ctls.innerHTML = Object.keys(FIELDS).map(function (k) {
        return '<label class="ws-card">' + k + '<br><select data-a5-f="' + k + '">' +
          FIELDS[k].map(function (o) { return "<option>" + o + "</option>"; }).join("") + "</select></label>";
      }).join("");
      var selects = ctls.querySelectorAll("select");

      presetBox.innerHTML = PRESETS.map(function (p, i) { return '<button data-a5-p="' + i + '">' + p[0] + "</button>"; }).join("");
      presetBox.querySelectorAll("button").forEach(function (b) {
        b.addEventListener("click", function () { applyPreset(+b.dataset.a5P); });
      });
      selects.forEach(function (s) {
        s.addEventListener("change", function () { prompt.textContent = "Custom descriptor — predict, then reveal."; hide(); });
      });
      box.querySelector("[data-a5-reveal]").addEventListener("click", reveal);

      function hide() { out.hidden = true; }
      function applyPreset(i) {
        var d = Object.assign({}, BASE, PRESETS[i][1]);
        selects.forEach(function (s) { s.value = d[s.dataset.a5F]; });
        prompt.innerHTML = "<b>Predict:</b> " + PRESETS[i][2];
        hide();
      }
      function descriptor() {
        var d = { id: "explorer" };
        selects.forEach(function (s) { d[s.dataset.a5F] = s.value; });
        d.risk_domains = [d.risk_critical, d.risk_ordinary].filter(function (v) { return v !== NONE; });
        if (d.override_profile !== NONE) d.user_override = { profile: d.override_profile };
        delete d.risk_critical;
        delete d.risk_ordinary;
        delete d.override_profile;
        d.writes_code = d.writes_code === "true";
        d.needs_code_understanding = d.needs_code_understanding === "true";
        INT_FIELDS.forEach(function (k) { d[k] = parseInt(d[k], 10); });
        return d;
      }
      function pair(family, effort) { return "<code>" + (TIER_LABELS[family] || family) + "</code> / " + effort; }
      function describe(r) {
        var head = "<p><b>Rule " + r.rule + "</b> · pattern <b>" + r.pattern + "</b>";
        if (r.profile) head += " · profile <b>" + r.profile + "</b> → " + pair(r.model_family, r.effort);
        if (r.unit) head += " · unit <code>" + r.unit + "</code>";
        head += "</p>";
        if (OUTCOME_NOTES[r.pattern]) head += "<p>" + OUTCOME_NOTES[r.pattern] + "</p>";
        var loop = "";
        if (r.steps) {
          loop = "<p>Review-loop coordinator " + pair(r.coordinator.model_family, r.coordinator.effort) + "; steps: " +
            r.steps.map(function (s) { return s.step + " " + pair(s.model_family, s.effort); }).join(" → ") + "</p>";
        }
        var tail = "<p>" + r.rationale + "</p>";
        if (r.requires_independent_review) tail += "<p>Requires an independent review.</p>";
        if (r.next_on_failure) tail += "<p>Next on failure: <b>" + r.next_on_failure + "</b></p>";
        return head + loop + tail;
      }
      function reveal() {
        out.hidden = false;
        var sel = window.WorkshopSelector;
        if (!sel || !window.WORKSHOP_RULES || !window.WORKSHOP_SCHEMA) { out.textContent = "Selector not loaded (assets/selector.js, data/rules.js, data/schema.js)."; return; }
        try { out.innerHTML = describe(sel.select(descriptor(), window.WORKSHOP_RULES, window.WORKSHOP_SCHEMA)); }
        catch (e) { out.textContent = "Rejected as invalid input: " + e.message; }
      }
      applyPreset(0);
    }
  }
});
