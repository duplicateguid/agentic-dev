"use strict";
/* Workshop engine (block B1 chrome, plus navigation and components). Runs the real start-up once against
   the fake DOM in helpers/fake-dom.js, so no npm dependency is needed. Tests share that one page, so each
   one resets what it depends on. */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { Document, Element, Target } = require("./helpers/fake-dom");

const ENGINE = path.join(__dirname, "..", "..", "docs", "static", "workshop", "assets", "workshop.js");
const PILOT = "pilot";
const FLEET = "fleet";
const ALL = "all";
const START_EVENT = "DOMContentLoaded";
const CLICK = "click";
const KEYDOWN = "keydown";
const STORE = "agentic-workshop:";
const CURRENT = "ws-current";
const BEAT = "[data-ws-beat]";
const OUT = "ws-out";
const COPIED = "Copied";
const COPY = "Copy";
const COPY_FAILED = "Copy failed — select manually";
const PAGE_URL = "file:///workshop/index.html";
const PARENT_URL = "https://example.test/docs/workshop/";
const SUB_TITLE = "A sub-title";
const SUB_ID = "00-a-sub-title";
const ANSWER_ID = "00-hidden-answer";
const OPTIONAL_ID = "00-optional-beat";
const PANEL_TWO_ID = "00-panel-two";
const LATE_ID = "08-late-heading";
const FIRST_ACT = "act-00";
const BARE_ACT = "act-05";
const FLEET_ACT = "act-06";
const TITLE = "Opening &lt;ship&gt; &amp; crew";
const LONG_PATH = "docs/static/workshop/assets/workshop.js";

const PAGE = `
<header class="ws-top"><div id="ws-tracks"></div><div id="ws-goal"></div>
<button id="ws-font-down"></button><button id="ws-font-up"></button><button id="ws-theme"></button></header>
<nav id="ws-rail"></nav>
<main id="ws-main"><section class="ws-act" id="act-00" data-order="0"></section>
<section class="ws-act" id="act-05" data-order="5"></section>
<section class="ws-act" id="act-06" data-order="6"></section>
<section class="ws-act" id="act-07" data-order="7"></section></main>
<aside id="ws-toc"></aside><span id="ws-optional-state"></span>`;

const OPENING = `
<div data-ws-beat id="intro"><h3>${SUB_TITLE}</h3><p><code id="long">${LONG_PATH}</code> <code id="short">a/b</code></p></div>
<div data-ws-beat data-ws-poll id="poll"><div class="ws-options"><button data-ws-option data-ws-note="Alpha leads.">Alpha</button><button data-ws-option data-ws-note="Beta leads.">Beta</button></div><p id="after-poll">after</p></div>
<div data-ws-poll id="poll-bare"><button data-ws-option>Solo</button></div>
<div data-ws-poll id="poll-empty"></div>
<div data-ws-quiz id="quiz-list"><div class="ws-options"><button data-correct="false" data-feedback="No.">One</button><button data-correct data-feedback="Yes.">Two</button></div></div>
<div data-ws-quiz id="quiz-open"><button data-ws-option>Only</button><div class="ws-feedback"></div></div>
<div data-ws-beat data-ws-poll id="poll-own"><button data-ws-option>Yes</button><button data-ws-poll-reveal>Show</button></div>
<div data-ws-beat data-ws-reveal id="reveal"><button>Reveal</button><div data-ws-answer><h3>Hidden answer</h3></div></div>
<div data-ws-beat data-ws-reveal id="no-answer"><button>Nothing to show</button></div>
<div data-ws-beat data-ws-quiz id="quiz"><button data-correct="false" data-feedback="Try again.">A</button><button data-correct="true">B</button><button data-correct="false">C</button></div>
<pre data-ws-copy id="plain">task check
</pre><pre data-ws-copy="explicit text" id="explicit">shown</pre><pre data-ws-copy data-ws-kind="output" id="output">done</pre><pre data-ws-copy data-ws-kind="shell" id="shell">ls</pre>
<div data-ws-beat data-ws-stepper id="stepper"><h3>Steps</h3><div data-ws-step><h4>Step one</h4></div><div data-ws-step><h4>Step two</h4></div></div>
<div data-ws-stepper id="no-steps"></div>
<div data-ws-stepper data-ws-steps="natural" id="tall"><div data-ws-step><h4>Short</h4></div><div data-ws-step><h4>Long</h4></div><div data-ws-step><h4>Last</h4></div></div>
<div data-ws-stepper id="walk"><div data-ws-step><h4>First  <code>one</code></h4></div><div data-ws-step><p>untitled</p></div><div data-ws-step><h4>Third</h4></div></div>
<div data-ws-beat id="tables"><h3>Why can't a heading be very long and still get a short, readable link for people</h3>
<table id="wide"><tr><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr><td id="prose">a long cell of prose that has to wrap onto lines</td><td>x</td><td>y</td><td>z</td></tr></table>
<table id="narrow"><tr><td>only</td></tr></table></div>
<div data-ws-beat data-ws-optional id="optional"><h3>Optional beat</h3></div>
<div data-ws-beat id="tabs"><div role="tablist"><button role="tab" id="tab-one">One</button><button role="tab" aria-controls="panel-two" id="tab-two">Two</button></div>
<div role="tabpanel" id="panel-one"><h3>Panel one</h3></div><div role="tabpanel" id="panel-two" hidden><h3>Panel two</h3></div></div>
<div data-ws-beat id="indexed"><div role="tablist"><button role="tab" id="tab-first">First</button><button role="tab" id="tab-second">Second</button></div>
<div role="tabpanel"><h3>First pane</h3></div><div role="tabpanel" id="pane-b" hidden><h3>Second pane</h3></div></div>
<div data-ws-beat id="orphan"><div role="tabpanel" hidden><h3>Orphan pane</h3></div></div>
<div data-ws-beat id="stuck"><div role="tablist"><button role="tab" aria-controls="panel-stuck">Stuck</button></div><div role="tabpanel" id="panel-stuck" hidden><h3>Stuck pane</h3></div></div>
<div data-ws-beat id="repeat"><h3>${SUB_TITLE}</h3></div>`;

const FLEET_HTML = `
<div data-ws-beat id="fleet-one"><h3>Fleet one</h3></div>
<div data-ws-beat id="fleet-two"><h3>Fleet two</h3></div>`;

/* ---------- the fake window ---------- */

const timers = new Map();
const observers = {};
const history = [];
const errors = [];
let nextTimer = 0;
let document;
let windowTarget;

function flush() {
  while (timers.size) {
    const [id, callback] = timers.entries().next().value;
    timers.delete(id);
    callback();
  }
}

function observerClass(name) {
  return class {
    constructor(callback) { observers[name] = { callback, targets: [] }; }
    observe(target) { observers[name].targets.push(target); }
  };
}

function define(name, value) {
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}

function installWindow(stored) {
  windowTarget = new Target();
  const globals = {
    window: globalThis,
    document,
    Node: { DOCUMENT_POSITION_FOLLOWING: 4 },
    location: { hash: "#" + LATE_ID, href: PAGE_URL },
    history: { state: null, replaceState(state, title, url) { history.push(url); } },
    localStorage: {
      getItem: (key) => (stored.has(key) ? stored.get(key) : null),
      setItem: (key, value) => { stored.set(key, value); }
    },
    navigator: undefined,
    isSecureContext: true,
    parent: globalThis,
    scrollY: 0,
    innerHeight: 800,
    CustomEvent: class { constructor(type, options) { Object.assign(this, { type }, options); } },
    ResizeObserver: observerClass("resize"),
    IntersectionObserver: observerClass("intersection"),
    MutationObserver: observerClass("mutation"),
    addEventListener: (type, handler) => windowTarget.addEventListener(type, handler),
    getComputedStyle: () => ({ scrollMarginTop: "68px" }),
    matchMedia: () => ({ matches: false }),
    setTimeout: (callback) => { timers.set(++nextTimer, callback); return nextTimer; },
    clearTimeout: (id) => { timers.delete(id); },
    requestAnimationFrame: (callback) => { timers.set(++nextTimer, callback); },
    console: Object.assign({}, console, { error: (message) => errors.push(message) })
  };
  Object.entries(globals).forEach(([name, value]) => define(name, value));
}

const stored = new Map([
  [STORE + "filter", JSON.stringify("junior")],
  [STORE + "font", "1.2"],
  [STORE + "theme", JSON.stringify("light")],
  [STORE + "optional", "false"]
]);

/* Mirrors the tab components acts build: selecting a tab shows its panel. */
function wireTabs(root) {
  const show = (tab, panel) => {
    const button = root.querySelector(tab);
    if (button) button.addEventListener(CLICK, () => { root.querySelector(panel).hidden = false; });
  };
  show("#tab-two", "#panel-two");
  show("#tab-second", "#pane-b");
}

/* Puts one section at the top of the page and every other one below the fold. */
function putInView(id) {
  document.querySelectorAll(".ws-act").forEach((act) => { act.top = act.id === id ? 0 : 900; });
}

function lookAt(id) {
  putInView(id);
  windowTarget.fire("scroll");
  flush();
}

