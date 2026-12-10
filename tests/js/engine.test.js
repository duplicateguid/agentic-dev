"use strict";
/* Rendered chrome (block B1): the Neocom-style rail items and the Overview panel. Runs the real
   start-up against a minimal fake DOM, so no npm dependency is needed. */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const ENGINE = path.join(__dirname, "..", "..", "docs", "static", "workshop", "assets", "workshop.js");
const PILOT = "pilot";
const FLEET = "fleet";
const SUB_SELECTOR = "h3, h4";
const SUB_ID = "00-a-sub-title";
const START_EVENT = "DOMContentLoaded";
const FIRST_ACT = "act-00";
const FLEET_ACT = "act-05";
const SECTION_SELECTOR = ".ws-act";
const SUB_TITLE = "A sub-title";

function fakeElement(overrides) {
  const attributes = {};
  return Object.assign({
    innerHTML: "",
    className: "",
    textContent: "",
    offsetParent: {},
    style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    getAttribute: (name) => (name in attributes ? attributes[name] : null),
    setAttribute(name, value) { attributes[name] = String(value); },
    removeAttribute(name) { delete attributes[name]; },
    hasAttribute: (name) => name in attributes,
    addEventListener() {},
    appendChild() {},
    closest: () => null,
    getBoundingClientRect: () => ({ top: 0 }),
    querySelector: () => null,
    querySelectorAll: () => []
  }, overrides);
}

/* Starts the engine over one section that has a title and one sub-title. */
function startEngine() {
  const heading = fakeElement({ textContent: "Opening <ship> & crew" });
  const sub = fakeElement({ id: SUB_ID, tagName: "H3", textContent: SUB_TITLE });
  const section = fakeElement({
    id: FIRST_ACT,
    querySelector: (selector) => (selector === "h2" ? heading : null),
    querySelectorAll: (selector) => (selector === SUB_SELECTOR ? [sub] : [])
  });
  const rail = fakeElement();
  const overview = fakeElement();
  const byId = { [FIRST_ACT]: section };
  const bySelector = { "#ws-rail": rail, "#ws-toc": overview, [SECTION_SELECTOR]: section };
  const handlers = {};

  globalThis.window = globalThis;
  globalThis.document = {
    readyState: "loading",
    addEventListener(type, handler) { handlers[type] = handler; },
    documentElement: fakeElement(),
    body: fakeElement(),
    getElementById: (id) => byId[id] || null,
    querySelector: (selector) => bySelector[selector] || null,
    querySelectorAll: (selector) => (selector === SECTION_SELECTOR ? [section] : [])
  };
  globalThis.location = { hash: "" };
  globalThis.addEventListener = () => {};
  globalThis.getComputedStyle = () => ({ scrollMarginTop: "68px" });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => null, setItem() {} }
  });

  require(ENGINE);
  const ws = globalThis.Workshop;
  ws.registerAct({ order: 0, track: PILOT, title: "Opening", minutes: 5 });
  ws.registerAct({ order: 5, track: FLEET });
  byId[FLEET_ACT] = fakeElement({ id: FLEET_ACT });
  handlers[START_EVENT]();
  return { rail, overview };
}

const dom = startEngine();

const railEntry = (order, id, number, title, minutes) =>
  `<li data-order="${order}"><a href="#${id}"><b>${number}</b> <span class="ws-rail-t">${title}</span> <em>${minutes}</em></a></li>`;

test("each rail entry has a number tile, a title box and its minutes", () => {
  const cases = [
    ["a titled, timed section", railEntry(0, FIRST_ACT, "00", "Opening", "5m")],
    ["a section with no title or minutes", railEntry(5, FLEET_ACT, "05", "", "")]
  ];
  for (const [name, markup] of cases) {
    assert.ok(dom.rail.innerHTML.includes(markup), `${name}: ${dom.rail.innerHTML}`);
  }
});

test("rail keeps one header and list per track, classed for the track colour", () => {
  const cases = [[PILOT, "Track I · Pilot"], [FLEET, "Track II · Fleet Commander"]];
  for (const [id, name] of cases) {
    assert.ok(dom.rail.innerHTML.includes(`<div class="ws-trk ws-track-${id}" data-track="${id}"><h4><span>${name}</span>`), id);
    assert.ok(dom.rail.innerHTML.includes(`<ul class="ws-track-${id}" data-track="${id}">`), id);
  }
});

test("the right-hand panel is headed Overview and lists the section's sub-titles", () => {
  const html = dom.overview.innerHTML;
  assert.ok(html.startsWith('<div class="ws-toc-k">Overview</div>'), html);
  assert.ok(!html.includes("On this page"));
  assert.ok(html.includes(`href="#${FIRST_ACT}" aria-current="location">00 · Opening &lt;ship&gt; &amp; crew</a>`), html);
  assert.ok(html.includes(`<li class="lv-h3"><a href="#${SUB_ID}">${SUB_TITLE}</a></li>`), html);
});
