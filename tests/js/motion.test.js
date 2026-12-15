"use strict";
/* Motion layer (block U2): flow diagram, step following, the motion switch and the visibility pause.
   Loads assets/motion.js against the fake DOM in helpers/fake-dom.js. */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { Document } = require("./helpers/fake-dom");

const MOTION = path.join(__dirname, "..", "..", "docs", "static", "workshop", "assets", "motion.js");
const STORE = "agentic-workshop:motion";
const MOTION_ATTR = "data-ws-motion";
const HIDDEN_ATTR = "data-ws-hidden";
const KEYDOWN = "keydown";
const STEP = "ws:step";
const ON = "on";
const LABEL = "#ws-motion-state";

const PAGE = `
<span id="ws-motion-state"></span>
<ol data-ws-flow id="plain"><li><b>Plan</b> it</li><li>Build<ol><li>nested</li></ol></li><li>Review</li></ol>
<ol data-ws-flow="loop" id="loop"><li>Perceive</li><li>Act</li><li>Verify</li></ol>
<ol data-ws-flow id="empty"></ol>
<div data-ws-stepper id="stepper">
  <ol data-ws-flow="loop" id="stepped"><li>One</li><li>Two</li></ol>
  <div data-ws-step class="on" id="s1">1</div><div data-ws-step id="s2">2</div>
</div>`;

/* Loads a fresh copy of the script against its own page and browser globals. */
function mount(options) {
  const opts = Object.assign({ store: {}, reduced: false, observer: true, readyState: "loading", page: PAGE }, options);
  const document = new Document(opts.page);
  document.readyState = opts.readyState;
  const observed = [];
  const timers = [];
  const windowHandlers = {};
  const window = {
    document,
    matchMedia: () => ({ matches: opts.reduced }),
    setTimeout: (fn) => timers.push(fn),
    addEventListener: (type, fn) => { windowHandlers[type] = fn; },
    localStorage: {
      getItem: (key) => (key in opts.store ? opts.store[key] : null),
      setItem: (key, value) => { opts.store[key] = value; }
    }
  };
  if (opts.observer) {
    window.ResizeObserver = class {
      constructor(fn) { this.fn = fn; }
      observe(target) { observed.push({ target, fire: this.fn }); }
    };
  }
  globalThis.window = window;
  delete require.cache[require.resolve(MOTION)];
  require(MOTION);
  return { window, document, observed, timers, windowHandlers, store: opts.store, api: window.WorkshopMotion };
}

function started(options) {
  const page = mount(options);
  page.document.fire("DOMContentLoaded");
  return page;
}

const byId = (page, id) => page.document.getElementById(id);
const items = (list) => list.childNodes.filter((n) => n.tagName === "LI" && n.classList.contains("ws-flow-node"));
const litNodes = (list) => items(list).map((i) => i.classList.contains(ON));
const flowing = (list) => list.querySelectorAll(".ws-flow-line").map((l) => l.classList.contains(ON));
const press = (page, key, extra) => page.document.fire(KEYDOWN, Object.assign({ key, target: page.document.body }, extra));
const motionAttr = (page) => page.document.documentElement.getAttribute(MOTION_ATTR);
const rect = (left, top, width, height) => () => ({ left, top, width, height });

test("flowState lights one node and the connector into it", () => {
  const { api } = mount();
  const cases = [
    { name: "outside a stepper", args: [3, false, null], nodes: [false, false, false], links: [false, true, true] },
    { name: "loop outside a stepper", args: [3, true, null], nodes: [false, false, false], links: [true, true, true] },
    { name: "first step, no loop", args: [3, false, 0], nodes: [true, false, false], links: [false, false, false] },
    { name: "first step of a loop lights the return", args: [3, true, 0], nodes: [true, false, false], links: [true, false, false] },
    { name: "later step", args: [3, false, 2], nodes: [false, false, true], links: [false, false, true] }
  ];
  for (const c of cases) assert.deepEqual(api.flowState(...c.args), { nodes: c.nodes, links: c.links }, c.name);
});