function startEngine() {
  document = new Document(PAGE);
  document.documentElement.scrollHeight = 5000;
  document.querySelector(".ws-top").offsetHeight = 52;
  putInView(FIRST_ACT);
  installWindow(stored);
  require(ENGINE);
  const ws = globalThis.Workshop;
  ws.registerAct({ order: 0, track: PILOT, title: TITLE, minutes: 5, kicker: "Start here", html: OPENING, init: wireTabs });
  ws.registerAct({ order: 5, track: FLEET });
  ws.registerAct({ order: 6, track: FLEET, title: "Fleet", minutes: 7, trackGoal: true, html: FLEET_HTML });
  ws.registerAct({ order: 7, track: FLEET, optional: true, init: () => { throw new Error("broken act"); } });
  document.fire(START_EVENT);
  return ws;
}

const ws = startEngine();
const $ = (selector) => document.querySelector(selector);
const $all = (selector) => document.querySelectorAll(selector);
const BOOT = { rail: $("#ws-rail").innerHTML, overview: $("#ws-toc").innerHTML, notice: $("#ws-notice").textContent };

const rootStyle = (name) => document.documentElement.styles[name];
const theme = () => document.documentElement.getAttribute("data-theme");
const current = () => $all("." + CURRENT).map((el) => el.id);
const outActs = () => $all(".ws-act").filter((el) => el.classList.contains(OUT)).map((el) => el.id);
const pressedFilter = () => $all("#ws-tracks button").filter((b) => b.getAttribute("aria-pressed") === "true")
  .map((b) => b.getAttribute("data-filter"));
const tocTargets = () => $all("#ws-toc a").map((a) => a.getAttribute("href").slice(1));
const spied = () => $all("#ws-toc li a").filter((a) => a.classList.contains("on")).map((a) => a.getAttribute("href"));
const lastUrl = () => history[history.length - 1];
const press = (key, extra) => document.fire(KEYDOWN, Object.assign({ key, target: new Element("div") }, extra));
const clickOn = (selector) => $(selector).click();

/* All tracks, optional beats shown, no current beat, no pinned or pending scroll state. */
function reset() {
  flush();
  ws.setFilter(ALL);
  if (document.body.classList.contains("ws-hide-optional")) press("o");
  $all("." + CURRENT).forEach((el) => el.classList.remove(CURRENT));
  $all("h2, h3, h4, " + BEAT).forEach((el) => { el.top = 0; });
  windowTarget.fire("wheel");
  globalThis.scrollY = 0;
  globalThis.parent = globalThis;
  lookAt(FIRST_ACT);
  history.length = 0;
}

function goTo(hash) {
  globalThis.location.hash = "#" + hash;
  windowTarget.fire("hashchange");
}

/* ---------- start-up and chrome ---------- */

const railEntry = (order, id, number, title, minutes) =>
  `<li data-order="${order}"><a href="#${id}"><b>${number}</b> <span class="ws-rail-t">${title}</span> <em>${minutes}</em></a></li>`;

test("each rail entry has a number tile, a title box and its minutes", () => {
  const cases = [
    ["a titled, timed section", railEntry(0, FIRST_ACT, "00", TITLE, "5m")],
    ["a section with no title or minutes", railEntry(5, BARE_ACT, "05", "", "")]
  ];
  for (const [name, markup] of cases) {
    assert.ok(BOOT.rail.includes(markup), `${name}: ${BOOT.rail}`);
  }
});

test("rail keeps one header and list per track, classed for the track colour", () => {
  const cases = [[PILOT, "Track I · Pilot", "5m"], [FLEET, "Track II · Fleet Commander", "7m"]];
  for (const [id, name, minutes] of cases) {
    assert.ok(BOOT.rail.includes(`<div class="ws-trk ws-track-${id}" data-track="${id}"><h4><span>${name}</span><span>${minutes}</span>`), id);
    assert.ok(BOOT.rail.includes(`<ul class="ws-track-${id}" data-track="${id}">`), id);
  }
});

test("the right-hand panel is headed Overview and lists the section's sub-titles", () => {
  assert.ok(BOOT.overview.startsWith('<div class="ws-toc-k">Overview</div>'), BOOT.overview);
  assert.ok(!BOOT.overview.includes("On this page"));
  assert.ok(BOOT.overview.includes(`href="#${FIRST_ACT}" aria-current="location">00 · Opening &lt;ship&gt; &amp; crew</a>`), BOOT.overview);
  assert.ok(BOOT.overview.includes(`<li class="lv-h3"><a href="#${SUB_ID}">${SUB_TITLE}</a></li>`), BOOT.overview);
});

test("start-up restores stored settings and measures the header", () => {
  assert.equal(theme(), "light");
  assert.equal(rootStyle("--fs"), "1.2");
  assert.equal(rootStyle("--ws-hdr"), "52px");
  assert.ok(!BOOT.overview.includes(OPTIONAL_ID), "stored choice hides optional beats");
  assert.deepEqual(pressedFilter(), [ALL]);
  assert.equal(globalThis.history.scrollRestoration, "manual");
});

test("a section renders its kicker, goal banner and optional flag, and survives a failing init", () => {
  assert.equal($("#act-00 .ws-kicker").textContent, "00 · Track I · Pilot · 5 min · Start here");
  assert.equal($("#" + FLEET_ACT + " .ws-trackgoal").textContent, ws.tracks[1].goal);
  assert.ok($("#act-07").hasAttribute("data-ws-optional"));
  assert.deepEqual(errors, ["Workshop: init failed for act-07"]);
});

test("the header height follows the header", () => {
  $(".ws-top").offsetHeight = 90;
  observers.resize.callback();
  assert.equal(rootStyle("--ws-hdr"), "90px");
});

test("the footer height is measured, and 0 where the footer is hidden", () => {
  assert.equal(rootStyle("--ws-foot-h"), undefined, "no footer on this page at start-up");
  const foot = new Element("footer");
  foot.className = "ws-foot";
  document.body.appendChild(foot);
  for (const [height, expected] of [[60, "60px"], [0, "0px"]]) {
    foot.offsetHeight = height;
    observers.resize.callback();
    assert.equal(rootStyle("--ws-foot-h"), expected);
  }
  document.body.removeChild(foot);
});

/* ---------- filter, font, theme, optional ---------- */

test("a filter hides the other track and states its goal", () => {
  reset();
  const cases = [
    [PILOT, [BARE_ACT, FLEET_ACT, "act-07"], /^Track I · Pilot exit goal: /, "ws-goal ws-track-pilot"],
    [FLEET, [FIRST_ACT], /^Track II · Fleet Commander exit goal: /, "ws-goal ws-track-fleet"],
    [ALL, [], /^Two tracks/, "ws-goal"]
  ];
  for (const [filter, hidden, goal, classes] of cases) {
    clickOn(`[data-filter="${filter}"]`);
    assert.deepEqual(outActs(), hidden, filter);
    assert.deepEqual(pressedFilter(), [filter]);
    assert.match($("#ws-goal").textContent, goal);
    assert.equal($("#ws-goal").className, classes);
    assert.equal(stored.get(STORE + "filter"), JSON.stringify(filter));
    const dimmed = $all("#ws-rail [data-track]").filter((el) => el.classList.contains("ws-dim"));
    assert.equal(dimmed.length, filter === ALL ? 0 : 2, filter);
  }
});

test("K cycles the filters and an unknown filter is ignored", () => {
  reset();
  for (const expected of [PILOT, FLEET, ALL]) {
    press("K");
    assert.deepEqual(pressedFilter(), [expected]);
  }
  ws.setFilter("advanced");
  assert.deepEqual(pressedFilter(), [ALL]);
});

test("text size steps with buttons and keys and stays within its limits", () => {
  const cases = [
    ["larger button", () => clickOn("#ws-font-up"), 1, "1.3"],
    ["smaller button", () => clickOn("#ws-font-down"), 1, "1.2"],
    ["plus key", () => press("+"), 1, "1.3"],
    ["equals key at the maximum", () => press("="), 20, "1.6"],
    ["minus key", () => press("-"), 1, "1.5"],
    ["underscore key at the minimum", () => press("_"), 20, "0.7"]
  ];
  for (const [name, act, times, expected] of cases) {
    for (let i = 0; i < times; i++) act();
    assert.equal(rootStyle("--fs"), expected, name);
    assert.equal(stored.get(STORE + "font"), expected, name);
  }
});

test("the theme button and T toggle between light and dark", () => {
  const start = theme();
  clickOn("#ws-theme");
  assert.notEqual(theme(), start);
  press("t");
  assert.equal(theme(), start);
  assert.equal(stored.get(STORE + "theme"), JSON.stringify(start));
});

test("O hides and shows optional beats and says which", () => {
  reset();
  for (const [state, hidden] of [["(hidden)", true], ["(showing)", false]]) {
    press("o");
    assert.equal($("#ws-optional-state").textContent, state);
    assert.equal(document.body.classList.contains("ws-hide-optional"), hidden);
    assert.equal(stored.get(STORE + "optional"), String(!hidden));
  }
});

/* ---------- beats and sections ---------- */

