/* Section 00 (pilot) — opening and track map. */
Workshop.registerAct({
  id: "act-00",
  order: 0,
  track: "pilot",
  title: "Opening — where are you on the curve?",
  kicker: "What this workshop gives you, how to drive it, and the three tracks",
  minutes: 5,
  optional: false,
  html: String.raw`
<div data-ws-beat>
  <h3>What you will leave with</h3>
  <p>This workshop takes you from "AI that suggests code" to "agents that ship work you can trust". It is built as three tracks. Each track explains <b>why</b> agents fail before it introduces a workflow, and each ends with something concrete you can do with your own tools.</p>
  <ul>
    <li><b>The why:</b> what makes an agent loop succeed — or quietly drift.</li>
    <li><b>The how:</b> instructions, on-demand playbooks, custom roles and hooks, then coordinated sessions, then an auditable multi-task workflow.</li>
    <li><b>The proof:</b> each track has an exit goal — real tasks, bugs or a whole story you complete yourself.</li>
  </ul>
  <div class="ws-callout ws-track-pilot"><b class="h">Start anywhere</b>Already comfortable with a terminal-based coding agent? Jump to your track. Every section stands on its own, so you can also read it later at your own pace.</div>
</div>

<div data-ws-beat data-ws-poll>
  <h3>Poll: how do you use AI for code today?</h3>
  <p>Pick the one closest to your usual day. Your answer stays in this browser.</p>
  <div class="ws-options">
    <button data-ws-option>Mostly autocomplete in the editor</button>
    <button data-ws-option>Chat — I paste code in and copy answers out</button>
    <button data-ws-option>An agent in the terminal for single tasks</button>
    <button data-ws-option>Several coordinated agent sessions at once</button>
    <button data-ws-option>Not yet — I am here to find out</button>
  </div>
</div>

<div data-ws-beat>
  <h3>How to drive this page</h3>
  <table>
    <thead><tr><th>Key</th><th>What it does</th></tr></thead>
    <tbody>
      <tr><td><kbd>→</kbd> / <kbd>Space</kbd>, <kbd>←</kbd></td><td>Next / previous beat</td></tr>
      <tr><td><kbd>0</kbd>–<kbd>8</kbd></td><td>Jump to a section</td></tr>
      <tr><td><kbd>K</kbd></td><td>Cycle the track filter: All → Pilot → Fleet Commander</td></tr>
      <tr><td><kbd>+</kbd> / <kbd>−</kbd></td><td>Bigger / smaller text (handy when screensharing)</td></tr>
      <tr><td><kbd>T</kbd></td><td>Light / dark theme</td></tr>
      <tr><td><kbd>O</kbd></td><td>Show or hide optional deep-dive beats</td></tr>
    </tbody>
  </table>
  <p>The track pills in the top bar do the same as <kbd>K</kbd>, and the banner next to them shows the exit goal of the track you selected.</p>
</div>

<div data-ws-beat>
  <h3>The three-track map</h3>
  <table>
    <thead><tr><th>Track</th><th>Sections</th><th>Exit goal — you can…</th></tr></thead>
    <tbody>
      <tr><td><b>I · Junior</b></td><td>00–03</td><td>Complete <b>1 task or bug</b> end-to-end with a terminal-based coding agent, an objective verifier and your own diff review.</td></tr>
      <tr><td><b>II · Intermediate</b></td><td>04</td><td>Complete <b>1 non-trivial task or bug</b> by coordinating research, planning, implementation and fresh-context review sessions.</td></tr>
      <tr><td><b>III · Advanced</b></td><td>05–08</td><td>Coordinate <b>multiple tasks or an entire story</b> with shared standards, explicit model selection, independent review and auditable cleanup.</td></tr>
    </tbody>
  </table>
  <div class="ws-callout ws-track-pilot"><b class="h">Why this order</b>Each track removes the limit you hit in the previous one: one context window → one person coordinating sessions by hand → a workflow that plans, delegates, reviews and audits itself.</div>
</div>

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>You have never run an agent outside your editor, but a teammate says "just coordinate a fleet of agents". Where should you start?</p>
  <button>Reveal</button>
  <div data-ws-answer>Start with Track I. A coordinator delegates to agents that run the same loop you learn with one terminal session. If you cannot tell when a single agent is drifting, you will not be able to tell when a fleet of them is. The tracks are cumulative on purpose.</div>
</div>
`,
  init: function () {}
});
