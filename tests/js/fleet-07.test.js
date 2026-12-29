"use strict";
/* Act 07 (coordinated fleets) logic: the star map's stages, labels, layouts, arrowheads and motion (blocks B0, B3).
   Loads assets/star-map.js and the act file with a stub Workshop and drives its init against fake DOM elements. */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { loadAct } = require("./helpers/act-loader");
const { element, root, lit } = require("./helpers/fake-element");

const NODE = "data-f7-node";
const ROUTE = "data-f7-route";
const HEAD = "data-f7-head";
const END = "data-f7-end";
const FWD = "fwd";
const REV = "rev";
const STEP_EVENT = "ws:step";
const STAGE_COUNT = 9;
const LEAVING = "ws-leaving";
const SONNET_MEDIUM = "Sonnet / medium";
const LAYOUTS = ["wide", "tall"];
/* The beat's content box on a 390px phone, in CSS pixels. */
const PHONE_CONTENT_WIDTH = 335;
const LABEL_SIZE = 14;
const SUB_SIZE = 12;
/* Average glyph width as a share of the font size, for the estimated text boxes. */
const GLYPH_WIDTH = 0.55;

/* The act reads window.WorkshopStarMap as it registers, so the star map loads first, as index.html has it. */
require(path.join(__dirname, "..", "..", "docs", "static", "workshop", "assets", "star-map.js"));
const fleets = loadAct("07-coordinated-fleets.js", "07");
const map = fleets.starMap;
const data = map.data;

function mountStarMap() {
  const parts = {};
  ["map", "captions", "live", "count", "prev", "next"].forEach((k) => { parts["[data-f7-" + k + "]"] = element(); });
  const nodes = data.nodes.map((n) => element({ [NODE]: n.id }));
  const routes = data.routes.map((r) => element({ [ROUTE]: map.routeKey(r) }));
  const heads = data.routes.flatMap((r) => ["end", "start"].map((end) => element({ [HEAD]: map.routeKey(r), [END]: end })));
  const captions = data.stages.map(() => element());
  const lists = { "[data-f7-stage]": captions, ["[" + NODE + "]"]: nodes, ["[" + ROUTE + "]"]: routes, ["[" + HEAD + "]"]: heads };
  const events = [];
  const box = element();
  box.querySelector = (s) => parts[s];
  box.querySelectorAll = (s) => lists[s];
  box.dispatchEvent = (e) => { events.push(e); return true; };
  fleets.init(root("[data-f7-starmap]", box));
  const has = (els, cls) => els.filter((el) => el.classes.has(cls));
  const snapshot = () => ({
    count: parts["[data-f7-count]"].textContent,
    caption: parts["[data-f7-live]"].textContent,
    shown: captions.flatMap((el, i) => (el.classes.has("on") ? [i] : [])),
    nodes: lit(nodes, NODE),
    routes: lit(routes, ROUTE),
    reversed: has(routes, "ws-flow-rev").map((el) => el.getAttribute(ROUTE)).sort(),
    heads: has(heads, "on").map((el) => el.getAttribute(HEAD) + ":" + el.getAttribute(END)).sort(),
    hidden: has(heads, "f7-hidden").length
  });
  const leaving = () => captions.flatMap((el, i) => (el.classes.has(LEAVING) ? [i] : []));
  return { parts, box, events, captions, leaving, snapshot, press: (k, times) => { for (let i = 0; i < times; i++) { parts["[data-f7-" + k + "]"].click(); } } };
}

/* The bounding box of every arrowhead polygon in a rendered layout. */
function headBoxes(svg) {
  const polys = svg.matchAll(/<polygon class="f7-head" data-f7-head="([^"]+)" data-f7-end="([a-z]+)" points="([^"]+)">/g);
  return Array.from(polys, ([, key, end, points]) => {
    const pts = points.split(" ").map((p) => p.split(",").map(Number));
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return { text: key + ":" + end, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  });
}

/* Each <svg> of the rendered map with its layout name and viewBox size. */
function layoutsOf(html) {
  const found = html.matchAll(/<svg class="f7-map f7-([a-z]+)" viewBox="0 0 (\d+) (\d+)".*?<\/svg>/g);
  return Array.from(found, (m) => ({ svg: m[0], name: m[1], width: Number(m[2]), height: Number(m[3]) }));
}

function textBox(x, baseline, size, text) {
  const half = (text.length * size * GLYPH_WIDTH) / 2;
  return { text, left: x - half, right: x + half, top: baseline - size, bottom: baseline };
}

/* The estimated box of every star's label and sub-label. */
function textBoxes(svg) {
  const stars = svg.matchAll(/translate\((\d+) (\d+)\)"><circle r="9"><\/circle><text y="(-?\d+)">([^<]*)<\/text><text class="f7-sub[^"]*" y="(\d+)">([^<]*)<\/text>/g);
  return Array.from(stars).flatMap(([, x, y, labelY, label, subY, sub]) => [
    textBox(Number(x), Number(y) + Number(labelY), LABEL_SIZE, label),
    textBox(Number(x), Number(y) + Number(subY), SUB_SIZE, sub)
  ]);
}

function hit(a, b) { return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }

function overlaps(boxes) {
  return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => hit(a, b)).map((b) => a.text + " / " + b.text));
}

