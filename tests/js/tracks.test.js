"use strict";
/* Track contract (plan section 4): two track ids, labels, goals, filter fallback and CSS classes.
   Loads the engine without a DOM: a "loading" document defers start(), so only the API is exercised. */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const ENGINE = path.join(__dirname, "..", "..", "docs", "static", "workshop", "assets", "workshop.js");
const PILOT = "pilot";
const FLEET = "fleet";
const ALL = "all";
const PILOT_GOAL = "Fix one bug in a single Claude Code session, then a harder one with separate research, plan, build and review agents.";

function loadEngine() {
  globalThis.window = globalThis;
  globalThis.document = { readyState: "loading", addEventListener() {} };
  require(ENGINE);
  return globalThis.Workshop;
}

const ws = loadEngine();

test("exactly two tracks with the agreed ids and labels", () => {
  assert.deepEqual(ws.tracks.map((t) => t.id), [PILOT, FLEET]);
  assert.deepEqual(ws.tracks.map((t) => t.label), ["Pilot", "Fleet Commander"]);
  assert.equal(ws.tracks[0].goal, PILOT_GOAL);
  assert.match(ws.tracks[1].goal, /multiple tasks or a whole story/);
});

test("filters are all plus each track", () => {
  assert.deepEqual(ws.filters, [ALL, PILOT, FLEET]);
});

test("stored filters normalise, retired ids fall back to all", () => {
  const cases = [
    [PILOT, PILOT], [FLEET, FLEET], [ALL, ALL],
    ["junior", ALL], ["intermediate", ALL], ["advanced", ALL], ["senior", ALL],
    ["", ALL], [null, ALL], [undefined, ALL], [42, ALL]
  ];
  for (const [stored, expected] of cases) {
    assert.equal(ws.normFilter(stored), expected, `stored ${String(stored)}`);
  }
});

test("track classes follow the ws-track-<id> contract", () => {
  assert.equal(ws.trackClass(PILOT), "ws-track-pilot");
  assert.equal(ws.trackClass(FLEET), "ws-track-fleet");
});

test("trackGoal true resolves to the track goal, a string overrides it", () => {
  const cases = [
    [{ track: PILOT, trackGoal: true }, PILOT_GOAL],
    [{ track: FLEET, trackGoal: true }, ws.tracks[1].goal],
    [{ track: "advanced", trackGoal: true }, PILOT_GOAL],
    [{ track: FLEET, trackGoal: "Custom banner" }, "Custom banner"],
    [{ track: FLEET }, undefined]
  ];
  for (const [def, expected] of cases) {
    assert.equal(ws.trackGoal(def), expected, JSON.stringify(def));
  }
});

test("registerAct keeps known tracks and maps unknown ones to the first track", () => {
  ws.registerAct({ order: 1, track: FLEET });
  ws.registerAct({ order: 0, track: "junior" });
  ws.registerAct({ order: 2 });
  /* Only the orders registered here: other tests share the registry. */
  const acts = ws.acts().filter((a) => a.order <= 2);
  assert.deepEqual(acts.map((a) => [a.id, a.track]), [["act-00", PILOT], ["act-01", FLEET], ["act-02", PILOT]]);
});

test("registerAct replaces an act registered at the same order", () => {
  ws.registerAct({ order: 3, track: PILOT, title: "first" });
  ws.registerAct({ order: 3, track: PILOT, title: "second" });
  assert.deepEqual(ws.acts().filter((a) => a.order === 3).map((a) => a.title), ["second"]);
});

test("registerAct rejects a definition without an order", () => {
  assert.throws(() => ws.registerAct({ track: PILOT }), /order is required/);
  assert.throws(() => ws.registerAct(null), /order is required/);
});
