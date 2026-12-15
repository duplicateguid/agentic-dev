"use strict";
/* Model selector and section 06 economics (owned by block B5).
   Runs tests/fixtures/selector-vectors.json through assets/selector.js with the shipped data, unit-tests the
   selector's edges, and exercises act 06's cost model and DOM wiring against a minimal fake DOM. */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const REPO = path.join(__dirname, "..", "..");
const WORKSHOP = path.join(REPO, "docs", "static", "workshop");
const VECTORS = require(path.join(REPO, "tests", "fixtures", "selector-vectors.json"));

globalThis.window = globalThis;
require(path.join(WORKSHOP, "data", "rules.js"));
require(path.join(WORKSHOP, "data", "schema.js"));
const selector = require(path.join(WORKSHOP, "assets", "selector.js"));
const RULES = globalThis.WORKSHOP_RULES;
const SCHEMA = globalThis.WORKSHOP_SCHEMA;

let actDef = null;
globalThis.Workshop = { registerAct(def) { actDef = def; } };
require(path.join(WORKSHOP, "acts", "06-economics-and-selection.js"));
const econ = actDef.economics;

const HAIKU = "haiku";
const SONNET = "sonnet";
const OPUS = "opus";
const FABLE = "fable";
const MEDIUM = "medium";
const INPUT = "input";
const CLICK = "click";
const SELECT_TAG = "select";
const EPSILON = 1e-9;

/* ---------- helpers ---------- */

function request(vector) {
  if (vector.descriptor !== undefined) return vector.descriptor;
  const d = Object.assign({}, VECTORS.base, vector.changes || {});
  for (const key of vector.omit || []) delete d[key];
  return d;
}

function assertSubset(actual, expected, where) {
  if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), `${where}: expected an array`);
    assert.equal(actual.length, expected.length, `${where}: length`);
    expected.forEach((item, i) => assertSubset(actual[i], item, `${where}[${i}]`));
    return;
  }
  if (expected !== null && typeof expected === "object") {
    assert.ok(actual !== null && typeof actual === "object", `${where}: expected an object`);
    for (const key of Object.keys(expected)) assertSubset(actual[key], expected[key], `${where}.${key}`);
    return;
  }
  assert.deepEqual(actual, expected, where);
}

function near(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < EPSILON, `${label || ""} ${actual} != ${expected}`);
}

function engineSelect(descriptor) {
  try { return selector.select(descriptor, RULES, SCHEMA); } catch (e) { return { error: e.message }; }
}

/* ---------- vectors ---------- */

for (const vector of VECTORS.vectors) {
  test(`vector: ${vector.name}`, () => {
    if (vector.error !== undefined) {
      assert.throws(() => selector.select(request(vector), RULES, SCHEMA),
        (e) => e instanceof selector.InvalidInput && e.message === vector.error);
      return;
    }
    const result = selector.select(request(vector), RULES, SCHEMA);
    assertSubset(result, vector.expect, "$");
    selector.validate(result, SCHEMA.$defs.response);
    for (const text of vector.rationale_includes || []) assert.ok(result.rationale.includes(text), text);
    for (const text of vector.rationale_excludes || []) assert.ok(!result.rationale.includes(text), `unexpected: ${text}`);
  });
}

/* ---------- selector edges ---------- */

/* Every rationale string in the rules data: the "why" and "*_why" values at any depth. */
function rationales(node) {
  if (node === null || typeof node !== "object") return [];
  return Object.entries(node).flatMap(([key, value]) =>
    /(^|_)why$/.test(key) ? [value] : rationales(value));
}

test("no rationale says the coordinator splits or plans the work", () => {
  const found = rationales(RULES);
  assert.ok(found.length > 0);
  found.forEach((why) => assert.doesNotMatch(why, /coordinator\s+(?:only\s+)?(?:decomposes|splits|plans)\b/i));
});

test("a decomposed block is split by a separate planning session and run by the coordinator", () => {
  const large = RULES.rules.find((r) => r.id === RULES.override.decompose_rule);
  for (const why of [RULES.patterns.decompose.why, large.why]) {
    assert.match(why, /a separate (Opus )?planning session splits .*Sonnet \/ medium coordinator only runs the plan/);
  }
});

test("rules and schema fall back to the window globals", () => {
  const result = selector.select(Object.assign({}, VECTORS.base));
  assert.equal(result.model_family, SONNET);
});

