"use strict";
/* Act 05 (shared standards) logic: the practice tabs, the print handler (block B0) and the lifecycle flow (B2).
   Loads the act file with a stub Workshop and drives its init against fake DOM elements. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadAct, windowHandlers } = require("./helpers/act-loader");
const { element, root, lit, indexes } = require("./helpers/fake-element");

const TAB = "data-a5-tab";
const CARD = "data-a5-card";
const CARD_COUNT = 7;

const standards = loadAct("05-shared-standards.js", "05");

function mountPillars() {
  const tabs = indexes(CARD_COUNT).map((i) => element({ [TAB]: i }));
  const cards = indexes(CARD_COUNT).map((i) => element({ [CARD]: i }));
  const box = { querySelectorAll: (s) => (s === "[" + TAB + "]" ? tabs : cards) };
  standards.init(root("[data-a5-pillars]", box));
  return { tabs, cards, visible: () => cards.filter((c) => !c.hidden).map((c) => c.getAttribute(CARD)) };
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

test("act 05 lifecycle flow has one node per lifecycle step", () => {
  const lifecycle = standards.html.split("The lifecycle:")[1].split("<div data-ws-beat")[0];
  const flow = lifecycle.slice(lifecycle.indexOf("<ol data-ws-flow>"), lifecycle.indexOf("</ol>"));
  const nodes = flow.match(/<li>/g) || [];
  assert.equal(nodes.length, (lifecycle.match(/<div data-ws-step>/g) || []).length);
  assert.equal(nodes.length, 6);
});
