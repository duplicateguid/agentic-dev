+++
title = "Workshop theme"
description = "The workshop's visual theme, its design tokens and how acts use them."
icon = "palette"
draft = false
toc = true
weight = 320
+++

This page documents the workshop's visual theme and the design tokens that sections build on.
The theme is a capsuleer cockpit drawn entirely in CSS: near-black blue, hairline panels with cut
corners, teal and amber accents and a faint starfield. All of it is original. Do not add game
logos, ship art, fonts or other third-party assets, and do not load anything from the network: the
workshop must work from `file://`.

The theme lives in `docs/static/workshop/assets/workshop.css`. Styles that only one section needs
stay in that section's act file.

## Themes

| Theme | Selected by | Purpose |
| --- | --- | --- |
| Dark (default) | `data-theme="dark"` on `<html>` | Screen sharing and self-paced reading |
| Light | `data-theme="light"`, toggled with `T` or **Theme (T)** | Projectors and bright rooms; no starfield, beats lifted by a soft shadow |

## Colour tokens

Use the variables, never literal colours, so a section follows both themes.

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#05080f` | `#e6ecf4` | Page background |
| `--panel` | `#0a111d` | `#fff` | Header, rail, Overview and beat panels |
| `--panel2` | `#101b2b` | `#eef3f9` | Cards, callouts, code blocks and buttons |
| `--ink` | `#dde8f3` | `#0b1420` | Body text |
| `--mute` | `#8fa5bf` | `#45566b` | Secondary text |
| `--line` | `#22364f` | `#b4c3d4` | Decorative hairlines |
| `--ctl` | `#5b789b` | `#5f7289` | Control borders |
| `--accent` | `#f2a93b` | `#8f4a00` | Amber: Fleet Commander, selection and focus ring |
| `--on-accent` | `#0b0f16` | `#fff` | Text on an `--accent` fill |
| `--teal` | `#35d0c4` | `#005f59` | Teal: hover and the Overview marker |
| `--red` | `#ff7070` | `#a82424` | Wrong answers and warnings |
| `--green` | `#5fd68a` | `#14602c` | Right answers and exit goals |
| `--violet` | `#aa9cff` | `#543bb8` | Spare accent for section visuals |
| `--blue` | `#66b3ff` | `#17528f` | Links and code keywords |
| `--star` | `#cfe3ff` | not used | Starfield |
| `--panel-lift` | `#121f31` | `#fff` | The current beat's lifted panel |
| `--current` | `#e6f0fc` | `#1d2b3e` | The current beat's bar and edge (neutral, never amber) |
| `--lift` | `0 0 #0000` (no visible shadow) | soft shadow | Lifts beats from the page. Never `none`: it sits inside a shadow list, which `none` would invalidate |
| `--chip` | `#17253a` | `#e6edf7` | Inline code chips |
| `--head` | `#1a2940` | `#dbe5f2` | Table header rows and code header bars |
| `--row` | `#0e1828` | `#f1f5fa` | Alternate table rows |
| `--row-hover` | `#1a2a42` | `#e2ebf7` | Table row under the pointer |
| `--grad-from` | `#172842` | `#fff3da` | Diagram gradient start |
| `--grad-to` | `#0c1422` | `#e3eefc` | Diagram gradient end |
| `--fam-haiku` | `#7ee2b8` | `#0f6b4f` | Haiku (circle mark) |
| `--fam-sonnet` | `#5aa9ff` | `#1a4fc4` | Sonnet (square mark) |
| `--fam-opus` | `#ff8fd2` | `#8e1f74` | Opus (diamond mark) |
| `--fam-fable` | `#f5e663` | `#5c4a00` | Fable (triangle mark) |

For a diagram background use `radial-gradient(ellipse at 30% 40%, var(--grad-from), var(--grad-to) 70%)`;
every text token passes contrast on both stops.

`--mono` holds the monospace font stack for code, key caps and the rail tiles.

## Track tokens

| Variable | Class | Colour |
| --- | --- | --- |
| `--ws-track-pilot` | `.ws-track-pilot` | `--teal` |
| `--ws-track-fleet` | `.ws-track-fleet` | `--accent` |

The classes set `--ws-track` on their element, and components colour themselves from it. The
variable and class names are a contract with the act files: change their values freely, but do not
rename them. The same applies to every other `ws-*` class.

## Markup conventions

The theme styles these; a section only adds the classes and attributes.

### Code blocks

Give every `<pre>` a `data-ws-kind`. A block without one keeps the plain look.

| Kind | Meaning | Header bar |
| --- | --- | --- |
| `shell` | Run in a terminal | Shell, with a prompt marker |
| `prompt` | Type into Claude Code | Prompt, with a speech marker |
| `file` | Save as a file; add `data-ws-file="path"` | A file tab with the path |
| `output` | A transcript or result | Output, muted body, never a Copy button |

The path replaces any heading or "File:" line above the block. `data-ws-copy` still adds the Copy
button, which sits in the bar.

```html
<pre data-ws-copy data-ws-kind="file" data-ws-file=".claude/agents/reviewer.md">...</pre>
```

### Callouts

Give every `.ws-callout` one kind. The track class stays, and the kind sets the edge colour and a
small mark before the `.h` heading.

| Class | Meaning | Colour |
| --- | --- | --- |
| `ws-kind-idea` | A principle or takeaway | `--violet`, diamond |
| `ws-kind-warn` | A trap or a counter-intuitive fact | `--red`, triangle |
| `ws-kind-next` | A pointer to another section | `--blue`, chevron |