test("next and previous walk the visible beats, focusing each, and stop at the ends", () => {
  reset();
  ws.next();
  assert.deepEqual(current(), ["intro"]);
  ws.prev();
  assert.deepEqual(current(), ["intro"], "stays on the first beat");
  press("ArrowRight");
  press(" ");
  assert.deepEqual(current(), ["poll-own"]);
  press("ArrowLeft");
  assert.deepEqual(current(), ["poll"]);
  assert.equal(Element.focused, $("#poll"));
  assert.equal($("#poll").getAttribute("tabindex"), "-1");
  assert.equal($('#ws-rail li[data-order="0"]').getAttribute("aria-current"), "true");
  for (let i = 0; i < 40; i++) ws.next();
  assert.deepEqual(current(), ["fleet-two"]);
});

test("stepping from a beat that was just hidden moves to its visible neighbour", () => {
  const cases = [["forward", "ArrowRight", "tabs"], ["back", "ArrowLeft", "tables"]];
  for (const [name, key, expected] of cases) {
    reset();
    for (let i = 0; i < 40 && !current().includes("optional"); i++) ws.next();
    press("o");
    press(key);
    assert.deepEqual(current(), [expected], name);
  }
});

test("stepping from a hidden first or last beat clamps to the visible range", () => {
  reset();
  ws.setFilter(PILOT);
  const loose = (el) => { $all("." + CURRENT).forEach((b) => b.classList.remove(CURRENT)); el.classList.add(CURRENT); };
  loose($("#fleet-two"));
  ws.next();
  assert.deepEqual(current(), ["repeat"], "nothing follows, so the last visible beat");
  ws.setFilter(FLEET);
  loose($("#intro"));
  ws.prev();
  assert.deepEqual(current(), ["fleet-one"], "nothing precedes, so the first visible beat");
});

test("number keys, the rail and jump go to a section, switching filter when needed", () => {
  reset();
  $("#fleet-one").scrolled = undefined;
  press("6");
  assert.deepEqual(current(), ["fleet-one"]);
  assert.equal($("#fleet-one").scrolled, undefined, "the section is scrolled, so its title stays visible");
  assert.ok($("#" + FLEET_ACT).scrolled);
  assert.equal(lastUrl(), "#06-fleet");
  ws.setFilter(PILOT);
  const link = $('#ws-rail li[data-order="5"] a').fire(CLICK);
  assert.ok(link.defaultPrevented);
  assert.deepEqual(pressedFilter(), [FLEET]);
  assert.deepEqual(current(), []);
  assert.ok($("#" + BARE_ACT).scrolled, "a section without beats is scrolled to directly");
});

test("jumping to a section that does not exist changes nothing", () => {
  reset();
  ws.next();
  ws.jump(3);
  assert.deepEqual(current(), ["intro"]);
  assert.deepEqual(history, []);
});

test("keys are left alone with modifiers, in form fields and on buttons for Space", () => {
  const field = (tag) => ({ target: new Element(tag) });
  const editable = new Element("div");
  editable.isContentEditable = true;
  const cases = [
    ["ctrl", "t", { ctrlKey: true }], ["meta", "t", { metaKey: true }], ["alt", "t", { altKey: true }],
    ["input", "t", field("input")], ["textarea", "t", field("textarea")], ["select", "t", field("select")],
    ["editable", "t", { target: editable }], ["space on a button", " ", field("button")],
    ["unbound key", "z", {}], ["unbound named key", "Escape", {}]
  ];
  reset();
  const before = theme();
  for (const [name, key, extra] of cases) {
    assert.equal(press(key, extra).defaultPrevented, false, name);
    assert.equal(theme(), before, name);
    assert.deepEqual(current(), [], name);
  }
});

test("a mouse click drops focus from controls but a keyboard activation keeps it", () => {
  const cases = [["mouse", 1, true], ["keyboard", 0, undefined]];
  for (const [name, detail, blurred] of cases) {
    const button = new Element("button");
    document.fire(CLICK, { detail, target: button });
    assert.equal(button.blurred, blurred, name);
  }
  assert.doesNotThrow(() => document.fire(CLICK, { target: null }));
});

/* ---------- components ---------- */

const texts = (selector) => $all(selector).map((el) => el.textContent);
const pressed = (selector) => $all(selector).map((el) => el.getAttribute("aria-pressed"));
const tally = (id) => ({ counts: texts(id + " .ws-tally .n"), shares: texts(id + " .ws-tally .pct"),
  bars: $all(id + " .ws-bar .f i").map((el) => el.styles["--p"]),
  notes: $all(id + " .ws-takeaway").filter((el) => !el.hidden).map((el) => el.textContent) });

test("each interactive beat is labelled with its kind, and its headings keep their ids", () => {
  const cases = [["#poll", "Poll"], ["#quiz", "Check"], ["#reveal", "Predict"], ["#stepper", "Walkthrough"]];
  for (const [id, label] of cases) {
    assert.deepEqual(texts(id + " .ws-kind"), [label], id);
    assert.ok($(id).classList.contains("ws-interactive"), id);
    assert.equal($(id).firstChild, $(id + " .ws-kind"), id);
  }
  assert.equal($("#intro .ws-kind"), null, "a prose beat has no label");
  assert.equal($("#poll-bare .ws-kind"), null, "only beats are labelled");
});

test("options get a letter key and start unpressed", () => {
  for (const id of ["#poll", "#quiz"]) {
    const options = $all(id + " .ws-choice");
    assert.deepEqual(options.map((o) => o.getAttribute("data-ws-key")), ["A", "B", "C"].slice(0, options.length), id);
    assert.deepEqual(options.map((o) => o.getAttribute("aria-keyshortcuts")), options.map((o) => o.getAttribute("data-ws-key")), id);
  }
});

test("a poll is a tally: a click on an option adds one, minus takes one back, reset clears", () => {
  const [lessA, lessB] = $all("#poll .ws-less");
  const [alpha, beta] = $all("#poll .ws-choice");
  const empty = { counts: ["0", "0"], shares: ["0%", "0%"], bars: ["0", "0"], notes: [] };
  assert.deepEqual(tally("#poll"), empty, "the tally is visible and empty from the start");
  assert.equal(lessA.disabled, true);
  const cases = [
    ["first click", alpha, ["1", "0"], ["100%", "0%"], ["Alpha leads."]],
    ["a tie shows both", beta, ["1", "1"], ["50%", "50%"], ["Alpha leads.", "Beta leads."]],
    ["a second click adds again", beta, ["1", "2"], ["33%", "67%"], ["Beta leads."]],
    ["a third click adds again", beta, ["1", "3"], ["25%", "75%"], ["Beta leads."]],
    ["minus takes one back", lessB, ["1", "2"], ["33%", "67%"], ["Beta leads."]],
    ["minus to zero", lessA, ["0", "2"], ["0%", "100%"], ["Beta leads."]],
    ["never below zero", lessA, ["0", "2"], ["0%", "100%"], ["Beta leads."]]
  ];
  for (const [name, button, counts, shares, notes] of cases) {
    button.click();
    const seen = tally("#poll");
    assert.deepEqual([seen.counts, seen.shares, seen.notes], [counts, shares, notes], name);
  }
  assert.equal(lessA.disabled, true);
  assert.equal(lessB.disabled, false);
  clickOn("#poll .ws-reset");
  assert.deepEqual(tally("#poll"), empty);
});

test("poll options have no pressed state and no plus button beside them", () => {
  $("#poll .ws-choice").click();
  assert.deepEqual(pressed("#poll .ws-choice"), [null, null]);
  assert.equal($all("#poll .ws-more").length, 0);
  assert.equal($all("#poll .ws-tally button").length, 2);
  assert.deepEqual(pressed("#quiz .ws-choice"), ["false", "false", "false"], "quizzes keep theirs");
  clickOn("#poll .ws-reset");
});

test("a poll option is named by its letter, text and count, and each change is announced", () => {
  const alpha = $("#poll .ws-choice");
  const announced = () => $("#poll .ws-takeaways .ws-announce").textContent;
  const cases = [
    ["one", alpha, "A: Alpha, 1 vote", "Alpha: 1 vote"],
    ["two", alpha, "A: Alpha, 2 votes", "Alpha: 2 votes"],
    ["minus", $("#poll .ws-less"), "A: Alpha, 1 vote", "Alpha: 1 vote"],
    ["reset", $("#poll .ws-reset"), "A: Alpha, 0 votes", "Tally cleared"]
  ];
  for (const [name, button, label, message] of cases) {
    button.click();
    assert.equal(alpha.getAttribute("aria-label"), label, name);
    assert.equal(announced(), message, name);
  }
});

test("the takeaways and reset sit under the bars, before the rest of the beat", () => {
  const after = (el) => el.parentElement.childNodes[el.parentElement.childNodes.indexOf(el) + 1];
  assert.ok($("#poll .ws-options").classList.contains("ws-bars"));
  assert.equal(after($("#poll .ws-options")), $("#poll .ws-takeaways"));
  assert.equal(after($("#poll .ws-takeaways")), $("#poll .ws-reset"));
  assert.equal($("#poll .ws-takeaways").getAttribute("aria-live"), "polite");
  assert.equal(after($("#poll .ws-reset")), $("#after-poll"));
});

test("a poll without notes, wrapper or options still works", () => {
  clickOn("#poll-bare .ws-choice");
  assert.deepEqual(tally("#poll-bare"), { counts: ["1"], shares: ["100%"], bars: ["1"], notes: [] });
  assert.equal($("#poll-empty .ws-reset"), null);
});

