/* Motion layer: the flow diagram, the stepper's height change and the motion switch (key M).
   The CSS classes live in motion.css. Runs after workshop.js has rendered the sections. */
(function (global) {
  "use strict";

  var STORE_KEY = "agentic-workshop:motion";
  var ROOT_MOTION = "data-ws-motion";
  var ROOT_HIDDEN = "data-ws-hidden";
  var OFF = "off";
  var ON = "on";
  var LOOP = "loop";
  var FLOW_SEL = "[data-ws-flow]";
  var STEPPER_SEL = "[data-ws-stepper]";
  var STEP_SEL = "[data-ws-step]";
  var CURRENT_STEP_SEL = "[data-ws-step].on:not(.ws-leaving)";
  var LEAVING_SEL = "[data-ws-step].ws-leaving";
  var RETURN_LABEL = "Loop: the last step leads back to the first";
  var HEIGHT_MS = 220;
  /* Distance from the diagram's edge to the return connector, and the arrowhead's size, in CSS pixels. */
  var RETURN_INSET = 8;
  var HEAD = 5;
  var LINK_SVG = '<svg viewBox="0 0 24 24" focusable="false"><line class="ws-flow ws-flow-line" x1="1" y1="12" x2="17" y2="12"/>' +
    '<path class="ws-flow-head" d="M16 7L23 12L16 17Z"/></svg>';
  var RETURN_SVG = '<svg focusable="false"><path class="ws-flow ws-flow-line"/><path class="ws-flow-head"/></svg>';

  var diagrams = [];
  var motionOff = false;

  function all(sel, root) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }

  function reducedMotion() {
    return Boolean(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function enabled() { return !motionOff && !reducedMotion(); }

  /* ---------- pure helpers ---------- */

  /* Which nodes are lit and which connectors flow. links[i] is the connector into node i; in a loop the
     return connector leads into node 0. A null index means no stepper: everything flows, nothing is lit. */
  function flowState(count, loop, index) {
    var nodes = [], links = [];
    for (var i = 0; i < count; i++) {
      nodes.push(i === index);
      links.push((i > 0 || loop) && (index === null || i === index));
    }
    return { nodes: nodes, links: links };
  }

  /* The return connector: down from the last node, along the bottom, up the left gutter and into the first
     node. Rectangles are relative to the diagram. */
  function returnPath(height, first, last) {
    var x = last.left + last.width / 2;
    var bottom = height - RETURN_INSET;
    var y = first.top + first.height / 2;
    var tip = first.left;
    return {
      line: "M" + x + " " + (last.top + last.height) + "V" + bottom + "H" + RETURN_INSET + "V" + y + "H" + (tip - HEAD),
      head: "M" + (tip - HEAD) + " " + (y - HEAD) + "L" + tip + " " + y + "L" + (tip - HEAD) + " " + (y + HEAD) + "Z"
    };
  }

  function relativeRect(box, origin) {
    return { left: box.left - origin.left, top: box.top - origin.top, width: box.width, height: box.height };
  }

  /* The stepper's height before a step, from its height now and the two steps' heights. */
  function previousHeight(now, incoming, leaving) { return now - incoming + leaving; }

  /* ---------- flow diagram ---------- */

  function wrapNode(item, document) {
    var box = document.createElement("span");
    box.className = "ws-flow-box";
    while (item.firstChild) { box.appendChild(item.firstChild); }
    item.classList.add("ws-flow-node");
    item.appendChild(box);
    return box;
  }

  function addLink(item, box, document) {
    var link = document.createElement("span");
    link.className = "ws-flow-link";
    link.setAttribute("aria-hidden", "true");
    link.innerHTML = LINK_SVG;
    item.insertBefore(link, box);
    return link.querySelector(".ws-flow-line");
  }

  function addReturn(list, document) {
    var item = document.createElement("li");
    item.className = "ws-flow-return";
    item.setAttribute("aria-hidden", "true");
    item.innerHTML = RETURN_SVG;
    list.appendChild(item);
    list.setAttribute("aria-label", RETURN_LABEL);
    return { line: item.querySelector(".ws-flow-line"), head: item.querySelector(".ws-flow-head") };
  }

  function buildFlow(list, document) {
    /* Direct children only, so a list nested inside a node stays that node's content. */
    var items = Array.prototype.filter.call(list.childNodes, function (node) { return node.tagName === "LI"; });
    if (!items.length) { return null; }
    var boxes = items.map(function (item) { return wrapNode(item, document); });
    var links = items.map(function (item, i) { return i ? addLink(item, boxes[i], document) : null; });
    var loop = list.getAttribute("data-ws-flow") === LOOP && items.length > 1;
    var back = loop ? addReturn(list, document) : null;
    if (back) { links[0] = back.line; }
    list.setAttribute("role", "list");
    return { list: list, items: items, boxes: boxes, links: links, back: back, stepper: list.closest(STEPPER_SEL) };
  }

  function paint(flow, index) {
    var state = flowState(flow.items.length, Boolean(flow.back), index);
    flow.items.forEach(function (item, i) { item.classList.toggle(ON, state.nodes[i]); });
    flow.links.forEach(function (link, i) {
      if (link) { link.classList.toggle(ON, state.links[i]); }
    });
  }

  function drawReturn(flow) {
    if (!flow.back) { return; }
    var origin = flow.list.getBoundingClientRect();
    /* A hidden diagram has no size; the resize observer redraws it when it appears. */
    if (!origin.width) { return; }
    var first = relativeRect(flow.boxes[0].getBoundingClientRect(), origin);
    var last = relativeRect(flow.boxes[flow.boxes.length - 1].getBoundingClientRect(), origin);
    var path = returnPath(origin.height, first, last);
    flow.back.line.setAttribute("d", path.line);
    flow.back.head.setAttribute("d", path.head);
  }

  function watchSize(flow) {
    if (!flow.back) { return; }
    function redraw() { drawReturn(flow); }
    if (global.ResizeObserver) { new global.ResizeObserver(redraw).observe(flow.list); } else { global.addEventListener("resize", redraw); }
    redraw();
  }

  function currentIndex(stepper) {
    var index = all(STEP_SEL, stepper).indexOf(stepper.querySelector(CURRENT_STEP_SEL));
    return Math.max(0, index);
  }

  function mountFlows(document) {
    diagrams = all(FLOW_SEL, document).map(function (list) { return buildFlow(list, document); }).filter(Boolean);
    diagrams.forEach(function (flow) {
      paint(flow, flow.stepper ? currentIndex(flow.stepper) : null);
      watchSize(flow);
    });
  }

  /* ---------- stepper ---------- */

  /* Lays the outgoing step over the incoming one and animates the stepper between their two heights.
     Height is the one property animated outside transform, opacity and stroke-dashoffset. */
  function settleStep(stepper) {
    var incoming = stepper.querySelector(CURRENT_STEP_SEL);
    var leaving = stepper.querySelector(LEAVING_SEL);
    if (!enabled() || !incoming || !leaving) { return; }
    stepper.style.setProperty("--ws-step-top", incoming.offsetTop + "px");
    stepper.style.setProperty("--ws-step-left", incoming.offsetLeft + "px");
    stepper.style.setProperty("--ws-step-width", incoming.offsetWidth + "px");
    var now = stepper.offsetHeight;
    var before = previousHeight(now, incoming.offsetHeight, leaving.offsetHeight);
    if (stepper.animate && before !== now) {
      stepper.animate([{ height: before + "px" }, { height: now + "px" }], { duration: HEIGHT_MS, easing: "ease-out" });
    }
  }

  function onStep(event) {
    var stepper = event.target;
    settleStep(stepper);
    diagrams.forEach(function (flow) {
      if (flow.stepper === stepper) { paint(flow, event.detail.index); }
    });
  }

  /* ---------- motion switch and visibility ---------- */

  function loadOff() {
    try { return JSON.parse(global.localStorage.getItem(STORE_KEY)) === OFF; } catch (e) { return false; }
  }

  function saveOff() {
    try { global.localStorage.setItem(STORE_KEY, JSON.stringify(motionOff ? OFF : ON)); } catch (e) { /* storage unavailable (file://, iframe) */ }
  }

  function setMotion(document, off) {
    motionOff = off;
    var root = document.documentElement;
    if (off) { root.setAttribute(ROOT_MOTION, OFF); } else { root.removeAttribute(ROOT_MOTION); }
    var label = document.getElementById("ws-motion-state");
    if (label) { label.textContent = enabled() ? "(on)" : "(off)"; }
  }

  function typing(target) {
    if (!target) { return false; }
    return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].indexOf(target.tagName) >= 0;
  }

  function onKey(document, e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) { return; }
    if (String(e.key).toLowerCase() !== "m") { return; }
    e.preventDefault();
    setMotion(document, !motionOff);
    saveOff();
  }

  function onVisibility(document) {
    var root = document.documentElement;
    if (document.hidden) { root.setAttribute(ROOT_HIDDEN, ""); } else { root.removeAttribute(ROOT_HIDDEN); }
  }

  function start(document) {
    setMotion(document, loadOff());
    mountFlows(document);
    document.addEventListener("ws:step", onStep);
    document.addEventListener("keydown", function (e) { onKey(document, e); });
    document.addEventListener("visibilitychange", function () { onVisibility(document); });
    onVisibility(document);
  }

  global.WorkshopMotion = {
    enabled: enabled,
    flowState: flowState,
    returnPath: returnPath,
    previousHeight: previousHeight
  };
  var doc = global.document;
  if (doc.readyState === "loading") { doc.addEventListener("DOMContentLoaded", function () { start(doc); }); } else { global.setTimeout(function () { start(doc); }, 0); }
})(window);