test("missing rules or schema are rejected", () => {
  const saved = { rules: globalThis.WORKSHOP_RULES, schema: globalThis.WORKSHOP_SCHEMA };
  try {
    delete globalThis.WORKSHOP_RULES;
    assert.throws(() => selector.select(VECTORS.base), /rules are required/);
    globalThis.WORKSHOP_RULES = saved.rules;
    delete globalThis.WORKSHOP_SCHEMA;
    assert.throws(() => selector.select(VECTORS.base, RULES), /schema is required/);
    assert.throws(() => selector.select(VECTORS.base, RULES, {}), /schema is required/);
  } finally {
    globalThis.WORKSHOP_RULES = saved.rules;
    globalThis.WORKSHOP_SCHEMA = saved.schema;
  }
});

test("rules without a catch-all are rejected", () => {
  const rules = Object.assign({}, RULES, { rules: RULES.rules.filter((r) => r.id !== "R8.2") });
  assert.throws(() => selector.select(VECTORS.base, rules, SCHEMA), /needs a catch-all rule/);
});

test("validate reports Python type names and checks nested values", () => {
  const cases = [
    [undefined, {}, "$: expected a JSON value, got undefined"],
    [true, { type: "string" }, "$: expected string, got bool"],
    [{}, { type: "string" }, "$: expected string, got dict"],
    [2, { type: "string" }, "$: expected string, got int"],
    [Symbol.iterator, { type: "string" }, "$: expected string, got symbol"],
    [[{ a: 1, b: [2] }, { b: [2], a: 1 }], { type: "array", uniqueItems: true }, "$: items must be unique"],
    [[1, "x"], { type: "array", items: { type: "integer" } }, "$[1]: expected integer, got str"]
  ];
  for (const [value, schema, message] of cases) {
    assert.throws(() => selector.validate(value, schema), (e) => e.message === message, message);
  }
  assert.doesNotThrow(() => selector.validate(null, { type: ["string", "null"] }));
  assert.doesNotThrow(() => selector.validate([1, 2], { type: "array", uniqueItems: true }));
  assert.doesNotThrow(() => selector.validate({ extra: 1 }, { type: "object" }));
});

test("InvalidInput is an Error", () => {
  const error = new selector.InvalidInput("boom");
  assert.ok(error instanceof Error);
  assert.equal(error.name, "InvalidInput");
});

/* ---------- act 06: pricing and cost model ---------- */

