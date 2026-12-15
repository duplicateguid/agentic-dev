+++
title = "Presenting"
description = "Run the workshop on a shared screen: opening it, keys, polls, quizzes and printing."
icon = "slideshow"
draft = false
toc = true
weight = 120
+++

This guide is for the person running the workshop on a shared screen. The workshop is one static
page: it needs no server or network, and every load starts with no votes or answers.

## Open it

| From | How |
| --- | --- |
| This site | On the [Workshop page](../workshop/), press **Open full screen**. It opens the workshop alone, in a new tab, at the heading you were on. |
| A clone | Open `docs/static/workshop/index.html` in a browser. |

The Workshop page also embeds the workshop in a frame. Present from the full-screen page instead:
the embedded copy receives keys only while the frame has focus, and it has less room.

On a narrow window the key hints in the footer are hidden, so widen the window if you expect to
read them. The **Overview** panel on the right appears only on very wide windows.

The browser remembers the theme, text size, track filter, motion switch and optional-beats
setting where it can. Check them before a session, because they carry over from your last run.

## Choose a track

| Track | Covers |
| --- | --- |
| **Pilot** | Fixing one bug in a single Claude Code session, then a harder one with separate research, plan, build and review agents. |
| **Fleet Commander** | Coordinating a fleet of agents across several tasks or a whole story, with shared standards, explicit model selection, independent review and auditable cleanup. |

The workshop's [track map](../workshop/#00-the-two-tracks) lists the sections in each, and the
rail shows how long each one takes. Filter to one track with the pills in the top bar or with `K`.
The banner beside them then shows that track's exit goal.

## Keys

The footer shows these hints.

| Key | What it does |
| --- | --- |
| `→` `Space` | Next stage of the current beat's walkthrough or star map, then the next beat |
| `←` | Previous stage, then the previous beat |
| `0`–`8` | Jump to that section. If the track filter hides it, the filter switches to its track |
| `A` `B` `C` | Choose that option in the current beat's check, or add one to it in a poll. Later letters work the same way |
| `K` | Cycle the track filter: All, Pilot, Fleet Commander |
| `+` `=` | Larger text (also the **A+** button) |
| `-` `_` | Smaller text (also the **A−** button) |
| `T` | Light or dark theme (also the **Theme** button) |
| `M` | Motion off or on |
| `O` | Show or hide optional beats |

A *beat* is one card, and the highlighted one is the current beat. Things to know:

- With no current beat (on first load, after changing the track, or after scrolling one out of
  view), the first `→` or `←` only selects the beat you are looking at. The next press moves.
- A walkthrough (the stepper) or the star map takes `→` and `←` until it reaches its last or first
  stage. It keeps that stage when you leave and come back.
- `Space` activates a button or link that has keyboard focus, for example after you `Tab` to it.
  A mouse click releases focus, so `Space` carries on advancing.
- A letter that names an option of the current beat picks that option rather than doing its usual
  job.
- Keys held with `Ctrl`, `Alt` or `Cmd` are left to the browser.

## Polls

A poll is a live tally of a show of hands.

- Click an option, or press its letter, to add one vote. A held key counts once.
- The minus beside an option takes a vote back.
- **Reset** clears the tally.
- The note for the leading option appears under the bars. A tie shows the notes of all leaders.
- Nothing is stored: reloading the page clears every tally.

## Checks and reveals

In a check (a quiz), click an answer or press its letter. The page marks it and explains. Choose
again at any time; after a wrong pick, **Show answer** appears and marks the right one.

In a *Predict* beat, or wherever a question has a hidden answer, ask the room first and then
click the button to show it. The button then reads **Hide**. There is no letter key for it.
Answers are not remembered across loads.

## Optional beats

Some deep-dive beats are marked optional. They show by default; press `O` to hide them when time
is short, and again to bring them back. The footer says which state you are in.

## Text size and theme

Use `+` and `-` (or **A+** and **A−**) until the back of the room can read the screen, then check
the pages with tables and code at that size. `T` switches between the dark and light themes; try
the light one on a weak projector or a bright room.

## Motion

`M` turns animation off and on, and the footer shows which. With motion off, steps swap at once
and diagrams stay still, with arrowheads showing direction. Turn it off if the screen share
stutters or someone finds movement distracting. If your system asks for reduced motion, motion
is off and `M` cannot turn it on.

## Printing

Print from the full-screen page or the file, not from the embedded frame.

Printed:

- every section the track filter shows, and optional beats unless you have hidden them;
- every stage of each walkthrough and the star map's captions;
- hidden answers, opened;
- the correct answer of each check, marked;
- each poll option's note.

Not printed: the top bar, the rail, the footer, copy buttons, the stepper controls and the live
poll notes and announcements.

## Before the practice exercises

Attendees who want to follow along need tools on their own machines, including Claude Code and
`rung` with its skill. Send them the workshop's
[practice prerequisites](../workshop/#00-how-to-use-the-practice-exercises) and the
[Practice](../practice/) section ahead of the session.

## Where this comes from

Keys and behaviour are taken from `docs/static/workshop/index.html`, `assets/workshop.js`,
`assets/motion.js`, the stylesheets and the files in `acts/`. To change how the workshop works,
start at [Contributing](../contributing/workshop/).
