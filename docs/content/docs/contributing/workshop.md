+++
title = "Workshop"
description = "How to run, present and author sections of the two-track agentic software engineering workshop."
icon = "school"
draft = false
toc = true
weight = 310
+++

The agentic software engineering workshop is a static, dependency-free web app under
`docs/static/workshop/`. It is built for live screenshare walkthroughs and for self-paced reading
afterwards, so every takeaway is written on the page itself. The docs site embeds it on the
[workshop page]({{< relref "/docs/workshop" >}}); the app itself is served at `/workshop/`.

Related contributor pages:

- [Workshop theme]({{< relref "workshop-theme" >}}): the visual theme and its tokens.
- [Workshop motion]({{< relref "workshop-motion" >}}): the motion classes, flow diagram and motion switch.
- [Workshop model selector]({{< relref "workshop-selector" >}}): the model selector behind section 06.
- [Workshop practice repository]({{< relref "workshop-practice" >}}): the exercises in `practice/` and how they are verified; the answers are in the repository's `answers/` folder.

## Running it locally

Open `docs/static/workshop/index.html` directly in a browser (`file://` works: there is no
bundler, no `fetch` and no network request), or run `hugo server` from `docs/` and browse to
`/docs/workshop/` (embedded) or `/workshop/` (full screen).

## Validating changes

Run every check from the repository root:

```bash
mise exec -- task check
```

`task check` runs `task test` (the Python unit tests in `tests/` and the Node tests in
`tests/js/` with coverage), `task docs:build` (a minified Hugo build) and `task practice:verify`.
`mise exec` puts the pinned Node on `PATH`; the selector tests fail rather than skip without it.
The test that compares the ladder with `rung ladder` is skipped when `rung` is not on `PATH`, as
in CI, so run `task check` with `rung` installed after touching the ladder.

## Keeping the workshop in step with rung and the playbook

Fleet Commander (sections 05–08) and the prerequisites in section 00 quote from `rung` and from
`playbook/`. Re-check these when either changes:

| Quoted | Where it shows | Re-check with |
| --- | --- | --- |
| Ladder (profile, model and effort) | Section 06, `data/rules.js`, the [model selector page]({{< relref "workshop-selector" >}}) and `tests/fixtures/selector-vectors.json` | `rung ladder --target claude` |
| Command names and flags: `rung table --file`, `rung select`, `rung ladder`, `rung audit`, `rung skill install` | Sections 00 and 05–08 | `rung --help`, then `rung <command> --help` |
| Role names: planning session, `coordinator`, `block-worker`, `reviewer`, review-loop coordinator | Sections 04–08 | `ls playbook/agents` |
| Skill names: `dispatch-block`, `fleet-checks`, `rung` | Sections 05, 07 and 08 | `ls playbook/skills` (`rung` ships its own) |
| Rules and install tasks | Sections 00, 02 and 05 | `ls playbook/rules`, `task --list` |

Two rules apply to every section:

- **The ladder shown is the one `rung` resolves for the `claude` target**, not the default ladder
  or one changed by your own `rung` config.
- **No section may tell a learner to write a path that exists under `.claude/` in this
  repository.** The clone's `.claude/` links into `playbook/`, so writing there would change the
  playbook or hide one of its files.

`tests/test_workshop_structure.py` fails on a retired name (`fleet-worker`, `delegate-block`,
`fleet-hygiene`, `name: planner`), on a Fleet Commander role or skill name that is not in
`playbook/`, on a code block or callout without a kind, and on a ladder that differs from
`rung ladder`.

## Tracks

| Track | Id | Sections | Exit goal |
| --- | --- | --- | --- |
| Track I · Pilot | `pilot` | 00–04 | Fix one bug in a single Claude Code session, then a harder one with separate research, plan, build and review agents. |
| Track II · Fleet Commander | `fleet` | 05–08 | Coordinate a fleet of agents across multiple tasks or a whole story with shared standards, explicit model selection, independent review and auditable cleanup. |

The top-bar pills (`All`, `Pilot`, `Fleet Commander`) filter the sections shown and display the
active track's exit goal. The rail scrolls itself, not the page, to keep the active section in
view. Minute estimates in the rail are static orientation, not a timer. Each
track ends with an exit-goal banner on its last section (04 and 08).