test("a poll's own reveal button hides and shows the tally", () => {
  const poll = $("#poll-own");
  for (const off of [true, false]) {
    clickOn("[data-ws-poll-reveal]");
    assert.equal(poll.classList.contains("ws-tally-off"), off);
  }
});

test("a reveal button opens and closes its answer and says which it will do", () => {
  const answer = $("#reveal [data-ws-answer]");
  const button = $("#reveal button");
  assert.equal(answer.hidden, true);
  assert.equal(button.getAttribute("aria-expanded"), "false");
  for (const [expanded, label] of [["true", "Hide"], ["false", "Reveal"]]) {
    button.click();
    assert.equal(button.getAttribute("aria-expanded"), expanded);
    assert.equal(button.textContent, label);
    assert.equal(answer.hidden, expanded === "false");
  }
  clickOn("#no-answer button");
  assert.equal($("#no-answer button").getAttribute("aria-expanded"), null);
});

test("a link into a closed answer keeps its button in step", () => {
  reset();
  goTo(ANSWER_ID);
  assert.equal($("#reveal button").textContent, "Hide");
  assert.equal($("#reveal button").getAttribute("aria-expanded"), "true");
  clickOn("#reveal button");
});

test("a quiz marks the pick with a symbol and a word and explains it below the options", () => {
  const options = $all("#quiz .ws-choice");
  const cases = [
    [0, "wrong", "✗ Not quite", "Try again.", true],
    [1, "right", "✓ Correct", "Correct.", false],
    [2, "wrong", "✗ Not quite", "Not quite — try another option.", true]
  ];
  for (const [index, mark, word, feedback, bad] of cases) {
    options[index].click();
    const box = $("#quiz .ws-feedback");
    assert.deepEqual(options.map((o) => o.classList.contains(mark)), options.map((o, i) => i === index));
    assert.deepEqual(pressed("#quiz .ws-choice"), options.map((o, i) => String(i === index)));
    assert.deepEqual(texts("#quiz .ws-mark"), [" " + word]);
    assert.equal(box.textContent, feedback);
    assert.equal(box.classList.contains("bad"), bad);
    assert.equal(box.getAttribute("aria-live"), "polite");
    const nodes = $("#quiz").childNodes;
    assert.equal(nodes[nodes.indexOf(options[options.length - 1]) + 1], box, "after the last option");
  }
});

test("after a wrong pick Show answer marks the right option", () => {
  const [wrong, right] = $all("#quiz-list .ws-choice");
  const list = $("#quiz-list .ws-options");
  const order = () => list.childNodes.filter((n) => n.nodeType === 1).map((n) => n.className);
  assert.equal($("#quiz-list .ws-show-answer"), null);
  wrong.click();
  wrong.click();
  assert.deepEqual(order().slice(2), ["ws-feedback bad", "ws-show-answer"]);
  clickOn("#quiz-list .ws-show-answer");
  assert.equal($("#quiz-list .ws-show-answer"), null);
  assert.ok(right.classList.contains("right") && wrong.classList.contains("wrong"));
  assert.equal($("#quiz-list .ws-feedback").textContent, "Yes.");
  assert.deepEqual(pressed("#quiz-list .ws-choice"), ["true", "false"], "showing is not choosing");
  wrong.click();
  right.click();
  assert.equal($("#quiz-list .ws-show-answer"), null, "a right pick needs no control");
  assert.equal(list.childNodes[list.childNodes.length - 1], $("#quiz-list .ws-feedback"));
});

test("choosing or showing an answer moves no option of a quiz", () => {
  const list = $("#quiz-list .ws-options");
  const [wrong, right] = $all("#quiz-list .ws-choice");
  const elements = () => list.childNodes.filter((n) => n.nodeType === 1);
  for (const act of [() => right.click(), () => wrong.click(), () => clickOn("#quiz-list .ws-show-answer")]) {
    act();
    assert.deepEqual(elements().slice(0, 2), [wrong, right]);
    assert.equal(elements()[2], $("#quiz-list .ws-feedback"));
  }
});

test("a quiz with no right option offers no Show answer and reuses authored feedback", () => {
  clickOn("#quiz-open .ws-choice");
  assert.equal($("#quiz-open .ws-show-answer"), null);
  assert.equal($all("#quiz-open .ws-feedback").length, 1);
});

test("letter keys choose an option of the current beat only", () => {
  reset();
  clickOn("#quiz-list .ws-choice");
  assert.equal(press("a").defaultPrevented, false, "no current beat");
  ws.next();
  assert.equal(press("a").defaultPrevented, false, "a prose beat");
  ws.next();
  assert.deepEqual(current(), ["poll"]);
  assert.equal(press("B").defaultPrevented, true);
  assert.deepEqual(tally("#poll").counts, ["0", "1"]);
  assert.equal(press("a").defaultPrevented, true);
  assert.equal(press("a").defaultPrevented, true);
  assert.deepEqual(tally("#poll").counts, ["2", "1"]);
  assert.equal(press("a", { repeat: true }).defaultPrevented, true);
  assert.deepEqual(tally("#poll").counts, ["2", "1"], "a held key is one press");
  assert.equal(press("c").defaultPrevented, false, "no third option");
  const before = theme();
  press("t");
  assert.notEqual(theme(), before, "letters past the options keep their meaning");
  press("t");
  press(" ");
  assert.deepEqual(current(), ["poll-own"], "Space still steps");
  clickOn("#poll .ws-reset");
});

test("letter keys find choices nested inside the current beat", () => {
  reset();
  const beat = $("#indexed");
  const quiz = $("#quiz-list");
  const home = quiz.parentElement;
  beat.appendChild(quiz);
  beat.classList.add(CURRENT);
  try {
    press("b");
    assert.deepEqual(pressed("#quiz-list .ws-choice"), ["false", "true"]);
  } finally {
    home.appendChild(quiz);
  }
});

test("copy uses the clipboard, falls back, reports failure and then resets", async () => {
  const written = [];
  const clipboard = (result) => ({ clipboard: { writeText(text) { written.push(text); return result(); } } });
  const button = $("#plain .ws-copy");
  const cases = [
    ["clipboard", clipboard(() => Promise.resolve()), false, COPIED],
    ["clipboard refused, fallback works", clipboard(() => Promise.reject(new Error("denied"))), true, COPIED],
    ["no clipboard, fallback works", undefined, true, COPIED],
    ["fallback refused", undefined, false, COPY_FAILED],
    ["fallback throws", undefined, null, COPY_FAILED]
  ];
  for (const [name, navigator, copyResult, label] of cases) {
    globalThis.navigator = navigator;
    document.copyResult = copyResult;
    button.click();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(button.textContent, label, name);
    flush();
    assert.equal(button.textContent, COPY, name);
  }
  assert.equal(written[0], "task check", "the button's own label and trailing space are not copied");
  assert.equal($("textarea"), null, "the fallback textarea is removed");
});

test("an output block gets no copy button, other kinds do", () => {
  const cases = [["#output", false], ["#shell", true], ["#plain", true]];
  for (const [id, expected] of cases) {
    assert.equal(Boolean($(id + " .ws-copy")), expected, id);
  }
});

test("copy prefers the attribute's own text", () => {
  globalThis.navigator = undefined;
  document.copyResult = true;
  clickOn("#explicit .ws-copy");
  assert.equal(Element.selected.value, "explicit text");
});

test("a stepper shows one step at a time within its range", () => {
  const steps = $all("#stepper [data-ws-step]");
  const [back, forward] = $all("#stepper .ws-stepnav button");
  const shown = () => steps.map((s) => s.classList.contains("on"));
  assert.deepEqual(shown(), [true, false]);
  back.click();
  assert.equal($("#stepper .ws-steppos").textContent, "1 / 2");
  forward.click();
  forward.click();
  assert.deepEqual(shown(), [false, true]);
  assert.equal($("#stepper .ws-steppos").textContent, "2 / 2");
  assert.equal($("#no-steps .ws-stepnav"), null);
});

/* ---------- stepper markers and the step event ---------- */

function watchSteps(stepper) {
  const events = [];
  stepper.dispatchEvent = (event) => events.push({ type: event.type, bubbles: event.bubbles, detail: event.detail });
  return events;
}

const leaving = () => $all("#walk [data-ws-step]").map((s) => s.classList.contains("ws-leaving"));
const marked = () => $all("#walk .ws-stepmark").map((m) => m.getAttribute("aria-current"));

test("step markers name each step, show the position and jump", () => {
  const marks = $all("#walk .ws-stepmark");
  assert.deepEqual(marks.map((m) => m.getAttribute("title")), ["First one", "Step 2", "Third"]);
  assert.equal(marks[2].getAttribute("aria-label"), "Step 3 of 3: Third");
  assert.deepEqual(marked(), ["step", null, null]);
  marks[2].click();
  assert.deepEqual(marked(), [null, null, "step"]);
  assert.equal($("#walk .ws-steppos").textContent, "3 / 3");
  marks[0].click();
});

