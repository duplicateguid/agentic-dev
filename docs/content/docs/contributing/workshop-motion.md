+++
title = "Workshop motion"
description = "The workshop's motion classes, flow diagram component, motion switch and limits."
icon = "animation"
draft = false
toc = true
weight = 325
+++

This page documents the motion layer, in `docs/static/workshop/assets/motion.css` and
`assets/motion.js`. Sections use it through the classes and markup below; they do not write their
own keyframes.

## Flow diagram

```html
<ol data-ws-flow>
  <li>Plan</li>
  <li>Build</li>
  <li>Review</li>
</ol>
```

Each direct `<li>` is a node, joined to the previous one by a connector with an arrowhead. The
chain wraps to another row when it does not fit and turns vertical in a narrow beat. The text
stays real text for screen readers and print.

- `data-ws-flow="loop"` adds a return connector from the last node to the first.
- Outside a stepper every connector flows.
- Inside a `[data-ws-stepper]` the diagram follows the `ws:step` event: the node at `index` is lit
  and the connector into it flows. In a loop, the connector into the first node is the return one.
  Give the diagram one node per step, and put it in the stepper outside the steps.

## Motion classes

| Class | Use on | Effect |
| --- | --- | --- |
| `ws-flow` | SVG `<line>` or `<path>` | While it also has `on`, the stroke is dashed and the dashes march from its start to its end |
| `ws-flow-rev` | The same | As `ws-flow`, marching from end to start |
| `ws-pulse` | An HTML element, or an SVG group with a `circle` | A ring grows and fades once each time it gains `on`; the element itself stays opaque |
| `ws-enter` | Any element | Fades and rises 0.25rem once when it appears |

Do not set `stroke-dasharray` on a flow stroke in section CSS, or the dashes are lost. Draw your
own arrowhead on every flow stroke, because direction must still read with motion off.

Reveal answers, quiz feedback and poll takeaways (`.ws-takeaway`) enter the same way without
carrying `ws-enter`.

The ring runs for a whole step change (`--ws-leave` plus `--ws-t`), fading and growing
evenly.

The ring is a `::after` pseudo-element on HTML, so `.ws-pulse` gives the element
`position: relative` unless a rule of yours positions it. An SVG group has no pseudo-element, so
`motion.js` appends a `path.ws-ring` around its first direct `circle` when the page starts.

## Steppers

Steppers need no markup.

- The step markers and Prev / Next sit in one row (`.ws-stepbar`) above the steps.
- The engine wraps the steps in `.ws-steps`, where they share one grid cell. The stepper is as
  tall as its tallest step, so nothing moves when the step changes, and a short step leaves blank
  space below it. The other steps are invisible and `inert`. Print shows every step in order.
- Add `data-ws-steps="natural"` to a stepper whose steps are each about a screen long, where a
  shared height would leave a screen of blank space under a short step. It takes the height of the
  step on show and the others leave the layout; the content below moves when the step changes, the
  controls do not. The step fading out is clipped to the incoming step's height. Everything else is
  the same, and print still shows every step.
- A step change fades through: the outgoing step fades out where it is (`--ws-leave`), then the
  incoming one fades in from the side it comes from (`--ws-t`, `--ws-slide`).
- A click during a change ends it at once and starts the new one. `ws-leaving` is removed on
  `transitionend`, or by a timer when none fires.
- A section that swaps its own content this way, such as section 07's captions, calls
  `Workshop.leaver(items)` once and passes each outgoing item to the function it returns.

### Beat keys

Before a beat key (`→`, `Space`, `←`) changes beat, the engine dispatches a cancelable, bubbling
`ws:advance` event on the current beat, with `detail.dir` set to `"forward"` or `"back"`. A widget
that can move in that direction moves one stage and calls `preventDefault()`; the beat changes only
when none did. The event starts at the beat, so a widget inside one listens on the beat, not on
itself, and leaves an event that is already `defaultPrevented` alone.

Engine steppers do this already: with several in one beat, the first in document order that can
still move takes the key, and one that is not on show is passed over. Section 07's star map does the
same for its stages.

## Custom properties

Every transition and animation in `motion.css` and `workshop.css` takes its timing from these.
Section styles use them too. The one timing they add is in section 01: `0s linear`, delayed by
`--ws-leave`, switches a layer's `visibility` and, on the way out, its `transform` in a single step
once the outgoing layer has faded.

| Property | Value | Use |
| --- | --- | --- |
| `--ws-leave` | `100ms` | A step fading out |
| `--ws-t` | `200ms` | Entrances, the incoming step and other `transform` or `opacity` changes |
| `--ws-colour` | `160ms` | Colour changes |
| `--ws-ease` | `cubic-bezier(.2,0,0,1)` | Entering and colour changes (decelerating) |
| `--ws-ease-leave` | `cubic-bezier(.4,0,1,1)` | Leaving (accelerating) |
| `--ws-t-march` | `1.2s` | One cycle of marching dashes |
| `--ws-rise` | `.25rem` | Entrance distance |
| `--ws-slide` | `.5rem` | Incoming step's shift |
| `--ws-dash`, `--ws-gap` | `4` | Dash pattern, in the stroke's own units |
| `--ws-ring-from`, `--ws-ring-grow` | `.8`, `2` | Pulse ring's starting opacity and final scale |

## Motion switch

`M` turns motion off and on. The choice is stored as `agentic-workshop:motion` and shown in the
footer. Off sets `data-ws-motion="off"` on `<html>`. `prefers-reduced-motion: reduce` gives the
same result without the key. Scripts read the combined state from `WorkshopMotion.enabled()`.

## Limits

- `transform`, `opacity` and `stroke-dashoffset` may animate.
- Colour properties (`color`, `background-color`, `border-color`, `fill`, `stroke`,
  `box-shadow`) may transition once on a change of state.
- No layout property animates.
- Nothing in the motion layer repeats but the flow strokes (the page's backdrop starfield drifts
  separately). They march only inside the current beat (`.ws-current`) and pause while the tab is
  hidden.
- With motion off nothing moves, steps swap at once, and arrowheads still show direction.

`tests/test_workshop_motion.py`, `tests/js/motion.test.js` and `tests/js/engine.test.js` pin
these.