test("star map node labels name the playbook roles and their models", () => {
  const stars = Object.fromEntries(data.nodes.map((n) => [n.id, n]));
  const cases = [
    ["plan", "Planning session", "Opus / medium"],
    ["coord", "Coordinator", SONNET_MEDIUM],
    ["w1", "block-worker A", "block T1 · worktree"],
    ["w2", "block-worker B", "block T2 · worktree"],
    ["rev", "Reviewer", "Opus / high"]
  ];
  cases.forEach(([id, label, sub]) => {
    assert.equal(stars[id].label, label, id);
    assert.equal(stars[id].sub, sub, id);
  });
  assert.ok(!data.nodes.some((n) => /planner/i.test(n.label)), "no Planner star");
});

test("the route runs from you to the planning session, then the plan to the coordinator", () => {
  assert.deepEqual(data.stages[0].routes, ["user-plan"]);
  assert.ok(data.stages[1].routes.includes("plan-coord"));
});

test("star map stages only reference known stars, and every route they light has a direction", () => {
  const ids = new Set(data.nodes.map((n) => n.id));
  assert.equal(data.stages.length, STAGE_COUNT);
  data.routes.forEach((r) => { assert.ok(ids.has(r[0]) && ids.has(r[1]), map.routeKey(r)); });
  data.stages.forEach((stage, i) => {
    assert.ok(stage.text.length > 0, "stage " + i);
    stage.nodes.forEach((id) => assert.ok(ids.has(id), id));
    stage.routes.forEach((entry) => {
      const found = map.routeDirection(data, entry);
      assert.ok(found, "stage " + i + " " + entry);
      assert.ok([FWD, REV].includes(found.dir), entry);
    });
  });
});

test("stage texts name the playbook tools at launch, gating and close-out", () => {
  const cases = [[3, "dispatch-block"], [3, "Block <id>"], [5, "fleet-checks"], [8, "rung audit"]];
  cases.forEach(([i, needle]) => assert.ok(data.stages[i].text.includes(needle), i + " " + needle));
});

test("routeDirection reads a stage entry forwards, reversed, or not at all", () => {
  const cases = [
    ["coord-int", { key: "coord-int", dir: FWD }],
    ["int-coord", { key: "coord-int", dir: REV }],
    ["q-coord", { key: "coord-q", dir: REV }],
    ["user-main", null]
  ];
  cases.forEach(([entry, expected]) => assert.deepEqual(map.routeDirection(data, entry), expected, entry));
});

test("headShown shows the end head of an unlit route and the head a lit route travels towards", () => {
  const cases = [
    [undefined, "end", true], [undefined, "start", false],
    [FWD, "end", true], [FWD, "start", false],
    [REV, "end", false], [REV, "start", true]
  ];
  cases.forEach(([dir, end, expected]) => assert.equal(map.headShown(dir, end), expected, dir + " " + end));
});

test("routeGeometry stops a route short of both stars and points each head at its star", () => {
  const g = map.routeGeometry({ a: [0, 0], b: [100, 0] }, ["a", "b"]);
  assert.deepEqual(g.from, [20, 0]);
  assert.deepEqual(g.to, [80, 0]);
  assert.equal(g.end, "88,0 80,4.5 80,-4.5");
  assert.equal(g.start, "12,0 20,-4.5 20,4.5");
});

test("clampStage keeps an index in range", () => {
  const cases = [[-1, STAGE_COUNT, 0], [STAGE_COUNT + 5, STAGE_COUNT, STAGE_COUNT - 1], [3, STAGE_COUNT, 3], [2, 0, 0]];
  cases.forEach(([index, count, expected]) => { assert.equal(map.clampStage(index, count), expected); });
});