test("every move sets the direction and announces ws:step, and no move says nothing", () => {
  const walk = $("#walk");
  const [back, forward] = $all("#walk .ws-stepnav button");
  const marks = $all("#walk .ws-stepmark");
  const events = watchSteps(walk);
  back.click();
  marks[0].click();
  assert.deepEqual(events, [], "already on the first step");
  const cases = [[forward, 1, "forward"], [marks[2], 2, "forward"], [back, 1, "back"], [marks[0], 0, "back"]];
  for (const [button, index, dir] of cases) {
    events.length = 0;
    button.click();
    assert.deepEqual(events, [{ type: "ws:step", bubbles: true, detail: { index, count: 3, dir } }]);
    assert.equal(walk.getAttribute("data-ws-dir"), dir);
  }
  delete walk.dispatchEvent;
});

test("the outgoing step keeps ws-leaving until its own transition ends, only with motion on", () => {
  const steps = $all("#walk [data-ws-step]");
  const marks = $all("#walk .ws-stepmark");
  const cases = [["motion.js not loaded", undefined], ["motion off", { enabled: () => false }]];
  for (const [name, motion] of cases) {
    globalThis.WorkshopMotion = motion;
    marks[1].click();
    assert.deepEqual(leaving(), [false, false, false], name);
    marks[0].click();
  }
  globalThis.WorkshopMotion = { enabled: () => true };
  try {
    marks[1].click();
    assert.deepEqual(leaving(), [true, false, false]);
    steps[0].fire("transitionend", { target: new Element("button") });
    assert.deepEqual(leaving(), [true, false, false], "a child's transition does not end it");
    steps[0].fire("transitionend");
    assert.deepEqual(leaving(), [false, false, false]);
    marks[2].click();
    marks[1].click();
    assert.deepEqual(leaving(), [false, false, true], "only the latest step is leaving");
    assert.ok(steps[1].classList.contains("on"));
  } finally {
    delete globalThis.WorkshopMotion;
    marks[0].click();
  }
});

test("the controls sit in one row above the steps, after any diagram", () => {
  const walk = $("#walk");
  assert.deepEqual(walk.childNodes.filter((n) => n.tagName).map((n) => n.className), ["ws-stepbar", "ws-steps"]);
  assert.deepEqual(walk.childNodes[0].childNodes.map((n) => n.className), ["ws-stepmarks", "ws-stepnav"]);
  assert.equal($all("#walk .ws-steps [data-ws-step]").length, 3);
  const own = $("#stepper").childNodes.filter((n) => n.tagName).map((n) => n.tagName);
  assert.deepEqual(own.slice(-3), ["H3", "DIV", "DIV"]);
});

test("after fast clicks one step shows, the rest are inert and none is left leaving", () => {
  const steps = $all("#walk [data-ws-step]");
  const marks = $all("#walk .ws-stepmark");
  globalThis.WorkshopMotion = { enabled: () => true };
  flush();
  try {
    for (const k of [1, 2, 0, 2, 1]) marks[k].click();
    assert.deepEqual(steps.map((s) => s.classList.contains("on")), [false, true, false]);
    assert.deepEqual(steps.map((s) => s.hasAttribute("inert")), [true, false, true]);
    assert.deepEqual(leaving(), [false, false, true], "only the step just left is fading");
    assert.equal(timers.size, 1, "earlier moves' timers are cancelled");
    flush();
    assert.deepEqual(leaving(), [false, false, false], "no transitionend needed");
  } finally {
    delete globalThis.WorkshopMotion;
    marks[0].click();
  }
});

test("a natural stepper is wired like any other: one step on show and one fading", () => {
  const tall = $("#tall");
  const steps = $all("#tall [data-ws-step]");
  const marks = $all("#tall .ws-stepmark");
  const classes = (name) => steps.map((s) => s.classList.contains(name));
  const events = watchSteps(tall);
  globalThis.WorkshopMotion = { enabled: () => true };
  flush();
  try {
    for (const k of [1, 2, 1]) marks[k].click();
    assert.equal(tall.getAttribute("data-ws-steps"), "natural");
    assert.deepEqual(classes("on"), [false, true, false]);
    assert.deepEqual(classes("ws-leaving"), [false, false, true]);
    assert.deepEqual(steps.map((s) => s.hasAttribute("inert")), [true, false, true]);
    assert.equal(events.length, 3);
    flush();
    assert.deepEqual(classes("ws-leaving"), [false, false, false]);
  } finally {
    delete globalThis.WorkshopMotion;
    delete tall.dispatchEvent;
    marks[0].click();
  }
});

test("sections mark a choice of their own as a quiz does", () => {
  const cases = [[true, "right", " ✓ Correct"], [false, "wrong", " ✗ Not quite"]];
  for (const [ok, kind, text] of cases) {
    const option = new Element("button");
    ws.markOption(option, ok);
    assert.equal(option.className, kind);
    assert.deepEqual(option.querySelectorAll(".ws-mark").map((mark) => mark.textContent), [text]);
  }
});

test("sections fade swapped content out with the stepper's own leave", () => {
  const items = [new Element("div"), new Element("div")];
  const marked = () => items.map((item) => item.classList.contains("ws-leaving"));
  const leave = ws.leaver(items);
  flush();
  leave(items[0]);
  assert.deepEqual(marked(), [false, false], "nothing is marked without motion");
  globalThis.WorkshopMotion = { enabled: () => true };
  try {
    leave(items[0]);
    leave(items[1]);
    assert.deepEqual(marked(), [false, true], "a second swap ends the first leave");
    assert.equal(timers.size, 1, "the earlier timer is cancelled");
    items[1].fire("transitionend", { target: new Element("p") });
    assert.deepEqual(marked(), [false, true], "a child's transition does not end it");
    items[1].fire("transitionend");
    assert.deepEqual(marked(), [false, false]);
    leave(items[0]);
    flush();
    assert.deepEqual(marked(), [false, false], "the fallback ends it without a transitionend");
  } finally {
    delete globalThis.WorkshopMotion;
  }
});

test("answers, tallies and steps are never stored", () => {
  const before = JSON.stringify([...stored]);
  clickOn("#poll .ws-choice");
  clickOn("#quiz .ws-choice");
  clickOn("#reveal button");
  clickOn("#walk .ws-stepnav button");
  $all("#walk .ws-stepmark")[2].click();
  assert.equal(JSON.stringify([...stored]), before);
  clickOn("#poll .ws-reset");
  clickOn("#reveal button");
});

test("tables scroll in their own box and keep short cells on one line", () => {
  assert.equal($("#wide").parentElement.className, "ws-tablewrap");
  assert.ok($("#wide").classList.contains("ws-wide"));
  assert.ok(!$("#prose").classList.contains("ws-nw"));
  assert.equal($all("#wide .ws-nw").length, 7);
  assert.ok(!$("#narrow").classList.contains("ws-wide"));
  assert.equal($all("#narrow .ws-nw").length, 0);
});

test("long inline paths may wrap after a slash without changing their text", () => {
  assert.equal($("#long").textContent, LONG_PATH);
  assert.equal($all("#long wbr").length, LONG_PATH.split("/").length - 1);
  assert.equal($all("#short wbr").length, 0);
});

/* ---------- anchors and deep links ---------- */

test("headings get unique, readable ids, except stepper step titles", () => {
  const ids = $all("#act-00 h3").map((h) => h.id);
  assert.ok(ids.includes(SUB_ID) && ids.includes(SUB_ID + "-2"), ids.join());
  assert.ok(ids.includes("00-why-cant-a-heading-be-very-long-and-still-get-a-short"), ids.join());
  assert.deepEqual($all("#stepper [data-ws-step] h4").map((h) => h.id), ["", ""]);
  assert.equal($("#" + SUB_ID + " .ws-anchor").getAttribute("aria-label"), "Copy link to " + SUB_TITLE);
});

test("a heading anchor updates the address and copies a shareable link", () => {
  reset();
  globalThis.navigator = undefined;
  const anchor = $("#" + SUB_ID + " .ws-anchor");
  for (const [copyResult, state] of [[true, COPIED], [false, "Copy failed"]]) {
    document.copyResult = copyResult;
    const event = anchor.fire(CLICK);
    assert.ok(event.defaultPrevented);
    assert.equal(anchor.getAttribute("data-ws-state"), state);
    assert.equal(Element.selected.value, PAGE_URL + "#" + SUB_ID);
    assert.equal(lastUrl(), "#" + SUB_ID);
    assert.ok(anchor.classList.contains("ws-copied"));
    flush();
    assert.ok(!anchor.classList.contains("ws-copied"));
  }
});

test("inside the docs frame the parent address and shared link follow", () => {
  reset();
  const parentUrls = [];
  globalThis.parent = {
    location: { href: PARENT_URL + "#old" },
    history: { state: null, replaceState(state, title, url) { parentUrls.push(url); } }
  };
  globalThis.navigator = undefined;
  clickOn("#" + SUB_ID + " .ws-anchor");
  assert.deepEqual(parentUrls, [PARENT_URL + "#" + SUB_ID]);
  assert.equal(Element.selected.value, PARENT_URL + "#" + SUB_ID);
});

test("an unreachable or refusing parent is ignored", () => {
  const refuse = () => { throw new Error("cross-origin"); };
  const cases = [
    ["unreachable", { get location() { return refuse(); } }],
    ["refuses history", { location: { href: PARENT_URL }, history: { replaceState: refuse } }]
  ];
  for (const [name, parent] of cases) {
    reset();
    globalThis.parent = parent;
    goTo(OPTIONAL_ID);
    assert.equal(lastUrl(), "#" + OPTIONAL_ID, name);
  }
});