On viewports 1440px and wider, an **Overview** panel on the right lists the sub-titles
(`h3`/`h4`) of the section currently in view, excluding the transient step titles inside a stepper
(`data-ws-step`), highlights the one you are reading, and jumps to it on click. It is built from
the rendered DOM, so act files need no changes, and it follows the track filter and the
optional-beats toggle. Below 1440px it is hidden so the stage keeps its width.

## Deep links

Every section title (`h2`) and every `h3`/`h4` sub-title gets a stable id of the form
`NN-<slug>`, where `NN` is the two-digit section number and the slug is the heading text
lower-cased, with apostrophes dropped and other non-alphanumerics collapsed to `-` (for example
`02-the-four-primitives`). Slugs longer than 60 characters are cut at the last word boundary.
Duplicates within a section get `-2`, `-3`, … suffixes. Ids are computed once from the full
rendered content, so they do not depend on the track filter, the optional-beats toggle or stepper
state; stepper-step titles get no id, matching the **Overview** panel. A heading that an act
already gives an explicit `id` keeps it.

- The URL hash follows your position once you start moving: rail and **Overview** clicks,
  number-key jumps, beat navigation and scrolling all update it with `history.replaceState`, so
  browser history is not flooded. A plain load without a hash leaves the URL alone until you
  scroll or navigate.
- While a beat is current (after `←` / `→`, a rail or **Overview** click or a number key), the
  hash and the **Overview** highlight name that beat. It stays current while any part of it shows
  below the header; scrolling it fully off screen by hand clears it.
  A beat is named by its own sub-title, or by the last one above it. With no current beat (before
  the first move, after a track change, after scrolling away, or when the beat is hidden) they
  follow the scroll.
- With no current beat and no sub-title jumped to, the first `←` or `→` only makes a beat current:
  the one showing most of itself between the header and the footer (of its own height, or of that
  space if it is taller), and the earlier one on a tie. It scrolls no further than needed to show
  that beat clear of the header and the footer, and moves no stepper. The next press steps or
  moves from there.
- Opening the workshop with `#<id>` (or changing the hash) scrolls to that heading under the
  sticky header. If the track filter, the optional-beats toggle, a hidden answer or an unselected
  tab (`role="tabpanel"`) hides it, it is revealed first: the filter switches to `All`, optional
  beats are shown, or the controlling `role="tab"` is clicked so the component keeps its own
  selected state. The tab is found by `aria-controls` when the panel has an id, otherwise by
  matching the panel's index to the tab's index in the nearest container with a `role="tablist"`.
  Acts with any other custom disclosure can listen for the bubbling `ws:reveal` event, which is
  dispatched on the target before the check. `#act-NN` links resolve to the section title.
- A link that cannot be honoured (unknown id, or a target that is still hidden) shows section
  `NN` from the id's prefix, keeps the URL as it is and shows a short "Link target … was not
  found" notice.
- Hovering or focusing a heading shows a `#` link (`aria-label` "Copy link to …"; always faintly
  visible on touch screens); activating it updates the URL and copies the full URL including the
  hash without moving the page, and briefly shows "Copied".
- The **Overview** panel is rebuilt whenever a tab, stepper or reveal inside the current
  section changes which sub-titles are visible.
- On the docs site, `/docs/workshop/#<id>` forwards the hash into the embedded iframe (with
  `location.replace`, so Back takes one press), the iframe writes its hash back to the docs page
  URL, and **Open full screen** carries the current hash. From `file://` the parent page is
  unreachable and only the workshop's own URL updates.

Ids are derived from heading text, so **editing a heading's wording changes its id and breaks
links already shared**. Give a heading that is likely to be shared an explicit `id` so its
wording can change freely. Ids start with a digit: use `document.getElementById(id)` or
`[id="…"]` / `CSS.escape(id)` in selectors, because `querySelector("#02-…")` throws.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `→` / `Space` | Next stage of the current beat's stepper or star map, then next beat |
| `←` | Previous stage, then previous beat |
| `0`–`8` | Jump to section 0–8 |
| `A`, `B`, `C`… | Choose that option in the current beat's quiz, or add one to it in a poll |
| `K` | Cycle track filter (All → Pilot → Fleet Commander) |
| `+` / `-` (or `A+` / `A−`) | Increase / decrease text size |
| `T` | Toggle light / dark theme |
| `M` | Turn motion off / on |
| `O` | Show / hide optional beats |