test("returnPath runs under the chain and up the gutter into the first node", () => {
  const { api } = mount();
  const path = api.returnPath(100, { left: 20, top: 10, width: 60, height: 40 }, { left: 200, top: 10, width: 80, height: 40 });
  assert.equal(path.line, "M240 50V92H8V30H15");
  assert.equal(path.head, "M15 25L20 30L15 35Z");
});

test("previousHeight swaps the incoming step's height for the outgoing one's", () => {
  assert.equal(mount().api.previousHeight(300, 100, 60), 260);
});

test("a flow becomes nodes joined by arrowed connectors, keeping its text", () => {
  const page = started();
  const list = byId(page, "plain");
  assert.equal(list.getAttribute("role"), "list");
  assert.equal(items(list).length, 3);
  assert.equal(items(list)[0].querySelector(".ws-flow-box").textContent, "Plan it");
  assert.equal(list.querySelectorAll(".ws-flow-link").length, 2);
  assert.equal(list.querySelectorAll(".ws-flow-head").length, 2);
  assert.equal(list.querySelector(".ws-flow-link").getAttribute("aria-hidden"), "true");
  assert.deepEqual(flowing(list), [true, true]);
  assert.deepEqual(litNodes(list), [false, false, false]);
  assert.equal(list.querySelector(".ws-flow-return"), null);
});

test("an empty flow is left alone", () => {
  assert.equal(byId(started(), "empty").getAttribute("role"), null);
});

test("a loop gets a labelled return connector that is drawn when it has a size", () => {
  const page = started();
  const list = byId(page, "loop");
  const back = list.querySelector(".ws-flow-return");
  assert.equal(back.getAttribute("aria-hidden"), "true");
  assert.match(list.getAttribute("aria-label"), /^Loop/);
  const line = back.querySelector(".ws-flow-line");
  const watcher = page.observed.find((o) => o.target === list);

  list.getBoundingClientRect = rect(0, 0, 0, 0);
  watcher.fire();
  assert.equal(line.getAttribute("d"), null);

  const boxes = list.querySelectorAll(".ws-flow-box");
  list.getBoundingClientRect = rect(10, 20, 300, 100);
  boxes[0].getBoundingClientRect = rect(30, 30, 60, 40);
  boxes[2].getBoundingClientRect = rect(210, 30, 80, 40);
  watcher.fire();
  assert.equal(line.getAttribute("d"), "M240 50V92H8V30H15");
  assert.ok(back.querySelector(".ws-flow-head").getAttribute("d"));
});

test("without ResizeObserver the return connector redraws on window resize", () => {
  const page = started({ observer: false });
  assert.equal(typeof page.windowHandlers.resize, "function");
  page.windowHandlers.resize();
});

test("a flow in a stepper follows ws:step", () => {
  const page = started();
  const list = byId(page, "stepped");
  const stepper = byId(page, "stepper");
  assert.deepEqual(litNodes(list), [true, false]);
  assert.deepEqual(flowing(list), [false, true], "link into node 1 is idle, the return is lit");

  page.document.fire(STEP, { target: stepper, detail: { index: 1 } });
  assert.deepEqual(litNodes(list), [false, true]);
  assert.deepEqual(flowing(list), [true, false]);
  assert.deepEqual(litNodes(byId(page, "plain")), [false, false, false], "other diagrams are untouched");
});

/* Gives the stepper and its two steps sizes, marks s1 as leaving and s2 as current, and records animations. */
function stepping(page, heights) {
  const stepper = byId(page, "stepper");
  const [leaving, incoming] = [byId(page, "s1"), byId(page, "s2")];
  leaving.className = "ws-leaving";
  incoming.className = ON;
  Object.assign(stepper, { offsetHeight: heights.stepper });
  Object.assign(incoming, { offsetHeight: heights.incoming, offsetTop: 40, offsetLeft: 12, offsetWidth: 500 });
  leaving.offsetHeight = heights.leaving;
  const animations = [];
  stepper.animate = (frames, options) => animations.push({ frames, options });
  page.document.fire(STEP, { target: stepper, detail: { index: 1 } });
  return { stepper, animations };
}