test("stageState lights exactly the stage's stars and routes", () => {
  data.stages.forEach((stage, i) => {
    const state = map.stageState(data, i);
    assert.equal(state.index, i);
    assert.deepEqual(Object.keys(state.nodes).sort(), stage.nodes.slice().sort());
    const expected = Object.fromEntries(stage.routes.map((e) => { const f = map.routeDirection(data, e); return [f.key, f.dir]; }));
    assert.deepEqual(state.routes, expected);
    assert.equal(state.caption, stage.text);
    assert.equal(state.counter, "Stage " + (i + 1) + " / " + STAGE_COUNT);
  });
  assert.equal(map.stageState(data, -4).index, 0);
  assert.equal(map.stageState(data, 99).index, STAGE_COUNT - 1);
});

test("render draws every star and route in both layouts and escapes text", () => {
  const layouts = layoutsOf(map.render(data));
  assert.deepEqual(layouts.map((l) => l.name), LAYOUTS);
  for (const layout of layouts) {
    data.nodes.forEach((n) => assert.ok(layout.svg.includes(NODE + '="' + n.id + '"'), layout.name + " " + n.id));
    data.routes.forEach((r) => assert.ok(layout.svg.includes(ROUTE + '="' + map.routeKey(r) + '"'), layout.name + " " + map.routeKey(r)));
    assert.equal((layout.svg.match(/class="f7-route ws-flow"/g) || []).length, data.routes.length, layout.name);
    assert.equal(headBoxes(layout.svg).length, data.routes.length * 2, layout.name);
    assert.equal((layout.svg.match(/class="f7-star ws-pulse"/g) || []).length, data.nodes.length, layout.name);
    assert.ok(layout.svg.includes(SONNET_MEDIUM), layout.name);
  }
  assert.equal(map.escapeText("<a & b>"), "&lt;a &amp; b&gt;");
});

test("the portrait layout is narrow enough to keep its text size on a 390px phone", () => {
  const [wide, tall] = layoutsOf(map.render(data));
  assert.ok(tall.width <= PHONE_CONTENT_WIDTH, "portrait width " + tall.width);
  assert.ok(tall.height > tall.width, "portrait is taller than wide");
  assert.ok(wide.width > wide.height, "landscape is wider than tall");
});

test("labels stay inside each layout and never overlap one another", () => {
  for (const layout of layoutsOf(map.render(data))) {
    const boxes = textBoxes(layout.svg);
    assert.equal(boxes.length, data.nodes.length * 2, layout.name);
    for (const box of boxes) {
      assert.ok(box.left >= 0 && box.right <= layout.width && box.top >= 0 && box.bottom <= layout.height,
        layout.name + " clips " + box.text);
    }
    assert.deepEqual(overlaps(boxes), [], layout.name);
  }
});

test("arrowheads stay inside each layout and never collide with a star label", () => {
  for (const layout of layoutsOf(map.render(data))) {
    const labels = textBoxes(layout.svg);
    for (const head of headBoxes(layout.svg)) {
      assert.ok(head.left >= 0 && head.right <= layout.width && head.top >= 0 && head.bottom <= layout.height,
        layout.name + " clips " + head.text);
      const hits = labels.filter((label) => hit(head, label)).map((label) => label.text);
      assert.deepEqual(hits, [], layout.name + " " + head.text);
    }
  }
});

test("the map's lit colours and opacity use their own durations and the caption fades through", () => {
  const colour = "var(--ws-colour) var(--ws-ease)";
  assert.ok(fleets.html.includes(".f7-route{stroke:var(--line);stroke-width:2;stroke-dasharray:4 6;transition:stroke " + colour + "}"));
  assert.ok(fleets.html.includes(".f7-head{fill:var(--line);transition:fill " + colour + "}"));
  assert.ok(fleets.html.includes("transition:fill " + colour + ",stroke " + colour + ",opacity var(--ws-t) var(--ws-ease)}"));
  assert.doesNotMatch(fleets.html, /(transition|animation):[^;}]*\d*\.?\d+m?s\b/);
  assert.match(fleets.html, /class="ws-callout ws-kind-idea ws-track-fleet ws-enter" data-f7-caption/);
  assert.match(fleets.html, /\.f7-captions > div\.on\{animation:ws-slide-in var\(--ws-t\) var\(--ws-ease\) var\(--ws-leave\) backwards\}/);
  assert.match(fleets.html, /\.f7-captions > div\.ws-leaving\{visibility:visible;transition:opacity var\(--ws-leave\) var\(--ws-ease-leave\)\}/);
  assert.doesNotMatch(fleets.html, /\.f7-route\.on\{[^}]*stroke-dasharray/);
});

