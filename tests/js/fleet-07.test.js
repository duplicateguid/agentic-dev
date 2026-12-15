"use strict";
/* Act 07 (coordinated fleets) logic: the star map's stages, labels and layouts (block B0).
   Loads the act file with a stub Workshop and drives its init against fake DOM elements. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadAct } = require("./helpers/act-loader");
const { element, root, lit } = require("./helpers/fake-element");

const NODE = "data-f7-node";
const ROUTE = "data-f7-route";
const STAGE_COUNT = 9;
const SONNET_MEDIUM = "Sonnet / medium";
const LAYOUTS = ["wide", "tall"];
/* The beat's content box on a 390px phone, in CSS pixels. */
const PHONE_CONTENT_WIDTH = 335;
const LABEL_SIZE = 14;
const SUB_SIZE = 12;
/* Average glyph width as a share of the font size, for the estimated text boxes. */
const GLYPH_WIDTH = 0.55;

const fleets = loadAct("07-coordinated-fleets.js", "07");
const map = fleets.starMap;
const data = map.data;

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
