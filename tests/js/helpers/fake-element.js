"use strict";
/* A minimal fake element for the act tests: attributes, a class set, click handlers, hidden, text and HTML.
   Also the helpers that read a set of fake elements back, shared by fleet-05.test.js and fleet-07.test.js (block B0). */

const ON = "on";

/* A minimal element: attributes, a class set, click handlers, hidden, text and HTML. */
function element(attrs) {
  const el = { attrs: Object.assign({}, attrs), classes: new Set(), handlers: {}, hidden: false,
    textContent: "", innerHTML: "" };
  el.getAttribute = (name) => (name in el.attrs ? el.attrs[name] : null);
  el.setAttribute = (name, value) => { el.attrs[name] = String(value); };
  el.addEventListener = (type, fn) => { el.handlers[type] = fn; };
  el.click = () => el.handlers.click();
  el.classList = {
    add: (name) => { el.classes.add(name); },
    remove: (name) => { el.classes.delete(name); },
    toggle: (name, on) => { if (on) { el.classes.add(name); } else { el.classes.delete(name); } }
  };
  return el;
}

function root(selector, box) {
  return { querySelector: (s) => (s === selector ? box : null) };
}

/* The values of ``attr`` on the elements that carry the "on" class, sorted. */
function lit(elements, attr) {
  return elements.filter((el) => el.classes.has(ON)).map((el) => el.getAttribute(attr)).sort();
}

function indexes(count) {
  return Array.from({ length: count }, (_, i) => String(i));
}

module.exports = { element, root, lit, indexes };
