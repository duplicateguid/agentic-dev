/* Section 03 (pilot) — MCP servers vs. a CLI plus a skill, and what tool results cost.
   Product behaviour below was checked against the pages cited at the foot of the act (December 2026). */
(function () {
  "use strict";

  var CHARS_PER_TOKEN = 4;
  /* Claude Code defaults for a successful text result. */
  var LIMITS = {
    mcpWarnTokens: 10000,
    mcpMaxTokens: 25000,
    mcpMaxChars: 50000,
    bashInlineChars: 30000,
    bashPreviewChars: 2000
  };
  var VIA_MCP = "mcp";
  var VIAS = [VIA_MCP, "cli"];
  var SERVER_COUNTS = [1, 2, 4];
  var SIZES = [
    { label: "20 rows, 3 fields", chars: 2000 },
    { label: "200 rows, every field", chars: 45000 },
    { label: "No limit: everything", chars: 400000 }
  ];
  var METER_FULL_CHARS = SIZES[1].chars;

  function approxTokens(chars) { return Math.round(chars / CHARS_PER_TOKEN); }

  function overCap(via, chars) {
    if (via !== VIA_MCP) { return chars > LIMITS.bashInlineChars; }
    return chars > LIMITS.mcpMaxChars || approxTokens(chars) > LIMITS.mcpMaxTokens;
  }

  /* What a result of this size does to the context window, by route. */
  function describeResult(via, chars) {
    if (overCap(via, chars)) {
      var preview = via === VIA_MCP ? 0 : LIMITS.bashPreviewChars;
      var gets = preview ? "a preview of about " + preview + " characters and the file path" : "the file path";
      return { saved: true, inContext: preview, text: "Saved to a file. Claude gets " + gets +
        ", then has to read or search that file, which costs context again." };
    }
    var tokens = approxTokens(chars);
    var warning = via === VIA_MCP && tokens > LIMITS.mcpWarnTokens ?
      " Claude Code warns about it in the transcript viewer, but keeps it." : "";
    return { saved: false, inContext: chars, text: "All of it enters context, roughly " + tokens +
      " tokens, and is sent again on later turns." + warning };
  }

  /* How many look-alike tools answer one request, and what to do about it. */
  function describeOverlap(servers) {
    if (servers <= 1) { return "One search tool fits the request. Nothing to confuse."; }
    var lead = servers + " look-alike search tools fit the same request. Deferring their schemas saves context " +
      "but does not make them easier to tell apart. ";
    return lead + (servers === 2 ?
      "Name the one you mean in CLAUDE.md or in your prompt." :
      "Switch off the servers this task does not need, in /mcp.");
  }

  var OPTS = ["CLAUDE.md or rule", "Skill", "Subagent", "Hook", "CLI + skill", "MCP server"];
  var CARDS = [
    ["Every pull request title must follow the team's convention.", 0, "A short rule that always applies: put it in CLAUDE.md."],
    ["A 40-step procedure for triaging an unfamiliar CI failure.", 1, "Long and only sometimes needed: a skill loads it on demand."],
    ["A reviewer that must not see how the author got there.", 2, "Needs its own context: a subagent."],
    ["Never allow a force-push to a shared branch.", 3, "Must never happen: a hook can deny it."],
    ["Look up a GitHub issue now and then; gh is already signed in.", 4, "A bounded CLI call plus a skill avoids another server."],
    ["Keep functions below the team's agreed complexity threshold.", 0, "A standing coding standard: CLAUDE.md or a rule."],
    ["Work with a hosted service that has no CLI, with sign-in handled for you.", 5, "No CLI to lean on and managed authentication: an MCP server."],
    ["Run a cheap read-only scout on a different model.", 2, "Own model and context: a subagent."],
    ["Block writes to externally owned test folders in one repository.", 3, "A project-level hook enforces it."],
    ["Steps for preparing a quarterly documentation release.", 1, "Niche and occasional: a skill."]
  ];
  var CHECK_DONE = "✓ Pilot midpoint reached — on to Section 04.";
  var WRONG_LEAD = "✗ Not quite. Use ";
  /* The label the engine adds to its own interactive beats; the sort and the checklist are wired here. */
  var KIND_BADGE = '<span class="ws-kind">Check</span>';

  function press(buttons, chosen) {
    buttons.forEach(function (b, i) {
      b.classList.toggle("on", i === chosen);
      b.setAttribute("aria-pressed", String(i === chosen));
    });
  }

  function wireChoice(box, attr, onPick) {
    var buttons = box.querySelectorAll("[" + attr + "]");
    buttons.forEach(function (b, i) {
      b.addEventListener("click", function () { press(buttons, i); onPick(b.getAttribute(attr)); });
    });
  }

  function wireChart(root) {
    var box = root.querySelector("[data-a03-chart]");
    if (!box) { return; }
    var pick = { via: VIA_MCP, size: 1, servers: 1 };
    function part(name) { return box.querySelector("[data-a03-" + name + "]"); }
    function render() {
      var result = describeResult(pick.via, SIZES[pick.size].chars);
      part("result").textContent = result.text;
      part("bar").style.transform = "scaleX(" + Math.min(1, result.inContext / METER_FULL_CHARS) + ")";
      part("overlap").textContent = describeOverlap(pick.servers);
    }
    wireChoice(box, "data-a03-via", function (v) { pick.via = v; render(); });
    wireChoice(box, "data-a03-size", function (v) { pick.size = Number(v); render(); });
    wireChoice(box, "data-a03-servers", function (v) { pick.servers = Number(v); render(); });
    render();
  }

  function buildCard(card, index, answer) {
    var row = document.createElement("div");
    row.className = "ws-card a03-sort";
    var prompt = document.createElement("p");
    prompt.textContent = (index + 1) + ". " + card[0];
    var opts = document.createElement("div");
    opts.className = "ws-options a03-opts";
    var feedback = document.createElement("small");
    feedback.className = "ws-feedback";
    feedback.setAttribute("aria-live", "polite");
    var done = false;
    OPTS.forEach(function (label, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ws-choice";
      b.textContent = label;
      b.addEventListener("click", function () {
        if (done) { return; }
        done = true;
        var ok = i === card[1];
        Workshop.markOption(b, ok);
        if (!ok) { Workshop.markOption(opts.children[card[1]], true); }
        feedback.textContent = (ok ? "✓ " : WRONG_LEAD + OPTS[card[1]] + ": ") + card[2];
        answer(ok);
      });
      opts.appendChild(b);
    });
    row.appendChild(prompt);
    row.appendChild(opts);
    row.appendChild(feedback);
    return row;
  }

  function wireCards(root) {
    var host = root.querySelector("[data-a03-cards]");
    if (!host) { return; }
    var score = root.querySelector("[data-a03-score]");
    var right = 0;
    function show() { score.textContent = right + " / " + CARDS.length; }
    function answer(ok) { if (ok) { right += 1; } show(); }
    CARDS.forEach(function (card, i) { host.appendChild(buildCard(card, i, answer)); });
    show();
  }

  /* Every text the visualizer can show, so its cards keep the height of the longest. */
  function resultTexts() {
    var texts = [];
    VIAS.forEach(function (via) {
      SIZES.forEach(function (size) { texts.push(describeResult(via, size.chars).text); });
    });
    return texts;
  }

  function sizerHtml(texts) {
    return texts.map(function (t) { return '<p aria-hidden="true">' + t + "</p>"; }).join("");
  }

  function wireChecklist(root) {
    var list = root.querySelector("[data-a03-check]");
    if (!list) { return; }
    var boxes = list.querySelectorAll("input");
    var status = root.querySelector("[data-a03-check-status]");
    function update() {
      var n = 0;
      boxes.forEach(function (b) { if (b.checked) { n += 1; } });
      status.textContent = n === boxes.length ? CHECK_DONE : n + " of " + boxes.length + " done.";
    }
    boxes.forEach(function (b) { b.addEventListener("change", update); });
    update();
  }

  Workshop.registerAct({
    id: "act-03",
    order: 3,
    track: "pilot",
    title: "MCP servers vs. CLIs with a skill",
    kicker: "Reach external systems and keep their output out of the way",
    minutes: 7,
    optional: false,
    lib: { LIMITS: LIMITS, SIZES: SIZES, describeResult: describeResult, describeOverlap: describeOverlap },
    html: String.raw`
<style>
.a03-opts{display:flex;flex-wrap:wrap;gap:.4rem;margin:.3rem 0}
.a03-sort{margin-bottom:.5rem}
.a03-sort p{margin:0 0 .4rem}
.a03-sort button.ws-choice{display:inline-block;width:auto;padding-left:.8rem}
.a03-sort button.ws-choice::before{content:none}
.a03-check label{display:block;min-height:44px;padding:.4rem 0}
.a03-meter{height:10px;background-color:var(--line);overflow:hidden}
.a03-meter i{display:block;height:100%;background-color:var(--ws-track-pilot);transform-origin:left;transform:scaleX(0);transition:transform var(--ws-t) var(--ws-ease)}
.a03-stack{display:grid;grid-template-columns:minmax(0,1fr)}
.a03-stack > *{grid-area:1/1;min-width:0}
.a03-stack > [aria-hidden]{visibility:hidden}
</style>

<div data-ws-beat>
  <h3>Two ways out of the repository</h3>
  <p>Sooner or later Claude needs something outside your files: an issue, a build log, a database. You have two common routes:</p>
  <ul>
    <li><b>An MCP server</b> speaks the Model Context Protocol and gives Claude typed tools for that system. The server handles the connection and sign-in.</li>
    <li><b>A CLI plus a skill</b>: Claude runs a command you already have, such as <code>gh</code>, in Bash. A short skill says which commands to use and how to bound them.</li>
  </ul>
  <div class="ws-callout ws-kind-idea ws-track-pilot"><b class="h">The idea</b>Context is Claude's working memory. Both routes are cheap to leave switched on. What fills the window is what the tools <i>send back</i>.</div>
</div>

<div data-ws-beat>
  <h3>Side by side</h3>
  <table>
    <thead><tr><th></th><th>MCP server</th><th>CLI + skill</th></tr></thead>
    <tbody>
      <tr><th scope="row">Idle context</th><td>Tool names and server instructions. Full tool schemas are deferred until Claude needs one (tool search, on by default)</td><td>The skill's description. A CLI adds no per-tool listing</td></tr>
      <tr><th scope="row">Sign-in</th><td>Handled by the server connection; check it in <code>/mcp</code></td><td>Whatever the CLI already uses on your machine</td></tr>
      <tr><th scope="row">Who else can use it</th><td>Any MCP client</td><td>You, your CI scripts and Claude, through the same commands</td></tr>
      <tr><th scope="row">Reach for it when</th><td>There is no good CLI, or you want typed operations and managed sign-in</td><td>A good CLI exists: <code>gh</code>, <code>aws</code>, <code>gcloud</code></td></tr>
    </tbody>
  </table>
  <p>Anthropic's cost guide calls CLI tools lighter on context than MCP servers, because they add no per-tool listing. Tool search can also be off (<code>ENABLE_TOOL_SEARCH=false</code>, some older models and deployments), and then every schema loads up front, so check rather than assume.</p>
</div>

<div data-ws-beat>
  <h3>Look before you tune: /mcp and /context</h3>
  <p>To connect a remote server, run this in your shell, with the server's own name and URL:</p>
<pre data-ws-copy data-ws-kind="shell">claude mcp add --transport http &lt;name&gt; &lt;url&gt;</pre>
  <p>Inside a session, <code>/mcp</code> lists each server with its status and tool count, and lets you switch one off without losing its configuration:</p>
<pre data-ws-copy data-ws-kind="prompt">/mcp</pre>
  <p><code>/context</code> shows what is filling the window. With <code>all</code> it lists the tokens used by each loaded MCP tool:</p>
<pre data-ws-copy data-ws-kind="prompt">/context all</pre>
</div>

<div data-ws-beat>
  <h3>The CLI route: a skill that bounds the output</h3>
  <p>Save this as a skill of its own. Claude sees the description from the start and loads the body only when it is needed. <code>allowed-tools</code> pre-approves those commands while the skill is in use; it does not block anything else.</p>
<pre data-ws-copy data-ws-kind="file" data-ws-file=".claude/skills/issue-lookup/SKILL.md">---
name: issue-lookup
description: Look up GitHub issues and CI runs with the gh CLI. Use when a task mentions an issue number or a failing build.
allowed-tools: Bash(gh issue view *) Bash(gh issue list *) Bash(gh run list *)
---

Ask only for the fields you need and cap every list.

- gh issue view NUMBER --json title,body,state
- gh issue list --search "TERMS" --limit 10 --json number,title
- gh run list --limit 5 --json databaseId,status,conclusion</pre>
</div>

<div data-ws-beat>
  <h3>Worked example: a knowledge base</h3>
  <p>OpenViking is a local knowledge base that carries findings between sessions, and it ships an MCP server. The playbook's optional knowledge-base pack does not register it: it uses the <code>ov</code> command line with an <code>openviking</code> skill and a short rule. Here is what that route cost in context:</p>
  <table>
    <thead><tr><th>Part</th><th>Roughly</th><th>When you pay it</th></tr></thead>
    <tbody>
      <tr><th scope="row">Rule</th><td>750 tokens</td><td>Always loaded</td></tr>
      <tr><th scope="row">Skill</th><td>2,300 tokens</td><td>On demand, when the skill is used</td></tr>
      <tr><th scope="row">Command output</th><td>100K tokens in total across 19 session families</td><td>Each time <code>ov</code> returns results</td></tr>
    </tbody>
  </table>
  <p>The output is the large number, the same lesson as the idea above. The pack is optional: nothing else in this workshop needs it.</p>
  <p><small>Approximate figures from one machine over three days; time saved was not measured.</small></p>
</div>

<div data-ws-beat data-a03-chart>
  <h3>Visualizer: unbounded output and overlapping tools</h3>
  <p>Ask the same question two ways and watch what reaches the context window.</p>
  <p><b>Route</b></p>
  <div class="ws-options a03-opts">
    <button type="button" class="on" aria-pressed="true" data-a03-via="mcp">MCP tool</button>
    <button type="button" aria-pressed="false" data-a03-via="cli">CLI in Bash</button>
  </div>
  <p><b>What you asked for</b></p>
  <div class="ws-options a03-opts">
    <button type="button" aria-pressed="false" data-a03-size="0">20 rows, 3 fields</button>
    <button type="button" class="on" aria-pressed="true" data-a03-size="1">200 rows, every field</button>
    <button type="button" aria-pressed="false" data-a03-size="2">No limit: everything</button>
  </div>
  <p><b>Enabled servers that each offer a search tool</b></p>
  <div class="ws-options a03-opts">
    <button type="button" class="on" aria-pressed="true" data-a03-servers="1">1</button>
    <button type="button" aria-pressed="false" data-a03-servers="2">2</button>
    <button type="button" aria-pressed="false" data-a03-servers="4">4</button>
  </div>
  <div class="ws-grid">
    <div class="ws-card">Result in context<div class="a03-meter"><i data-a03-bar></i></div><div class="a03-stack"><p data-a03-result aria-live="polite"></p>${sizerHtml(resultTexts())}</div></div>
    <div class="ws-card">Choosing a tool<div class="a03-stack"><p data-a03-overlap aria-live="polite"></p>${sizerHtml(SERVER_COUNTS.map(describeOverlap))}</div></div>
  </div>
  <p><small>Row sizes are illustrative and tokens assume about 4 characters each. The limits are Claude Code's defaults for successful text results: an MCP result over 25,000 tokens or 50,000 characters goes to a file (a warning shows above 10,000 tokens, and a server can raise its own tool's character limit); Bash output over about 30,000 characters goes to a file with a short preview.</small></p>
  <div class="ws-callout ws-kind-idea ws-track-pilot"><b class="h">The takeaway</b>The caps are a safety net, not a budget. The costly case is the middle one: big enough to hurt, small enough to stay. Bound the request at the source with a limit, a field list or paging.</div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>A teammate has eight MCP servers enabled "just in case". Claude keeps picking the wrong search tool and loses the thread halfway through a task.</p>
  <button>Reveal</button>
  <div data-ws-answer>Run <code>/context all</code> to see what is really filling the window: with schemas deferred, large results are a likelier culprit than idle servers. Ask for bounded output, switch off the servers this task does not need in <code>/mcp</code>, and say in CLAUDE.md which tool searches which system. Where a good CLI exists, replace the server with it and a short skill.</div>
</div>

<div data-ws-beat class="ws-interactive">
  ${KIND_BADGE}
  <h3>Exercise: sort the card</h3>
  <p>For each scenario, pick what you would reach for. Your score updates as you go.</p>
  <div data-a03-cards></div>
  <p><b data-a03-score aria-live="polite"></b> <small>(this session only)</small></p>
</div>

<div data-ws-beat class="ws-interactive">
  ${KIND_BADGE}
  <h3>Pilot midpoint checkpoint</h3>
  <p>Before you split the work across agents, you should have <b>fixed one bug end to end in a single Claude Code session, with an objective check and your own review of the diff</b>. Tick as you go (not saved — clears on reload):</p>
  <div class="a03-check" data-a03-check>
    <label><input type="checkbox"> Fixed the easy bug in <code>practice/easy/</code>, or a small real one, until its test passed (<code>task practice:test</code>)</label>
    <label><input type="checkbox"> Gave Claude a check it could run (failing test, lint, build) rather than a longer prompt</label>
    <label><input type="checkbox"> Used <code>/clear</code> when the context drifted or the task changed</label>
    <label><input type="checkbox"> Moved a rule you kept repeating into <code>CLAUDE.md</code> or <code>.claude/rules/</code></label>
    <label><input type="checkbox"> Checked <code>/context</code> and <code>/mcp</code>, and bounded any large output</label>
    <label><input type="checkbox"> Read the diff yourself, ran the repository's own validation and committed</label>
  </div>
  <p class="ws-mark" data-a03-check-status aria-live="polite"></p>
  <div class="ws-callout ws-kind-next ws-track-pilot"><b class="h">Next</b>Section 04 finishes Pilot: one parent session, with separate research, planning, implementation and review subagents.</div>
  <p><small>Sources, checked December 2026: <a href="https://code.claude.com/docs/en/mcp" target="_blank" rel="noopener">MCP</a>, <a href="https://code.claude.com/docs/en/costs" target="_blank" rel="noopener">costs</a>, <a href="https://code.claude.com/docs/en/features-overview" target="_blank" rel="noopener">features overview</a>, <a href="https://code.claude.com/docs/en/skills" target="_blank" rel="noopener">skills</a>, <a href="https://code.claude.com/docs/en/commands" target="_blank" rel="noopener">commands</a>, <a href="https://code.claude.com/docs/en/tools-reference" target="_blank" rel="noopener">tools reference</a>.</small></p>
</div>
`,
    init: function (root) {
      wireChart(root);
      wireCards(root);
      wireChecklist(root);
    }
  });
})();