A stepper or the star map in the current beat takes these keys until it reaches its last (or
first) stage, and keeps that stage when you leave and return.

`Space` advances only when a control does not have keyboard focus; a focused button (reached with
`Tab`) is activated by `Space` or `Enter` as usual. Clicking a control with the mouse releases
focus, so `Space` keeps advancing. Rail entries are keyboard-reachable with `Tab` and open with
`Enter`. If the clipboard is unavailable (for example inside the docs iframe), a copy button
shows "Copy failed — select manually".

A letter that names an option of the current beat takes priority over the same letter's page
shortcut.

Theme, text size, track filter, motion and optional-beat preference are remembered in
`localStorage` where the browser allows it. Poll tallies, quiz answers, reveals and stepper
positions are not remembered: every load starts clean. A remembered filter that is no longer a track id (for example
`junior`, `intermediate`, `advanced` or `senior` from the earlier three-track layout) falls back
to `All`.

## Authoring a section

Each section is one file, `docs/static/workshop/acts/NN-<slug>.js`, loaded by a plain `<script>`
tag in `index.html`. It registers itself:

```js
Workshop.registerAct({
  id: "act-NN", order: N,
  track: "pilot" | "fleet",
  trackGoal: true, // only on the last section of a track: shows that track's exit goal
  title: "…", kicker: "…", minutes: 12, optional: false,
  html: String.raw`…`,
  init: function (root, ws) { /* wire section-local visualisers inside root only */ }
});
```

`trackGoal: true` renders the track's own exit goal as a banner; a string renders that text
instead. Only sections 04 and 08 set it. A `track` that is not a known id is treated as `pilot`.

`init` must never touch another section's DOM. `ws` is the `Workshop` API; `ws.select(descriptor)`
returns the model selector's result, or `null` when `assets/selector.js` / `data/rules.js` are not
loaded, so sections must degrade gracefully. `ws.trackClass(id)` returns a track's CSS class.
`ws.markOption(button, ok)` marks a `button.ws-choice` of the section's own as a quiz marks its
options, and `ws.leaver(items)` fades out swapped content as a stepper does (see
[Workshop motion]({{< relref "workshop-motion" >}})).

Styles that only one section needs live in that act file (a `<style>` inside its `html`), never in
`assets/workshop.css`.

Declarative components, wired by the engine:

| Markup | Behaviour |
| --- | --- |
| `[data-ws-beat]` | A keyboard stop (card) |
| `[data-ws-poll]` + `button[data-ws-option]` (optional `data-ws-note`, `data-ws-poll-reveal` button) | Show-of-hands tally: each click on an option or press of its letter adds one, with minus, reset and always-visible bars; the leading option's note shows under them. The reveal button, if present, hides and shows the tally |
| `[data-ws-reveal]` + `button` + `[data-ws-answer]` | "What would you do?" hidden answer |
| `[data-ws-quiz]` + buttons with `data-correct="true|false"` (optional `data-feedback`) | Instant feedback, shown in one place after the last option so no option moves |
| `pre[data-ws-copy]` | Copy button (copies the attribute value, or the text) |
| `details.ws-drawer` | Collapsible reference |
| `[data-ws-stepper]` + `[data-ws-step]` children (an `h4` per step) | Prev/next stepper with step markers; fires `ws:step`; the beat keys step it before changing beat |
| `ol[data-ws-flow]` (`="loop"` for a return connector) | Flow diagram, one node per `<li>`; follows a surrounding stepper |
| `.ws-callout.ws-track-pilot` / `.ws-callout.ws-track-fleet` | Track-coloured callout; put a heading in `<b class="h">` |
| `[data-ws-optional]` | Beat hidden by `O` |

Track colours come from the CSS variables `--ws-track-pilot` and `--ws-track-fleet`; the classes
`.ws-track-pilot` and `.ws-track-fleet` set `--ws-track` for the element they are on. These names
are a contract between the theme and the acts: restyle them freely, but do not rename them.

[Workshop theme]({{< relref "workshop-theme" >}}) covers option lettering, code block and callout
kinds, family colours and tables; [Workshop motion]({{< relref "workshop-motion" >}}) covers the
flow diagram and motion classes.

Code markup uses `.code-key`, `.code-string` and `.code-comment`. Use only current model IDs. No
external scripts, styles or fonts: the workshop must work offline.