### Interactive beats

The engine wires these from attributes; a section adds no classes, and every attribute in the
second column is optional. The engine adds the classes in the last column.

| Beat | Optional attributes | What the engine adds |
| --- | --- | --- |
| `data-ws-poll` | `data-ws-note` on an option; a `data-ws-poll-reveal` button | `ws-choice` options, a `ws-bar` row per option with `ws-less` and `ws-tally`, `ws-takeaway` notes, `ws-announce`, `ws-reset` |
| `data-ws-quiz` | `data-feedback` on an option | `ws-choice` options, `ws-mark` (tick or cross and a word), `ws-feedback`, `ws-show-answer` |
| `data-ws-reveal` | none | `ws-toggle` on the button, whose label becomes "Hide" while open |
| `data-ws-stepper` | an `h4` per step, used as the marker's name | a `ws-stepbar` above the steps (`ws-stepmarks` with a `ws-stepmark` per step, and `ws-stepnav`), `ws-steps` around the steps, `ws-leaving` |

A beat with one of these also gets `ws-interactive` (a track-coloured top edge) and a `ws-kind`
label: Poll, Check, Predict or Walkthrough.

- **Keys.** Options are lettered `A`, `B`, `C` in order (`data-ws-key`). While the beat is current,
  the letter chooses that option, so a letter that names an option takes priority over the same
  letter's page shortcut. Keep a poll or quiz to ten options or fewer.
- **Polls** are a show-of-hands tally. Each click on an option, or press of its letter, adds one to
  it; there is no selected state. The minus button beside a count corrects a miscount and Reset
  clears them all. An option's accessible name carries its letter, text and count, and each change
  is announced (`ws-announce`, visually hidden). The notes of the leading option or options appear under the bars. A
  `data-ws-poll-reveal` button hides and shows the tally (`ws-tally-off`).
- **Steppers** show one step at a time under their controls, all sharing the height of the tallest,
  so keep step lengths close. Where the steps are each about a screen long, add
  `data-ws-steps="natural"` so the stepper takes the height of the step on show. They set `data-ws-dir` and fire `ws:step` on each move; see
  [Workshop motion]({{< relref "workshop-motion" >}}).
- Nothing is remembered: a reload clears every answer and tally.

### Model families

Wrap a model named in a table cell, diagram label or card in
`<span class="ws-fam ws-fam-opus">`; `ws-fam-haiku`, `ws-fam-sonnet`, `ws-fam-opus` and
`ws-fam-fable` set `--fam`. A `.ws-card` with a family class takes that colour on its edge and on
its first `<b>`. Always show the name: colour and shape only repeat it. SVG text can use
`fill:var(--fam)`; the shape mark is HTML only.

### Tables

Give numeric cells `class="ws-num"` (right-aligned, tabular figures) and make the cell that names a
row `<th scope="row">`. Zebra rows, hover, the header row and print need no extra markup. A
header row is a row of `<th>` without `scope="row"`.

## Type and measure

Buttons, selects and inputs inherit the page font, so they follow the text size. Buttons are set
slightly smaller than body text. At 820px and narrower, a heading's `#` link sits after the
heading text instead of in the left margin.

Prose, lists and callouts stop near 90 characters a line; tables, grids, code blocks and
`[data-ws-flow]` diagrams use the whole stage. Beat titles (`h3`) are 1.45rem and `h4` is
1.12rem. Each section's title carries its numbered tile, taken from `data-order`; add a rule in the
stylesheet if the workshop grows past section 08. Inline code (outside `pre`) is drawn as a chip.

## Cut-corner panels

Beats, cards, callouts, track headers, exit-goal banners and code blocks share one rule: the
top-left and bottom-right corners are clipped with `clip-path`, and two gradients redraw the
hairline along the cuts. Each component sets two custom properties:

| Property | Meaning |
| --- | --- |
| `--cut` | Corner size (`16px` beats, `10px` cards, callouts and code, `8px` track headers) |
| `--edge` | Hairline colour, for example `var(--ws-track)` on a track callout |

Set the border colour through `--edge`, not `border-color`, or the cuts keep the old colour.
Give a panel its fill with `background-color`; the `background` shorthand removes the diagonal
hairlines. Do not clip buttons or links, because `clip-path` also clips their focus outline.

## Chrome

- The left rail is a vertical bar of numbered tiles, one per section, grouped by track. Sections
  of a filtered-out track dim by colour, so they stay readable and clickable.
- The right-hand panel (1440px and wider) is headed **Overview** and lists the sub-titles of the
  section in view.

## Motion and print

The starfield is a single pseudo-element on `body` that drifts by one 400px tile in a loop. Under
`prefers-reduced-motion: reduce` it is removed, transitions are turned off and any other animation,
including section-local ones, jumps to its end state.

Print output omits the starfield, the page chrome and the step controls (every `.ws-stepbar`, so
put a hand-built widget's controls in one). It shows every step and answer, marks each quiz's
correct option with a tick and the word Correct, and prints each poll option's `data-ws-note`
under the option.

## Contrast

Both themes meet WCAG AA: 4.5:1 for text on every surface and tint (including zebra rows, chips,
family colours and gradient stops), 3:1 for control borders, the focus ring and the current-beat bar.
The four family colours are also checked to stay apart under protanopia, deuteranopia and tritanopia. `tests/test_workshop_engine.py` computes these from the tokens, so
`task check` fails if a new value drops below the threshold.
