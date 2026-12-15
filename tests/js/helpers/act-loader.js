"use strict";
/* Loads a Fleet Commander act file with a stub Workshop and window, so its init can be driven in tests.
   Shared by fleet-05.test.js and fleet-07.test.js (block B0). */
const path = require("node:path");
const { loadEngine } = require("./engine-api");

const ACTS = path.join(__dirname, "..", "..", "..", "docs", "static", "workshop", "acts");
const ACT_PREFIX = "act-";

const registered = {};
const windowHandlers = {};
const { leaver } = loadEngine({ addEventListener: (type, fn) => { windowHandlers[type] = fn; } });
globalThis.Workshop = { registerAct: (def) => { registered[def.id] = def; }, leaver };

/* Requires the act file and returns the definition it registered under its id, such as "act-05". */
function loadAct(file, number) {
  require(path.join(ACTS, file));
  return registered[ACT_PREFIX + number];
}

module.exports = { loadAct, windowHandlers };
