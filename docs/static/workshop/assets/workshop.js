/* Workshop engine: vanilla JS, no dependencies, no network. Works from file:// and inside the docs iframe. */
(function (global) {
  "use strict";

  var ALL = "all";
  var TRACK_CLASS_PREFIX = "ws-track-";
  var TRACKS = [
    { id: "pilot", label: "Pilot", name: "Track I · Pilot",
      goal: "Fix one bug in a single Claude Code session, then a harder one with separate research, plan, build and review agents." },
    { id: "fleet", label: "Fleet Commander", name: "Track II · Fleet Commander",
      goal: "Coordinate a fleet of agents across multiple tasks or a whole story with shared standards, explicit model selection, independent review and auditable cleanup." }
  ];
  var FILTERS = [ALL].concat(TRACKS.map(function (t) { return t.id; }));
  var ALL_GOAL = "Two tracks, each ending in a capability you can ship: Pilot fixes bugs with one session and then a small agent crew; Fleet Commander runs a fleet across a whole story.";
  var FONT_MIN = 0.7, FONT_MAX = 1.6, FONT_STEP = 0.1;
  var STORE_PREFIX = "agentic-workshop:";
  var BEAT_SEL = "[data-ws-beat]";
  var CURRENT = "ws-current";
  var HIDDEN = "ws-hidden";
  var COPY_LABEL = "Copy";
  var TABLE_WRAP = "ws-tablewrap";
  /* Table cells at most this long are labels or values and stay on one line. */
  var SHORT_CELL_CHARS = 28;
  var SHORT_CELL_WORDS = 3;
  var WIDE_TABLE_COLS = 4;
  var LONG_PATH_CHARS = 24;
  var ARIA_CURRENT = "aria-current";
  var SMOOTH = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
  var ANCHOR_CLASS = "ws-anchor";
  var TITLE_ATTR = "data-ws-title";
  var OVERVIEW_LABEL = "Overview";

  var acts = [];
  var state = { filter: ALL, beat: -1, showOptional: true, font: 1 };
  var started = false;
  /* Non-beat element (a TOC-jumped heading) that ← / → step from when no beat is current. */
  var cursor = null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function track(id) { return TRACKS.filter(function (t) { return t.id === id; })[0]; }
  /* Unknown ids (including the retired junior/intermediate/advanced/senior) resolve to fallback. */
  function normTrack(id, fallback) { return track(id) ? id : fallback; }
  function normActTrack(id) { return normTrack(id, TRACKS[0].id); }
  function normFilter(id) { return normTrack(id, ALL); }
  function trackClass(id) { return TRACK_CLASS_PREFIX + id; }
  /* trackGoal: true shows the track's own exit goal; a string overrides it. */
  function trackGoalText(def) { return def.trackGoal === true ? track(normActTrack(def.track)).goal : def.trackGoal; }

  function load(key, fallback) {
    try { var v = global.localStorage.getItem(STORE_PREFIX + key); return v === null ? fallback : JSON.parse(v); }
    catch (e) { return fallback; }
  }
  function save(key, value) {
    try { global.localStorage.setItem(STORE_PREFIX + key, JSON.stringify(value)); } catch (e) { /* storage unavailable (file://, iframe) */ }
  }

  function registerAct(def) {
    if (!def || typeof def.order !== "number") { throw new Error("Workshop.registerAct: order is required"); }
    def.track = normActTrack(def.track);
    def.id = def.id || "act-" + pad(def.order);
    acts = acts.filter(function (a) { return a.order !== def.order; });
    acts.push(def);
    acts.sort(function (a, b) { return a.order - b.order; });
    if (started) { renderAct(def); buildRail(); applyFilter(); if (pendingHash) { goToHash(pendingHash, true); } }
  }

  function mountFor(def) {
    var el = document.getElementById(def.id) || document.getElementById("act-" + pad(def.order));
    if (!el) {
      el = document.createElement("section");
      el.id = def.id;
      $("#ws-main").appendChild(el);
    }
    return el;
  }

  function renderAct(def) {
    var root = mountFor(def);
    var t = track(def.track);
    root.className = "ws-act " + trackClass(def.track);
    root.setAttribute("data-track", def.track);
    root.setAttribute("data-order", def.order);
    var kicker = pad(def.order) + " · " + t.name + (def.minutes ? " · " + def.minutes + " min" : "") +
      (def.kicker ? " · " + def.kicker : "");
    root.innerHTML = '<div class="ws-kicker">' + kicker + "</div><h2>" + (def.title || "") + "</h2>" + (def.html || "") +
      (def.trackGoal ? '<div class="ws-trackgoal">' + trackGoalText(def) + "</div>" : "");
    if (def.optional) { root.setAttribute("data-ws-optional", ""); }
    wireComponents(root);
    if (typeof def.init === "function") {
      try { def.init(root, api); } catch (e) { if (global.console) { global.console.error("Workshop: init failed for " + def.id, e); } }
    }
    assignIds(root);
  }

  /* ---------- declarative components ---------- */

  function wirePoll(el) {
    var opts = $all("button[data-ws-option]", el);
    var counts = opts.map(function () { return 0; });
    var bars = document.createElement("div");
    bars.className = "ws-bars " + HIDDEN;
    var reveal = $("[data-ws-poll-reveal]", el);
    if (!reveal) {
      reveal = document.createElement("button");
      reveal.type = "button";
      reveal.textContent = "Reveal results";
      var p = document.createElement("p");
      p.appendChild(reveal);
      el.appendChild(p);
    }
    el.appendChild(bars);
    function draw() {
      var total = counts.reduce(function (a, b) { return a + b; }, 0) || 1;
      bars.innerHTML = opts.map(function (o, i) {
        var pct = Math.round(counts[i] * 100 / total);
        return '<div class="ws-bar"><span class="t"></span><span class="f"><i style="--p:' + pct / 100 + '"></i></span><span class="n">' + counts[i] + "</span></div>";
      }).join("");
      $all(".ws-bar .t", bars).forEach(function (t, i) { t.textContent = opts[i].textContent; });
    }
    opts.forEach(function (o, i) {
      o.type = "button";
      o.addEventListener("click", function () { counts[i] += 1; o.classList.add("picked"); draw(); });
    });
    reveal.addEventListener("click", function () { draw(); bars.classList.toggle(HIDDEN); });
  }

  function wireReveal(el) {
    var answer = $("[data-ws-answer]", el);
    var btn = $("button:not([data-ws-option])", el);
    if (!answer || !btn) { return; }
    answer.hidden = true;
    btn.type = "button";
    btn.addEventListener("click", function () {
      answer.hidden = !answer.hidden;
      btn.setAttribute("aria-expanded", String(!answer.hidden));
    });
  }

  function wireQuiz(el) {
    var opts = $all("button[data-ws-option], button[data-correct]", el);
    var fb = $(".ws-feedback", el);
    if (!fb) { fb = document.createElement("div"); fb.className = "ws-feedback"; el.appendChild(fb); }
    opts.forEach(function (o) {
      o.type = "button";
      o.addEventListener("click", function () {
        var ok = o.getAttribute("data-correct") === "true" || o.getAttribute("data-correct") === "";
        opts.forEach(function (x) { x.classList.remove("right", "wrong"); });
        o.classList.add(ok ? "right" : "wrong");
        fb.classList.toggle("bad", !ok);
        fb.textContent = o.getAttribute("data-feedback") || (ok ? "Correct." : "Not quite — try another option.");
      });
    });
  }

  /* done(ok) receives true when either clipboard path succeeded. */
  function copyText(text, done) {
    if (global.navigator && global.navigator.clipboard && global.isSecureContext) {
      global.navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
      return;
    }
    done(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    var ok = false;
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { ok = document.execCommand("copy") === true; } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function preText(pre) {
    var clone = pre.cloneNode(true);
    $all(".ws-copy", clone).forEach(function (b) { b.parentNode.removeChild(b); });
    return clone.textContent.replace(/\s+$/, "");
  }

  function wireCopy(pre) {
    if (pre.getAttribute("data-ws-kind") === "output") { return; }
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ws-copy";
    btn.textContent = COPY_LABEL;
    btn.addEventListener("click", function () {
      var text = pre.getAttribute("data-ws-copy") || preText(pre);
      copyText(text, function (ok) {
        btn.textContent = ok ? "Copied" : "Copy failed — select manually";
        global.setTimeout(function () { btn.textContent = COPY_LABEL; }, ok ? 1200 : 2500);
      });
    });
    pre.appendChild(btn);
  }

  function wireStepper(el) {
    var steps = $all("[data-ws-step]", el);
    if (!steps.length) { return; }
    var i = 0;
    var nav = document.createElement("div");
    nav.className = "ws-stepnav";
    nav.innerHTML = '<button type="button" data-dir="-1">◀ Prev</button><span class="ws-steppos mono"></span><button type="button" data-dir="1">Next ▶</button>';
    el.appendChild(nav);
    function show() {
      steps.forEach(function (s, k) { s.classList.toggle("on", k === i); });
      $(".ws-steppos", nav).textContent = (i + 1) + " / " + steps.length;
    }
    $all("button", nav).forEach(function (b) {
      b.addEventListener("click", function () {
        i = Math.max(0, Math.min(steps.length - 1, i + Number(b.getAttribute("data-dir"))));
        show();
      });
    });
    show();
  }

  function wireComponents(root) {
    $all("[data-ws-poll]", root).forEach(wirePoll);
    $all("[data-ws-reveal]", root).forEach(wireReveal);
    $all("[data-ws-quiz]", root).forEach(wireQuiz);
    $all("pre[data-ws-copy]", root).forEach(wireCopy);
    $all("[data-ws-stepper]", root).forEach(wireStepper);
    $all("table", root).forEach(wrapTable);
    $all("code", root).forEach(function (c) { if (!c.closest("pre")) { breakPaths(c); } });
  }

  /* Lets wide tables scroll inside their own box instead of widening the page on small screens. */
  function wrapTable(t) {
    if (t.parentNode.classList.contains(TABLE_WRAP)) { return; }
    var w = document.createElement("div");
    w.className = TABLE_WRAP;
    t.parentNode.insertBefore(w, t);
    w.appendChild(t);
    markColumns(t);
  }

  /* Keeps short label/value cells on one line so the prose column absorbs the squeeze. */
  function markColumns(t) {
    var rows = Array.prototype.slice.call(t.rows);
    var cols = rows.reduce(function (n, r) { return Math.max(n, r.cells.length); }, 0);
    if (cols >= WIDE_TABLE_COLS) { t.classList.add("ws-wide"); }
    if (cols < 2) { return; }
    $all("td,th", t).forEach(function (cell) {
      var text = cell.textContent.trim();
      if (text.length <= SHORT_CELL_CHARS && text.split(/\s+/).length <= SHORT_CELL_WORDS) { cell.classList.add("ws-nw"); }
    });
  }

  /* Lets long inline paths wrap at a slash rather than mid-word; <wbr> adds no characters to copied text. */
  function breakPaths(code) {
    var node = code.firstChild;
    if (code.childNodes.length !== 1 || node.nodeType !== 3 || node.data.length < LONG_PATH_CHARS || node.data.indexOf("/") < 0) { return; }
    var parts = node.data.split("/");
    code.textContent = "";
    parts.forEach(function (part, i) {
      code.appendChild(document.createTextNode(part + (i < parts.length - 1 ? "/" : "")));
      if (i < parts.length - 1) { code.appendChild(document.createElement("wbr")); }
    });
  }

  /* ---------- chrome: rail, filter, beats ---------- */

  function minutesFor(trackId) {
    return acts.filter(function (a) { return a.track === trackId; })
      .reduce(function (sum, a) { return sum + (Number(a.minutes) || 0); }, 0);
  }

  /* Number tile, title and minutes are separate boxes so the rail can lay them out as a vertical bar. */
  function railItem(a) {
    return '<li data-order="' + a.order + '"><a href="#' + a.id + '"><b>' + pad(a.order) + '</b> <span class="ws-rail-t">' +
      (a.title || "") + "</span> <em>" + (a.minutes ? a.minutes + "m" : "") + "</em></a></li>";
  }

  function buildRail() {
    var rail = $("#ws-rail");
    if (!rail) { return; }
    rail.innerHTML = TRACKS.map(function (t) {
      var items = acts.filter(function (a) { return a.track === t.id; }).map(railItem).join("");
      var cls = trackClass(t.id);
      return '<div class="ws-trk ' + cls + '" data-track="' + t.id + '"><h4><span>' + t.name + "</span><span>" +
        minutesFor(t.id) + "m</span></h4><small>Exit goal: " + t.goal + '</small></div><ul class="' + cls + '" data-track="' + t.id + '">' + items + "</ul>";
    }).join("");
    $all("li", rail).forEach(function (li) {
      $("a", li).addEventListener("click", function (e) {
        e.preventDefault();
        jump(Number(li.getAttribute("data-order")));
      });
    });
  }

  function buildTracks() {
    var host = $("#ws-tracks");
    if (!host) { return; }
    host.innerHTML = FILTERS.map(function (f) {
      var label = f === ALL ? "All" : track(f).label;
      return '<button type="button" data-filter="' + f + '">' + label + "</button>";
    }).join("");
    $all("button", host).forEach(function (b) {
      b.addEventListener("click", function () { setFilter(b.getAttribute("data-filter")); });
    });
  }

  function applyFilter() {
    var f = state.filter;
    $all(".ws-act").forEach(function (s) {
      var tr = s.getAttribute("data-track");
      s.classList.toggle("ws-out", f !== ALL && tr !== f);
    });
    $all("#ws-rail [data-track]").forEach(function (el) {
      el.classList.toggle("ws-dim", f !== ALL && el.getAttribute("data-track") !== f);
    });
    $all("#ws-tracks button").forEach(function (b) {
      var on = b.getAttribute("data-filter") === f;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
    var goal = $("#ws-goal");
    if (started) { queueToc(true); }
    if (goal) {
      var t = track(f);
      goal.className = "ws-goal" + (t ? " " + trackClass(t.id) : "");
      goal.textContent = t ? t.name + " exit goal: " + t.goal : ALL_GOAL;
    }
  }

  function setFilter(f) {
    if (FILTERS.indexOf(f) < 0) { return; }
    state.filter = f;
    save("filter", f);
    applyFilter();
    state.beat = -1;
    clearCurrent();
  }

  function visibleBeats() {
    return $all(BEAT_SEL).filter(function (b) { return b.offsetParent !== null; });
  }

  function clearCurrent() { $all("." + CURRENT).forEach(function (b) { b.classList.remove(CURRENT); }); }

  function markActive(order) {
    $all("#ws-rail li").forEach(function (li) {
      var a = Number(li.getAttribute("data-order")) === order;
      li.classList.toggle("active", a);
      if (a) { li.setAttribute(ARIA_CURRENT, "true"); } else { li.removeAttribute(ARIA_CURRENT); }
    });
  }

  /* scrollTarget defaults to the beat; a section jump passes the section so its title stays visible. */
  function focusBeat(beat, scrollTarget) {
    clearCurrent();
    cursor = null;
    beat.classList.add(CURRENT);
    (scrollTarget || beat).scrollIntoView({ block: "start", behavior: scrollMode() });
    /* Move focus with the highlight so keyboard and screen-reader users keep their place. */
    beat.setAttribute("tabindex", "-1");
    beat.focus({ preventScroll: true });
    var act = beat.closest(".ws-act");
    if (act) { markActive(Number(act.getAttribute("data-order"))); }
  }

  /* Index of the beat to move to when the current beat is no longer visible (e.g. hidden by O). */
  function nearestFrom(cur, beats, dir) {
    var FOLLOWING = Node.DOCUMENT_POSITION_FOLLOWING;
    if (dir > 0) {
      for (var i = 0; i < beats.length; i++) {
        if (cur.compareDocumentPosition(beats[i]) & FOLLOWING) { return i; }
      }
      return beats.length - 1;
    }
    for (var j = beats.length - 1; j >= 0; j--) {
      if (!(cur.compareDocumentPosition(beats[j]) & FOLLOWING)) { return j; }
    }
    return 0;
  }

  function step(dir) {
    var beats = visibleBeats();
    if (!beats.length) { return; }
    var cur = $("." + CURRENT) || cursor;
    var idx = cur ? beats.indexOf(cur) : -1;
    var next;
    if (idx >= 0) {
      next = Math.max(0, Math.min(beats.length - 1, idx + dir));
    } else if (cur) {
      next = nearestFrom(cur, beats, dir);
    } else {
      next = 0;
    }
    state.beat = next;
    focusBeat(beats[next]);
  }

  function jump(order) {
    jumpTo(order);
    var def = acts.filter(function (a) { return a.order === order; })[0];
    var sec = def && document.getElementById(def.id);
    var h2 = sec && $("h2", sec);
    if (h2 && h2.id) { setHash(h2.id); }
  }

  function jumpTo(order) {
    var def = acts.filter(function (a) { return a.order === order; })[0];
    if (!def) { return; }
    if (state.filter !== ALL && state.filter !== def.track) { setFilter(def.track); }
    var el = document.getElementById(def.id);
    if (!el) { return; }
    clearCurrent();
    var first = $(BEAT_SEL, el);
    if (first && first.offsetParent !== null) { focusBeat(first, el); } else { el.scrollIntoView({ block: "start", behavior: scrollMode() }); }
    markActive(order);
  }

  /* ---------- Overview: right-hand navigation of the section in view ---------- */
  var TOC_HEAD_SEL = "h3, h4";
  var tocAct = null, tocLinks = [], tocQueued = false, tocPinned = null, tocSig = "";

  var SLUG_MAX = 60;

  /* Apostrophes are dropped (why-cant, not why-can-t); long slugs are cut on a word boundary. */
  function slug(text) {
    var s = String(text).toLowerCase().replace(/['\u2019]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (s.length > SLUG_MAX) {
      var cut = s.slice(0, SLUG_MAX + 1).lastIndexOf("-");
      s = s.slice(0, cut > 0 ? cut : SLUG_MAX).replace(/-+$/, "");
    }
    return s || "sub";
  }

  var ANCHOR_SEL = "h2, " + TOC_HEAD_SEL;

  /* Gives every heading a deterministic id (NN-slug), computed from the full content before any hiding,
     so deep links survive track filters, the optional-beats toggle and stepper state. Stepper-step
     titles are transient and get no anchor, matching the Overview panel. */
  function assignIds(act) {
    var prefix = pad(Number(act.getAttribute("data-order"))) + "-", used = {};
    $all(ANCHOR_SEL, act).forEach(function (h) {
      if (h.closest("[data-ws-step]")) { return; }
      if (!h.hasAttribute(TITLE_ATTR)) { h.setAttribute(TITLE_ATTR, h.textContent.replace(/\s+/g, " ").trim()); }
      if (!h.id) {
        var base = prefix + slug(headText(h)), id = base, n = 2;
        while (used[id] || document.getElementById(id)) { id = base + "-" + n++; }
        h.id = id;
      }
      used[h.id] = true;
      addAnchor(h);
    });
  }

  function headText(h) { return h.getAttribute(TITLE_ATTR) || h.textContent; }

  function addAnchor(h) {
    if ($("." + ANCHOR_CLASS, h)) { return; }
    var a = document.createElement("a");
    a.className = ANCHOR_CLASS;
    a.href = "#" + h.id;
    a.textContent = "#";
    a.setAttribute("aria-label", "Copy link to " + headText(h));
    a.addEventListener("click", function (e) {
      e.preventDefault();
      /* The heading is already on screen: update the URL and copy without moving scroll or focus.
         The spy pauses until the reader next scrolls, so the address bar keeps the copied link. */
      lastHash = null;
      setHash(h.id);
      spyArmed = false;
      copyText(shareUrl(h.id), function (ok) {
        a.setAttribute("data-ws-state", ok ? "Copied" : "Copy failed");
        a.classList.add("ws-copied");
        global.setTimeout(function () { a.classList.remove("ws-copied"); }, 1200);
      });
    });
    h.appendChild(a);
  }

  /* ---------- deep links: URL hash <-> heading ---------- */
  var lastHash = null, hashReady = false, pendingHash = null, instantNext = false, spyHold = null;
  /* The scroll spy writes the hash only after the reader moves, so a plain load keeps a clean URL
     and a deep link that could not be honoured is not overwritten before the reader sees it. */
  var spyArmed = false;

  /* While a programmatic scroll runs, the spy must not overwrite the hash with headings it passes. */
  function holdSpy() {
    global.clearTimeout(spyHold);
    spyHold = global.setTimeout(releaseSpy, 1500);
  }
  function releaseSpy() {
    if (spyHold === null) { return; }
    global.clearTimeout(spyHold);
    spyHold = null;
    queueToc(false);
  }

  function scrollMode() { return instantNext ? "instant" : SMOOTH; }

  /* The docs page embeds the workshop in a same-origin iframe; file:// and cross-origin parents throw here. */
  function embedParent() {
    try {
      if (global.parent && global.parent !== global && global.parent.location.href) { return global.parent; }
    } catch (e) { /* not reachable */ }
    return null;
  }

  function baseHref(win) { return win.location.href.split("#")[0]; }

  function shareUrl(id) { return baseHref(embedParent() || global) + "#" + id; }

  /* replaceState, never pushState, so scrolling does not spam history. */
  function setHash(id) {
    if (!id || id === lastHash) { return; }
    lastHash = id;
    holdSpy();
    try { global.history.replaceState(global.history.state, "", "#" + id); } catch (e) { /* history unavailable */ }
    var p = embedParent();
    if (!p) { return; }
    try { p.history.replaceState(p.history.state, "", baseHref(p) + "#" + id); } catch (e) { /* parent refused */ }
  }

  function readHash() {
    var h = global.location.hash.slice(1);
    try { return decodeURIComponent(h); } catch (e) { return h; }
  }

  /* The tab controlling a hidden tabpanel: aria-controls when set, else the tab at the panel's index. */
  function tabFor(panel) {
    if (panel.id) {
      var byId = $('[role="tab"][aria-controls="' + panel.id + '"]');
      if (byId) { return byId; }
    }
    var box = panel.parentElement;
    while (box && !$('[role="tablist"]', box)) { box = box.parentElement; }
    if (!box) { return null; }
    var panels = $all('[role="tabpanel"]', box), tabs = $all('[role="tab"]', box);
    return tabs[panels.indexOf(panel)] || null;
  }

  /* Selects every hidden tab ancestor through its own tab, so the component keeps its selected state. */
  function revealTabs(el) {
    var panel = el.closest('[role="tabpanel"][hidden]'), guard = 0;
    while (panel && guard++ < 10) {
      var tab = tabFor(panel);
      if (!tab) { return; }
      tab.click();
      if (panel.hidden) { return; }
      panel = panel.parentElement && panel.parentElement.closest('[role="tabpanel"][hidden]');
    }
  }

  function revealFor(el, act) {
    if (act.classList.contains("ws-out")) { setFilter(ALL); }
    if (!state.showOptional && el.closest("[data-ws-optional]")) { setOptional(true); }
    var answer = el.closest("[data-ws-answer]");
    if (answer) { answer.hidden = false; }
    /* Acts with custom disclosure can listen for ws:reveal on an ancestor and open it. */
    el.dispatchEvent(new global.CustomEvent("ws:reveal", { bubbles: true }));
    revealTabs(el);
  }

  function isShown(el) { return !el.closest("[hidden]") && el.getClientRects().length > 0; }

  /* Small polite status line for links that cannot be honoured exactly. */
  function notify(msg) {
    var box = $("#ws-notice");
    if (!box) {
      box = document.createElement("div");
      box.id = "ws-notice";
      box.className = "ws-notice";
      box.setAttribute("role", "status");
      document.body.appendChild(box);
    }
    box.textContent = msg;
    box.classList.add("on");
    global.clearTimeout(notify.t);
    notify.t = global.setTimeout(function () { box.classList.remove("on"); }, 5000);
  }

  function actByOrder(order) {
    var def = acts.filter(function (a) { return a.order === order; })[0];
    return def ? document.getElementById(def.id) : null;
  }

  /* Unknown or unrevealable link: show its section (from the NN- prefix) and keep the URL untouched. */
  function fallbackTo(id, act) {
    var m = /^(\d{1,2})-/.exec(id || "");
    var sec = act || (m ? actByOrder(Number(m[1])) : null);
    spyArmed = false;
    if (!sec) { notify("Link target “#" + id + "” was not found."); return; }
    var order = Number(sec.getAttribute("data-order"));
    if (sec.classList.contains("ws-out")) { setFilter(ALL); }
    jumpTo(order);
    notify("Link target “#" + id + "” was not found — showing section " + pad(order) + ".");
  }

  /* Reveals the target if a filter, toggle or tab hides it, then scrolls it under the sticky header. */
  function goToHash(id, instant) {
    var el = id ? document.getElementById(id) : null;
    var act = el && (el.classList.contains("ws-act") ? el : el.closest(".ws-act"));
    if (!act) {
      pendingHash = id || null;
      if (id && hashReady) { fallbackTo(id, null); }
      return false;
    }
    pendingHash = null;
    if (el === act) { el = $("h2", act) || act; }
    revealFor(el, act);
    if (!isShown(el)) { fallbackTo(id, act); return false; }
    spyArmed = true;
    instantNext = !!instant;
    if (el.tagName === "H2") { tocPinned = null; jumpTo(Number(act.getAttribute("data-order"))); } else { goHeading(el); }
    instantNext = false;
    lastHash = null;
    setHash(el.id);
    return true;
  }

  function wireHash() {
    /* Otherwise a reload restores the old scroll position after the deep-link jump. */
    if (readHash()) { try { global.history.scrollRestoration = "manual"; } catch (e) { /* unsupported */ } }
    hashReady = true;
    goToHash(readHash(), true);
    global.addEventListener("hashchange", function () {
      var id = readHash();
      if (id && id !== lastHash) { goToHash(id, false); }
    });
  }

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }

  function visibleHeads(act) {
    /* Stepper-step titles change as you click through, so the stepper's own h3 anchors that block instead. */
    return $all(TOC_HEAD_SEL, act).filter(function (h) {
      return h.id && h.offsetParent !== null && !h.closest(".ws-hidden") && !h.closest("[data-ws-step]");
    });
  }

  /* Shares the headings' own scroll-margin-top, so the spy line and the jump offset cannot drift apart
     (at <=820px the header is static and the margin drops to 1rem). */
  function anchorLine() {
    var ref = $(".ws-act h2") || $(".ws-act");
    var m = ref ? parseFloat(global.getComputedStyle(ref).scrollMarginTop) : NaN;
    return (isNaN(m) ? 68 : m) + 8;
  }

  function actInView() {
    var line = anchorLine(), pick = null;
    $all(".ws-act").forEach(function (a) {
      if (a.offsetParent === null) { return; }
      if (!pick || a.getBoundingClientRect().top <= line) { pick = a; }
    });
    return pick;
  }

  /* Routes through the beat machinery so → / ← continue from the jumped-to sub-title, not the old beat. */
  function tocJump(e) {
    var target = document.getElementById(this.getAttribute("href").slice(1));
    if (!target) { return; }
    e.preventDefault();
    if (target.classList.contains("ws-act")) { tocPinned = null; jump(Number(target.getAttribute("data-order"))); return; }
    goHeading(target);
    setHash(target.id);
  }

  function goHeading(target) {
    tocPinned = target;
    /* Already at the page bottom the jump does not scroll, so re-run the spy explicitly. */
    queueToc(false);
    var beat = target.closest(BEAT_SEL);
    if (beat && beat.offsetParent !== null) { focusBeat(beat, target); return; }
    clearCurrent();
    cursor = target;
    target.scrollIntoView({ block: "start", behavior: scrollMode() });
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  }

  function buildToc(act) {
    var host = $("#ws-toc");
    if (!host) { return; }
    tocAct = act;
    tocSig = headSig(act);
    if (!act) { host.innerHTML = ""; tocLinks = []; return; }
    var h2 = $("h2", act);
    var items = visibleHeads(act).map(function (h) {
      return '<li class="lv-' + h.tagName.toLowerCase() + '"><a href="#' + h.id + '">' + esc(headText(h)) + "</a></li>";
    }).join("");
    host.innerHTML = '<div class="ws-toc-k">' + OVERVIEW_LABEL + '</div><a class="ws-toc-sec" href="#' + act.id + '" aria-current="location">' +
      pad(Number(act.getAttribute("data-order"))) + " · " + esc(h2 ? headText(h2) : "") + "</a><ul>" + items + "</ul>";
    tocLinks = $all("a", host);
    tocLinks.forEach(function (a) { a.addEventListener("click", tocJump); });
  }

  /* At the page bottom the last sub-titles never reach the anchor line, so pick the jumped-to or last on-screen one. */
  function bottomHeading(heads, cur) {
    var doc = document.documentElement, vh = global.innerHeight;
    if (global.scrollY + vh < doc.scrollHeight - 2) { return cur; }
    if (tocPinned && heads.indexOf(tocPinned) >= 0) {
      var top = tocPinned.getBoundingClientRect().top;
      if (top >= 0 && top < vh) { return tocPinned; }
    }
    heads.forEach(function (h) { if (h.getBoundingClientRect().top < vh) { cur = h; } });
    return cur;
  }

  function spyHeading(act) {
    var line = anchorLine(), cur = null, heads = visibleHeads(act);
    heads.forEach(function (h) { if (h.getBoundingClientRect().top <= line + 8) { cur = h; } });
    cur = bottomHeading(heads, cur);
    $all("li a", $("#ws-toc")).forEach(function (a) {
      var on = !!cur && a.getAttribute("href") === "#" + cur.id;
      a.classList.toggle("on", on);
      if (on) { a.setAttribute(ARIA_CURRENT, "true"); } else { a.removeAttribute(ARIA_CURRENT); }
    });
    return cur;
  }

  function updateToc(force) {
    tocQueued = false;
    var act = actInView();
    if (act && act !== tocAct) { markActive(Number(act.getAttribute("data-order"))); }
    if (force || act !== tocAct) { buildToc(act); }
    if (!act) { return; }
    var cur = spyHeading(act), h2 = $("h2", act);
    if (hashReady && spyArmed && spyHold === null) { setHash(cur ? cur.id : h2 && h2.id); }
  }

  function queueToc(force) {
    if (force) { updateToc(true); return; }
    if (tocQueued) { return; }
    tocQueued = true;
    (global.requestAnimationFrame || global.setTimeout)(function () { updateToc(false); });
  }

  function wireToc() {
    updateToc(true);
    global.addEventListener("scroll", function () { queueToc(false); }, { passive: true });
    global.addEventListener("scrollend", function () { global.setTimeout(releaseSpy, 50); });
    ["wheel", "touchstart", "keydown", "mousedown"].forEach(function (t) {
      global.addEventListener(t, function () { spyArmed = true; tocPinned = null; releaseSpy(); }, { passive: true, capture: true });
    });
    if (global.IntersectionObserver) {
      var io = new global.IntersectionObserver(function () { queueToc(false); }, { rootMargin: "-20% 0px -60% 0px" });
      $all(".ws-act, .ws-act " + TOC_HEAD_SEL).forEach(function (el) { io.observe(el); });
    }
    watchVisibility();
  }

  function headSig(act) { return act ? visibleHeads(act).map(function (h) { return h.id; }).join(" ") : ""; }

  /* Tabs, steppers and reveals inside a section change which sub-titles are visible; rebuild the nav
     (keeping the highlight, which the spy recomputes) only when the visible set actually changed. */
  function watchVisibility() {
    var main = $("#ws-main");
    if (!main || !global.MutationObserver) { return; }
    var queued = false;
    function check() {
      queued = false;
      if (tocAct && headSig(tocAct) !== tocSig) { updateToc(true); }
    }
    new global.MutationObserver(function () {
      if (queued) { return; }
      queued = true;
      (global.requestAnimationFrame || global.setTimeout)(check);
    }).observe(main, { subtree: true, attributes: true, attributeFilter: ["hidden", "class", "style", "open"] });
  }

  function setFont(v) {
    state.font = Math.round(Math.max(FONT_MIN, Math.min(FONT_MAX, v)) * 10) / 10;
    document.documentElement.style.setProperty("--fs", String(state.font));
    save("font", state.font);
  }

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    save("theme", theme);
  }
  function toggleTheme() {
    setTheme(document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light");
  }

  function setOptional(show) {
    state.showOptional = show;
    document.body.classList.toggle("ws-hide-optional", !show);
    var s = $("#ws-optional-state");
    if (s) { s.textContent = show ? "(showing)" : "(hidden)"; }
    save("optional", show);
    if (started) { queueToc(true); }
  }

  function cycleFilter() { setFilter(FILTERS[(FILTERS.indexOf(state.filter) + 1) % FILTERS.length]); }

  var KEYS = {
    ArrowRight: function () { step(1); }, " ": function () { step(1); },
    ArrowLeft: function () { step(-1); },
    k: cycleFilter, t: toggleTheme,
    o: function () { setOptional(!state.showOptional); },
    "+": function () { setFont(state.font + FONT_STEP); }, "=": function () { setFont(state.font + FONT_STEP); },
    "-": function () { setFont(state.font - FONT_STEP); }, "_": function () { setFont(state.font - FONT_STEP); }
  };

  /* Controls whose native Space behaviour (activate, toggle a disclosure, check) must win over beat-stepping. */
  var SPACE_NATIVE = "button, summary, a[href], [role=button], [role=tab], [role=checkbox], [role=switch], [role=menuitem]";

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) { return; }
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target && e.target.isContentEditable)) { return; }
    if (e.key === " " && e.target && e.target.matches && e.target.matches(SPACE_NATIVE)) { return; }
    if (/^[0-8]$/.test(e.key)) { e.preventDefault(); jump(Number(e.key)); return; }
    var fn = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (fn) { e.preventDefault(); fn(); }
  }

  /* A mouse click leaves focus on the control, so Space would re-activate it instead of advancing.
     Keyboard activation (detail === 0) keeps focus for accessibility. */
  function onClick(e) {
    if (e.detail === 0 || !e.target || !e.target.closest) { return; }
    var ctl = e.target.closest("button, summary, a, [tabindex]");
    if (ctl && typeof ctl.blur === "function") { ctl.blur(); }
  }

  /* The header wraps at narrow widths, so sticky offsets read its real height from --ws-hdr. */
  function syncHeaderHeight() {
    var top = $(".ws-top");
    if (!top) { return; }
    function sync() { document.documentElement.style.setProperty("--ws-hdr", top.offsetHeight + "px"); }
    sync();
    if (global.ResizeObserver) { new global.ResizeObserver(sync).observe(top); } else { global.addEventListener("resize", sync); }
  }

  function start() {
    started = true;
    syncHeaderHeight();
    setTheme(load("theme", document.documentElement.getAttribute("data-theme") || "dark"));
    setFont(Number(load("font", 1)) || 1);
    buildTracks();
    acts.forEach(renderAct);
    buildRail();
    setOptional(load("optional", true) !== false);
    state.filter = normFilter(load("filter", ALL));
    applyFilter();
    var down = $("#ws-font-down"), up = $("#ws-font-up"), theme = $("#ws-theme");
    if (down) { down.addEventListener("click", function () { setFont(state.font - FONT_STEP); }); }
    if (up) { up.addEventListener("click", function () { setFont(state.font + FONT_STEP); }); }
    if (theme) { theme.addEventListener("click", toggleTheme); }
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    wireToc();
    wireHash();
  }

  var api = {
    registerAct: registerAct,
    tracks: TRACKS,
    filters: FILTERS,
    normFilter: normFilter,
    trackClass: trackClass,
    trackGoal: trackGoalText,
    acts: function () { return acts.slice(); },
    setFilter: setFilter,
    jump: jump,
    next: function () { step(1); },
    prev: function () { step(-1); },
    /* Returns null when the selector port (assets/selector.js + data/rules.js) is not loaded. */
    selector: function () {
      return global.WorkshopSelector && global.WORKSHOP_RULES ? global.WorkshopSelector : null;
    },
    select: function (descriptor) {
      var s = api.selector();
      if (!s) { return null; }
      try { return s.select(descriptor, global.WORKSHOP_RULES); } catch (e) { return { error: String(e && e.message || e) }; }
    }
  };

  global.Workshop = api;
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", start); } else { global.setTimeout(start, 0); }
})(window);