test("prices are dated and cite the pricing page", () => {
  assert.match(econ.PRICES_CHECKED, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(econ.PRICING_URL, "https://platform.claude.com/docs/en/about-claude/pricing");
  assert.ok(actDef.html.includes(econ.PRICING_URL));
});

const HULLS = { haiku: "Frigate", sonnet: "Cruiser", opus: "Battleship", fable: "Dreadnought" };

test("four priced models each have a hull, exactly one of them off the ladder", () => {
  assert.deepEqual(Object.keys(econ.MODELS), Object.keys(HULLS));
  const offLadder = Object.keys(econ.MODELS).filter((f) => !(f in RULES.families));
  assert.deepEqual(offLadder, [FABLE]);
  assert.deepEqual(Object.keys(econ.MODELS).filter((f) => f in RULES.families), Object.keys(RULES.families));
  for (const [family, model] of Object.entries(econ.MODELS)) {
    assert.equal(model.hull, HULLS[family]);
    assert.match(model.id, new RegExp(`^claude-${family}-`));
    const card = `ws-fam-${family}" data-econ-hull="${family}"[\\s\\S]*?${model.hull}[\\s\\S]*?${model.name}`;
    assert.match(actDef.html, new RegExp(card));
  }
});

test("the section says Fable is ordered explicitly and never selected", () => {
  assert.ok(actDef.html.includes("<h3>Four hull classes</h3>"));
  assert.ok(actDef.html.includes("the selector never picks it, and the playbook forbids it unless asked"));
  assert.ok(actDef.html.includes('class="econ-off-ladder"'));
  assert.equal(econ.MODELS[FABLE].id, "claude-fable-5-2");
  assert.ok(!JSON.stringify(RULES).includes(FABLE));
  assert.ok(!JSON.stringify(VECTORS).includes(FABLE));
});

test("the multipliers the prose states hold for every price row", () => {
  const rows = Object.values(econ.MODELS).flatMap((m) => [m.price].concat(m.longContext ? [m.longContext.price] : []));
  for (const p of rows) {
    near(p.write5m / p.input, 1.25, "5-minute write");
    near(p.write1h / p.input, 2, "1-hour write");
    near(p.output / p.input, 5, "output");
  }
  near(econ.MODELS[HAIKU].price.read / econ.MODELS[HAIKU].price.input, 0.1, HAIKU);
  for (const family of [SONNET, OPUS]) {
    const p = econ.MODELS[family].price;
    near(p.read / p.input, 0.05, family);
  }
  near(econ.MODELS[FABLE].price.read / econ.MODELS[FABLE].price.input, 0.025, FABLE);
  assert.equal(econ.ratioText(OPUS), "2×");
  assert.equal(econ.ratioText(FABLE), "4×");
  assert.equal(econ.ratioText(HAIKU), "1/20");
  assert.ok(actDef.html.includes("Opus costs 2× Sonnet, Fable 4× and Haiku 1/20 of it"));
});

test("callCost prices each token kind at its own rate", () => {
  const kinds = [["input", INPUT], ["cacheWrite", "write5m"], ["cacheRead", "read"], ["output", "output"]];
  for (const [family, model] of Object.entries(econ.MODELS)) {
    for (const [field, price] of kinds) {
      const usd = econ.callCost(model, { [field]: 1000 });
      assert.ok(Math.abs(usd - model.price[price] / 1000) < 1e-12, `${family} ${field}`);
    }
  }
  assert.equal(econ.callCost(econ.MODELS[OPUS], {}), 0);
});

test("Haiku switches to long-context prices above 100K prompt tokens", () => {
  const haiku = econ.MODELS[HAIKU];
  assert.equal(econ.rates(haiku, 100000), haiku.price);
  assert.equal(econ.rates(haiku, 100001), haiku.longContext.price);
  assert.equal(econ.rates(econ.MODELS[OPUS], 900000), econ.MODELS[OPUS].price);
  assert.ok(Math.abs(econ.callCost(haiku, { cacheRead: 150000 }) - 0.0075) < 1e-12);
});

test("sessionCost splits context into cache reads and writes and multiplies by calls and retries", () => {
  const opus = econ.MODELS[OPUS];
  const once = econ.sessionCost(opus, { context: 100000, hitRate: 0.9, output: 1000, calls: 1 });
  assert.ok(Math.abs(once - (90000 * 0.2 + 10000 * 5 + 1000 * 20) / 1e6) < 1e-12);
  const many = econ.sessionCost(opus, { context: 100000, hitRate: 0.9, output: 1000, calls: 10, retries: 1.5 });
  assert.ok(Math.abs(many - once * 15) < 1e-9);
});

const DEFAULTS = { hit: 90, out: 1.5, aModel: OPUS, aCtx: 150, aCalls: 120, aRetry: 1.5, cCtx: 40, cCalls: 40, oCalls: 30, workers: 6, bRetry: 1.2 };

test("the calculator's controls start at the documented defaults", () => {
  assert.deepEqual(econ.CALC_DEFAULTS, DEFAULTS);
});

test("the prose quotes the calculator's own numbers", () => {
  const run = econ.compare(DEFAULTS);
  assert.equal(Math.round(run.a / run.b), 3);
  assert.ok(actDef.html.includes(`B, by roughly three times (the calculator's defaults show ${(run.a / run.b).toFixed(1)}×).`));
  assert.ok(actDef.html.includes("roughly three times (the calculator's defaults show 2.9×)"));
  const sonnet = econ.compare(Object.assign({}, DEFAULTS, { aModel: SONNET }));
  assert.ok(sonnet.a > sonnet.b);
  assert.ok(actDef.html.includes("one session that drags 150K tokens through 120 calls costs $11.88 even on Sonnet: more than the $8.34 fleet"));
});

test("Haiku's price ratio is stated for both prompt-size tiers", () => {
  const long = econ.MODELS[HAIKU].longContext;
  assert.equal(econ.ratioText(HAIKU, long.price), "1/4");
  assert.ok(actDef.html.includes("Above 100K-token prompts Haiku's long-context prices apply and it costs 1/4 of Sonnet"));
});

test("only Haiku has a higher price tier, in the selector data and the prices alike", () => {
  for (const [family, data] of Object.entries(RULES.families)) {
    const long = econ.MODELS[family].longContext;
    assert.equal(data.higher_price_over, long ? long.over : undefined, family);
  }
});

test("the calculator's defaults reproduce the worked numbers", () => {
  const res = econ.compare(DEFAULTS);
  assert.ok(Math.abs(res.a - 23.76) < 1e-9, String(res.a));
  assert.ok(Math.abs(res.b - 8.3352) < 1e-9, String(res.b));
  assert.equal(res.verdict, "B is 2.9× cheaper than A ($23.76 vs $8.34).");
});

test("a cheaper model does not rescue a bloated session", () => {
  const res = econ.compare(Object.assign({}, DEFAULTS, { aModel: SONNET }));
  assert.ok(Math.abs(res.a - 11.88) < 1e-9, String(res.a));
  assert.ok(res.a > res.b);
});

test("cache misses hurt the bloated session most", () => {
  const warm = econ.compare(DEFAULTS);
  const cold = econ.compare(Object.assign({}, DEFAULTS, { hit: 70 }));
  assert.ok(cold.a / cold.b > warm.a / warm.b);
});

test("a bloated flagship session is the dearest of all", () => {
  const res = econ.compare(Object.assign({}, DEFAULTS, { aModel: FABLE }));
  assert.ok(Math.abs(res.a - 42.66) < 1e-9, String(res.a));
  assert.ok(actDef.html.includes(`the same A on Fable costs $42.66 with the defaults, ${(res.a / res.b).toFixed(1)}× the fleet.`));
});

test("an unknown model for A falls back to Opus", () => {
  assert.equal(econ.compare(Object.assign({}, DEFAULTS, { aModel: "other" })).a, econ.compare(DEFAULTS).a);
});

test("short work makes the single session cheaper", () => {
  const res = econ.compare(Object.assign({}, DEFAULTS, { aCtx: 20, aCalls: 10, aRetry: 1 }));
  assert.ok(res.a < res.b);
  assert.match(res.verdict, /^A is \d+\.\d× cheaper here \(\$\d+\.\d\d vs \$\d+\.\d\d\)\. Small, short work does not need a fleet\.$/);
});

test("price and money formatting", () => {
  const cases = [[0.125, "$0.125"], [4, "$4.00"], [0.01, "$0.01"], [2.5, "$2.50"], [0.625, "$0.625"]];
  for (const [usd, text] of cases) assert.equal(econ.priceText(usd), text);
  assert.equal(econ.money(8.3352), "$8.34");
  assert.equal(econ.familyLabel(SONNET), "Claude Sonnet 5.5");
  assert.equal(econ.familyLabel(null), "null");
});

test("hull silhouettes grow with the class", () => {
  const counts = Object.values(econ.MODELS).map((m) => (econ.hullSvg(m.ship).match(/<rect /g) || []).length);
  assert.deepEqual(counts, [2, 4, 6, 8]);
  const lengths = Object.values(econ.MODELS).map((m) => m.ship.length);
  assert.deepEqual(lengths, [...lengths].sort((a, b) => a - b));
});

test("every silhouette fits the shared canvas", () => {
  for (const model of Object.values(econ.MODELS)) {
    const svg = econ.hullSvg(model.ship);
    const [width, height] = /viewBox="0 0 (\d+) (\d+)"/.exec(svg).slice(1).map(Number);
    const xs = [...svg.matchAll(/ (?:x|x1|x2)="([-\d.]+)"/g)].map((m) => Number(m[1]));
    const ys = [...svg.matchAll(/ (?:y|y1|y2)="([-\d.]+)"/g)].map((m) => Number(m[1]));
    assert.ok(xs.every((x) => x >= 0 && x <= width), svg);
    assert.ok(ys.every((y) => y >= 0 && y <= height), svg);
  }
});

/* ---------- act 06: markup matches the selector data ---------- */

test("each hull card names the first and last profile its family runs", () => {
  for (const family of Object.keys(RULES.families)) {
    const model = econ.MODELS[family];
    const own = RULES.ladder_order.filter((p) => RULES.ladder[p].model_family === family);
    for (const profile of [own[0], own[own.length - 1]]) {
      assert.match(model.role, new RegExp(`\\b${profile}\\b`), `${family} ${profile}`);
    }
  }
});

test("the off-ladder card claims no ladder profile", () => {
  assert.doesNotMatch(econ.MODELS[FABLE].role, /\bP\d/);
  assert.match(econ.MODELS[FABLE].role, /off the ladder.*orders it explicitly/);
});

test("the ladder table matches data/rules.js", () => {
  const row = /<tr><th scope="row"><b>(P\w+)<\/b>[^<]*<\/th><td><span class="ws-fam ws-fam-(\w+)">(\w+)<\/span> \/ (\w+)<\/td><td>[^<]*<\/td><td>(\w+)<\/td><\/tr>/g;
  const rows = [...actDef.html.matchAll(row)];
  assert.deepEqual(rows.map((m) => m[1]), RULES.ladder_order);
  for (const [, profile, family, label, effort, next] of rows) {
    const entry = RULES.ladder[profile];
    assert.equal(label.toLowerCase(), family, profile);
    assert.deepEqual([family, effort, next], [entry.model_family, entry.effort, entry.escalates_to], profile);
  }
});

test("the role guidance names a Sonnet / medium coordinator", () => {
  const phrases = [
    "a lean Sonnet / medium coordinator + a short Opus planning session and fresh-context Opus reviewers + Sonnet workers",
    "Run a lean Sonnet / medium coordinator, give short Opus planning sessions and fresh-context Opus reviewers",
    "<b>Review-loop coordinator</b>: a Sonnet / medium role",
    "Shrinking context and calls per session beats choosing a cheaper model"
  ];
  for (const phrase of phrases) assert.ok(actDef.html.includes(phrase), phrase);
  const loop = RULES.ladder[RULES.patterns.review_loop.coordinator_profile];
  assert.deepEqual([loop.model_family, loop.effort], [SONNET, MEDIUM]);
});

test("the explorer presets produce the intended selections", () => {
  const expected = [["P0", HAIKU], ["P1", HAIKU], ["P2", SONNET], [null, null], [null, null]];
  const patterns = ["single", "single", "single", "review_loop", "refine_spec"];
  econ.PRESETS.forEach((preset, i) => {
    const result = selector.select(econ.descriptorFrom(econ.presetValues(i)), RULES, SCHEMA);
    assert.deepEqual([result.profile, result.model_family, result.pattern], expected[i].concat(patterns[i]), preset[0]);
  });
});

test("descriptorFrom maps risk and override controls", () => {
  const values = Object.assign(econ.presetValues(2), { risk_critical: "auth", risk_ordinary: "billing", override_profile: "P4" });
  const d = econ.descriptorFrom(values);
  assert.deepEqual(d.risk_domains, ["auth", "billing"]);
  assert.deepEqual(d.user_override, { profile: "P4" });
  assert.equal(d.writes_code, true);
  assert.equal(d.attempt, 0);
  assert.ok(!("risk_critical" in d) && !("override_profile" in d));
});

test("resultView covers selections, outcomes, rejections and a missing selector", () => {
  assert.match(econ.resultView(null).text, /Selector not loaded/);
  assert.equal(econ.resultView({ error: "bad" }).text, "Rejected as invalid input: bad");
  const human = econ.resultView(engineSelect(request({ changes: { attempt: 3 } }))).html;
  assert.match(human, /a person decides/);
  const reviewed = econ.resultView(engineSelect(request({ changes: { work_kind: "docs", writes_code: false, verifier: "none", novelty: "pattern_exists" } }))).html;
  assert.match(reviewed, /Requires an independent review/);
  assert.match(reviewed, /Next on failure: <b>P3<\/b>/);
  assert.match(reviewed, /ws-fam-sonnet"><code>Claude Sonnet 5\.5<\/code><\/span> \/ medium/);
});

/* ---------- act 06: the rung beat and markup conventions ---------- */

const RUNG_PHRASES = [
  "Run it for real: rung",
  "rung table --file blocks.json",
  "rung ladder",
  "--target claude",
  "\"attempt\": 1, \"prior_failure\": \"validation_failed\"",
  "exits with code 2 and names the JSON path",
  "$[0].attempt: -1 is below minimum 0",
  "<code>rung</code> is the authority"
];

test("the rung beat shows the descriptor, the commands, escalation and errors", () => {
  for (const phrase of RUNG_PHRASES) assert.ok(actDef.html.includes(phrase), phrase);
});

test("the rung beat's descriptor selects what the prose says, and escalates", () => {
  const [block] = JSON.parse(econ.RUNG_BLOCKS);
  assert.deepEqual(Object.keys(block).sort(), [...SCHEMA.$defs.request.required].sort());
  const first = selector.select(block, RULES, SCHEMA);
  assert.deepEqual([first.rule, first.profile, first.model_family, first.effort, first.next_on_failure],
    ["R8.2", "P2", SONNET, MEDIUM, "P3"]);
  const retry = selector.select(Object.assign({}, block, { attempt: 1, prior_failure: "validation_failed" }), RULES, SCHEMA);
  assert.deepEqual([retry.rule, retry.profile, retry.model_family, retry.effort, retry.next_on_failure],
    ["R0", "P3", SONNET, "high", "review_loop"]);
});

test("every code block and callout has a kind", () => {
  const blocks = [...actDef.html.matchAll(/<pre[^>]*>/g)].map((m) => m[0]);
  assert.equal(blocks.length, 4);
  for (const tag of blocks) {
    assert.match(tag, /data-ws-kind="(shell|prompt|file|output)"/);
    if (tag.includes('kind="file"')) assert.match(tag, /data-ws-file="[^"]+"/);
  }
  const callouts = [...actDef.html.matchAll(/class="ws-callout[^"]*"/g)];
  assert.ok(callouts.length >= 4);
  for (const [cls] of callouts) assert.match(cls, /ws-kind-(idea|warn|next)/);
});

test("table rows are headed and numeric columns are marked", () => {
  const root = parseHtml(actDef.html);
  for (const row of root.querySelectorAll("tbody tr")) {
    assert.equal(row.children[0].tagName, "th", "row header");
    assert.equal(row.children[0].attrs.scope, "row");
  }
  const cells = root.querySelectorAll("table.econ-prices td");
  assert.ok(cells.length > 0);
  cells.forEach((cell) => assert.equal(cell.attrs.class, "ws-num"));
});

test("the review loop is a flow diagram with one node per step", () => {
  const root = parseHtml(actDef.html);
  const nodes = root.querySelectorAll('[data-ws-stepper] [data-ws-flow="loop"] li');
  assert.equal(nodes.length, 3);
  assert.equal(root.querySelectorAll("[data-ws-stepper] [data-ws-step]").length, nodes.length);
  assert.equal(root.querySelector("[data-econ-result]").attrs.class, "ws-enter");
});

/* ---------- act 06: DOM wiring against a minimal fake DOM ---------- */

const VOID_TAGS = new Set(["input", "br", "img", "hr", "meta", "link", "col", "wbr", "source"]);
const TOKEN_RE = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g;
const ATTR_RE = /([^\s=>/]+)(?:="([^"]*)")?/g;
const PART_RE = /^([a-z][\w-]*)?((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/;

class FakeElement {
  constructor(tag, attrs, parent) {
    this.tagName = tag;
    this.attrs = attrs;
    this.parent = parent;
    this.children = [];
    this.listeners = {};
    this.textContent = "";
    this.innerHTML = "";
    this.hidden = "hidden" in attrs;
    this.value = attrs.value;
    this.dataset = {};
    for (const [name, value] of Object.entries(attrs)) {
      if (name.startsWith("data-")) this.dataset[name.slice(5).replace(/-([a-z])/g, (m, c) => c.toUpperCase())] = value;
    }
    const props = {};
    this.style = { props, setProperty(name, value) { props[name] = value; } };
  }
  setAttribute(name, value) { this.attrs[name] = value; }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  dispatch(type) { (this.listeners[type] || []).forEach((fn) => fn({ type, target: this })); }
  descendants() { return this.children.flatMap((c) => [c].concat(c.descendants())); }
  matchesPart(part) {
    const m = PART_RE.exec(part);
    if (m[1] && m[1] !== this.tagName) return false;
    const classes = (this.attrs.class || "").split(/\s+/);
    if (m[2] && !m[2].slice(1).split(".").every((c) => classes.includes(c))) return false;
    return [...m[3].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, name, value]) =>
      name in this.attrs && (value === undefined || this.attrs[name] === value));
  }
  matches(parts) {
    if (!this.matchesPart(parts[parts.length - 1])) return false;
    let rest = parts.slice(0, -1);
    for (let p = this.parent; p && rest.length; p = p.parent) {
      if (p.matchesPart(rest[rest.length - 1])) rest = rest.slice(0, -1);
    }
    return rest.length === 0;
  }
  querySelectorAll(selector) {
    const parts = selector.trim().split(/\s+/);
    return this.descendants().filter((el) => el.matches(parts));
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function parseAttrs(text) {
  const attrs = {};
  for (const [, name, value] of text.matchAll(ATTR_RE)) attrs[name] = value === undefined ? "" : value;
  return attrs;
}

function closeElement(el) {
  if (el.tagName !== SELECT_TAG) return;
  const first = el.children.find((c) => c.tagName === "option");
  if (first) el.value = first.attrs.value !== undefined ? first.attrs.value : first.textContent;
}

/* Returns the element that is current after closing `tag` (unmatched closing tags are ignored). */
function closeTag(cur, root, tag) {
  let el = cur;
  while (el !== root && el.tagName !== tag) el = el.parent;
  if (el === root) return cur;
  closeElement(el);
  return el.parent;
}

function openTag(cur, tag, attrs, selfClose) {
  const el = new FakeElement(tag, parseAttrs(attrs), cur);
  cur.children.push(el);
  return VOID_TAGS.has(tag) || selfClose ? cur : el;
}

function parseHtml(html) {
  const root = new FakeElement("#root", {}, null);
  let cur = root;
  for (const [, close, open, attrs, selfClose, text] of html.matchAll(TOKEN_RE)) {
    if (close) cur = closeTag(cur, root, close.toLowerCase());
    else if (open) cur = openTag(cur, open.toLowerCase(), attrs, selfClose);
    else if (text) cur.textContent += text;
  }
  return root;
}

function mountAct(ws) {
  const root = parseHtml(actDef.html);
  actDef.init(root, ws);
  return root;
}

test("the fake DOM parses the act markup", () => {
  const root = parseHtml(actDef.html);
  assert.equal(root.querySelectorAll("[data-ws-beat]").length, 10);
  assert.equal(root.querySelector('[data-econ="aModel"]').value, OPUS);
  const options = root.querySelectorAll('[data-econ="aModel"] option');
  assert.deepEqual(options.map((o) => [o.attrs.value, o.textContent]), [OPUS, SONNET, FABLE].map((f) => [f, econ.MODELS[f].name]));
  assert.equal(root.querySelector('[data-econ-f="work_kind"]').value, "explore");
  assert.equal(root.querySelectorAll(".ws-bar .f i").length, 2);
  assert.equal(root.querySelector(".no-such-class"), null);
});

test("the calculator renders the defaults and reacts to its controls", () => {
  const root = mountAct({ select: engineSelect });
  const calc = root.querySelector("[data-econ-calc]");
  const verdict = calc.querySelector("[data-econ-verdict]");
  assert.equal(verdict.textContent, econ.compare(DEFAULTS).verdict);
  assert.equal(calc.querySelector('[data-econ-out="hit"]').textContent, "90");
  const bars = calc.querySelectorAll(".ws-bar");
  assert.equal(bars[0].querySelector(".n").textContent, "$23.76");
  assert.equal(bars[0].querySelector(".f i").style.props["--p"], "1.000");
  assert.equal(bars[1].querySelector(".f i").style.props["--p"], (8.3352 / 23.76).toFixed(3));

  const model = calc.querySelector('[data-econ="aModel"]');
  model.value = SONNET;
  model.dispatch(INPUT);
  assert.equal(verdict.textContent, econ.compare(Object.assign({}, DEFAULTS, { aModel: SONNET })).verdict);

  const calls = calc.querySelector('[data-econ="aCalls"]');
  calls.value = "10";
  calls.dispatch(INPUT);
  assert.match(verdict.textContent, /^A is/);
  assert.equal(calc.querySelector('[data-econ-out="aCalls"]').textContent, "10");
});

const CUSTOM_PROMPT = "Custom descriptor: predict, then reveal.";
const REVEAL_LABEL = "Reveal selector result";
const CHANGE = "change";

function explorer(ws) {
  const box = mountAct(ws).querySelector("[data-econ-explorer]");
  const toggle = box.querySelector("[data-econ-reveal]");
  return {
    prompt: box.querySelector("[data-econ-prompt]"),
    out: box.querySelector("[data-econ-result]"),
    toggle,
    field: (name) => box.querySelector(`[data-econ-f="${name}"]`),
    click: () => toggle.dispatch(CLICK),
    preset: (i) => box.querySelector(`[data-econ-p="${i}"]`).dispatch(CLICK),
    change(name, value) {
      const select = box.querySelector(`[data-econ-f="${name}"]`);
      select.value = value;
      select.dispatch(CHANGE);
    }
  };
}

function assertToggle(ui, open) {
  assert.equal(ui.out.hidden, !open);
  assert.equal(ui.toggle.textContent, open ? "Hide" : REVEAL_LABEL);
  assert.equal(ui.toggle.attrs["aria-expanded"], String(open));
}

test("before the first reveal the explorer asks for a prediction", () => {
  const ui = explorer({ select: engineSelect });
  assert.ok(ui.prompt.innerHTML.includes(econ.PRESETS[0][2]));
  assertToggle(ui, false);

  ui.preset(3);
  assert.ok(ui.prompt.innerHTML.includes(econ.PRESETS[3][2]));
  assert.equal(ui.field("risk_critical").value, "crypto");
  assertToggle(ui, false);

  ui.change("work_kind", "plan");
  assert.equal(ui.prompt.innerHTML, CUSTOM_PROMPT);
  assert.equal(ui.out.innerHTML, "");
  assertToggle(ui, false);
});

test("an open result follows presets and fields with no second click", () => {
  const ui = explorer({ select: engineSelect });
  ui.click();
  assertToggle(ui, true);
  assert.match(ui.out.innerHTML, /profile <b>P0<\/b> → <span class="ws-fam ws-fam-haiku"><code>Claude Haiku 5\.5<\/code><\/span> \/ low/);

  ui.preset(3);
  assertToggle(ui, true);
  assert.ok(ui.prompt.innerHTML.includes(econ.PRESETS[3][2]));
  assert.match(ui.out.innerHTML, /Review-loop coordinator <span class="ws-fam ws-fam-sonnet"><code>Claude Sonnet 5\.5<\/code><\/span> \/ medium/);

  ui.preset(2);
  ui.change("attempt", "3");
  assertToggle(ui, true);
  assert.equal(ui.prompt.innerHTML, "");
  assert.match(ui.out.innerHTML, /a person decides/);

  ui.change("work_kind", "plan");
  assert.match(ui.out.textContent, /^Rejected as invalid input: \$\.writes_code/);
});

test("Hide closes the explorer and later changes stay hidden", () => {
  const ui = explorer({ select: engineSelect });
  ui.click();
  ui.change("attempt", "1");
  ui.click();
  assertToggle(ui, false);
  assert.equal(ui.prompt.innerHTML, CUSTOM_PROMPT);

  const last = ui.out.innerHTML;
  ui.change("attempt", "3");
  assertToggle(ui, false);
  assert.equal(ui.out.innerHTML, last);

  ui.click();
  assert.match(ui.out.innerHTML, /a person decides/);
});

test("the explorer reports a missing selector", () => {
  const ui = explorer(undefined);
  ui.click();
  assert.match(ui.out.textContent, /Selector not loaded/);
});

test("the explorer reserves the height of its prompts and longest results", () => {
  const root = mountAct({ select: engineSelect });
  const box = root.querySelector("[data-econ-explorer]");
  assert.equal(sizerResults(box).length, 3);
  econ.PRESETS.forEach((preset) => {
    assert.ok(actDef.html.includes(`<p aria-hidden="true"><b>Predict:</b> ${preset[2]}</p>`), preset[0]);
  });
  const bare = mountAct(undefined).querySelector("[data-econ-sizes]");
  assert.equal(bare.innerHTML, "");
});

const PART_KINDS = [["head", /^<p><b>Rule /], ["loop", /^<p>Review-loop coordinator /], ["review", /^<p>Requires an/],
  ["next", /^<p>Next on failure/], ["note", /^<p>No model is delegated/]];

/* The text length of each part of a described result, keyed by the part's kind. */
function partLengths(html) {
  return Object.fromEntries(html.match(/<p>.*?<\/p>/g).map((p) => {
    const found = PART_KINDS.find(([, re]) => re.test(p));
    return [found ? found[0] : "rationale", p.replace(/<[^>]+>/g, "").length];
  }));
}

function sizerResults(box) {
  return box.querySelector("[data-econ-sizes]").innerHTML.match(/<div>.*?<\/div>/g).map(partLengths);
}

const SHAPE = { review_loop: 1, refine_spec: 2, human: 2 };
const SAMPLES = 20000;

/* A repeatable pseudo-random index below `n`. */
function generator(seed) {
  let state = seed;
  return (n) => {
    state = (state * 48271) % 2147483647;
    return state % n;
  };
}

/* The option lists of the explorer's selects, as the act renders them. */
function explorerOptions(box) {
  return box.querySelectorAll("select").map((s) =>
    [s.dataset.econF, s.querySelectorAll("option").map((o) => o.textContent)]);
}

function sampleValues(options) {
  const next = generator(7);
  return Array.from({ length: SAMPLES }, () =>
    Object.fromEntries(options.map(([field, list]) => [field, list[next(list.length)]])));
}

/* The combinations V2 found growing the box, and every preset with every single field changed. */
function namedValues(options) {
  const crypto = Object.assign({}, econ.presetValues(3), { verifier: "failing_test_repro" });
  return [crypto].concat(econ.PRESETS.flatMap((preset, i) => options.flatMap(([field, list]) =>
    list.map((value) => Object.assign({}, econ.presetValues(i), { [field]: value })))));
}

function oversize(view, result, sizers) {
  if (view.text) return view.text.length > Math.max(...sizers.map((s) => s.rationale)) ? ["rejection"] : [];
  const sizer = sizers[SHAPE[result.pattern] || 0];
  return Object.entries(partLengths(view.html)).filter(([kind, length]) => !(length <= sizer[kind])).map(([kind]) => kind);
}

test("no combination prints a result part longer than the reserved one", () => {
  const box = mountAct({ select: engineSelect }).querySelector("[data-econ-explorer]");
  const sizers = sizerResults(box);
  const options = explorerOptions(box);
  assert.equal(options.length, 14);
  const seen = new Set();
  for (const values of namedValues(options).concat(sampleValues(options))) {
    const result = engineSelect(econ.descriptorFrom(values));
    const view = econ.resultView(result);
    seen.add(result.error ? "rejected" : result.pattern);
    assert.deepEqual(oversize(view, result, sizers), [], JSON.stringify(values));
  }
  assert.deepEqual([...seen].sort(), ["decompose", "human", "refine_spec", "rejected", "review_loop", "single"]);
});

test("the hull cards stretch to one height", () => {
  assert.match(actDef.html, /\.econ-hulls\{[^}]*align-items:stretch/);
});

test("each hull card's ship sits at the top of its card", () => {
  assert.match(actDef.html, /\.econ-hull\{[^}]*justify-content:flex-start/);
  const cards = parseHtml(actDef.html).querySelectorAll("[data-econ-hull]");
  assert.equal(cards.length, 4);
  cards.forEach((card) => assert.equal(card.children[0].tagName, "svg"));
});

test("init tolerates a root without the calculator or explorer", () => {
  assert.doesNotThrow(() => actDef.init(parseHtml("<div></div>"), { select: engineSelect }));
});
