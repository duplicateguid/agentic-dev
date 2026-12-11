"use strict";
/* Fleet Commander act logic (block B4): act 05's practice tabs and act 07's star map.
   Loads the act files with a stub Workshop and drives their init against fake DOM elements. */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const ACTS = path.join(__dirname, "..", "..", "docs", "static", "workshop", "acts");
const ON = "on";
const TAB = "data-a5-tab";
const CARD = "data-a5-card";
const NODE = "data-f7-node";
const ROUTE = "data-f7-route";
const CARD_COUNT = 7;
const STAGE_COUNT = 9;
const SONNET_MEDIUM = "Sonnet / medium";
const LAYOUTS = ["wide", "tall"];
/* The beat's content box on a 390px phone, in CSS pixels. */
const PHONE_CONTENT_WIDTH = 335;
const LABEL_SIZE = 14;
const SUB_SIZE = 12;
/* Average glyph width as a share of the font size, for the estimated text boxes. */
const GLYPH_WIDTH = 0.55;

const registered = {};
const windowHandlers = {};
globalThis.window = { addEventListener: (type, fn) => { windowHandlers[type] = fn; } };
globalThis.Workshop = { registerAct: (def) => { registered[def.id] = def; } };
require(path.join(ACTS, "05-shared-standards.js"));
require(path.join(ACTS, "07-coordinated-fleets.js"));

const standards = registered["act-05"];
const fleets = registered["act-07"];
const map = fleets.starMap;
const data = map.data;

/* A minimal element: attributes, a class set, click handlers, hidden, text and HTML. */
function element(attrs) {
  const el = { attrs: Object.assign({}, attrs), classes: new Set(), handlers: {}, hidden: false,
    textContent: "", innerHTML: "" };
  el.getAttribute = (name) => (name in el.attrs ? el.attrs[name] : null);
  el.setAttribute = (name, value) => { el.attrs[name] = String(value); };
  el.addEventListener = (type, fn) => { el.handlers[type] = fn; };
  el.click = () => el.handlers.click();
  el.classList = { toggle: (name, on) => { if (on) { el.classes.add(name); } else { el.classes.delete(name); } } };
  return el;
}

function root(selector, box) {
  return { querySelector: (s) => (s === selector ? box : null) };
}

function lit(elements, attr) {
  return elements.filter((el) => el.classes.has(ON)).map((el) => el.getAttribute(attr)).sort();
}

function indexes(count) {
  return Array.from({ length: count }, (_, i) => String(i));
}

function mountPillars() {
  const tabs = indexes(CARD_COUNT).map((i) => element({ [TAB]: i }));
  const cards = indexes(CARD_COUNT).map((i) => element({ [CARD]: i }));
  const box = { querySelectorAll: (s) => (s === "[" + TAB + "]" ? tabs : cards) };
  standards.init(root("[data-a5-pillars]", box));
  return { tabs, cards, visible: () => cards.filter((c) => !c.hidden).map((c) => c.getAttribute(CARD)) };
}

function mountStarMap() {
  const parts = {};
  ["map", "caption", "count", "prev", "next"].forEach((k) => { parts["[data-f7-" + k + "]"] = element(); });
  const nodes = data.nodes.map((n) => element({ [NODE]: n.id }));
  const routes = data.routes.map((r) => element({ [ROUTE]: map.routeKey(r) }));
  const box = {
    querySelector: (s) => parts[s],
    querySelectorAll: (s) => (s === "[" + NODE + "]" ? nodes : routes)
  };
  fleets.init(root("[data-f7-starmap]", box));
  const snapshot = () => ({
    count: parts["[data-f7-count]"].textContent,
    caption: parts["[data-f7-caption]"].textContent,
    nodes: lit(nodes, NODE),
    routes: lit(routes, ROUTE)
  });
  return { parts, snapshot, press: (k, times) => { for (let i = 0; i < times; i++) { parts["[data-f7-" + k + "]"].click(); } } };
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
  const stars = svg.matchAll(/translate\((\d+) (\d+)\)"><circle r="9"><\/circle><text y="(-?\d+)">([^<]*)<\/text><text class="f7-sub" y="(\d+)">([^<]*)<\/text>/g);
  return Array.from(stars).flatMap(([, x, y, labelY, label, subY, sub]) => [
    textBox(Number(x), Number(y) + Number(labelY), LABEL_SIZE, label),
    textBox(Number(x), Number(y) + Number(subY), SUB_SIZE, sub)
  ]);
}

function overlaps(boxes) {
  const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => hit(a, b)).map((b) => a.text + " / " + b.text));
}

