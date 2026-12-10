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
| Light | `data-theme="light"`, toggled with `T` or **Theme (T)** | Projectors and bright rooms; no starfield |

## Colour tokens

Use the variables, never literal colours, so a section follows both themes.

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#05080f` | `#eef2f7` | Page background |
| `--panel` | `#0a111d` | `#fff` | Header, rail, Overview and beat panels |
| `--panel2` | `#101b2b` | `#e8eef5` | Cards, callouts, code blocks and buttons |
| `--ink` | `#dde8f3` | `#0b1420` | Body text |
| `--mute` | `#8fa5bf` | `#45566b` | Secondary text |
| `--line` | `#22364f` | `#b4c3d4` | Decorative hairlines |
| `--ctl` | `#5b789b` | `#5f7289` | Control borders |
| `--accent` | `#f2a93b` | `#7a4800` | Amber: selection, focus ring and current beat |
| `--on-accent` | `#0b0f16` | `#fff` | Text on an `--accent` fill |
| `--teal` | `#35d0c4` | `#005f59` | Teal: hover and the Overview marker |
| `--red` | `#ff7070` | `#a82424` | Wrong answers and warnings |
| `--green` | `#5fd68a` | `#14602c` | Right answers and exit goals |
| `--violet` | `#aa9cff` | `#543bb8` | Spare accent for section visuals |
| `--blue` | `#66b3ff` | `#17528f` | Links and code keywords |
| `--star` | `#cfe3ff` | not used | Starfield |

`--mono` holds the monospace font stack for code, key caps and the rail tiles.

## Track tokens

| Variable | Class | Colour |
| --- | --- | --- |
| `--ws-track-pilot` | `.ws-track-pilot` | `--teal` |
| `--ws-track-fleet` | `.ws-track-fleet` | `--accent` |

The classes set `--ws-track` on their element, and components colour themselves from it. The
variable and class names are a contract with the act files: change their values freely, but do not
rename them. The same applies to every other `ws-*` class.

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
including section-local ones, jumps to its end state. Print output omits the starfield and the
page chrome.

## Contrast

Both themes meet WCAG AA: 4.5:1 for text on every surface and tint, 3:1 for control borders and
the focus ring. `tests/test_workshop_engine.py` computes these from the tokens, so
`task check` fails if a new value drops below the threshold.
