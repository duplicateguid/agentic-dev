"use strict";
/* A minimal in-memory DOM for engine tests: a tree, simple selectors, well-formed innerHTML and events.
   It covers only what assets/workshop.js uses, so the tests need no npm dependency. */

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const FOLLOWING = 4;
const PRECEDING = 2;
const VOID_TAGS = new Set(["br", "hr", "img", "input", "link", "meta", "wbr"]);
const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": "\"" };
const HTML_TOKEN = /<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>|[^<]+|</g;
const ATTRIBUTE = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;
const SIMPLE_SELECTOR = /^([a-z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="?([^"\]]*)"?)?\]|:not\(([^)]*)\)/gi;
const HIDING_CLASSES = ["ws-hidden", "ws-out"];
const OPTIONAL_ATTR = "data-ws-optional";
const HIDE_OPTIONAL = "ws-hide-optional";

const decode = (text) => text.replace(/&(amp|lt|gt|quot);/g, (entity) => ENTITIES[entity]);

class Target {
  constructor() { this.handlers = {}; }

  addEventListener(type, handler) { (this.handlers[type] = this.handlers[type] || []).push(handler); }

  /* Runs this target's own listeners with `this` bound to it, and returns the event. */
  fire(type, extra) {
    const event = Object.assign({ type, target: this, detail: 1, defaultPrevented: false }, extra);
    event.preventDefault = () => { event.defaultPrevented = true; };
    for (const handler of this.handlers[type] || []) handler.call(this, event);
    return event;
  }
}

class TextNode {
  constructor(data) {
    this.nodeType = TEXT_NODE;
    this.data = data;
    this.parentNode = null;
  }

  get textContent() { return this.data; }

  cloneNode() { return new TextNode(this.data); }
}

function matchesPart(element, [, tag, id, className, attr, value, not]) {
  if (tag !== undefined) return element.tagName === tag.toUpperCase();
  if (id !== undefined) return element.id === id;
  if (className !== undefined) return element.classList.contains(className);
  if (not !== undefined) return !matchesCompound(element, not);
  if (value === undefined) return element.hasAttribute(attr);
  return element.getAttribute(attr) === value;
}

function matchesCompound(element, compound) {
  return Array.from(compound.matchAll(SIMPLE_SELECTOR)).every((part) => matchesPart(element, part));
}

/* Descendant combinators only: the last compound matches the element, the rest its ancestors. */
function matchesChain(element, chain) {
  if (!matchesCompound(element, chain[chain.length - 1])) return false;
  let wanted = chain.length - 2;
  for (let node = element.parentElement; node && wanted >= 0; node = node.parentElement) {
    if (matchesCompound(node, chain[wanted])) wanted -= 1;
  }
  return wanted < 0;
}

const parseSelector = (selector) => selector.split(",").map((one) => one.trim().split(/\s+/));

function descendants(element) {
  return element.childNodes
    .filter((node) => node.nodeType === ELEMENT_NODE)
    .flatMap((node) => [node, ...descendants(node)]);
}

function rootOf(node) {
  let current = node;
  while (current.parentNode) current = current.parentNode;
  return current;
}

class Element extends Target {
  constructor(tag) {
    super();
    this.nodeType = ELEMENT_NODE;
    this.tagName = tag.toUpperCase();
    this.attributes = new Map();
    this.childNodes = [];
    this.parentNode = null;
    this.source = "";
    this.offsetHeight = 0;
    this.top = 0;
    this.styles = {};
    this.style = { setProperty: (name, value) => { this.styles[name] = value; } };
  }

  /* ---------- attributes ---------- */
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  removeAttribute(name) { this.attributes.delete(name); }
  hasAttribute(name) { return this.attributes.has(name); }
  get id() { return this.getAttribute("id") || ""; }
  set id(value) { this.setAttribute("id", value); }
  get href() { return this.getAttribute("href") || ""; }
  set href(value) { this.setAttribute("href", value); }
  get className() { return this.getAttribute("class") || ""; }
  set className(value) { this.setAttribute("class", value); }
  get hidden() { return this.hasAttribute("hidden"); }
  set hidden(value) { if (value) this.setAttribute("hidden", ""); else this.removeAttribute("hidden"); }

  get classList() {
    const read = () => this.className.split(/\s+/).filter(Boolean);
    const toggle = (name, force) => {
      const names = new Set(read());
      const on = force === undefined ? !names.has(name) : force;
      if (on) names.add(name); else names.delete(name);
      this.className = Array.from(names).join(" ");
    };
    return {
      contains: (name) => read().includes(name),
      add: (name) => toggle(name, true),
      remove: (...names) => names.forEach((name) => toggle(name, false)),
      toggle
    };
  }

  /* ---------- tree ---------- */
  get parentElement() { return this.parentNode; }
  get firstChild() { return this.childNodes[0] || null; }

