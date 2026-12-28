"use strict";
/* Jumps to a heading must clear the sticky header at its height at the time of the jump. The header fills up and
   rewraps before the ResizeObserver reports it, so the stub observer here never reports at all. */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { Document, Element, Target } = require("./helpers/fake-dom");

const ENGINE = path.join(__dirname, "..", "..", "docs", "static", "workshop", "assets", "workshop.js");
const HEADING_ID = "00-the-heading";
const HEADER_VAR = "--ws-hdr";
const EMPTY_HEADER = 64;
const FILLED_HEADER = 102;
const REWRAPPED_HEADER = 145;

const document = new Document(`<header class="ws-top"><div id="ws-tracks"></div></header>
<nav id="ws-rail"></nav><main><section class="ws-act" id="act-00" data-order="0"></section></main><aside id="ws-toc"></aside>`);
const windowTarget = new Target();
const header = document.querySelector(".ws-top");
header.offsetHeight = EMPTY_HEADER;

/* The header height the scroll margins saw at each jump. */
const jumps = [];
Element.prototype.scrollIntoView = function () { jumps.push(document.documentElement.styles[HEADER_VAR]); };

Object.entries({
  window: globalThis,
  document,
  location: { hash: "#" + HEADING_ID, href: "file:///workshop/index.html" },
  history: { state: null, replaceState() {} },
  localStorage: { getItem: () => null, setItem() {} },
  navigator: undefined,
  parent: globalThis,
  scrollY: 0,
  innerHeight: 800,
  CustomEvent: class { constructor(type, options) { Object.assign(this, { type }, options); } },
  ResizeObserver: class { observe() {} },
  IntersectionObserver: class { observe() {} },
  MutationObserver: class { observe() {} },
  addEventListener: (type, handler) => windowTarget.addEventListener(type, handler),
  getComputedStyle: () => ({ scrollMarginTop: "68px" }),
  matchMedia: () => ({ matches: false }),
  setTimeout: () => 0,
  clearTimeout: () => {},
  requestAnimationFrame: () => {}
}).forEach(([name, value]) => Object.defineProperty(globalThis, name, { configurable: true, writable: true, value }));

require(ENGINE);
globalThis.Workshop.registerAct({
  order: 0, track: "pilot", title: "Opening", html: `<h2>Opening</h2><h3 id="${HEADING_ID}">The heading</h3>`,
  init: () => { header.offsetHeight = FILLED_HEADER; }
});
document.fire("DOMContentLoaded");
const onLoad = jumps.slice();

test("opening the page at an anchor measures the header once it is filled", () => {
  assert.deepEqual(onLoad, [FILLED_HEADER + "px"]);
});

test("later jumps follow a header that has rewrapped", () => {
  const cases = [
    ["a section jump", () => globalThis.Workshop.jump(0)],
    ["a changed anchor", () => { globalThis.location.hash = "#act-00"; windowTarget.fire("hashchange"); }],
    ["a heading anchor", () => { globalThis.location.hash = "#" + HEADING_ID; windowTarget.fire("hashchange"); }]
  ];
  for (const [index, [name, jump]] of cases.entries()) {
    header.offsetHeight = REWRAPPED_HEADER + index;
    jumps.length = 0;
    jump();
    assert.deepEqual(jumps, [REWRAPPED_HEADER + index + "px"], name);
  }
});