test("a step overlays the outgoing one and animates the stepper's height", () => {
  const { stepper, animations } = stepping(started(), { stepper: 300, incoming: 100, leaving: 60 });
  assert.deepEqual(stepper.styles, { "--ws-step-top": "40px", "--ws-step-left": "12px", "--ws-step-width": "500px" });
  assert.deepEqual(animations[0].frames, [{ height: "260px" }, { height: "300px" }]);
  assert.ok(animations[0].options.duration >= 150 && animations[0].options.duration <= 300);
});

test("no height animation when the steps match, motion is off or nothing is leaving", () => {
  assert.equal(stepping(started(), { stepper: 300, incoming: 80, leaving: 80 }).animations.length, 0);
  assert.equal(stepping(started({ reduced: true }), { stepper: 300, incoming: 100, leaving: 60 }).animations.length, 0);
  const page = started();
  const stepper = byId(page, "stepper");
  stepper.animate = () => assert.fail("nothing is leaving");
  page.document.fire(STEP, { target: stepper, detail: { index: 0 } });
});

test("M toggles motion and remembers it", () => {
  const page = started();
  const label = page.document.querySelector(LABEL);
  assert.equal(label.textContent, "(on)");
  assert.equal(press(page, "m").defaultPrevented, true);
  assert.equal(motionAttr(page), "off");
  assert.equal(label.textContent, "(off)");
  assert.equal(page.api.enabled(), false);
  assert.equal(page.store[STORE], '"off"');
  press(page, "M");
  assert.equal(motionAttr(page), null);
  assert.equal(page.store[STORE], '"on"');
  assert.equal(page.api.enabled(), true);
});

test("M is ignored while typing, with a modifier, when already handled, and other keys pass", () => {
  const page = started();
  const input = page.document.createElement("input");
  const editable = page.document.createElement("div");
  editable.isContentEditable = true;
  const cases = [
    ["input", { target: input }], ["editable", { target: editable }], ["ctrl", { ctrlKey: true }],
    ["meta", { metaKey: true }], ["alt", { altKey: true }], ["handled", { defaultPrevented: true }]
  ];
  for (const [name, extra] of cases) {
    press(page, "m", extra);
    assert.equal(motionAttr(page), null, name);
  }
  press(page, "k");
  assert.equal(motionAttr(page), null);
  press(page, "m", { target: null });
  assert.equal(motionAttr(page), "off");
});

test("the stored choice and the system setting both turn motion off", () => {
  const stored = started({ store: { [STORE]: '"off"' } });
  assert.equal(motionAttr(stored), "off");
  const reduced = started({ reduced: true });
  assert.equal(reduced.api.enabled(), false);
  assert.equal(reduced.document.querySelector(LABEL).textContent, "(off)");
  assert.equal(motionAttr(started({ store: { [STORE]: "not json" } })), null);
});

test("an unavailable store and a missing footer label are tolerated", () => {
  const page = mount({ page: "" });
  page.window.localStorage = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
  page.document.fire("DOMContentLoaded");
  press(page, "m");
  assert.equal(motionAttr(page), "off");
});

test("repeating motion is marked paused while the tab is hidden", () => {
  const page = started();
  const root = page.document.documentElement;
  page.document.hidden = true;
  page.document.fire("visibilitychange");
  assert.equal(root.hasAttribute(HIDDEN_ATTR), true);
  page.document.hidden = false;
  page.document.fire("visibilitychange");
  assert.equal(root.hasAttribute(HIDDEN_ATTR), false);
});

test("a page that has already loaded starts on the next tick", () => {
  const page = mount({ readyState: "complete" });
  assert.equal(page.timers.length, 1);
  page.timers[0]();
  assert.equal(byId(page, "plain").getAttribute("role"), "list");
});