test("a link opens whatever hides its target", () => {
  const cases = [
    ["a filtered-out section", ANSWER_ID, () => ws.setFilter(FLEET), () => assert.deepEqual(pressedFilter(), [ALL])],
    ["optional beats", OPTIONAL_ID, () => press("o"), () => assert.equal($("#ws-optional-state").textContent, "(showing)")],
    ["a closed answer", ANSWER_ID, () => { $("#reveal [data-ws-answer]").hidden = true; },
      () => assert.equal($("#reveal [data-ws-answer]").hidden, false)],
    ["a tab named by aria-controls", PANEL_TWO_ID, () => {}, () => assert.equal($("#panel-two").hidden, false)],
    ["a tab found by position", "00-second-pane", () => {}, () => assert.equal($("#pane-b").hidden, false)]
  ];
  for (const [name, id, hide, check] of cases) {
    reset();
    hide();
    goTo(id);
    check();
    assert.equal(lastUrl(), "#" + id, name);
    assert.equal(Element.focused.closest("[data-ws-beat]") !== null, true, name);
  }
});

test("a link to a section or its title jumps to the section", () => {
  for (const id of [FLEET_ACT, "06-fleet"]) {
    reset();
    goTo(id);
    assert.deepEqual(current(), ["fleet-one"], id);
    assert.equal(lastUrl(), "#06-fleet", id);
    goTo(SUB_ID);
  }
});

