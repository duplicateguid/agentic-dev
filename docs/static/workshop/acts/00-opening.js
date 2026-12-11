/* Section 00 (pilot) — opening, track map and practice setup. */
Workshop.registerAct({
  id: "act-00",
  order: 0,
  track: "pilot",
  title: "Opening — where are you on the curve?",
  kicker: "Who this is for, the two tracks and the practice exercises",
  minutes: 4,
  optional: false,
  html: String.raw`
<div data-ws-beat>
  <h3>Who this is for</h3>
  <p>You write code and use git, and you want an agent to do real work in your repository without taking its word for the result. You do not need to have used an agent before.</p>
  <p>The examples use <b>Claude Code</b>, so that every command and file is concrete. The ideas — a loop, a check that proves success, a limited context window, guidance loaded at the right time — carry over to other coding agents under other names.</p>
  <ul>
    <li><b>The why:</b> what makes an agent loop succeed, or quietly drift.</li>
    <li><b>The how:</b> a single session first, then instructions, skills, subagents and hooks, then a coordinated fleet.</li>
    <li><b>The proof:</b> each track ends with something you can do yourself.</li>
  </ul>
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
  <h3>The two tracks</h3>
  <table>
    <thead><tr><th>Track</th><th>Sections</th><th>Exit goal — you can…</th></tr></thead>
    <tbody>
      <tr><td><b>Pilot</b></td><td>00–04</td><td>Fix one bug in a single Claude Code session, then a harder one with separate research, plan, build and review agents.</td></tr>
      <tr><td><b>Fleet Commander</b></td><td>05–08</td><td>Coordinate a fleet of agents across multiple tasks or a whole story with shared standards, explicit model selection, independent review and auditable cleanup.</td></tr>
    </tbody>
  </table>
  <div class="ws-callout ws-track-pilot"><b class="h">Why this order</b>A fleet is many copies of the loop you learn as a Pilot. If you cannot tell when one agent is drifting, you will not be able to tell when six of them are.</div>
</div>

<div data-ws-beat>
  <h3>How to use the practice exercises</h3>
  <p>The workshop repository carries a small practice project with seeded bugs. <code>practice/easy/</code> is for your first single session (Section 01). <code>practice/hard/</code> is for the multi-agent exercise (Section 04) and <code>practice/story/</code> for the capstone (Section 08). <code>practice/README.md</code> describes the layout.</p>
  <p>You need <a href="https://code.claude.com/docs/en/quickstart" target="_blank" rel="noopener noreferrer">Claude Code installed and signed in</a>, git, Python 3 and <a href="https://taskfile.dev" target="_blank" rel="noopener noreferrer">Task</a>. From the root of your clone, work on your own branch, look at the starting state, then start the agent:</p>
<pre data-ws-copy>git switch -c my-practice</pre>
<pre data-ws-copy>task practice:test</pre>
<pre data-ws-copy>claude</pre>
  <p>The practice tests <b>fail until you fix the seeded bugs</b>. That failure is your verifier.</p>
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

<div data-ws-beat data-ws-reveal>
  <h3>What would you do?</h3>
  <p>You have never run an agent outside your editor, but a teammate says "just coordinate a fleet of agents". Where should you start?</p>
  <button>Reveal</button>
  <div data-ws-answer>Start with the Pilot track. A coordinator delegates to agents that run the same loop you learn in one terminal session, so learn to specify and verify one agent's work first.</div>
</div>
`
});
