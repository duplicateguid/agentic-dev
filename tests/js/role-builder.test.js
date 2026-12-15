"use strict";
/* Logic of the Pilot coordination acts (block B3): the act 04 role-file builder, plus the act 03
   result-size and tool-overlap visualizer and its exercises. Acts are loaded with a stub
   Workshop and driven through a minimal fake DOM, so no npm dependency is needed. */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { loadEngine } = require("./helpers/engine-api");

const ACTS = path.join(__dirname, "..", "..", "docs", "static", "workshop", "acts");
const GENERIC_TIERS = /\b(fast|efficient|balanced|reasoning|model_tier)\b/i;
const FENCE = "---";
const CLICK = "click";
const CHANGE = "change";
const HAIKU = "haiku";
const SONNET = "sonnet";
const OPUS = "opus";
const LOW = "low";
const MEDIUM = "medium";
const HIGH = "high";
const OK = "ok";
const WARN = "warn";
const INFO = "info";
const ROLE_NAMES = ["researcher", "planner", "implementer"];
const PLAYBOOK_AGENTS = ["reviewer", "coordinator", "block-worker"];
const RIGHT = "right";
const WRONG = "wrong";
const ENTER = "ws-enter";
const FILE_ATTR = "data-ws-file";
const REQUIRED_KEYS = ["name", "description"];
const OPTIONAL_KEYS = ["tools", "model", "effort", "isolation"];
const READ_TOOLS = "Read, Grep, Glob";
const VIA_MCP = "mcp";
const VIA_CLI = "cli";

const { markOption } = loadEngine({});

function loadAct(file) {
  let def = null;
  globalThis.Workshop = { registerAct: (registered) => { def = registered; }, markOption };
  require(path.join(ACTS, file));
  return def;
}

const tools = loadAct("03-tool-integrations.js");
const roles = loadAct("04-coordinated-sessions.js");

function element(attributes = {}) {
  const handlers = {};
  const el = {
    attributes: { ...attributes },
    children: [],
    style: {},
    value: "",
    checked: false,
    textContent: "",
    innerHTML: "",
    classes: new Set(),
    selectors: {},
    lists: {},
    classList: {
      add: (name) => { el.classes.add(name); },
      toggle: (name, on) => (on ? el.classes.add(name) : el.classes.delete(name))
    },
    getAttribute: (name) => (name in el.attributes ? el.attributes[name] : null),
    setAttribute: (name, value) => { el.attributes[name] = String(value); },
    appendChild: (child) => { el.children.push(child); },
    addEventListener: (type, handler) => { handlers[type] = handler; },
    fire: (type) => handlers[type](),
    querySelector: (selector) => el.selectors[selector] || null,
    querySelectorAll: (selector) => el.lists[selector] || []
  };
  return el;
}

