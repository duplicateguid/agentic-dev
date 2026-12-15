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
| `ws-pulse` | Any element | One soft opacity pulse each time it gains `on` |
| `ws-enter` | Any element | Fades and rises once when it appears |

Do not set `stroke-dasharray` on a flow stroke in section CSS, or the dashes are lost. Draw your
own arrowhead on every flow stroke, because direction must still read with motion off.

Reveal answers, quiz feedback and poll takeaways (`.ws-takeaway`) enter the same way without
carrying `ws-enter`.

Steppers need no markup. The outgoing step fades and slides out, the incoming one slides in from
the side it comes from, and the stepper's height eases between the two.

## Custom properties

| Property | Value | Use |
| --- | --- | --- |
| `--ws-t` | `220ms` | Entrances and the step transition |
| `--ws-t-pulse` | `300ms` | Pulse |
| `--ws-t-march` | `1.2s` | One cycle of marching dashes |
| `--ws-rise` | `.4rem` | Entrance distance |
| `--ws-slide` | `1.5rem` | Step slide distance |
| `--ws-dash`, `--ws-gap` | `4` | Dash pattern, in the stroke's own units |
| `--ws-pulse-low` | `.45` | Lowest opacity of a pulse |

## Motion switch

`M` turns motion off and on. The choice is stored as `agentic-workshop:motion` and shown in the
footer. Off sets `data-ws-motion="off"` on `<html>`. `prefers-reduced-motion: reduce` gives the
same result without the key. Scripts read the combined state from `WorkshopMotion.enabled()`.

## Limits

- Only `transform`, `opacity` and `stroke-dashoffset` animate. The one exception is the stepper's
  height, which `motion.js` animates so that a step change does not jump.
- Transitions take 150 to 300ms. A repeating cycle takes 1.2s or longer and moves one dash period.
- Repeating motion runs only inside the current beat (`.ws-current`) and pauses while the tab is
  hidden.
- With motion off nothing moves, and arrowheads still show direction.

`tests/test_workshop_motion.py` and `tests/js/motion.test.js` pin these.