test("model labels carry their family's colour and mark, other labels neither", () => {
  const families = { plan: ["opus", "\u25C6"], coord: ["sonnet", "\u25A0"], rev: ["opus", "\u25C6"] };
  for (const layout of layoutsOf(map.render(data))) {
    for (const node of data.nodes) {
      const [family, mark] = families[node.id] || [];
      const classes = family ? "f7-sub f7-model ws-fam-" + family : "f7-sub";
      const line = '<text class="' + classes + '" y="33">' + (mark ? mark + " " : "") + map.escapeText(node.sub) + "</text>";
      assert.ok(layout.svg.includes(line), layout.name + " " + node.id);
    }
    assert.equal((layout.svg.match(/f7-model/g) || []).length, Object.keys(families).length, layout.name);
  }
  assert.match(fleets.html, /\.f7-star text\.f7-model\{fill:var\(--fam\);/);
});

test("labels are outlined in the background colour, over the routes", () => {
  assert.match(fleets.html, /\.f7-star text\{[^}]*paint-order:stroke;stroke:var\(--panel2\);stroke-width:6px;/);
  for (const layout of layoutsOf(map.render(data))) {
    assert.ok(layout.svg.lastIndexOf("<line") < layout.svg.indexOf("<text"), layout.name);
  }
});

test("print lists every stage's caption, numbered, under the map", () => {
  const print = fleets.html.split("\n").find((line) => line.trim().startsWith("@media print{"));
  assert.match(print, /\.f7-captions\{display:block;/);
  assert.match(print, /\.f7-captions > div\{display:list-item;list-style:decimal;visibility:visible;opacity:1\}/);
});

test("every stage's caption shares one cell, so the caption keeps the longest one's height", () => {
  const view = mountStarMap();
  const html = view.parts["[data-f7-captions]"].innerHTML;
  assert.equal((html.match(/<div data-f7-stage>/g) || []).length, STAGE_COUNT);
  data.stages.forEach((stage) => assert.ok(html.includes(map.escapeText(stage.text))));
  assert.match(fleets.html, /\.f7-captions\{display:grid;/);
  assert.match(fleets.html, /\.f7-captions > div\{grid-area:1\/1;[^}]*visibility:hidden;opacity:0\}/);
  assert.match(fleets.html, /data-f7-live aria-live="polite"/);
});

function withMotion(t, enabled) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.window.WorkshopMotion = { enabled: () => enabled };
  t.after(() => { delete globalThis.window.WorkshopMotion; });
}

test("the outgoing caption leaves until its transition ends or the fallback runs", (t) => {
  withMotion(t, true);
  const view = mountStarMap();
  assert.deepEqual(view.leaving(), [], "nothing leaves on the first paint");
  view.press("next", 1);
  assert.deepEqual(view.leaving(), [0]);
  const first = view.captions[0];
  first.handlers.transitionend({ target: {} });
  assert.deepEqual(view.leaving(), [0], "a child's transition does not end the leave");
  first.handlers.transitionend({ target: first });
  assert.deepEqual(view.leaving(), []);
  view.press("next", 1);
  t.mock.timers.tick(200);
  assert.deepEqual(view.leaving(), []);
});

test("fast clicks leave one caption shown and none stuck leaving", (t) => {
  withMotion(t, true);
  const view = mountStarMap();
  view.press("next", 5);
  assert.deepEqual(view.snapshot().shown, [5]);
  assert.deepEqual(view.leaving(), [4]);
  t.mock.timers.tick(200);
  assert.deepEqual(view.leaving(), []);
});

test("a click past the end does not restart the caption", (t) => {
  withMotion(t, true);
  const view = mountStarMap();
  view.press("prev", 1);
  assert.deepEqual(view.leaving(), []);
  assert.deepEqual(view.snapshot().shown, [0]);
});

test("with motion off no caption is marked as leaving", (t) => {
  withMotion(t, false);
  const view = mountStarMap();
  view.press("next", 1);
  assert.deepEqual(view.leaving(), []);
  assert.deepEqual(view.snapshot().shown, [1]);
});

test("the star map's controls sit above the map with a stepper's classes and order", () => {
  const controls = '<div class="ws-stepbar"><div class="ws-stepnav"><button type="button" data-f7-prev>← Back</button>' +
    '<span class="ws-steppos mono" data-f7-count></span><button type="button" data-f7-next>Next →</button></div></div>';
  const at = (needle) => fleets.html.indexOf(needle);
  assert.ok(at(controls) > 0);
  assert.ok(at(controls) < at("<div data-f7-map>"), "controls come first");
  assert.ok(at("<div data-f7-map>") < at("data-f7-caption>"), "the caption stays under the map");
  assert.match(fleets.html, /\[data-f7-starmap\] \.ws-stepnav\{display:flex;/);
});

test("lighting a route changes its colour only, never its width", () => {
  assert.match(fleets.html, /\.f7-route\{[^}]*stroke-width:2;/);
  assert.match(fleets.html, /\.f7-route\.on\{stroke:var\(--ws-track-fleet\)\}/);
});

test("a narrow beat swaps the landscape map for the portrait one", () => {
  assert.match(fleets.html, /\.f7-map\.f7-tall\{display:none\}/);
  assert.match(fleets.html, /@container \(max-width:34rem\)\{\.f7-map\.f7-wide\{display:none\}\.f7-map\.f7-tall\{display:block;/);
});

test("the beat keys move the star map a stage and take the key only while it can move", () => {
  const view = mountStarMap();
  const advance = (dir) => {
    let taken = false;
    view.box.handlers["ws:advance"]({ detail: { dir }, preventDefault: () => { taken = true; } });
    return [taken, view.snapshot().shown[0]];
  };
  assert.deepEqual(advance("back"), [false, 0], "first stage");
  assert.deepEqual(advance("forward"), [true, 1]);
  assert.deepEqual(advance("back"), [true, 0]);
  view.press("next", STAGE_COUNT - 2);
  assert.deepEqual(advance("forward"), [true, STAGE_COUNT - 1]);
  assert.deepEqual(advance("forward"), [false, STAGE_COUNT - 1], "last stage");
  assert.equal(view.events.at(-1).detail.dir, "forward", "each move is announced like a click");
});

test("act 07 init ignores a root without the star map", () => {
  assert.doesNotThrow(() => fleets.init({ querySelector: () => null }));
});

test("act 07 navigation starts at stage one and stays in range", () => {
  const view = mountStarMap();
  assert.equal(view.parts["[data-f7-map]"].innerHTML, map.render(data));
  const first = view.snapshot();
  assert.equal(first.count, "Stage 1 / " + STAGE_COUNT);
  assert.deepEqual(first.nodes, ["plan", "user"]);
  assert.deepEqual(first.routes, ["user-plan"]);
  assert.deepEqual(first.heads, ["user-plan:end"]);
  assert.equal(first.hidden, data.routes.length);
  assert.equal(view.events.length, 0, "the first paint announces nothing");
  view.press("next", STAGE_COUNT + 5);
  const last = view.snapshot();
  assert.equal(last.count, "Stage " + STAGE_COUNT + " / " + STAGE_COUNT);
  assert.deepEqual(last.routes, []);
  assert.equal(view.events.length, STAGE_COUNT - 1, "one event per move, none at the end");
  view.press("prev", STAGE_COUNT + 5);
  assert.deepEqual(view.snapshot(), first);
  assert.equal(view.events.length, 2 * (STAGE_COUNT - 1));
});

test("act 07 navigation lights a reversed route against its drawing", () => {
  const view = mountStarMap();
  view.press("next", 5);
  const gate = view.snapshot();
  assert.deepEqual(gate.routes, ["coord-int", "coord-q"]);
  assert.deepEqual(gate.reversed, ["coord-q"]);
  assert.deepEqual(gate.heads, ["coord-int:end", "coord-q:start"]);
});

test("act 07 navigation announces each move like a stepper", () => {
  const view = mountStarMap();
  view.press("next", 1);
  assert.equal(view.box.getAttribute("data-ws-dir"), "forward");
  const [moved] = view.events;
  assert.equal(moved.type, STEP_EVENT);
  assert.equal(moved.bubbles, true);
  assert.deepEqual(moved.detail, { index: 1, count: STAGE_COUNT, dir: "forward" });
  view.press("prev", 1);
  assert.equal(view.box.getAttribute("data-ws-dir"), "back");
  assert.deepEqual(view.events[1].detail, { index: 0, count: STAGE_COUNT, dir: "back" });
});