/* Splits an agent file into its frontmatter map and body. */
function parseAgentFile(text) {
  const lines = text.split("\n");
  assert.equal(lines[0], FENCE, "frontmatter starts on line 1");
  const end = lines.indexOf(FENCE, 1);
  assert.ok(end > 1, "frontmatter is closed");
  const fields = {};
  for (const line of lines.slice(1, end)) {
    const match = /^([a-z]+): (\S.*)$/.exec(line);
    assert.ok(match, `not a plain "key: value" line: ${line}`);
    assert.doesNotMatch(match[2], /: | #/, `value needs YAML quoting: ${line}`);
    fields[match[1]] = match[2];
  }
  return { fields, body: lines.slice(end + 1).join("\n").trim() };
}

const { lib } = roles;

test("role presets use real models with the agreed efforts", () => {
  const cases = [
    ["researcher", HAIKU, LOW, true],
    ["planner", OPUS, MEDIUM, true],
    ["implementer", SONNET, MEDIUM, false]
  ];
  assert.deepEqual(Object.keys(lib.ROLES), ROLE_NAMES);
  assert.deepEqual(lib.TIERS, [HAIKU, SONNET, OPUS]);
  for (const [role, model, effort, readOnly] of cases) {
    assert.deepEqual(lib.preset(role), { model, effort, readOnly, isolate: false }, role);
  }
});

test("every generated file has name, description and only documented optional keys", () => {
  for (const role of ROLE_NAMES) {
    for (const model of lib.TIERS) {
      for (const effort of lib.EFFORTS) {
        for (const readOnly of [true, false]) {
          for (const isolate of [true, false]) {
            const { fields, body } = parseAgentFile(lib.renderRole(role, { model, effort, readOnly, isolate }));
            const keys = Object.keys(fields);
            const extra = keys.filter((k) => !REQUIRED_KEYS.includes(k) && !OPTIONAL_KEYS.includes(k));
            assert.deepEqual(extra, [], role);
            assert.ok(REQUIRED_KEYS.every((k) => fields[k]), role);
            assert.equal(fields.name, role);
            assert.deepEqual([fields.model, fields.effort], [model, effort]);
            assert.equal("tools" in fields, readOnly, role);
            assert.equal(fields.isolation, isolate ? "worktree" : undefined);
            assert.ok(body.length > 0);
          }
        }
      }
    }
  }
});

test("read-only roles get reading tools only", () => {
  for (const role of ROLE_NAMES) {
    const choice = { ...lib.preset(role), readOnly: true };
    assert.equal(parseAgentFile(lib.renderRole(role, choice)).fields.tools, READ_TOOLS, role);
  }
});

test("the builder offers no role named after a playbook agent", () => {
  for (const name of PLAYBOOK_AGENTS) {
    assert.equal(name in lib.ROLES, false, name);
    assert.doesNotMatch(roles.html, new RegExp(`data-a04-role="${name}"`), name);
  }
});

test("presets pass inspection", () => {
  for (const role of ROLE_NAMES) {
    assert.deepEqual(lib.inspectRole(role, lib.preset(role)).map((f) => f[0]), [OK], role);
  }
});

test("the inspector flags boundary, model and worktree choices", () => {
  const cases = [
    ["implementer", { readOnly: true }, [WARN], /cannot implement/],
    ["planner", { readOnly: false }, [WARN], /should not edit files/],
    ["planner", { model: HAIKU }, [WARN], /Haiku is a risky default/],
    ["researcher", { model: OPUS, effort: HIGH }, [INFO], /rarely needs Opus/],
    ["researcher", { model: OPUS, effort: LOW }, [OK], /Looks sound/],
    ["implementer", { isolate: true }, [INFO], /remote's default branch.*no remote, from local HEAD/],
    ["planner", { model: HAIKU, readOnly: false }, [WARN, WARN], /should not edit/]
  ];
  for (const [role, change, levels, message] of cases) {
    const found = lib.inspectRole(role, { ...lib.preset(role), ...change });
    assert.deepEqual(found.map((f) => f[0]), levels, `${role} ${JSON.stringify(change)}`);
    assert.match(found.map((f) => f[1]).join(" "), message);
  }
});

test("no generic tier name is left in the role builder or its act", () => {
  for (const text of [roles.html, roles.kicker, JSON.stringify(lib.ROLES), roles.init.toString()]) {
    assert.doesNotMatch(text, GENERIC_TIERS);
  }
  const options = [...roles.html.matchAll(/<option>([^<]+)<\/option>/g)].map((m) => m[1]);
  assert.deepEqual(options, [...lib.TIERS, ...lib.EFFORTS]);
});

function builderDom() {
  const box = element();
  const tabs = ROLE_NAMES.map((role) => element({ "data-a04-role": role }));
  box.lists["[data-a04-role]"] = tabs;
  const parts = {};
  for (const name of ["model", "effort", "readonly", "isolate", "file", "preview", "inspect"]) {
    parts[name] = element();
    box.selectors[`[data-a04-${name}]`] = parts[name];
  }
  const root = element();
  root.selectors["[data-a04-builder]"] = box;
  return { root, tabs, parts };
}

test("the builder renders the chosen role and follows its controls", () => {
  const { root, tabs, parts } = builderDom();
  roles.init(root);
  assert.equal(parts.file.attributes[FILE_ATTR], ".claude/agents/researcher.md");
  assert.equal(parts.model.value, HAIKU);
  assert.equal(parts.preview.textContent, lib.renderRole("researcher", lib.preset("researcher")));
  assert.match(parts.inspect.innerHTML, /Inspector: OK/);

  assert.ok(parts.preview.classes.has(ENTER));
  assert.ok(parts.inspect.classes.has(ENTER));

  tabs[1].fire(CLICK);
  assert.equal(parts.file.attributes[FILE_ATTR], ".claude/agents/planner.md");
  assert.deepEqual([parts.model.value, parts.effort.value, parts.readonly.checked], [OPUS, MEDIUM, true]);
  assert.equal(tabs[1].attributes["aria-selected"], "true");
  assert.equal(tabs[0].attributes["aria-selected"], "false");

  parts.model.value = HAIKU;
  parts.model.fire(CHANGE);
  assert.match(parts.preview.textContent, /\nmodel: haiku\n/);
  assert.match(parts.inspect.innerHTML, /Inspector: check this/);

  parts.isolate.checked = true;
  parts.isolate.fire(CHANGE);
  assert.match(parts.preview.textContent, /\nisolation: worktree\n/);
  assert.match(parts.inspect.innerHTML, /Inspector: tip/);
});

test("act inits do nothing without their widgets", () => {
  roles.init(element());
  tools.init(element());
});

const { describeResult, describeOverlap, SIZES } = tools.lib;

test("result size decides what reaches context, per route", () => {
  const cases = [
    [VIA_MCP, 2000, false, 2000, /roughly 500 tokens.*later turns\.$/],
    [VIA_MCP, 40000, false, 40000, /later turns\.$/],
    [VIA_MCP, 45000, false, 45000, /warns about it/],
    [VIA_MCP, 50000, false, 50000, /warns about it/],
    [VIA_MCP, 50001, true, 0, /Claude gets the file path/],
    [VIA_MCP, 400000, true, 0, /Saved to a file/],
    [VIA_CLI, 30000, false, 30000, /later turns\.$/],
    [VIA_CLI, 30001, true, 2000, /preview of about 2000 characters/],
    [VIA_CLI, 45000, true, 2000, /Saved to a file/]
  ];
  for (const [via, chars, saved, inContext, text] of cases) {
    const result = describeResult(via, chars);
    assert.deepEqual([result.saved, result.inContext], [saved, inContext], `${via} ${chars}`);
    assert.match(result.text, text, `${via} ${chars}`);
  }
});

test("overlap advice grows with the number of look-alike tools", () => {
  const cases = [
    [1, /Nothing to confuse/],
    [2, /^2 look-alike.*Name the one you mean/],
    [4, /^4 look-alike.*Switch off the servers/]
  ];
  for (const [servers, text] of cases) {
    assert.match(describeOverlap(servers), text, String(servers));
  }
});

test("the visualizer's sizes match its buttons", () => {
  for (const size of SIZES) {
    assert.ok(tools.html.includes(`>${size.label}</button>`), size.label);
  }
});

function chartDom() {
  const box = element();
  const groups = {
    via: [VIA_MCP, VIA_CLI],
    size: ["0", "1", "2"],
    servers: ["1", "2", "4"]
  };
  const buttons = {};
  for (const [name, values] of Object.entries(groups)) {
    const attr = `data-a03-${name}`;
    buttons[name] = values.map((value) => element({ [attr]: value }));
    box.lists[`[${attr}]`] = buttons[name];
  }
  const parts = {};
  for (const name of ["result", "bar", "overlap"]) {
    parts[name] = element();
    box.selectors[`[data-a03-${name}]`] = parts[name];
  }
  return { box, buttons, parts };
}

test("the visualizer redraws when a choice changes", () => {
  const { box, buttons, parts } = chartDom();
  const root = element();
  root.selectors["[data-a03-chart]"] = box;
  tools.init(root);
  assert.equal(parts.bar.style.transform, "scaleX(1)");
  assert.match(parts.result.textContent, /All of it enters context/);

  buttons.via[1].fire(CLICK);
  assert.match(parts.result.textContent, /preview/);
  assert.equal(parts.bar.style.transform, `scaleX(${2000 / SIZES[1].chars})`);
  assert.equal(buttons.via[1].attributes["aria-pressed"], "true");
  assert.equal(buttons.via[0].attributes["aria-pressed"], "false");
  assert.ok(buttons.via[1].classes.has("on"));

  buttons.size[2].fire(CLICK);
  assert.match(parts.result.textContent, /Saved to a file/);

  buttons.servers[2].fire(CLICK);
  assert.match(parts.overlap.textContent, /^4 look-alike/);
});

function sortDom() {
  const host = element();
  const score = element();
  const root = element();
  root.selectors["[data-a03-cards]"] = host;
  root.selectors["[data-a03-score]"] = score;
  return { root, host, score };
}

/* A card row holds its prompt, its option buttons and its feedback. */
const optionsOf = (row) => row.children[1].children;
const feedbackOf = (row) => row.children[2].textContent;

const marksOf = (button) => button.children.map((c) => c.textContent).join("");

test("the card sort scores the first answer only and marks the right one", () => {
  const { root, host, score } = sortDom();
  globalThis.document = { createElement: () => element() };
  tools.init(root);
  assert.equal(host.children.length, 10);
  assert.equal(score.textContent, "0 / 10");

  const first = host.children[0];
  optionsOf(first)[0].fire(CLICK);
  assert.equal(score.textContent, "1 / 10");
  assert.match(feedbackOf(first), /^✓ /);
  assert.ok(optionsOf(first)[0].classes.has(RIGHT));
  assert.equal(marksOf(optionsOf(first)[0]), " ✓ Correct");
  optionsOf(first)[1].fire(CLICK);
  assert.equal(score.textContent, "1 / 10");

  const second = host.children[1];
  optionsOf(second)[0].fire(CLICK);
  assert.equal(score.textContent, "1 / 10");
  assert.match(feedbackOf(second), /^✗ Not quite\. Use Skill: Long and only sometimes needed/);
  const cases = [[optionsOf(second)[0], WRONG, " ✗ Not quite"], [optionsOf(second)[1], RIGHT, " ✓ Correct"]];
  for (const [button, kind, text] of cases) {
    assert.ok(button.classes.has(kind), kind);
    assert.equal(button.className, "ws-choice");
    assert.equal(marksOf(button), text);
  }
  delete globalThis.document;
});

test("each card announces its feedback politely", () => {
  const { root, host } = sortDom();
  globalThis.document = { createElement: () => element() };
  tools.init(root);
  for (const row of host.children) {
    assert.equal(row.children[2].getAttribute("aria-live"), "polite");
  }
  delete globalThis.document;
});

test("the card sort takes its marks and mark styles from the engine", () => {
  assert.doesNotMatch(tools.html, /button\.ws-choice\.(right|wrong)/);
  assert.match(tools.html, /\.a03-sort button\.ws-choice::before\{content:none\}/);
  assert.match(tools.html, /\.a03-sort button\.ws-choice\{[^}]*width:auto/);
});

test("the card sort and the checklist carry the engine's kind label", () => {
  for (const title of ["Exercise: sort the card", "Pilot midpoint checkpoint"]) {
    const beat = `<div data-ws-beat class="ws-interactive">\n  <span class="ws-kind">Check</span>\n  <h3>${title}</h3>`;
    assert.ok(tools.html.includes(beat), title);
  }
});

test("the role builder names its file only in the code block's header", () => {
  assert.match(roles.html, /data-ws-file="\.claude\/agents\/researcher\.md" data-a04-file>/);
  assert.doesNotMatch(roles.html, /data-a04-path|&lt;role&gt;\.md/);
});

test("every sort option is the answer to some card", () => {
  const { root, host } = sortDom();
  globalThis.document = { createElement: () => element() };
  tools.init(root);
  const answers = new Set();
  for (const row of host.children) {
    optionsOf(row)[0].fire(CLICK);
    const marked = optionsOf(row).findIndex((b) => b.classes.has(RIGHT));
    answers.add(marked);
  }
  delete globalThis.document;
  assert.equal(answers.size, optionsOf(host.children[0]).length);
});

test("the midpoint checklist reports progress and completion", () => {
  const boxes = [element(), element()];
  const list = element();
  list.lists.input = boxes;
  const status = element();
  const root = element();
  root.selectors["[data-a03-check]"] = list;
  root.selectors["[data-a03-check-status]"] = status;
  tools.init(root);
  assert.equal(status.textContent, "0 of 2 done.");
  for (const box of boxes) {
    box.checked = true;
    box.fire(CHANGE);
  }
  assert.match(status.textContent, /Pilot midpoint reached/);
});

const unescapeAttr = (text) => text.replace(/&lt;/g, "<").replace(/&quot;/g, "\"").replace(/&amp;/g, "&");
const longestLines = (text) => text.split("\n").length;

test("the role preview reserves the height of every role's longest file", () => {
  const sizers = [...roles.html.matchAll(/data-a04-size="([^"]*)"><\/code>/g)].map((m) => unescapeAttr(m[1]));
  assert.equal(sizers.length, ROLE_NAMES.length);
  ROLE_NAMES.forEach((role, i) => {
    assert.equal(sizers[i], lib.renderRole(role, { ...lib.preset(role), readOnly: true, isolate: true }), role);
    for (const isolate of [true, false]) {
      assert.ok(longestLines(lib.renderRole(role, { ...lib.preset(role), isolate })) <= longestLines(sizers[i]), role);
    }
  });
});

test("the inspector reserves the height of every set of findings", () => {
  const { root, tabs, parts } = builderDom();
  roles.init(root);
  const reserved = (html) => roles.html.includes(`<div aria-hidden="true">${html}</div>`);
  for (const [i] of ROLE_NAMES.entries()) {
    tabs[i].fire(CLICK);
    for (const model of lib.TIERS) {
      for (const effort of lib.EFFORTS) {
        for (const flags of [[false, false], [false, true], [true, false], [true, true]]) {
          parts.model.value = model;
          parts.effort.value = effort;
          [parts.readonly.checked, parts.isolate.checked] = flags;
          parts.model.fire(CHANGE);
          assert.ok(reserved(parts.inspect.innerHTML), parts.inspect.innerHTML);
        }
      }
    }
  }
});

test("the visualizer's cards reserve every text they can show", () => {
  const texts = [VIA_MCP, VIA_CLI].flatMap((via) => SIZES.map((size) => describeResult(via, size.chars).text))
    .concat([1, 2, 4].map(describeOverlap));
  for (const text of texts) {
    assert.ok(tools.html.includes(`<p aria-hidden="true">${text}</p>`), text);
  }
});

test("the result meter moves on the shared tokens", () => {
  assert.match(tools.html, /transition:transform var\(--ws-t\) var\(--ws-ease\)\}/);
});
