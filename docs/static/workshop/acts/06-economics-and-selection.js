/* Section 06 (fleet) — model economics and deterministic model selection.
   The pricing data, cost model and generated markup are exposed as `economics` on the act
   definition so tests/js/selector.test.js can check them without a browser. */
(function () {
  "use strict";

  var PRICING_URL = "https://platform.claude.com/docs/en/about-claude/pricing";
  var PRICES_CHECKED = "2026-12-10";
  var PRICES_CHECKED_TEXT = "10 December 2026";
  var HAIKU = "haiku", SONNET = "sonnet", OPUS = "opus";
  var FAMILIES = [HAIKU, SONNET, OPUS];
  var MTOK = 1000000;
  var K = 1000;

  /* USD per million tokens, Claude API, global routing. Re-check PRICING_URL before changing. */
  var MODELS = {
    haiku: {
      name: "Claude Haiku 5.5", id: "claude-haiku-5-5", hull: "Frigate",
      role: "Scouting, mechanical edits and exact-spec builds: P0 to P2L.",
      ship: { length: 130, turrets: 1, decks: 1 },
      price: { input: 0.10, write5m: 0.125, write1h: 0.20, read: 0.01, output: 0.50 },
      longContext: { over: 100000, price: { input: 0.50, write5m: 0.625, write1h: 1, read: 0.05, output: 2.50 } }
    },
    sonnet: {
      name: "Claude Sonnet 5.5", id: "claude-sonnet-5-5", hull: "Cruiser",
      role: "The line ship: coordination and everyday builds, P2 and P3.",
      ship: { length: 210, turrets: 2, decks: 2 },
      price: { input: 2, write5m: 2.50, write1h: 4, read: 0.10, output: 10 }
    },
    opus: {
      name: "Claude Opus 5.5", id: "claude-opus-5-5", hull: "Battleship",
      role: "Heavy guns for planning, review and risky work: P3b to P4.",
      ship: { length: 290, turrets: 3, decks: 3 },
      price: { input: 4, write5m: 5, write1h: 8, read: 0.20, output: 20 }
    }
  };
  var PRICE_COLUMNS = [
    ["input", "Base input"], ["write5m", "5-minute cache write"], ["write1h", "1-hour cache write"],
    ["read", "Cache read"], ["output", "Output"]
  ];

  /* ---------- cost model ---------- */

  /* Prices that apply to a request whose prompt (reads + writes + uncached input) is `promptTokens`. */
  function rates(model, promptTokens) {
    var lc = model.longContext;
    return lc && promptTokens > lc.over ? lc.price : model.price;
  }

  /* USD for one call: { input, cacheWrite, cacheRead, output } in tokens. Cache writes use the 5-minute price. */
  function callCost(model, call) {
    var input = call.input || 0, write = call.cacheWrite || 0, read = call.cacheRead || 0, output = call.output || 0;
    var p = rates(model, input + write + read);
    return (input * p.input + write * p.write5m + read * p.read + output * p.output) / MTOK;
  }

  /* USD for a session: every call re-sends `context` tokens; `hitRate` of them are cache reads and the rest
     (new turns, or a prefix whose cache expired) are written to the cache again. */
  function sessionCost(model, s) {
    var call = {
      cacheRead: s.context * s.hitRate,
      cacheWrite: s.context * (1 - s.hitRate),
      output: s.output
    };
    return callCost(model, call) * s.calls * (s.retries || 1);
  }

  var FLEET = { plannerContext: 30 * K, workerCalls: 25, workerContext: 40 * K };

  function scenarioA(v, common) {
    return sessionCost(MODELS[v.aModel] || MODELS[OPUS],
      { context: v.aCtx * K, calls: v.aCalls, retries: v.aRetry, hitRate: common.hitRate, output: common.output });
  }

  function scenarioB(v, common) {
    function run(model, context, calls) {
      return sessionCost(model, { context: context, calls: calls, hitRate: common.hitRate, output: common.output });
    }
    var coordinator = run(MODELS[SONNET], v.cCtx * K, v.cCalls);
    var deep = run(MODELS[OPUS], FLEET.plannerContext, v.oCalls);
    var workers = v.workers * run(MODELS[SONNET], FLEET.workerContext, FLEET.workerCalls);
    return (coordinator + deep + workers) * v.bRetry;
  }

  function money(usd) { return "$" + usd.toFixed(2); }

  function verdict(a, b) {
    var amounts = " (" + money(a) + " vs " + money(b) + ").";
    if (a >= b) { return "B is " + (a / b).toFixed(1) + "× cheaper than A" + amounts; }
    return "A is " + (b / a).toFixed(1) + "× cheaper here" + amounts + " Small, short work does not need a fleet.";
  }

  /* `v` holds the calculator's control values: hit (%), out (K tokens/call) and the per-scenario sliders. */
  function compare(v) {
    var common = { hitRate: v.hit / 100, output: v.out * K };
    var a = scenarioA(v, common), b = scenarioB(v, common);
    return { a: a, b: b, verdict: verdict(a, b) };
  }

  /* ---------- generated markup ---------- */

  function priceText(usd) { return "$" + usd.toFixed(3).replace(/0$/, ""); }

  function familyLabel(family) { return MODELS[family] ? MODELS[family].name : String(family); }

  function priceRow(label, price) {
    return "<tr><td>" + label + "</td>" + PRICE_COLUMNS.map(function (c) {
      return "<td>" + priceText(price[c[0]]) + "</td>";
    }).join("") + "</tr>";
  }

  function priceTable() {
    var rows = FAMILIES.map(function (f) {
      var m = MODELS[f];
      var row = priceRow("<b>" + m.name + "</b> <code>" + m.id + "</code>", m.price);
      if (m.longContext) {
        row += priceRow(m.name + ", prompts over " + (m.longContext.over / K) + "K tokens", m.longContext.price);
      }
      return row;
    }).join("");
    return '<table class="econ-prices"><thead><tr><th>Model (USD per million tokens)</th>' +
      PRICE_COLUMNS.map(function (c) { return "<th>" + c[1] + "</th>"; }).join("") +
      "</tr></thead><tbody>" + rows + "</tbody></table>";
  }

  /* Side-view silhouette: a raked hull, `decks` superstructure levels, `turrets` gun turrets. */
  function hullSvg(ship) {
    var w = 320, deck = 40, left = (w - ship.length) / 2, right = left + ship.length;
    var mid = left + ship.length * 0.45, tower = ship.length * 0.16;
    var parts = ['<polygon class="econ-hull-body" points="' + left + "," + deck + " " + (right + 10) + "," + (deck - 4) +
      " " + (right - 8) + ",54 " + (left + 8) + ',54"/>'];
    for (var d = 0; d < ship.decks; d++) {
      var dw = tower - d * 8;
      parts.push('<rect x="' + (mid - dw / 2) + '" y="' + (deck - 8 * (d + 1)) + '" width="' + dw + '" height="8" rx="1"/>');
    }
    parts.push('<line x1="' + mid + '" y1="' + (deck - 8 * ship.decks) + '" x2="' + mid + '" y2="' +
      (deck - 8 * ship.decks - 14) + '" stroke="currentColor" stroke-width="2"/>');
    for (var t = 0; t < ship.turrets; t++) {
      var tx = t === 0 ? right - 34 : (t === 1 ? left + 22 : right - 62);
      parts.push('<rect x="' + tx + '" y="' + (deck - 6) + '" width="14" height="6" rx="2"/>' +
        '<line x1="' + (tx + 14) + '" y1="' + (deck - 4) + '" x2="' + (tx + 26) + '" y2="' + (deck - 5) +
        '" stroke="currentColor" stroke-width="2"/>');
    }
    parts.push('<path class="econ-hull-sea" d="M0 58 Q20 54 40 58 T80 58 T120 58 T160 58 T200 58 T240 58 T280 58 T320 58"/>');
    return '<svg viewBox="0 0 320 64" aria-hidden="true" focusable="false" fill="currentColor">' + parts.join("") + "</svg>";
  }

  function hullCards() {
    return '<div class="econ-hulls">' + FAMILIES.map(function (f) {
      var m = MODELS[f];
      return '<figure class="econ-hull ws-card" data-econ-hull="' + f + '">' + hullSvg(m.ship) +
        '<figcaption><span class="econ-hull-k">' + m.hull + "</span><b>" + m.name + "</b><br>" + m.role +
        "<br><small>" + priceText(m.price.input) + " in · " + priceText(m.price.output) + " out per million tokens</small>" +
        "</figcaption></figure>";
    }).join("") + "</div>";
  }

  /* Input price of `family` (or of `price`, a row of its prices) relative to Sonnet: "2×", "1/20". */
  function ratioText(family, price) {
    var r = (price || MODELS[family].price).input / MODELS[SONNET].price.input;
    return r >= 1 ? r + "×" : "1/" + Math.round(1 / r);
  }

  var NONE = "none", TRUE = "true", FALSE = "false";
  var IMPLEMENT = "implement", UNIT_TESTS = "unit_tests", CLEAR = "clear", EXPLORE = "explore";
  var PATTERN_EXISTS = "pattern_exists", ADAPT_PATTERN = "adapt_pattern", LINT_BUILD = "lint_build", EXACT = "exact";
  var CTX_SMALL = "20000", CTX_MID = "60000", ZERO = "0", ONE = "1";
  var CRYPTO = "crypto", AMBIGUOUS = "ambiguous", MECHANICAL = "mechanical_edit";
  var FIELDS = {
    work_kind: [EXPLORE, MECHANICAL, "docs", IMPLEMENT, "test", "debug", "review", "security_review", "plan", "coordinate"],
    verifier: [NONE, "human_read", LINT_BUILD, UNIT_TESTS, "failing_test_repro", "integration_tests"],
    spec_precision: [EXACT, CLEAR, "partial", AMBIGUOUS],
    novelty: [PATTERN_EXISTS, ADAPT_PATTERN, "novel"],
    risk_critical: [NONE, "security", "auth", CRYPTO, "secrets"],
    risk_ordinary: [NONE, "data_migration", "public_api", "concurrency", "infra_deploy", "billing"],
    needs_code_understanding: [TRUE, FALSE],
    writes_code: [TRUE, FALSE],
    independent_seams: [ONE, "2", "3", "5"],
    est_context_tokens: [CTX_SMALL, CTX_MID, "120000", "200000"],
    depth: [ZERO, ONE],
    attempt: [ZERO, ONE, "2", "3"],
    prior_failure: [NONE, "validation_failed", "worker_escalated_ambiguity", "loop_cap_hit", "review_rejected"],
    override_profile: [NONE, "P0", "P1", "P2L", "P2", "P3", "P3b", "P4M", "P4"]
  };
  var INT_FIELDS = ["independent_seams", "est_context_tokens", "depth", "attempt"];
  var BOOL_FIELDS = ["writes_code", "needs_code_understanding"];
  var BASE = {
    needs_code_understanding: TRUE, writes_code: TRUE, independent_seams: ONE, est_context_tokens: CTX_MID, depth: ZERO,
    attempt: ZERO, prior_failure: NONE, novelty: ADAPT_PATTERN, risk_critical: NONE, risk_ordinary: NONE, override_profile: NONE
  };
  var PRESETS = [
    ["Probe the existing export code", { work_kind: EXPLORE, writes_code: FALSE, verifier: NONE, spec_precision: CLEAR, est_context_tokens: CTX_MID },
      "Read-only exploration. Which model, and does it need its own branch?"],
    ["Rename the config key in docs", { work_kind: MECHANICAL, verifier: LINT_BUILD, spec_precision: EXACT, novelty: PATTERN_EXISTS, needs_code_understanding: FALSE, est_context_tokens: CTX_SMALL },
      "No semantics needed, the build verifies. Cheapest useful model?"],
    ["Add the CSV exporter (unit-tested)", { work_kind: IMPLEMENT, verifier: UNIT_TESTS, spec_precision: CLEAR },
      "The everyday block. Which model and effort?"],
    ["Sign export URLs (auth/crypto)", { work_kind: IMPLEMENT, verifier: UNIT_TESTS, spec_precision: CLEAR, risk_critical: CRYPTO },
      "Well specified and unit-tested, but crypto. Single block or loop?"],
    ["'Make exports faster' (ambiguous)", { work_kind: IMPLEMENT, verifier: UNIT_TESTS, spec_precision: AMBIGUOUS },
      "Nobody agreed what 'faster' means. Would a bigger model help?"]
  ];
  var OUTCOME_NOTES = {
    refine_spec: "No model is delegated: the spec is the defect. Fix it, then re-run the selector.",
    human: "No model is delegated: a person decides how to proceed."
  };
  var CUSTOM_PROMPT = "Custom descriptor: predict, then reveal.";
  var NOT_LOADED = "Selector not loaded (assets/selector.js, data/rules.js, data/schema.js).";
  var REJECTED = "Rejected as invalid input: ";

  function controlsHtml() {
    return Object.keys(FIELDS).map(function (k) {
      return '<label class="ws-card">' + k + '<br><select data-econ-f="' + k + '">' +
        FIELDS[k].map(function (o) { return "<option>" + o + "</option>"; }).join("") + "</select></label>";
    }).join("");
  }

  function presetsHtml() {
    return PRESETS.map(function (p, i) { return '<button type="button" data-econ-p="' + i + '">' + p[0] + "</button>"; }).join("");
  }

  /* ---------- selector explorer helpers (pure) ---------- */

  function presetValues(i) { return Object.assign({}, BASE, PRESETS[i][1]); }

  /* Turns the explorer's string control values into a selector request. */
  function descriptorFrom(values) {
    var d = Object.assign({ id: "explorer" }, values);
    d.risk_domains = [d.risk_critical, d.risk_ordinary].filter(function (v) { return v !== NONE; });
    if (d.override_profile !== NONE) { d.user_override = { profile: d.override_profile }; }
    delete d.risk_critical;
    delete d.risk_ordinary;
    delete d.override_profile;
    BOOL_FIELDS.forEach(function (k) { d[k] = d[k] === TRUE; });
    INT_FIELDS.forEach(function (k) { d[k] = parseInt(d[k], 10); });
    return d;
  }

  function pair(family, effort) { return "<code>" + familyLabel(family) + "</code> / " + effort; }

  function loopText(r) {
    if (!r.steps) { return ""; }
    return "<p>Review-loop coordinator " + pair(r.coordinator.model_family, r.coordinator.effort) + "; steps: " +
      r.steps.map(function (s) { return s.step + " " + pair(s.model_family, s.effort); }).join(" → ") + "</p>";
  }

  function describe(r) {
    var head = "<p><b>Rule " + r.rule + "</b> · pattern <b>" + r.pattern + "</b>";
    if (r.profile) { head += " · profile <b>" + r.profile + "</b> → " + pair(r.model_family, r.effort); }
    if (r.unit) { head += " · unit <code>" + r.unit + "</code>"; }
    head += "</p>";
    if (OUTCOME_NOTES[r.pattern]) { head += "<p>" + OUTCOME_NOTES[r.pattern] + "</p>"; }
    var tail = "<p>" + r.rationale + "</p>";
    if (r.requires_independent_review) { tail += "<p>Requires an independent review.</p>"; }
    if (r.next_on_failure) { tail += "<p>Next on failure: <b>" + r.next_on_failure + "</b></p>"; }
    return head + loopText(r) + tail;
  }

  /* Text or HTML for the result panel: { html } for a selection, { text } when unavailable or rejected. */
  function resultView(result) {
    if (!result) { return { text: NOT_LOADED }; }
    if (result.error) { return { text: REJECTED + result.error }; }
    return { html: describe(result) };
  }

  /* ---------- DOM wiring ---------- */

  function initCalc(box) {
    if (!box) { return; }
    var inputs = box.querySelectorAll("[data-econ]");
    var bars = box.querySelectorAll(".ws-bar");
    function values() {
      var v = {};
      inputs.forEach(function (i) {
        var n = parseFloat(i.value);
        v[i.dataset.econ] = isNaN(n) ? i.value : n;
      });
      return v;
    }
    function bar(el, usd, max) {
      el.querySelector(".f i").style.setProperty("--p", Math.max(0.01, usd / max).toFixed(3));
      el.querySelector(".n").textContent = money(usd);
    }
    function render() {
      inputs.forEach(function (i) {
        var out = box.querySelector('[data-econ-out="' + i.dataset.econ + '"]');
        if (out) { out.textContent = i.value; }
      });
      var res = compare(values());
      var max = Math.max(res.a, res.b);
      bar(bars[0], res.a, max);
      bar(bars[1], res.b, max);
      box.querySelector("[data-econ-verdict]").textContent = res.verdict;
    }
    inputs.forEach(function (i) { i.addEventListener("input", render); });
    render();
  }

  function initExplorer(box, ws) {
    if (!box) { return; }
    var out = box.querySelector("[data-econ-result]");
    var prompt = box.querySelector("[data-econ-prompt]");
    var selects = box.querySelectorAll("[data-econ-f]");
    function hide() { out.hidden = true; }
    function applyPreset(i) {
      var d = presetValues(i);
      selects.forEach(function (s) { s.value = d[s.dataset.econF]; });
      prompt.innerHTML = "<b>Predict:</b> " + PRESETS[i][2];
      hide();
    }
    function reveal() {
      var d = {};
      selects.forEach(function (s) { d[s.dataset.econF] = s.value; });
      var view = resultView(ws && ws.select ? ws.select(descriptorFrom(d)) : null);
      out.hidden = false;
      if (view.html) { out.innerHTML = view.html; } else { out.textContent = view.text; }
    }
    box.querySelectorAll("[data-econ-p]").forEach(function (b) {
      b.addEventListener("click", function () { applyPreset(+b.dataset.econP); });
    });
    selects.forEach(function (s) {
      s.addEventListener("change", function () { prompt.textContent = CUSTOM_PROMPT; hide(); });
    });
    box.querySelector("[data-econ-reveal]").addEventListener("click", reveal);
    applyPreset(0);
  }

  /* ---------- calculator controls and worked numbers ---------- */

  var RETRIES = "Retries (multiplier)";
  var SCENARIO_A = "A · one bloated session";
  /* [key, label, min, max, step, default] per control group. */
  var SLIDERS = {
    shared: [["hit", "Cache hit rate (%)", 50, 98, 1, 90], ["out", "Output per call (K tokens)", 0.5, 8, 0.5, 1.5]],
    a: [["aCtx", "Average context (K tokens)", 20, 300, 10, 150], ["aCalls", "Calls", 10, 300, 10, 120],
      ["aRetry", RETRIES, 1, 3, 0.1, 1.5]],
    b: [["cCtx", "Coordinator context (K)", 10, 150, 5, 40], ["cCalls", "Coordinator calls", 5, 150, 5, 40],
      ["oCalls", "Opus planner + reviewer calls (≈" + FLEET.plannerContext / K + "K context each)", 0, 100, 5, 30],
      ["workers", "Sonnet workers (≈" + FLEET.workerCalls + " calls × " + FLEET.workerContext / K + "K each)", 1, 15, 1, 6],
      ["bRetry", RETRIES, 1, 3, 0.1, 1.2]]
  };
  var A_MODELS = [OPUS, SONNET];

  function calcDefaults() {
    var v = { aModel: A_MODELS[0] };
    Object.keys(SLIDERS).forEach(function (g) { SLIDERS[g].forEach(function (s) { v[s[0]] = s[5]; }); });
    return v;
  }
  var CALC_DEFAULTS = calcDefaults();
  var DEFAULT_RUN = compare(CALC_DEFAULTS);
  var SONNET_RUN = compare(Object.assign({}, CALC_DEFAULTS, { aModel: SONNET }));

  function sliderHtml(s) {
    return "<label>" + s[1] + ' <input type="range" min="' + s[2] + '" max="' + s[3] + '" step="' + s[4] +
      '" value="' + s[5] + '" data-econ="' + s[0] + '"> <span data-econ-out="' + s[0] + '"></span></label>';
  }

  function slidersHtml(group) { return SLIDERS[group].map(sliderHtml).join("<br>"); }

  function modelSelectHtml() {
    return '<label>Model <select data-econ="aModel">' + A_MODELS.map(function (f) {
      return '<option value="' + f + '">' + MODELS[f].name + "</option>";
    }).join("") + "</select></label>";
  }

  function callout(title, body) {
    return '<div class="ws-callout ws-track-fleet"><b class="h">' + title + "</b>" + body + "</div>";
  }

  var HAIKU_LONG = MODELS[HAIKU].longContext;

  var STYLE = String.raw`<style>
.econ-hulls{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.8rem;align-items:end;margin:.6rem 0}
.econ-hull{margin:0;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;gap:.4rem}
.econ-hull svg{display:block;width:100%;height:auto;color:var(--ws-track,var(--accent))}
.econ-hull .econ-hull-sea{fill:none;stroke:currentColor;stroke-width:1.5;opacity:.45}
.econ-hull-body{opacity:.9}
.econ-hull-k{display:block;font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ws-track,var(--mute))}
.econ-hull figcaption{font-size:.85rem}
.econ-hull figcaption,[data-econ-result]{overflow-wrap:anywhere}
.econ-prices td:not(:first-child),.econ-prices th:not(:first-child){text-align:right;font-variant-numeric:tabular-nums}
[data-econ-calc] :is(input,select),[data-econ-explorer] select{max-width:100%}
[data-econ-calc] .ws-card,[data-econ-explorer] .ws-card{min-width:0}
@container (max-width:34rem){.econ-hulls{grid-template-columns:1fr}}
</style>`;

  var html = STYLE + String.raw`
<div data-ws-beat>
  <h3>Why story-scale fleets burn budget</h3>
  <p>Teams new to fleets assume the bill is driven by <i>which</i> model they pick. It mostly is not. Every call re-sends the session's context, and every retry pays for all of it again:</p>
  ${callout("Cost per call = uncached input × input price + cache writes × write price + cache reads × read price + output × output price",
    "Session cost ≈ cost per call × calls × retries. With the calculator's defaults below, one session that drags " +
    CALC_DEFAULTS.aCtx + "K tokens through " + CALC_DEFAULTS.aCalls + " calls costs " + money(SONNET_RUN.a) +
    " even on Sonnet: more than the " + money(SONNET_RUN.b) + " fleet that runs part of its work on Opus in short, fresh-context sessions.")}
  <ul>
    <li><b>Cache reads</b> are the cheap part: re-reading a cached prefix costs a twentieth of the input price on Sonnet and Opus, a tenth on Haiku. Context still grows every turn with review churn, CI logs and rebases, and every call reads all of it.</li>
    <li><b>Cache writes</b> cost more than plain input: 1.25× for the 5-minute cache, 2× for the 1-hour cache. New turns are written, and so is the whole prefix again whenever the cache expired while the session sat waiting on CI.</li>
    <li><b>Output</b> is the most expensive token: five times the input price on every model here.</li>
    <li><b>Calls</b> grow with the length of work a single session owns; <b>retries</b> multiply everything.</li>
  </ul>
</div>

<div data-ws-beat>
  <h3>Three hull classes</h3>
  <p>The selector picks one of three model families. Think of them as hull classes: the bigger ship hits harder and costs more to sail, so you send the smallest one that can win the engagement and still notice when it loses.</p>
  ${hullCards()}
  <p>Per token, Opus costs ${ratioText(OPUS)} Sonnet and Haiku ${ratioText(HAIKU)} of it. Above ${HAIKU_LONG.over / K}K-token prompts Haiku's long-context prices apply and it costs ${ratioText(HAIKU, HAIKU_LONG.price)} of Sonnet. Effort is set separately: it changes how much a model thinks and writes (and so how many output tokens you pay for), not its price per token.</p>
  ${priceTable()}
  <p><small>Prices from the <a href="${PRICING_URL}">Claude API pricing page</a>, checked ${PRICES_CHECKED_TEXT}. Batch processing halves them; US-only inference adds 10%. Re-check before using them for a real decision.</small></p>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>Predict first: which story run is cheaper?</h3>
  <p><b>A:</b> one Opus session implements a 6-task story end to end. <b>B:</b> a lean Sonnet / medium coordinator + a short Opus planner and fresh-context Opus reviewers + Sonnet workers, one per task.</p>
  <p>B uses <i>more</i> sessions and still runs Opus. Which is cheaper, and by roughly how much?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>B, by roughly three times (the calculator's defaults show ${(DEFAULT_RUN.a / DEFAULT_RUN.b).toFixed(1)}×).</b> A's context balloons with every task, log and review round; every call re-reads it, every expired cache re-writes it, and all of it is billed at Opus rates. B keeps long-lived coordination lean on Sonnet and uses Opus in <i>short</i> sessions that start from focused handoffs. Try it in the calculator on the next beat, then switch A to Sonnet: a cheaper model does not rescue a bloated session.</p>
  </div>
</div>

<div data-ws-beat data-econ-calc>
  <h3>Cost calculator</h3>
  <p>US dollars at the prices above. Context is what each call carries on average; the cache hit rate is the share of it read from cache, the rest is written to the 5-minute cache. Drag the sliders and watch the ratio.</p>
  <div class="ws-grid">
    <div class="ws-card">
      <b>Both scenarios</b><br>
      ${slidersHtml("shared")}
    </div>
    <div class="ws-card">
      <b>${SCENARIO_A}</b><br>
      ${modelSelectHtml()}<br>
      ${slidersHtml("a")}
    </div>
    <div class="ws-card">
      <b>B · lean Sonnet / medium coordinator + short Opus planner and reviewers + Sonnet workers</b><br>
      ${slidersHtml("b")}
    </div>
  </div>
  <div class="ws-bars">
    <div class="ws-bar"><span class="t">${SCENARIO_A}</span><span class="f"><i style="--p:0"></i></span><span class="n"></span></div>
    <div class="ws-bar"><span class="t">B · lean Sonnet and Opus fleet</span><span class="f"><i style="--p:0"></i></span><span class="n"></span></div>
  </div>
  <p data-econ-verdict></p>
  ${callout("Takeaway", "Shrinking context and calls per session beats choosing a cheaper model by habit. Run a lean Sonnet / medium coordinator, give short Opus planners and fresh-context Opus reviewers focused handoffs, let Sonnet workers build, and do not build a fleet for work that one short session can verify.")}
</div>

<div data-ws-beat>
  <h3>The profile ladder: P0 → P4</h3>
  <p>Start at the <b>cheapest profile whose failure is cheaply detectable</b>, escalate on evidence, and decompose rather than raising effort on large blocks.</p>
  <table>
    <thead><tr><th>Profile</th><th>Model / effort</th><th>Use when</th><th>Escalates to</th></tr></thead>
    <tbody>
      <tr><td><b>P0</b> Scout</td><td>Haiku / low</td><td>Read-only exploration, triage, log summarising</td><td>P2L</td></tr>
      <tr><td><b>P1</b> Mechanical</td><td>Haiku / low</td><td>Rename, move, format, bump; the build or linter verifies</td><td>P2L</td></tr>
      <tr><td><b>P2L</b> Build-lite</td><td>Haiku / medium</td><td>Exact spec + existing pattern + verifier</td><td>P2</td></tr>
      <tr><td><b>P2</b> Build</td><td>Sonnet / medium</td><td>Default implementation and coordination</td><td>P3</td></tr>
      <tr><td><b>P3</b> Build+</td><td>Sonnet / high</td><td>Hard but verifiable: failing-test repro, novel logic with an oracle</td><td>P4</td></tr>
      <tr><td><b>P3b</b> Judge-lite</td><td>Opus / low</td><td>No automatic verifier, adapting a pattern (+ review)</td><td>P4M</td></tr>
      <tr><td><b>P4M</b> Reason-lite</td><td>Opus / medium</td><td>Planning without elevated risk, no-risk reviews, novel unverified work</td><td>P4</td></tr>
      <tr><td><b>P4</b> Reason</td><td>Opus / high</td><td>Security review, risky reviews, risky planning</td><td>human</td></tr>
    </tbody>
  </table>
  ${callout("Why effort is rationed", "Effort buys deliberation where nothing else catches a mistake, and it is paid for in output tokens, the most expensive kind. Work behind a strong verifier often needs less: the verifier is cheaper than unstructured deliberation. Reserve <code>xhigh</code> and <code>max</code> for explicit human decisions.")}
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
      <tr><td>R4a/b</td><td>Code with a risk domain</td><td><code>review_loop</code>, or P3 + an independent Opus / high review</td></tr>
      <tr><td>R5</td><td>No code understanding needed, build verifies</td><td>P1</td></tr>
      <tr><td>R6</td><td>Debug: with repro → P3; without → review loop if it writes code, else P4</td><td>P3 / <code>review_loop</code> / P4</td></tr>
      <tr><td>R7</td><td>No automatic verifier</td><td>P2 / P3b / P4M + independent review</td></tr>
      <tr><td>R8</td><td>Verified: exact+pattern → P2L; novel/partial → P3; else P2</td><td>P2L / P3 / P2</td></tr>
    </tbody>
  </table>
</div>

<div data-ws-beat>
  <h3>R4: critical vs ordinary risk, and the review loop</h3>
  <p>Some mistakes are <b>silent</b>: tests rarely catch them. <code>security</code>, <code>auth</code>, <code>crypto</code> and <code>secrets</code> are treated as critical domains here and always loop. <code>public_api</code>, <code>data_migration</code>, <code>concurrency</code>, <code>infra_deploy</code> and <code>billing</code> loop when uncertain; otherwise a Sonnet / high implementation receives an independent Opus / high review.</p>
  <div data-ws-stepper>
    <div data-ws-step><b>Review-loop coordinator</b>: a Sonnet / medium role owns the branch, integration checks and handoffs. Its long-lived context stays lean.</div>
    <div data-ws-step><b>1 · Implement</b>: a focused worker on Opus, at medium effort for novel work and low effort otherwise.</div>
    <div data-ws-step><b>2 · Review</b>: a <i>fresh-context</i> Opus / high reviewer sees only the diff and brief. No author bias.</div>
    <div data-ws-step><b>3 · Fix</b>: Sonnet / medium applies only the review findings. At most two fix cycles plus a closing review; still blocking → <b>human</b>. An exhausted loop is never blindly retried as another loop.</div>
  </div>
</div>

<div data-ws-beat data-ws-quiz>
  <h3>A worker says "the spec does not say which timezone". What is the R0 result on retry?</h3>
  <div class="ws-options">
    <button data-correct="false" data-feedback="No. A bigger model just guesses more confidently.">Step up to the next profile</button>
    <button data-correct="true" data-feedback="Right: prior_failure = worker_escalated_ambiguity → refine_spec. Ambiguity is a spec defect, not a reason for a bigger model.">refine_spec: fix the spec</button>
    <button data-correct="false" data-feedback="Not yet. A human comes after repeated attempts or when escalation passes the top profile.">Escalate straight to human</button>
  </div>
</div>

<div data-ws-beat data-econ-explorer>
  <h3>Live selector explorer</h3>
  <p>These five blocks come from decomposing one multi-task story. Pick a preset, <b>predict</b> the profile and rule, then reveal. Change any field afterwards to see what flips the result. This runs the workshop's selector rules, not a mock.</p>
  <div class="ws-options">${presetsHtml()}</div>
  <div class="ws-grid">${controlsHtml()}</div>
  <p data-econ-prompt></p>
  <button type="button" data-econ-reveal>Reveal selector result</button>
  <div data-econ-result hidden></div>
  ${callout("Resolving a real model", "The selector emits a model family (<code>haiku</code>, <code>sonnet</code> or <code>opus</code>) and an effort. Resolve the family to the current model ID (when these prices were checked: " +
    FAMILIES.map(function (f) { return "<code>" + MODELS[f].id + "</code>"; }).join(", ") +
    "), record the exact model and effort used, and set both explicitly in every delegation. If either silently inherits a default, the plan and the audit disagree with reality.")}
</div>
`;

  var economics = {
    PRICING_URL: PRICING_URL, PRICES_CHECKED: PRICES_CHECKED, MODELS: MODELS, FLEET: FLEET, CALC_DEFAULTS: CALC_DEFAULTS,
    rates: rates, callCost: callCost, sessionCost: sessionCost, compare: compare, verdict: verdict,
    money: money, priceText: priceText, familyLabel: familyLabel, ratioText: ratioText, hullSvg: hullSvg,
    PRESETS: PRESETS, presetValues: presetValues, descriptorFrom: descriptorFrom, describe: describe, resultView: resultView
  };

  Workshop.registerAct({
    id: "act-06",
    order: 6,
    track: "fleet",
    title: "Model economics & deterministic selection",
    kicker: "Price the context, the calls and the retries; pick the cheapest model whose failure you can detect",
    minutes: 12,
    optional: false,
    html: html,
    init: function (root, ws) {
      initCalc(root.querySelector("[data-econ-calc]"));
      initExplorer(root.querySelector("[data-econ-explorer]"), ws);
    },
    economics: economics
  });
})();
