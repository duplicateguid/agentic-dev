"use strict";
/* The real engine's API for the act tests: assets/workshop.js loaded against a stub window, without starting the
   page. Timers are bound late, so a test's mocked timers reach the engine. */
const path = require("node:path");

const ENGINE = path.join(__dirname, "..", "..", "..", "docs", "static", "workshop", "assets", "workshop.js");

function loadEngine(window) {
  window.setTimeout = (fn, ms) => setTimeout(fn, ms);
  window.clearTimeout = (id) => clearTimeout(id);
  globalThis.window = window;
  globalThis.document = { readyState: "loading", addEventListener: () => {} };
  require(ENGINE);
  delete globalThis.document;
  return window.Workshop;
}

module.exports = { loadEngine };