test("an unknown or unrevealable link says so and shows its section", () => {
  const cases = [
    ["unknown, with a section number", "06-gone", /showing section 06/, ["fleet-one"]],
    ["unknown, no section", "nowhere", /was not found\.$/, []],
    ["malformed escape", "%E0%A4%A", /“#%E0%A4%A” was not found/, []],
    ["in a pane with no tabs", "00-orphan-pane", /showing section 00/, ["intro"]],
    ["in a pane its tab will not open", "00-stuck-pane", /showing section 00/, ["intro"]]
  ];
  for (const [name, id, notice, beats] of cases) {
    reset();
    goTo(id);
    assert.match($("#ws-notice").textContent, notice, name);
    assert.deepEqual(current(), beats, name);
    assert.ok($("#ws-notice").classList.contains("on"), name);
  }
  flush();
  assert.ok(!$("#ws-notice").classList.contains("on"), "the notice clears itself");
  assert.equal($all("#ws-notice").length, 1);
});

test("an unknown link under a filter shows its hidden section", () => {
  reset();
  ws.setFilter(PILOT);
  goTo("06-missing");
  assert.deepEqual(current(), ["fleet-one"]);
});

test("a repeat or empty hash change does nothing", () => {
  reset();
  goTo(OPTIONAL_ID);
  history.length = 0;
  goTo(OPTIONAL_ID);
  goTo("");
  assert.deepEqual(history, []);
});

/* ---------- Overview and scroll spy ---------- */

test("an Overview link goes to its heading or section", () => {
  reset();
  const link = (id) => $(`#ws-toc a[href="#${id}"]`);
  assert.ok(link(SUB_ID).fire(CLICK).defaultPrevented);
  assert.deepEqual(current(), ["intro"]);
  assert.equal(lastUrl(), "#" + SUB_ID);
  link(FIRST_ACT).fire(CLICK);
  assert.equal(lastUrl(), "#00-opening-ship-crew");
});

test("an Overview link whose heading has gone is left to the browser", () => {
  reset();
  const link = $(`#ws-toc a[href="#${SUB_ID}"]`);
  link.setAttribute("href", "#missing");
  assert.equal(link.fire(CLICK).defaultPrevented, false);
});

test("a heading outside any beat takes focus and anchors the next step", () => {
  reset();
  const loose = $("#panel-one h3");
  const beat = loose.closest("[data-ws-beat]");
  beat.removeAttribute("data-ws-beat");
  try {
    goTo(loose.id);
    assert.equal(Element.focused, loose);
    assert.deepEqual(current(), []);
    ws.next();
    assert.deepEqual(current(), ["indexed"]);
  } finally {
    beat.setAttribute("data-ws-beat", "");
  }
});

test("scrolling marks the section in view and the last heading above the line", () => {
  reset();
  $all("#act-00 h3, " + BEAT).forEach((el) => { el.top = 400; });
  $("#intro").top = $("#" + SUB_ID).top = 60;
  windowTarget.fire("scroll");
  windowTarget.fire("scroll");
  flush();
  assert.deepEqual(spied(), ["#" + SUB_ID]);
  assert.equal(lastUrl(), "#" + SUB_ID);
  putInView(FLEET_ACT);
  observers.intersection.callback();
  flush();
  assert.ok(tocTargets().includes("06-fleet-one"));
  assert.ok($('#ws-rail li[data-order="6"]').classList.contains("active"));
});

test("at the bottom of the page the jumped-to or last on-screen heading is marked", () => {
  const atBottom = () => {
    globalThis.scrollY = 4200;
    windowTarget.fire("scroll");
    flush();
    return spied();
  };
  reset();
  goTo(SUB_ID);
  flush();
  $all("#act-00 h3").forEach((h) => { h.top = 500; });
  $("#" + SUB_ID).top = 300;
  assert.deepEqual(atBottom(), ["#" + SUB_ID], "the jumped-to heading is still on screen");
  $all("." + CURRENT).forEach((el) => el.classList.remove(CURRENT));
  assert.deepEqual(atBottom(), ["#" + SUB_ID], "and stays pinned with no current beat");
  windowTarget.fire("wheel");
  assert.deepEqual(atBottom(), ["#" + SUB_ID + "-2"], "after the reader scrolls, the last heading on screen");
});

test("the spy leaves the address alone until a programmatic scroll ends", () => {
  reset();
  goTo(OPTIONAL_ID);
  history.length = 0;
  press("o");
  press("o");
  assert.deepEqual(history, [], "held while the page scrolls itself");
  $all("." + CURRENT).forEach((el) => el.classList.remove(CURRENT));
  windowTarget.fire("scrollend");
  flush();
  assert.deepEqual(history, ["#" + SUB_ID + "-2"]);
});

/* Puts the engine's current-beat mark on one beat, as a move to it would, and scrolls. */
function scrollWithCurrent(selector) {
  $all("." + CURRENT).forEach((el) => el.classList.remove(CURRENT));
  if (selector) $(selector).classList.add(CURRENT);
  windowTarget.fire("scroll");
  flush();
}

test("moving to a beat names it in the address and the Overview, even with nothing to scroll", () => {
  reset();
  ws.next();
  ws.next();
  flush();
  windowTarget.fire("scrollend");
  flush();
  assert.deepEqual(current(), ["poll"]);
  assert.equal(lastUrl(), "#" + SUB_ID, "a beat without a sub-title takes the one above it");
});

test("a current beat is named by its sub-title whatever the scroll position says", () => {
  reset();
  const beat = $("#poll");
  const heading = new Element("h3");
  heading.id = "00-poll-title";
  heading.textContent = "Poll title";
  beat.appendChild(heading);
  observers.mutation.callback();
  flush();
  heading.top = 127;
  scrollWithCurrent("#poll");
  assert.deepEqual(spied(), ["#00-poll-title"]);
  assert.equal(lastUrl(), "#00-poll-title");
  beat.removeChild(heading);
  reset();
});

test("a sub-title jumped to inside a beat keeps the name over the beat's first", () => {
  reset();
  const beat = $("#intro");
  const second = new Element("h4");
  second.id = "00-second-title";
  second.textContent = "Second";
  beat.appendChild(second);
  observers.mutation.callback();
  flush();
  goTo("00-second-title");
  flush();
  windowTarget.fire("scrollend");
  flush();
  assert.deepEqual(spied(), ["#00-second-title"]);
  assert.equal(lastUrl(), "#00-second-title");
  beat.removeChild(second);
  reset();
});

test("a current beat in another section names the address and leaves that Overview unmarked", () => {
  reset();
  putInView(FLEET_ACT);
  scrollWithCurrent("#intro");
  assert.ok(tocTargets().includes("06-fleet-one"));
  assert.deepEqual(spied(), []);
  assert.equal(lastUrl(), "#" + SUB_ID);
});

test("a current beat with no sub-title at or above it leaves the section title to name it", () => {
  reset();
  const beat = new Element("div");
  beat.setAttribute("data-ws-beat", "");
  const act = $("#" + FIRST_ACT);
  act.insertBefore(beat, act.firstChild);
  beat.classList.add(CURRENT);
  windowTarget.fire("scroll");
  flush();
  assert.equal(lastUrl(), "#" + $("#" + FIRST_ACT + " h2").id);
  assert.deepEqual(spied(), []);
  act.removeChild(beat);
});

test("with no current beat on show, a beat at its scroll margin counts its first sub-title", () => {
  const cases = [
    ["beat at the margin", 68, "#" + SUB_ID],
    ["beat still below it", 200, undefined]
  ];
  for (const [name, top, hash] of cases) {
    reset();
    $all("h2, h3, h4, " + BEAT).forEach((el) => { el.top = 400; });
    $("#" + SUB_ID).top = 95;
    $("#intro").top = top;
    scrollWithCurrent("");
    assert.deepEqual(spied(), hash ? [hash] : [], name);
  }
  reset();
});

test("a hidden current beat leaves naming to the scroll spy", () => {
  reset();
  $all("h2, h3, h4, " + BEAT).forEach((el) => { el.top = 400; });
  $("#intro").top = $("#" + SUB_ID).top = 60;
  $("#poll").setAttribute("hidden", "");
  scrollWithCurrent("#poll");
  assert.equal(lastUrl(), "#" + SUB_ID);
  $("#poll").removeAttribute("hidden");
  reset();
});

/* ---------- scrolling away from the current beat ---------- */

/* Gives elements a box on screen (innerHeight is 800) until the returned function is called. */
function boxes(entries) {
  const elements = entries.map(([selector, top, bottom]) => {
    const element = $(selector);
    element.getBoundingClientRect = () => ({ top, bottom });
    return element;
  });
  return () => elements.forEach((element) => { delete element.getBoundingClientRect; });
}

function scroll() {
  windowTarget.fire("scroll");
  flush();
}

/* Moves to the second beat by key, then lets that engine scroll finish. */
function moveToPoll() {
  reset();
  ws.next();
  ws.next();
  flush();
  windowTarget.fire("scrollend");
  flush();
  assert.deepEqual(current(), ["poll"]);
}

test("scrolling the current beat off screen clears it", () => {
  const cases = [
    ["above the header", [-500, 52], []],
    ["below the screen", [800, 1100], []],
    ["just showing under the header", [-500, 53], ["poll"]],
    ["just showing at the bottom", [799, 1100], ["poll"]],
    ["taller than the screen", [-900, 2000], ["poll"]]
  ];
  for (const [name, [top, bottom], expected] of cases) {
    moveToPoll();
    const restore = boxes([[".ws-top", 0, 52], ["#poll", top, bottom]]);
    windowTarget.fire("wheel");
    scroll();
    assert.deepEqual(current(), expected, name);
    restore();
  }
});

test("a header that has scrolled away leaves the top of the screen as the edge", () => {
  moveToPoll();
  const restore = boxes([[".ws-top", -300, -248], ["#poll", -200, 10]]);
  scroll();
  assert.deepEqual(current(), ["poll"]);
  restore();
});

test("after clearing, the address and Overview follow the scroll spy", () => {
  moveToPoll();
  $all("h2, h3, h4, " + BEAT).forEach((el) => { el.top = 400; });
  const second = $("#" + SUB_ID + "-2");
  second.top = 60;
  const restore = boxes([["#poll", -500, -100], ["#repeat", 60, 300]]);
  windowTarget.fire("wheel");
  scroll();
  assert.deepEqual(spied(), ["#" + SUB_ID + "-2"]);
  assert.equal(lastUrl(), "#" + SUB_ID + "-2");
  restore();
});

test("a key after clearing picks a beat as with none current, and steps no widget", () => {
  rewind("k-walk");
  at("k-walk");
  flush();
  windowTarget.fire("scrollend");
  const restore = boxes([["#k-walk", 900, 1200]]);
  windowTarget.fire("wheel");
  scroll();
  assert.deepEqual(current(), []);
  press("ArrowRight");
  assert.deepEqual(current(), ["intro"]);
  assert.equal(shownStep("k-walk"), 0);
  restore();
});

test("the engine's own scroll does not clear the beat it is heading for", () => {
  const cases = [
    ["while it moves", () => {}],
    ["after another key releases the spy", () => press("z")],
    ["when the scroll outlasts the spy hold", () => flush()]
  ];
  for (const [name, during] of cases) {
    reset();
    let top = 2000;
    const poll = $("#poll");
    poll.getBoundingClientRect = () => ({ top, bottom: top + 300 });
    ws.next();
    ws.next();
    flush();
    during();
    scroll();
    assert.deepEqual(current(), ["poll"], name);
    top = 60;
    scroll();
    windowTarget.fire("scrollend");
    flush();
    top = 2000;
    scroll();
    assert.deepEqual(current(), [], name + ", then cleared by the reader");
    delete poll.getBoundingClientRect;
  }
});

test("a wheel or swipe that interrupts the engine's scroll can clear the beat", () => {
  for (const gesture of ["wheel", "touchstart"]) {
    reset();
    const restore = boxes([["#poll", 2000, 2300]]);
    ws.next();
    ws.next();
    flush();
    windowTarget.fire(gesture);
    flush();
    scroll();
    assert.deepEqual(current(), [], gesture);
    restore();
  }
});

/* ---------- starting the beat keys from what is on screen (block G7) ---------- */

/* Lays every beat out in page order: those named take the box given, the ones before the first of them are
   above the header (52px) and the rest below the screen (800px). Naming none puts them all above. */
function layout(shown) {
  const header = boxes([[".ws-top", 0, 52]]);
  let reached = false;
  const beats = $all(BEAT);
  beats.forEach((beat) => {
    const named = shown[beat.id];
    reached = reached || Boolean(named);
    const [top, bottom] = named || (reached ? [900, 1200] : [-500, -100]);
    beat.getBoundingClientRect = () => ({ top, bottom });
  });
  return () => {
    header();
    beats.forEach((beat) => { delete beat.getBoundingClientRect; });
  };
}

const KEYS_BOTH_WAYS = ["ArrowRight", "ArrowLeft"];

test("with no beat current either key selects the beat showing most of itself", () => {
  registerKeysAct();
  const cases = [
    ["scrolled to a later section", { "fleet-two": [60, 300] }, "fleet-two"],
    ["starting at the header line", { "fleet-one": [52, 300] }, "fleet-one"],
    ["one ending on screen above one starting on it", { "fleet-one": [-300, 200], "fleet-two": [220, 500] }, "fleet-two"],
    ["a beat taller than the screen", { "fleet-one": [-900, 2000] }, "fleet-one"],
    ["a taller beat with the next one off screen", { "fleet-one": [-900, 800], "fleet-two": [820, 900] }, "fleet-one"],
    ["only the end of a beat showing", { "fleet-one": [-300, 200] }, "fleet-one"],
    ["between beats", { "fleet-two": [900, 1200] }, "fleet-two"],
    ["the top of the page", { intro: [120, 400] }, "intro"],
    ["the top of the page with the first beat below the screen", { intro: [900, 1200] }, "intro"]
  ];
  for (const [name, shown, expected] of cases) {
    for (const key of KEYS_BOTH_WAYS) {
      reset();
      const restore = layout(shown);
      press(key);
      assert.deepEqual(current(), [expected], name + " " + key);
      assert.deepEqual($("#" + expected).scrolled.block, "nearest", name + " " + key);
      restore();
    }
  }
});

const FOOTER_HEIGHT = 37;

/* Puts a footer of the given height at the bottom of an 800px screen until the returned function is called. */
function footer(height) {
  const foot = new Element("footer");
  foot.className = "ws-foot";
  foot.offsetHeight = height;
  foot.getBoundingClientRect = () => ({ top: 800 - height, bottom: 800 });
  document.body.appendChild(foot);
  return () => document.body.removeChild(foot);
}

/* Each case: header bottom, screen height, footer height (0 is hidden), beat boxes and the beat chosen. */
const SCORE_CASES = [
  ["V3 at 1280x800: 240px of a 245px beat over 423px of a 700px one", 83, 800, FOOTER_HEIGHT,
    { "fleet-one": [78, 323], "fleet-two": [340, 1040] }, "fleet-one"],
  ["V3 at 390x844: a nearly whole beat over the top of the next", 0, 844, 0,
    { "fleet-one": [-8, 368], "fleet-two": [728, 1555] }, "fleet-one"],
  ["5px under the header with most of itself showing", 52, 800, 0,
    { "fleet-one": [47, 300], "fleet-two": [320, 1000] }, "fleet-one"],
  ["two whole beats tie, so the earlier one", 52, 800, 0,
    { "fleet-one": [60, 300], "fleet-two": [320, 600] }, "fleet-one"],
  ["a whole beat over one the footer half covers", 52, 800, FOOTER_HEIGHT,
    { "fleet-one": [-300, 150], "fleet-two": [663, 863] }, "fleet-two"],
  ["nothing in the band, only under the footer: the next one down", 52, 800, FOOTER_HEIGHT,
    { "fleet-two": [770, 900] }, "fleet-two"],
  ["the top of the page picks the first beat", 52, 800, FOOTER_HEIGHT,
    { intro: [60, 200], repeat: [220, 400] }, "intro"]
];

test("the starting beat scores the share of itself showing between the header and the footer", () => {
  for (const [name, headerBottom, height, footHeight, shown, expected] of SCORE_CASES) {
    for (const key of KEYS_BOTH_WAYS) {
      reset();
      const restoreBeats = layout(shown);
      const restoreHeader = boxes([[".ws-top", 0, headerBottom]]);
      const removeFooter = footer(footHeight);
      globalThis.innerHeight = height;
      press(key);
      assert.deepEqual(current(), [expected], name + " " + key);
      globalThis.innerHeight = 800;
      removeFooter();
      restoreHeader();
      restoreBeats();
    }
  }
});

test("past the last beat a key selects the last one", () => {
  reset();
  const restore = layout({});
  press("ArrowRight");
  const beats = $all(BEAT).filter((beat) => beat.offsetParent !== null);
  assert.equal(beats[beats.length - 1].classList.contains(CURRENT), true);
  restore();
});

test("the selecting press moves no stepper, and the next one steps or moves from there", () => {
  const cases = [["ArrowRight", ["k-walk", 1]], ["ArrowLeft", ["k-before", 0]]];
  for (const [key, expected] of cases) {
    rewind("k-walk");
    reset();
    const restore = layout({ "k-walk": [-900, 2000] });
    assert.deepEqual(keysAndState([key], "k-walk"), [["k-walk", 0]], key);
    assert.deepEqual(keysAndState([key], "k-walk"), [expected], key);
    assert.equal($("#" + expected[0]).scrolled.block, key === "ArrowLeft" ? "start" : "nearest", key);
    restore();
  }
});

test("a jumped-to heading still decides where the keys start", () => {
  const act = $("#" + FIRST_ACT);
  const heading = new Element("h3");
  heading.id = "00-between-beats";
  heading.textContent = "Between beats";
  const cases = [["ArrowRight", "fleet-one"], ["ArrowLeft", "repeat"]];
  for (const [key, expected] of cases) {
    reset();
    /* Added after the reset, so the scroll spy has not already named it, which would ignore the hash. */
    act.appendChild(heading);
    goTo(heading.id);
    flush();
    assert.deepEqual(current(), [], "the heading is in no beat");
    const restore = layout({ "fleet-two": [60, 300] });
    press(key);
    assert.deepEqual(current(), [expected], key);
    assert.equal($("#" + expected).scrolled.block, "start", key);
    restore();
    act.removeChild(heading);
  }
  reset();
});

/* ---------- rail ---------- */

test("the active section's rail item is scrolled into the rail's view, clear of the footer", () => {
  const rail = $("#ws-rail");
  const item = $('#ws-rail li[data-order="6"]');
  const footer = new Element("footer");
  footer.className = "ws-foot";
  document.body.appendChild(footer);
  const rect = (top, bottom) => () => ({ top, bottom });
  rail.getBoundingClientRect = rect(100, 800);
  const cases = [
    ["below the view", [900, 940], 0, 140, ""],
    ["above the view", [60, 100], 0, -40, ""],
    ["already in view", [300, 340], 0, 0, ""],
    ["under the footer", [770, 810], 50, 60, "50px"]
  ];
  for (const [name, [top, bottom], covered, scrolled, padding] of cases) {
    reset();
    footer.offsetHeight = covered;
    footer.top = 800 - covered;
    item.getBoundingClientRect = rect(top, bottom);
    item.scrolled = undefined;
    rail.scrollTop = 0;
    lookAt(FLEET_ACT);
    assert.equal(rail.scrollTop, scrolled, name);
    assert.equal(rail.styles["padding-bottom"], padding, name);
    assert.equal(item.scrolled, undefined, "the page is not scrolled");
  }
  delete rail.getBoundingClientRect;
  delete item.getBoundingClientRect;
  document.body.removeChild(footer);
  reset();
});

test("the Overview is rebuilt only when the visible headings change", () => {
  reset();
  const panel = $("#ws-toc");
  const first = panel.querySelector("ul");
  observers.mutation.callback();
  observers.mutation.callback();
  flush();
  assert.equal(panel.querySelector("ul"), first, "unchanged headings keep the list");
  $("#intro").hidden = true;
  observers.mutation.callback();
  flush();
  assert.ok(!tocTargets().includes(SUB_ID));
  $("#intro").hidden = false;
  assert.deepEqual(observers.mutation.targets, [$("#ws-main")]);
});

test("with no section visible the Overview is empty", () => {
  reset();
  const sections = $all(".ws-act");
  sections.forEach((a) => { a.hidden = true; });
  try {
    press("o");
    assert.equal($("#ws-toc").innerHTML, "");
  } finally {
    sections.forEach((a) => { a.hidden = false; });
  }
});

/* ---------- API ---------- */

test("the selector is offered only when its code and data are loaded", () => {
  assert.equal(ws.selector(), null);
  assert.equal(ws.select({}), null);
  globalThis.WorkshopSelector = {
    select(descriptor) {
      if (!descriptor.ok) throw new Error("bad descriptor");
      return { profile: "P2" };
    }
  };
  globalThis.WORKSHOP_RULES = {};
  assert.deepEqual(ws.select({ ok: true }), { profile: "P2" });
  assert.deepEqual(ws.select({}), { error: "bad descriptor" });
  delete globalThis.WorkshopSelector;
});

test("a section registered after start-up renders and honours a pending link", () => {
  reset();
  assert.match(BOOT.notice, /08-late-heading/, "the link the page opened with had no target yet");
  goTo(LATE_ID);
  ws.registerAct({ order: 8, track: FLEET, title: "Late", html: "<div data-ws-beat><h3>Late heading</h3></div>" });
  assert.equal($("#act-08").parentElement, $("#ws-main"));
  assert.equal(lastUrl(), "#" + LATE_ID);
  assert.ok($("#ws-rail").innerHTML.includes('href="#act-08"'));
});

/* ---------- beat keys step through a beat's stages first (block K1) ---------- */

const step3 = '<div data-ws-step><h4>1</h4></div><div data-ws-step><h4>2</h4></div><div data-ws-step><h4>3</h4></div>';
const step2 = '<div data-ws-step><h4>1</h4></div><div data-ws-step><h4>2</h4></div>';

/* Registered by the first test that needs it, after the tests above, so that their beat counts are unaffected. */
let keysAct = false;
function registerKeysAct() {
  if (keysAct) { return; }
  keysAct = true;
  ws.registerAct({ order: 9, track: FLEET, title: "Keys", html: `
<div data-ws-beat id="k-before"><p>before</p></div>
<div data-ws-beat data-ws-stepper id="k-walk">${step3}</div>
<div data-ws-beat id="k-pair"><div data-ws-stepper hidden id="k-unshown">${step2}</div>
<div data-ws-stepper id="k-first">${step2}</div><div data-ws-stepper id="k-second">${step2}</div>
<input id="k-input"><button id="k-button">b</button><select id="k-select"></select><a href="#x" id="k-link">x</a></div>
<div data-ws-beat id="k-after"><p>after</p></div>` });
}

const shownStep = (id) => $all("#" + id + " [data-ws-step]").findIndex((s) => s.classList.contains("on"));
const at = (id) => { registerKeysAct(); reset(); $("#" + id).classList.add(CURRENT); };
const rewind = (id) => { registerKeysAct(); $all("#" + id + " .ws-stepmark")[0].click(); };
const keysAndState = (keys, id) => keys.map((key) => {
  assert.equal(press(key).defaultPrevented, true, key);
  return [current()[0], shownStep(id)];
});

test("beat keys step a stepper to its end before changing beat, in both directions", () => {
  rewind("k-walk");
  at("k-walk");
  assert.deepEqual(keysAndState(["ArrowRight", " ", "ArrowRight"], "k-walk"),
    [["k-walk", 1], ["k-walk", 2], ["k-pair", 2]], "first, middle and last step");
  assert.equal(shownStep("k-walk"), 2, "the step is kept after leaving");
  press("ArrowLeft");
  assert.deepEqual(current(), ["k-walk"], "with every stepper in the pair at its start, back changes beat");
  assert.equal(shownStep("k-walk"), 2, "and returning keeps the step");
  assert.deepEqual(keysAndState(["ArrowLeft", "ArrowLeft", "ArrowLeft"], "k-walk"),
    [["k-walk", 1], ["k-walk", 0], ["k-before", 0]]);
});

test("the first stepper on show that can still move takes the key", () => {
  rewind("k-first");
  rewind("k-second");
  at("k-pair");
  const state = () => [shownStep("k-unshown"), shownStep("k-first"), shownStep("k-second")];
  press("ArrowRight");
  assert.deepEqual(state(), [0, 1, 0]);
  press(" ");
  assert.deepEqual(state(), [0, 1, 1]);
  press("ArrowLeft");
  assert.deepEqual(state(), [0, 0, 1], "back also goes to the first that can move");
  press("ArrowLeft");
  assert.deepEqual(state(), [0, 0, 0]);
  assert.deepEqual(current(), ["k-pair"]);
});

test("a stepper inside an inert box is passed over", () => {
  rewind("k-first");
  rewind("k-second");
  at("k-pair");
  $("#k-first").setAttribute("inert", "");
  press("ArrowRight");
  $("#k-first").removeAttribute("inert");
  assert.deepEqual([shownStep("k-first"), shownStep("k-second")], [0, 1]);
});

test("a focused control keeps its own meaning for a beat key", () => {
  rewind("k-first");
  at("k-pair");
  const cases = [["#k-input", "ArrowRight"], ["#k-select", "ArrowRight"], ["#k-button", " "], ["#k-link", " "]];
  for (const [selector, key] of cases) {
    assert.equal(press(key, { target: $(selector) }).defaultPrevented, false, selector);
  }
  assert.equal(shownStep("k-first"), 0);
  assert.deepEqual(current(), ["k-pair"]);
});

test("with no beat current a key moves beats as before and steps nothing", () => {
  rewind("k-walk");
  reset();
  press("ArrowRight");
  assert.deepEqual(current(), ["intro"]);
  assert.equal(shownStep("k-walk"), 0);
});
