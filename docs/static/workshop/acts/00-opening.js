/* Section 00 (pilot) — opening, track map and practice setup. */
Workshop.registerAct({
  id: "act-00",
  order: 0,
  track: "pilot",
  title: "Opening — where are you on the curve?",
  kicker: "Who this is for, the two tracks and the practice exercises",
  minutes: 5,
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
  <p>Pick the one closest to your usual day: a show of hands. Each click on an option, or press of its letter, adds one; the minus beside it takes one back.</p>
  <div class="ws-options">
    <button data-ws-option data-ws-note="The room mostly types its own code; Section 01 shows what changes when the tool runs the loop itself.">Mostly autocomplete in the editor</button>
    <button data-ws-option data-ws-note="You are the tool layer today; Section 01 hands that job to the agent and keeps the check with you.">Chat — I paste code in and copy answers out</button>
    <button data-ws-option data-ws-note="One loop is familiar; Section 02 places guidance where it costs least, and Section 04 splits the roles.">An agent in the terminal for single tasks</button>
    <button data-ws-option data-ws-note="The room already runs fleets; skim the Pilot track and spend the time on standards, model selection and review.">Several coordinated agent sessions at once</button>
    <button data-ws-option data-ws-note="Start at the beginning: one session, one bug and a test that proves the fix, before any fleet.">Not yet — I am here to find out</button>
  </div>
</div>

<div data-ws-beat>
  <h3>The two tracks</h3>
  <table>
    <thead><tr><th>Track</th><th>Sections</th><th>Exit goal — you can…</th></tr></thead>
    <tbody>
      <tr><th scope="row"><b>Pilot</b></th><td>00–04</td><td>Fix one bug in a single Claude Code session, then a harder one with separate research, plan, build and review agents.</td></tr>
      <tr><th scope="row"><b>Fleet Commander</b></th><td>05–08</td><td>Coordinate a fleet of agents across multiple tasks or a whole story with shared standards, explicit model selection, independent review and auditable cleanup.</td></tr>
    </tbody>
  </table>
  <div class="ws-callout ws-kind-idea ws-track-pilot"><b class="h">Why this order</b>A fleet is many copies of the loop you learn as a Pilot. If you cannot tell when one agent is drifting, you will not be able to tell when six of them are.</div>
</div>

<div data-ws-beat>
  <h3>How to use the practice exercises</h3>
  <p>The workshop repository carries a small practice project with seeded bugs. <code>practice/easy/</code> is for your first single session (Section 01). <code>practice/hard/</code> is for the multi-agent exercise (Section 04) and <code>practice/story/</code> for the capstone (Section 08). <code>practice/README.md</code> describes the layout.</p>
  <p>You need <a href="https://code.claude.com/docs/en/quickstart" target="_blank" rel="noopener noreferrer">Claude Code installed and signed in</a>, git, Python 3, <a href="https://taskfile.dev" target="_blank" rel="noopener noreferrer">Task</a>, and <code>rung</code> 0.4.0 or later on your <code>PATH</code> with its skill installed by <code>rung skill install</code>. The clone's rules ask every session to take its model choices from <code>rung</code>, so a session without it stops and asks. From the root of your clone, work on your own branch, look at the starting state, then start the agent:</p>
<pre data-ws-copy data-ws-kind="shell">rung skill install</pre>
<pre data-ws-copy data-ws-kind="shell">git switch -c my-practice</pre>
<pre data-ws-copy data-ws-kind="shell">task practice:test</pre>
<pre data-ws-copy data-ws-kind="shell">claude</pre>
  <p>The practice tests <b>fail until you fix the seeded bugs</b>. That failure is your verifier.</p>
  <div class="ws-callout ws-kind-warn ws-track-pilot"><b class="h">The clone runs under a playbook</b><code>.claude/rules/</code>, <code>.claude/agents/</code> and <code>.claude/skills/</code> link into <code>playbook/</code>, so every session you start here loads five rules, three agents and two skills before you write anything. Nothing needs installing for the exercises. Fleet Commander (Section 05) explains them.</div>
</div>

<div data-ws-beat>
  <h3>How to drive this page</h3>
  <table>
    <thead><tr><th>Key</th><th>What it does</th></tr></thead>
    <tbody>
      <tr><th scope="row"><kbd>→</kbd> / <kbd>Space</kbd>, <kbd>←</kbd></th><td>Next / previous beat; a walkthrough or the star map steps through its stages first</td></tr>
      <tr><th scope="row"><kbd>0</kbd>–<kbd>8</kbd></th><td>Jump to a section</td></tr>
      <tr><th scope="row"><kbd>A</kbd>, <kbd>B</kbd>, <kbd>C</kbd>…</th><td>Pick that option in the current beat's check, or add one to it in a poll</td></tr>
      <tr><th scope="row"><kbd>K</kbd></th><td>Cycle the track filter: All → Pilot → Fleet Commander</td></tr>
      <tr><th scope="row"><kbd>+</kbd> / <kbd>−</kbd></th><td>Bigger / smaller text (handy when screensharing)</td></tr>
      <tr><th scope="row"><kbd>T</kbd></th><td>Light / dark theme</td></tr>
      <tr><th scope="row"><kbd>M</kbd></th><td>Motion on / off</td></tr>
      <tr><th scope="row"><kbd>O</kbd></th><td>Show or hide optional deep-dive beats</td></tr>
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