  appendChild(node) { return this.insertBefore(node, null); }

  insertBefore(node, before) {
    if (node.parentNode) node.parentNode.removeChild(node);
    const at = before ? this.childNodes.indexOf(before) : this.childNodes.length;
    this.childNodes.splice(at, 0, node);
    node.parentNode = this;
    return node;
  }

  removeChild(node) {
    this.childNodes.splice(this.childNodes.indexOf(node), 1);
    node.parentNode = null;
    return node;
  }

  cloneNode() {
    const copy = new Element(this.tagName);
    this.attributes.forEach((value, name) => copy.setAttribute(name, value));
    this.childNodes.forEach((node) => copy.appendChild(node.cloneNode()));
    return copy;
  }

  get textContent() { return this.childNodes.map((node) => node.textContent).join(""); }

  set textContent(value) {
    this.childNodes = [];
    if (value !== "") this.appendChild(new TextNode(String(value)));
  }

  /* Reading returns the markup last assigned, which is what the engine tests compare. */
  get innerHTML() { return this.source; }

  set innerHTML(markup) {
    this.source = String(markup);
    this.childNodes = [];
    parseInto(this, this.source);
  }

  /* ---------- queries ---------- */
  matches(selector) { return parseSelector(selector).some((chain) => matchesChain(this, chain)); }
  querySelectorAll(selector) { return descendants(this).filter((node) => node.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }

  closest(selector) {
    let node = this;
    while (node && !node.matches(selector)) node = node.parentElement;
    return node;
  }

  compareDocumentPosition(other) {
    const order = descendants(rootOf(this));
    return order.indexOf(other) > order.indexOf(this) ? FOLLOWING : PRECEDING;
  }

  get rows() { return this.querySelectorAll("tr"); }
  get cells() { return this.childNodes.filter((node) => node.tagName === "TD" || node.tagName === "TH"); }

  /* ---------- layout, focus and events ---------- */
  isHidden() {
    if (this.hidden || HIDING_CLASSES.some((name) => this.classList.contains(name))) return true;
    return this.hasAttribute(OPTIONAL_ATTR) && rootOf(this).querySelector("body").classList.contains(HIDE_OPTIONAL);
  }

  get offsetParent() {
    for (let node = this; node; node = node.parentElement) {
      if (node.isHidden()) return null;
    }
    return this.parentElement;
  }

  getClientRects() { return this.offsetParent ? [this.getBoundingClientRect()] : []; }
  getBoundingClientRect() { return { top: this.top }; }
  scrollIntoView(options) { this.scrolled = options; }
  focus() { Element.focused = this; }
  blur() { this.blurred = true; }
  select() { Element.selected = this; }
  click() { this.fire("click"); }

  /* Like the DOM's: listeners see the event's detail, and the result is false once one cancels it. */
  dispatchEvent(event) {
    let prevented = false;
    for (let node = this; node; node = event.bubbles ? node.parentElement : null) {
      prevented = node.fire(event.type, { detail: event.detail, defaultPrevented: prevented }).defaultPrevented;
    }
    return !(event.cancelable && prevented);
  }
}

function addElement(parent, tag, attributes) {
  const element = new Element(tag);
  for (const [, name, double, single] of attributes.matchAll(ATTRIBUTE)) {
    element.setAttribute(name, decode(double !== undefined ? double : single || ""));
  }
  parent.appendChild(element);
  return element;
}

/* Parses well-formed markup, which is all the engine and its tests write. */
function parseInto(parent, markup) {
  let open = parent;
  for (const [token, closing, tag, attributes, selfClosed] of markup.matchAll(HTML_TOKEN)) {
    if (closing) {
      open = open === parent ? open : open.parentNode;
    } else if (tag) {
      const element = addElement(open, tag, attributes);
      if (!selfClosed && !VOID_TAGS.has(tag.toLowerCase())) open = element;
    } else {
      open.appendChild(new TextNode(decode(token)));
    }
  }
}

class Document extends Target {
  constructor(bodyMarkup) {
    super();
    this.readyState = "loading";
    this.documentElement = new Element("html");
    this.body = this.documentElement.appendChild(new Element("body"));
    this.body.innerHTML = bodyMarkup;
    this.copyResult = true;
  }

  createElement(tag) { return new Element(tag); }
  createTextNode(data) { return new TextNode(data); }
  querySelector(selector) { return this.documentElement.querySelector(selector); }
  querySelectorAll(selector) { return this.documentElement.querySelectorAll(selector); }
  getElementById(id) { return this.querySelector("#" + id); }
  execCommand() {
    if (this.copyResult === null) throw new Error("copy is not allowed");
    return this.copyResult;
  }
}

module.exports = { Document, Element, Target };
