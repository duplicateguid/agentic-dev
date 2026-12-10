/* Section 03 (pilot) — tool protocols, CLIs and context cost. */
Workshop.registerAct({
  id: "act-03",
  order: 3,
  track: "pilot",
  title: "Tool protocols vs. CLIs",
  kicker: "Reach external systems without paying for every integration on every turn",
  minutes: 7,
  optional: false,
  html: String.raw`
<div data-ws-beat>
  <h3>The problem: tools you pay for before you use them</h3>
  <p>Your agent needs to reach external systems — a work tracker, CI service, source host or messaging platform. Two common patterns have different <i>loading rules</i>:</p>
  <ul>
    <li><b>A tool-protocol server</b>, such as an MCP server, exposes typed tools to the agent. Depending on the client, enabled tool schemas and instructions may occupy context from the first turn.</li>
    <li><b>A CLI plus on-demand guidance</b> keeps only a short playbook description visible until a request matches; the playbook then teaches the agent which commands and output bounds to use.</li>
  </ul>
  <div class="ws-callout ws-track-pilot"><b class="h">The idea</b>Context is the agent's working memory. Anything loaded "just in case" can push out what the task needs — but context is only one trade-off. Typed tools, authentication, consistency and human reuse matter too.</div>
</div>

<div data-ws-beat>
  <h3>Side by side — capabilities, not a universal winner</h3>
  <table>
    <thead><tr><th></th><th>Tool-protocol server</th><th>CLI + on-demand playbook</th></tr></thead>
    <tbody>
      <tr><td>Idle context</td><td>Enabled schemas may be loaded every turn; measure your client</td><td>Usually one short description until selected</td></tr>
      <tr><td>Tool routing</td><td>Typed schemas help calls; overlapping tools across servers can confuse selection</td><td>Commands are flexible, but the playbook must make selection and flags explicit</td></tr>
      <tr><td>Output</td><td>Structured responses are convenient; large result objects still need bounds</td><td>Can require explicit fields and limits; easy to pipe and summarize</td></tr>
      <tr><td>Reliability</td><td>Server lifecycle and session auth need monitoring</td><td>CLI auth and versioning need monitoring; commands are restartable</td></tr>
      <tr><td>Reuse</td><td>Any compatible agent client can use the same typed capability</td><td>Humans, CI scripts and agents can use the same interface</td></tr>
      <tr><td>Best fit</td><td>Frequently used, well-scoped typed operations or systems without a good CLI</td><td>Occasional workflows, scriptable operations, or where bounded shell output is valuable</td></tr>
    </tbody>
  </table>
  <p>Prefer the smallest enabled integration set that serves the current work. Whichever pattern you choose, require bounded output. These commands are <b>illustrative shapes</b>, not tools you need to install:</p>
<pre data-ws-copy><span class="code-comment"># select fields, filter early, and cap results</span>
ci builds list --json --fields id,status,url --max 20
work-items search "export timeout" --json --limit 20</pre>
</div>

<div data-ws-beat data-a2-mcp>
  <h3>Visualizer: the "too many tools" pitfall</h3>
  <p>Pick how many tool servers are enabled. Watch the possible context cost <b>before you type a word</b>.</p>
  <div class="ws-options" data-a2-mcp-opts style="display:flex;flex-wrap:wrap;gap:.4rem">
    <button data-a2-n="0">0 servers (CLI + playbook)</button>
    <button data-a2-n="1">2 servers</button>
    <button data-a2-n="2">5 servers</button>
    <button data-a2-n="3">10 servers</button>
  </div>
  <div class="ws-grid" style="margin-top:.8rem">
    <div class="ws-card">Turn-0 schema cost <small>(if loaded every turn)</small><div style="font-size:1.6em;font-weight:700" data-a2-tax></div><div style="height:10px;background:var(--line);border-radius:5px;overflow:hidden"><i data-a2-taxbar style="display:block;height:100%;transform:scaleX(0);transform-origin:left;transition:transform .3s"></i></div></div>
    <div class="ws-card">Tool-collision risk<div style="font-size:1.6em;font-weight:700" data-a2-risk></div><div style="height:10px;background:var(--line);border-radius:5px;overflow:hidden"><i data-a2-riskbar style="display:block;height:100%;transform:scaleX(0);transform-origin:left;transition:transform .3s"></i></div></div>
    <div class="ws-card">What to watch<div style="margin-top:.3rem" data-a2-shape></div></div>
  </div>
  <p data-a2-caption style="margin-top:.6rem"></p>
  <p><small>Token figures are illustrative orders of magnitude, not measurements of a specific server or client. Some clients defer or cache schema loading; verify your own setup.</small></p>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>A teammate has eight tool servers enabled "just in case" and complains the agent keeps picking the wrong search tool and forgets instructions halfway through a task.</p>
  <button>Reveal</button>
  <div data-ws-answer>Disable integrations the current task does not need, then measure again. Each enabled server can add schema cost and overlapping tool names, so routing gets worse and useful context gets pushed out. Compare a well-bounded CLI workflow where one exists; keep a typed server when its interface, lifecycle or reuse benefits win. Also inspect raw responses: an unbounded response can dilute context even when the initial schema is cheap.</div>
</div>

<div data-ws-beat data-a2-sort>
  <h3>Exercise: sort the card</h3>
  <p>For each scenario, pick the primitive you would reach for. Your score updates as you go.</p>
  <div data-a2-cards></div>
  <p><b data-a2-score>0 / 10</b></p>
</div>

<div data-ws-beat>
  <h3>Track I graduation checklist</h3>
  <p>You are ready for Track II when you have <b>completed one real task or bug end-to-end with a terminal-based coding agent, objective verification and your own diff review</b>. Tick as you go (not saved — clears on reload):</p>
  <div data-a2-check>
    <label><input type="checkbox"> Picked a small, real task or bug with a clear done-check</label><br>
    <label><input type="checkbox"> Gave the agent an objective verifier (failing test, lint, build) — not a longer prompt</label><br>
    <label><input type="checkbox"> Started a fresh session when the context drifted</label><br>
    <label><input type="checkbox"> Put any standing rule you repeated into appropriately scoped guidance, not the next prompt</label><br>
    <label><input type="checkbox"> Enabled only needed external tools and bounded their output</label><br>
    <label><input type="checkbox"> Reviewed the diff yourself, ran the repository's own validation, and opened the pull request</label>
  </div>
  <p data-a2-check-status></p>
  <div class="ws-callout ws-track-pilot"><b class="h">Next</b>Track II moves from one session to coordinated research, planning, implementation and review sessions with isolated context.</div>
</div>
`,
  init: function (root) {
    var LEVELS = [
      { tax: "0 schema tokens", tp: 0, risk: "Low", rp: 10, c: "var(--green)", shape: "Check that commands still return bounded, structured output.", cap: "On-demand CLI guidance: no server schema is loaded, but command selection still needs clear rules." },
      { tax: "~8K tokens", tp: 14, risk: "Low", rp: 25, c: "var(--teal)", shape: "Mostly fine; watch response size and overlapping names.", cap: "Two servers you actively use can be a good trade, especially when typed operations are valuable." },
      { tax: "~24K tokens", tp: 41, risk: "Medium", rp: 55, c: "var(--accent)", shape: "Overlapping search tools and large structured results.", cap: "Several servers: noticeable context pressure and the first wrong-tool picks." },
      { tax: "~58K tokens", tp: 100, risk: "Severe", rp: 95, c: "var(--red)", shape: "Many overlapping tools; authentication and output bounds need attention.", cap: "Ten servers: a big slice of the window may be gone before you type, and routing becomes harder." }
    ];
    var box = root.querySelector("[data-a2-mcp]");
    if (box) {
      var btns = box.querySelectorAll("[data-a2-n]");
      var set = function (i) {
        var m = LEVELS[i];
        btns.forEach(function (b, j) { b.style.outline = j === i ? "2px solid var(--ws-track-pilot)" : ""; });
        box.querySelector("[data-a2-tax]").textContent = m.tax;
        box.querySelector("[data-a2-risk]").textContent = m.risk;
        box.querySelector("[data-a2-shape]").textContent = m.shape;
        box.querySelector("[data-a2-caption]").textContent = m.cap;
        var tb = box.querySelector("[data-a2-taxbar]"), rb = box.querySelector("[data-a2-riskbar]");
        tb.style.transform = "scaleX(" + m.tp / 100 + ")"; tb.style.background = m.c;
        rb.style.transform = "scaleX(" + m.rp / 100 + ")"; rb.style.background = m.c;
      };
      btns.forEach(function (b) { b.addEventListener("click", function () { set(+b.getAttribute("data-a2-n")); }); });
      set(0);
    }

    var OPTS = ["Instruction", "Playbook", "Custom role", "Hook", "CLI + playbook"];
    var CARDS = [
      ["Every pull request title must follow the team's convention.", 0, "A short rule that always applies: a standing instruction."],
      ["A 40-step procedure for triaging an unfamiliar CI failure.", 1, "Long and only sometimes needed: an on-demand playbook."],
      ["A reviewer that must not see the author's reasoning.", 2, "Needs isolated context: a custom role in a separate session."],
      ["Never allow a force-push to a shared branch.", 3, "Must never happen: a deterministic hook denies it."],
      ["Look up a work item occasionally during a task.", 4, "A bounded CLI workflow avoids an always-enabled integration."],
      ["Keep functions below the team's agreed complexity threshold.", 0, "A standing coding standard: an instruction."],
      ["Summarize last week's meeting transcripts once a month.", 4, "An occasional, scriptable workflow fits CLI plus on-demand guidance."],
      ["Run a cheap read-only scout with a different model tier.", 2, "Own model choice and context: a custom role."],
      ["Block writes to externally owned test folders in one repository.", 3, "A repository-scoped deterministic hook."],
      ["Steps for preparing a quarterly documentation release.", 1, "Niche and occasional: an on-demand playbook."]
    ];
    var host = root.querySelector("[data-a2-cards]");
    if (host) {
      var answered = {}, right = 0;
      var score = root.querySelector("[data-a2-score]");
      CARDS.forEach(function (c, ci) {
        var row = document.createElement("div");
        row.className = "ws-card";
        row.style.marginBottom = ".5rem";
        var p = document.createElement("p");
        p.style.margin = "0 0 .4rem";
        p.textContent = (ci + 1) + ". " + c[0];
        var opts = document.createElement("div");
        opts.className = "ws-options";
        opts.style.cssText = "display:flex;flex-wrap:wrap;gap:.4rem";
        var fb = document.createElement("small");
        OPTS.forEach(function (label, oi) {
          var b = document.createElement("button");
          b.type = "button";
          b.textContent = label;
          b.addEventListener("click", function () {
            if (answered[ci]) return;
            answered[ci] = true;
            var ok = oi === c[1];
            if (ok) right++;
            b.style.outline = "2px solid " + (ok ? "var(--green)" : "var(--red)");
            opts.children[c[1]].style.outline = "2px solid var(--green)";
            fb.textContent = (ok ? "✓ " : "✗ " + OPTS[c[1]] + " — ") + c[2];
            score.textContent = right + " / " + CARDS.length;
          });
          opts.appendChild(b);
        });
        row.appendChild(p); row.appendChild(opts); row.appendChild(fb);
        host.appendChild(row);
      });
    }

    var chk = root.querySelector("[data-a2-check]");
    if (chk) {
      var boxes = chk.querySelectorAll("input");
      var status = root.querySelector("[data-a2-check-status]");
      var upd = function () {
        var n = 0;
        boxes.forEach(function (b) { if (b.checked) n++; });
        status.textContent = n === boxes.length ? "✓ Track I complete — on to Track II." : n + " of " + boxes.length + " done.";
      };
      boxes.forEach(function (b) { b.addEventListener("change", upd); });
      upd();
    }
  }
});