test("act 05 init ignores a root without the practice tabs", () => {
  assert.doesNotThrow(() => standards.init({ querySelector: () => null }));
});

test("act 05 tabs show one card and mark one tab selected", () => {
  const view = mountPillars();
  view.tabs[3].click();
  assert.deepEqual(view.visible(), ["3"]);
  assert.deepEqual(lit(view.tabs, TAB), ["3"]);
  assert.deepEqual(view.tabs.map((t) => t.getAttribute("aria-selected")),
    indexes(CARD_COUNT).map((i) => String(i === "3")));
});

test("act 05 prints every card and restores the selection afterwards", () => {
  const view = mountPillars();
  view.tabs[5].click();
  windowHandlers.beforeprint();
  assert.equal(view.visible().length, CARD_COUNT);
  windowHandlers.afterprint();
  assert.deepEqual(view.visible(), ["5"]);
});

test("star map node labels name each role's model", () => {
  const subs = Object.fromEntries(data.nodes.map((n) => [n.id, n.sub]));
  assert.equal(subs.coord, SONNET_MEDIUM);
  assert.equal(subs.plan, "Opus / medium");
  assert.equal(subs.rev, "Opus / high");
});

test("star map stages only reference known stars and routes", () => {
  const ids = new Set(data.nodes.map((n) => n.id));
  const keys = new Set(data.routes.map(map.routeKey));
  assert.equal(data.stages.length, STAGE_COUNT);
  data.routes.forEach((r) => { assert.ok(ids.has(r[0]) && ids.has(r[1]), map.routeKey(r)); });
  data.stages.forEach((stage, i) => {
    assert.ok(stage.text.length > 0, "stage " + i);
    stage.nodes.forEach((id) => assert.ok(ids.has(id), id));
    stage.routes.forEach((key) => assert.ok(keys.has(key), key));
  });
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
    assert.deepEqual(Object.keys(state.routes).sort(), stage.routes.slice().sort());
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

test("a narrow beat swaps the landscape map for the portrait one", () => {
  assert.match(fleets.html, /\.f7-map\.f7-tall\{display:none\}/);
  assert.match(fleets.html, /@container \(max-width:34rem\)\{\.f7-map\.f7-wide\{display:none\}\.f7-map\.f7-tall\{display:block;/);
});

test("act 07 init ignores a root without the star map", () => {
  assert.doesNotThrow(() => fleets.init({ querySelector: () => null }));
});

test("act 07 navigation starts at stage one and stays in range", () => {
  const view = mountStarMap();
  assert.equal(view.parts["[data-f7-map]"].innerHTML, map.render(data));
  const first = view.snapshot();
  assert.equal(first.count, "Stage 1 / " + STAGE_COUNT);
  assert.deepEqual(first.nodes, ["coord", "user"]);
  assert.deepEqual(first.routes, ["user-coord"]);
  view.press("next", STAGE_COUNT + 5);
  const last = view.snapshot();
  assert.equal(last.count, "Stage " + STAGE_COUNT + " / " + STAGE_COUNT);
  assert.deepEqual(last.routes, []);
  view.press("prev", STAGE_COUNT + 5);
  assert.deepEqual(view.snapshot(), first);
});
