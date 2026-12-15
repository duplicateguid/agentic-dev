/* Section 06 (fleet) — model economics and deterministic model selection.
   The pricing data, cost model and generated markup are exposed as `economics` on the act
   definition so tests/js/selector.test.js can check them without a browser. */
(function () {
  "use strict";

  var PRICING_URL = "https://platform.claude.com/docs/en/about-claude/pricing";
  var PRICES_CHECKED = "2026-12-14";
  var PRICES_CHECKED_TEXT = "14 December 2026";
  var HAIKU = "haiku", SONNET = "sonnet", OPUS = "opus", FABLE = "fable";
  /* The families the selector picks from. Fable is priced below but is off the ladder. */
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
    },
    fable: {
      name: "Claude Fable 5.2", id: "claude-fable-5-2", hull: "Dreadnought",
      role: "The flagship, off the ladder: a person orders it explicitly.",
      ship: { length: 370, turrets: 4, decks: 4 },
      price: { input: 8, write5m: 10, write1h: 16, read: 0.20, output: 40 }
    }
  };
  var PRICED = Object.keys(MODELS);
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

  /* `text` marked with a model family's colour and shape. */
  function fam(family, text) { return '<span class="ws-fam ws-fam-' + family + '">' + text + "</span>"; }

  var NUM = ' class="ws-num"';

  function priceRow(label, price) {
    return '<tr><th scope="row">' + label + "</th>" + PRICE_COLUMNS.map(function (c) {
      return "<td" + NUM + ">" + priceText(price[c[0]]) + "</td>";
    }).join("") + "</tr>";
  }

  function priceTable() {
    var rows = PRICED.map(function (f) {
      var m = MODELS[f];
      var row = priceRow(fam(f, m.name) + " <code>" + m.id + "</code>", m.price);
      if (m.longContext) {
        row += priceRow(fam(f, m.name) + ", prompts over " + (m.longContext.over / K) + "K tokens", m.longContext.price);
      }
      return row;
    }).join("");
    return '<table class="econ-prices"><thead><tr><th>Model (USD per million tokens)</th>' +
      PRICE_COLUMNS.map(function (c) { return "<th" + NUM + ">" + c[1] + "</th>"; }).join("") +
      "</tr></thead><tbody>" + rows + "</tbody></table>";
  }

  /* Side-view silhouette on a canvas wide enough for the longest class, so the cards keep the classes' relative
     sizes: a raked hull, `decks` superstructure levels, `turrets` gun turrets. */
  var HULL_W = 400, HULL_H = 74, DECK = 50;
  var STROKE = '" stroke="currentColor" stroke-width="2"/>';

  function hullSvg(ship) {
    var left = (HULL_W - ship.length) / 2, right = left + ship.length, keel = DECK + 14;
    var mid = left + ship.length * 0.45, tower = ship.length * 0.16;
    var parts = ['<polygon class="econ-hull-body" points="' + left + "," + DECK + " " + (right + 10) + "," + (DECK - 4) +
      " " + (right - 8) + "," + keel + " " + (left + 8) + "," + keel + '"/>'];
    for (var d = 0; d < ship.decks; d++) {
      var dw = tower - d * 8;
      parts.push('<rect x="' + (mid - dw / 2) + '" y="' + (DECK - 8 * (d + 1)) + '" width="' + dw + '" height="8" rx="1"/>');
    }
    var top = DECK - 8 * ship.decks;
    parts.push('<line x1="' + mid + '" y1="' + top + '" x2="' + mid + '" y2="' + (top - 14) + STROKE);
    var turretX = [right - 34, left + 22, right - 62, left + 50];
    for (var t = 0; t < ship.turrets; t++) {
      var tx = turretX[t];
      parts.push('<rect x="' + tx + '" y="' + (DECK - 6) + '" width="14" height="6" rx="2"/>' +
        '<line x1="' + (tx + 14) + '" y1="' + (DECK - 4) + '" x2="' + (tx + 26) + '" y2="' + (DECK - 5) + STROKE);
    }
    parts.push('<path class="econ-hull-sea" d="M0 68 Q25 64 50 68 T100 68 T150 68 T200 68 T250 68 T300 68 T350 68 T400 68"/>');
    return '<svg viewBox="0 0 ' + HULL_W + " " + HULL_H + '" aria-hidden="true" focusable="false" fill="currentColor">' +
      parts.join("") + "</svg>";
  }

  function hullCards() {
    return '<div class="econ-hulls">' + PRICED.map(function (f) {
      var m = MODELS[f];
      return '<figure class="econ-hull ws-card ws-fam-' + f + '" data-econ-hull="' + f + '">' + hullSvg(m.ship) +
        '<figcaption><span class="econ-hull-k">' + m.hull + "</span><b>" + fam(f, m.name) + "</b><br>" + m.role +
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
  var JOIN = "; ";
  var REVEAL_LABEL = "Reveal selector result", HIDE_LABEL = "Hide";

  function controlsHtml() {
    return Object.keys(FIELDS).map(function (k) {
      return '<label class="ws-card">' + k + '<br><select data-econ-f="' + k + '">' +
        FIELDS[k].map(function (o) { return "<option>" + o + "</option>"; }).join("") + "</select></label>";
    }).join("");
  }

  function presetsHtml() {
    return PRESETS.map(function (p, i) { return '<button type="button" data-econ-p="' + i + '">' + p[0] + "</button>"; }).join("");
  }

  function promptHtml(i) { return "<b>Predict:</b> " + PRESETS[i][2]; }

  /* Hidden copies of every preset prompt and the custom one, so the prompt keeps one height. */
  function promptSizers() {
    return PRESETS.map(function (p, i) { return promptHtml(i); }).concat(CUSTOM_PROMPT).map(function (text) {
      return '<p aria-hidden="true">' + text + "</p>";
    }).join("");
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

  function pair(family, effort) { return fam(family, "<code>" + familyLabel(family) + "</code>") + " / " + effort; }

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

  /* ---------- the longest result, part by part (pure) ---------- */

  function longest(texts) {
    return texts.reduce(function (a, b) { return b.length > a.length ? b : a; }, "");
  }

  function fill(template, key, value) { return template.replace("{" + key + "}", value); }

  /* The profile whose model and effort print longest. */
  function widestOf(rules, profiles) {
    var printed = profiles.map(function (p) {
      var e = rules.ladder[p];
      return { family: e.model_family, effort: e.effort, text: familyLabel(e.model_family) + e.effort };
    });
    var text = longest(printed.map(function (p) { return p.text; }));
    return printed.filter(function (p) { return p.text === text; })[0];
  }

  /* The longest reason of a rule that delegates, with the notes an override and an escalation append. */
  function longestWhy(rules, profile) {
    var esc = rules.escalation;
    var echo = " (novelty=" + longest(FIELDS.novelty) + ", spec_precision=" + longest(FIELDS.spec_precision) +
      ", verifier=" + longest(FIELDS.verifier) + ")";
    var override = JOIN + fill(longest([rules.override.profile_note, esc.override_note]), "profile", profile);
    var attempts = String(esc.max_attempt - 1);
    var escalated = longest([fill(esc.loop_escalation_note, "attempt", attempts),
      "escalated " + attempts + " step(s) after failure"]);
    return longest(rules.rules.filter(function (r) { return r.then.pattern !== "refine_spec"; }).map(function (r) {
      var skipped = rules.override.single_skips.indexOf(r.id) !== -1;
      return r.why + (r.echo_inputs ? echo : "") + (skipped ? "" : override);
    })) + JOIN + escalated;
  }

  /* The longest reason of a result that delegates nothing. */
  function longestStopWhy(rules) {
    var esc = rules.escalation;
    var refusals = rules.rules.filter(function (r) { return r.then.pattern === "refine_spec"; })
      .map(function (r) { return r.why; });
    return longest(refusals.concat(esc.ambiguity_why, esc.exhausted_why, esc.off_ladder_why, esc.loop_exhausted_why));
  }

  /* One made-up result per shape (single model, review loop, no delegation), each part at its longest.
     No rule produces these exactly; they bound what describe() can print. */
  function longestResults(rules) {
    var profiles = Object.keys(rules.ladder);
    var profile = longest(profiles);
    var widest = widestOf(rules, profiles);
    var effort = longest(rules.effort_order);
    var family = longest(FAMILIES);
    var rule = rules.override.rule + "(" + longest(rules.rules.map(function (r) { return r.id; })) + ")";
    var unit = longest(["child_session", "task_agent"]);
    var why = longestWhy(rules, profile);
    var next = longest(profiles.concat("human", "review_loop"));
    var tokens = longest(FIELDS.est_context_tokens);
    var context = " Context " + tokens + " exceeds " + rules.families.haiku.higher_price_over +
      " tokens (higher " + HAIKU + " price tier).";
    var loop = rules.patterns.review_loop;
    var coordinator = widestOf(rules, [loop.coordinator_profile]);
    var steps = [["implement", Object.keys(loop.implement.by_novelty).map(function (k) { return loop.implement.by_novelty[k]; })],
      ["review", [loop.review.profile]], ["fix", [loop.fix.profile]]].map(function (s) {
      var w = widestOf(rules, s[1]);
      return { step: s[0], model_family: w.family, effort: w.effort };
    });
    return [{
      rule: rule, pattern: "decompose", profile: profile, model_family: widest.family, effort: effort, unit: unit,
      rationale: family + "-" + effort + " (" + profile + ") via " + rule + ": " + why + "." + context,
      requires_independent_review: true, next_on_failure: next
    }, {
      rule: rule, pattern: "review_loop", unit: unit,
      coordinator: { model_family: coordinator.family, effort: coordinator.effort }, steps: steps,
      rationale: "review_loop (" + loop.persona + " " + family + "-" + effort + ") via " + rule + ": " + why +
        JOIN + loop.why + ".",
      requires_independent_review: true, next_on_failure: "human"
    }, {
      rule: rule, pattern: "refine_spec",
      rationale: "refine_spec via " + rule + ": " + longestStopWhy(rules) + "."
    }];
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

  function selectView(ws, values) {
    return resultView(ws && ws.select ? ws.select(descriptorFrom(values)) : null);
  }

  /* The result box is as tall as the longest result the rules can produce, before and after revealing. */
  function sizeResult(box, ws) {
    var rules = ws && ws.select && window.WORKSHOP_RULES;
    var results = rules ? longestResults(rules) : [];
    box.querySelector("[data-econ-sizes]").innerHTML = results.map(function (r) {
      return "<div>" + describe(r) + "</div>";
    }).join("");
  }

  /* The line above the result. An edited descriptor has nothing left to predict once the result is open. */
  function promptFor(preset, open) {
    if (preset !== null) { return promptHtml(preset); }
    return open ? "" : CUSTOM_PROMPT;
  }

  function showResult(out, view) {
    if (view.html) { out.innerHTML = view.html; } else { out.textContent = view.text; }
  }

  /* Closed, the explorer asks for a prediction; open, the result follows every preset and field change. */
  function initExplorer(box, ws) {
    if (!box) { return; }
    var out = box.querySelector("[data-econ-result]");
    var prompt = box.querySelector("[data-econ-prompt]");
    var toggle = box.querySelector("[data-econ-reveal]");
    var selects = box.querySelectorAll("[data-econ-f]");
    var preset = 0, open = false;
    function selected() {
      var d = {};
      selects.forEach(function (s) { d[s.dataset.econF] = s.value; });
      return d;
    }
    function render() {
      out.hidden = !open;
      toggle.textContent = open ? HIDE_LABEL : REVEAL_LABEL;
      toggle.setAttribute("aria-expanded", String(open));
      prompt.innerHTML = promptFor(preset, open);
      if (open) { showResult(out, selectView(ws, selected())); }
    }
    function applyPreset(i) {
      var d = presetValues(i);
      selects.forEach(function (s) { s.value = d[s.dataset.econF]; });
      preset = i;
      render();
    }
    box.querySelectorAll("[data-econ-p]").forEach(function (b) {
      b.addEventListener("click", function () { applyPreset(+b.dataset.econP); });
    });
    selects.forEach(function (s) {
      s.addEventListener("change", function () { preset = null; render(); });
    });
    toggle.addEventListener("click", function () { open = !open; render(); });
    applyPreset(0);
    sizeResult(box, ws);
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
      ["oCalls", fam(OPUS, "Opus") + " planning + reviewer calls (≈" + FLEET.plannerContext / K + "K context each)", 0, 100, 5, 30],
      ["workers", fam(SONNET, "Sonnet") + " workers (≈" + FLEET.workerCalls + " calls × " + FLEET.workerContext / K + "K each)", 1, 15, 1, 6],
      ["bRetry", RETRIES, 1, 3, 0.1, 1.2]]
  };
  var A_MODELS = [OPUS, SONNET, FABLE];

  function calcDefaults() {
    var v = { aModel: A_MODELS[0] };
    Object.keys(SLIDERS).forEach(function (g) { SLIDERS[g].forEach(function (s) { v[s[0]] = s[5]; }); });
    return v;
  }
  var CALC_DEFAULTS = calcDefaults();
  var DEFAULT_RUN = compare(CALC_DEFAULTS);
  var SONNET_RUN = compare(Object.assign({}, CALC_DEFAULTS, { aModel: SONNET }));
  var FABLE_RUN = compare(Object.assign({}, CALC_DEFAULTS, { aModel: FABLE }));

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

  function callout(kind, title, body) {
    return '<div class="ws-callout ws-track-fleet ws-kind-' + kind + '"><b class="h">' + title + "</b>" + body + "</div>";
  }

  var HAIKU_LONG = MODELS[HAIKU].longContext;

  /* The smallest descriptor rung accepts: every required field, one block. */
  var RUNG_BLOCKS = JSON.stringify([{
    id: "csv-export", work_kind: IMPLEMENT, writes_code: true, verifier: UNIT_TESTS, spec_precision: CLEAR,
    novelty: ADAPT_PATTERN, risk_domains: [], independent_seams: 1, est_context_tokens: 40000, depth: 0, attempt: 0
  }], null, 2);

  var STYLE = String.raw`<style>
.econ-hulls{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.8rem;align-items:stretch;margin:.6rem 0}
.econ-hull{margin:0;min-width:0;display:flex;flex-direction:column;justify-content:flex-start;gap:.4rem}
.econ-hull svg{display:block;width:100%;height:auto;color:var(--fam,var(--ws-track,var(--accent)))}
.econ-hull .econ-hull-sea{fill:none;stroke:currentColor;stroke-width:1.5;opacity:.45}
.econ-hull-body{opacity:.9}
.econ-hull-k{display:block;font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ws-track,var(--mute))}
.econ-hull figcaption{font-size:.85rem}
.econ-hull figcaption,[data-econ-result]{overflow-wrap:anywhere}
[data-econ-calc] :is(input,select),[data-econ-explorer] select{max-width:100%}
[data-econ-calc] .ws-card,[data-econ-explorer] .ws-card{min-width:0}
@container (max-width:52rem){.econ-hulls{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container (max-width:24rem){.econ-hulls{grid-template-columns:1fr}}
.econ-stack,[data-econ-sizes]{display:grid;grid-template-columns:minmax(0,1fr)}
.econ-stack > *,[data-econ-sizes] > *{grid-area:1/1;min-width:0}
[data-econ-sizes],.econ-stack > [aria-hidden]{visibility:hidden}
</style>`;

  var html = STYLE + String.raw`
<div data-ws-beat>
  <h3>Why story-scale fleets burn budget</h3>
  <p>Teams new to fleets assume the bill is driven by <i>which</i> model they pick. It mostly is not. Every call re-sends the session's context, and every retry pays for all of it again:</p>
  ${callout("idea", "Cost per call = uncached input × input price + cache writes × write price + cache reads × read price + output × output price",
    "Session cost ≈ cost per call × calls × retries. With the calculator's defaults below, one session that drags " +
    CALC_DEFAULTS.aCtx + "K tokens through " + CALC_DEFAULTS.aCalls + " calls costs " + money(SONNET_RUN.a) +
    " even on Sonnet: more than the " + money(SONNET_RUN.b) + " fleet that runs part of its work on Opus in short, fresh-context sessions.")}
  <ul>
    <li><b>Cache reads</b> are the cheap part: re-reading a cached prefix costs a twentieth of the input price on Sonnet and Opus, a tenth on Haiku, a fortieth on Fable. Context still grows every turn with review churn, CI logs and rebases, and every call reads all of it.</li>
    <li><b>Cache writes</b> cost more than plain input: 1.25× for the 5-minute cache, 2× for the 1-hour cache. New turns are written, and so is the whole prefix again whenever the cache expired while the session sat waiting on CI.</li>
    <li><b>Output</b> is the most expensive token: five times the input price on every model here.</li>
    <li><b>Calls</b> grow with the length of work a single session owns; <b>retries</b> multiply everything.</li>
  </ul>
</div>

<div data-ws-beat>
  <h3>Four hull classes</h3>
  <p>Think of model families as hull classes: the bigger ship hits harder and costs more to sail, so you send the smallest one that can win the engagement and still notice when it loses. Three classes are on the ladder. The fourth, ${fam(FABLE, "Fable")}, is the flagship a person orders explicitly: the selector never picks it, and the playbook forbids it unless asked.</p>
  ${hullCards()}
  <p>Per token, Opus costs ${ratioText(OPUS)} Sonnet, Fable ${ratioText(FABLE)} and Haiku ${ratioText(HAIKU)} of it. Above ${HAIKU_LONG.over / K}K-token prompts Haiku's long-context prices apply and it costs ${ratioText(HAIKU, HAIKU_LONG.price)} of Sonnet. Effort is set separately: it changes how much a model thinks and writes (and so how many output tokens you pay for), not its price per token.</p>
  ${priceTable()}
  <p><small>Prices from the <a href="${PRICING_URL}">Claude API pricing page</a>, checked ${PRICES_CHECKED_TEXT}. Batch processing halves them; US-only inference adds 10%. Re-check before using them for a real decision.</small></p>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>Predict first: which story run is cheaper?</h3>
  <p><b>A:</b> one Opus session implements a 6-task story end to end. <b>B:</b> a lean Sonnet / medium coordinator + a short Opus planning session and fresh-context Opus reviewers + Sonnet workers, one per task.</p>
  <p>B uses <i>more</i> sessions and still runs Opus. Which is cheaper, and by roughly how much?</p>
  <button>Reveal</button>
  <div data-ws-answer>
    <p><b>B, by roughly three times (the calculator's defaults show ${(DEFAULT_RUN.a / DEFAULT_RUN.b).toFixed(1)}×).</b> A's context balloons with every task, log and review round; every call re-reads it, every expired cache re-writes it, and all of it is billed at Opus rates. B keeps long-lived coordination lean on Sonnet and uses Opus in <i>short</i> sessions that start from focused handoffs. Try it in the calculator on the next beat, then switch A to Sonnet: a cheaper model does not rescue a bloated session. A bloated flagship session is worse still: the same A on Fable costs ${money(FABLE_RUN.a)} with the defaults, ${(FABLE_RUN.a / FABLE_RUN.b).toFixed(1)}× the fleet.</p>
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
      <b>B · lean ${fam(SONNET, "Sonnet")} / medium coordinator + short ${fam(OPUS, "Opus")} planning session and reviewers + ${fam(SONNET, "Sonnet")} workers</b><br>
      ${slidersHtml("b")}
    </div>
  </div>
  <div class="ws-bars">
    <div class="ws-bar"><span class="t">${SCENARIO_A}</span><span class="f"><i style="--p:0"></i></span><span class="n"></span></div>
    <div class="ws-bar"><span class="t">B · lean ${fam(SONNET, "Sonnet")} and ${fam(OPUS, "Opus")} fleet</span><span class="f"><i style="--p:0"></i></span><span class="n"></span></div>
  </div>
  <p data-econ-verdict></p>
  ${callout("idea", "Takeaway", "Shrinking context and calls per session beats choosing a cheaper model by habit. Run a lean Sonnet / medium coordinator, give short Opus planning sessions and fresh-context Opus reviewers focused handoffs, let Sonnet workers build, and do not build a fleet for work that one short session can verify.")}
</div>

<div data-ws-beat>
  <h3>The profile ladder: P0 → P4</h3>
  <p>Start at the <b>cheapest profile whose failure is cheaply detectable</b>, escalate on evidence, and decompose rather than raising effort on large blocks.</p>
  <table>
    <thead><tr><th>Profile</th><th>Model / effort</th><th>Use when</th><th>Escalates to</th></tr></thead>
    <tbody>
      <tr><th scope="row"><b>P0</b> Scout</th><td>${fam(HAIKU, "Haiku")} / low</td><td>Read-only exploration, triage, log summarising</td><td>P2L</td></tr>
      <tr><th scope="row"><b>P1</b> Mechanical</th><td>${fam(HAIKU, "Haiku")} / low</td><td>Rename, move, format, bump; the build or linter verifies</td><td>P2L</td></tr>
      <tr><th scope="row"><b>P2L</b> Build-lite</th><td>${fam(HAIKU, "Haiku")} / medium</td><td>Exact spec + existing pattern + verifier</td><td>P2</td></tr>
      <tr><th scope="row"><b>P2</b> Build</th><td>${fam(SONNET, "Sonnet")} / medium</td><td>Default implementation and coordination</td><td>P3</td></tr>
      <tr><th scope="row"><b>P3</b> Build+</th><td>${fam(SONNET, "Sonnet")} / high</td><td>Hard but verifiable: failing-test repro, novel logic with an oracle</td><td>P4</td></tr>
      <tr><th scope="row"><b>P3b</b> Judge-lite</th><td>${fam(OPUS, "Opus")} / low</td><td>No automatic verifier, adapting a pattern (+ review)</td><td>P4M</td></tr>
      <tr><th scope="row"><b>P4M</b> Reason-lite</th><td>${fam(OPUS, "Opus")} / medium</td><td>Planning without elevated risk, no-risk reviews, novel unverified work</td><td>P4</td></tr>
      <tr><th scope="row"><b>P4</b> Reason</th><td>${fam(OPUS, "Opus")} / high</td><td>Security review, risky reviews, risky planning</td><td>human</td></tr>
    </tbody>
  </table>
  <p class="econ-off-ladder"><small>Off the ladder: ${fam(FABLE, "Fable")}. No profile selects it and no failure escalates to it; a person asks for it by name.</small></p>
  ${callout("idea", "Why effort is rationed", "Effort buys deliberation where nothing else catches a mistake, and it is paid for in output tokens, the most expensive kind. Work behind a strong verifier often needs less: the verifier is cheaper than unstructured deliberation. Reserve <code>xhigh</code> and <code>max</code> for explicit human decisions.")}
</div>

<div data-ws-beat>
  <h3>R0–R8: deterministic, first match wins</h3>
  <p>Each block gets a <b>descriptor</b>: work kind, verifier, spec precision, novelty, risk domains, independent seams, context size and attempt. Rules are evaluated top to bottom; the first match decides and its id becomes the recorded rationale.</p>
  <table>
    <thead><tr><th>Rule</th><th>When</th><th>Result</th></tr></thead>
    <tbody>
      <tr><th scope="row">R0</th><td><code>attempt ≥ 1</code></td><td>Ambiguity → <code>refine_spec</code>; otherwise step up the ladder; too many attempts or past P4 → human; an exhausted review loop → human</td></tr>
      <tr><th scope="row">R1</th><td>Spec ambiguous (not review/explore/plan)</td><td><code>refine_spec</code></td></tr>
      <tr><th scope="row">R2</th><td>Large implementation/debug/test (≥ 3 seams or &gt; 150K context)</td><td><code>decompose</code> at depth 0; <code>refine_spec</code> deeper</td></tr>
      <tr><th scope="row">R3.x</th><td>plan · coordinate · review · security review · explore</td><td>P4M/P4 · P2 · P4M/P4 · P4 · P0</td></tr>
      <tr><th scope="row">R4a/b</th><td>Code with a risk domain</td><td><code>review_loop</code>, or P3 + an independent ${fam(OPUS, "Opus")} / high review</td></tr>
      <tr><th scope="row">R5</th><td>No code understanding needed, build verifies</td><td>P1</td></tr>
      <tr><th scope="row">R6</th><td>Debug: with repro → P3; without → review loop if it writes code, else P4</td><td>P3 / <code>review_loop</code> / P4</td></tr>
      <tr><th scope="row">R7</th><td>No automatic verifier</td><td>P2 / P3b / P4M + independent review</td></tr>
      <tr><th scope="row">R8</th><td>Verified: exact+pattern → P2L; novel/partial → P3; else P2</td><td>P2L / P3 / P2</td></tr>
    </tbody>
  </table>
</div>

<div data-ws-beat>
  <h3>R4: critical vs ordinary risk, and the review loop</h3>
  <p>Some mistakes are <b>silent</b>: tests rarely catch them. <code>security</code>, <code>auth</code>, <code>crypto</code> and <code>secrets</code> are treated as critical domains here and always loop. <code>public_api</code>, <code>data_migration</code>, <code>concurrency</code>, <code>infra_deploy</code> and <code>billing</code> loop when uncertain; otherwise a Sonnet / high implementation receives an independent Opus / high review.</p>
  <p><b>Review-loop coordinator</b>: a Sonnet / medium role owns the branch, integration checks and handoffs. Its long-lived context stays lean.</p>
  <div data-ws-stepper>
    <ol data-ws-flow="loop">
      <li>Implement · ${fam(OPUS, "Opus")}</li>
      <li>Review · ${fam(OPUS, "Opus")} / high</li>
      <li>Fix · ${fam(SONNET, "Sonnet")} / medium</li>
    </ol>
    <div data-ws-step><h4>Implement</h4>A focused worker on Opus, at medium effort for novel work and low effort otherwise.</div>
    <div data-ws-step><h4>Review</h4>A <i>fresh-context</i> Opus / high reviewer sees only the diff and brief. No author bias.</div>
    <div data-ws-step><h4>Fix</h4>Sonnet / medium applies only the review findings. At most two fix cycles plus a closing review; still blocking → <b>human</b>. An exhausted loop is never blindly retried as another loop.</div>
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
  <div class="econ-stack"><p data-econ-prompt></p>${promptSizers()}</div>
  <button type="button" data-econ-reveal>${REVEAL_LABEL}</button>
  <div class="econ-stack"><div data-econ-result class="ws-enter" hidden></div><div data-econ-sizes aria-hidden="true"></div></div>
  ${callout("warn", "Resolving a real model", "The selector, here and in <code>rung</code>, emits a model family (<code>haiku</code>, <code>sonnet</code> or <code>opus</code>) and an effort, never a model ID. Resolve the family to the current model (when these prices were checked: " +
    FAMILIES.map(function (f) { return "<code>" + MODELS[f].id + "</code>"; }).join(", ") +
    "), record the exact model and effort used, and set both explicitly in every delegation. If either silently inherits a default, the plan and the audit disagree with reality.")}
</div>

<div data-ws-beat>
  <h3>Run it for real: rung</h3>
  <p>The explorer above runs the workshop's copy of the rules. <code>rung</code> is the authority: size real blocks with it. Describe each block in a file, then ask for the table.</p>
  <pre data-ws-copy data-ws-kind="file" data-ws-file="blocks.json">${RUNG_BLOCKS}</pre>
  <pre data-ws-copy data-ws-kind="shell">rung table --file blocks.json
rung ladder</pre>
  <p>This block matches R8.2: P2, ${fam(SONNET, "sonnet")} / medium, next on failure P3. <code>rung ladder</code> prints every profile with its model family, effort and escalation. Claude Code is detected for you; in another terminal add <code>--target claude</code>.</p>
  <p><b>Escalating.</b> When an attempt fails, do not pick a bigger model by hand. Add one to <code>attempt</code>, say what happened in <code>prior_failure</code>, and select again:</p>
  <pre data-ws-kind="file" data-ws-file="blocks.json (changed fields)">"attempt": 1, "prior_failure": "validation_failed"</pre>
  <p>The same block now gets rule R0: P3, ${fam(SONNET, "sonnet")} / high, and a review loop if that fails too.</p>
  <p><b>Bad input.</b> <code>rung</code> exits with code 2 and names the JSON path of the bad field:</p>
  <pre data-ws-kind="output">error: $[0].attempt: -1 is below minimum 0</pre>
</div>
`;

  var economics = {
    PRICING_URL: PRICING_URL, PRICES_CHECKED: PRICES_CHECKED, MODELS: MODELS, RUNG_BLOCKS: RUNG_BLOCKS, FLEET: FLEET, CALC_DEFAULTS: CALC_DEFAULTS,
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
    minutes: 15,
    optional: false,
    html: html,
    init: function (root, ws) {
      initCalc(root.querySelector("[data-econ-calc]"));
      initExplorer(root.querySelector("[data-econ-explorer]"), ws);
    },
    economics: economics
  });
})();
