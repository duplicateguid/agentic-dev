/* Section 07's star map: its data, the pure helpers that draw and step it, and the wiring of its controls.
   Exposed as window.WorkshopStarMap ({ api, init }) for acts/07-coordinated-fleets.js, which holds the markup
   and the styles. Load this file before the act. */
(function () {
  var ON = "on";
  var REV = "rev";
  var FWD = "fwd";
  var HIDDEN = "f7-hidden";
  var FLOW_REV = "ws-flow-rev";
  var END = "end";
  var START = "start";
  var STAGE_PREFIX = "Stage ";
  var MAP_LABEL = "Star map of the story fleet: you, planning session, coordinator, block-workers, queue, reviewer, integration branch and main, joined by jump routes with arrowheads";
  /* Route geometry: a route stops short of each star, and its arrowhead's tip sits just outside the star. */
  var STAR_GAP = 12;
  var HEAD_LEN = 8;
  var HEAD_HALF = 4.5;
  /* The marks of section 4's model families. SVG text takes no ::before, so a model label writes its mark. */
  var FAMILY_MARKS = { sonnet: "\u25A0", opus: "\u25C6" };

  /* Two layouts of the same stars: landscape, and portrait for a narrow beat. CSS shows one of them.
     The portrait viewBox is no wider than the beat's content box on a 390px phone, so text keeps its size. */
  var STAR_MAP = {
    layouts: {
      wide: {
        width: 720,
        height: 380,
        at: {
          user: [70, 200], coord: [220, 200], plan: [220, 70], w1: [400, 70], w2: [560, 70],
          int: [440, 200], q: [330, 320], rev: [560, 320], main: [650, 200]
        },
        dust: [[30, 40], [120, 120], [300, 150], [470, 140], [610, 110], [690, 40], [100, 330], [250, 280], [450, 360], [690, 330]]
      },
      tall: {
        width: 320,
        height: 510,
        at: {
          user: [80, 40], plan: [240, 40], coord: [80, 140], q: [240, 140], w1: [80, 250], w2: [240, 250],
          int: [160, 360], rev: [70, 460], main: [240, 460]
        },
        dust: [[20, 90], [165, 70], [300, 100], [160, 200], [20, 310], [295, 320], [160, 440], [300, 500], [20, 505]]
      }
    },
    nodes: [
      { id: "user", label: "You", sub: "story + authority" },
      { id: "plan", family: "opus", label: "Planning session", sub: "Opus / medium" },
      { id: "coord", family: "sonnet", label: "Coordinator", sub: "Sonnet / medium" },
      { id: "w1", label: "block-worker A", sub: "block T1 · worktree" },
      { id: "w2", label: "block-worker B", sub: "block T2 · worktree" },
      { id: "int", label: "Integration branch", sub: "story/42" },
      { id: "q", label: "Queue", sub: "T3, T4 pending" },
      { id: "rev", family: "opus", label: "Reviewer", sub: "Opus / high" },
      { id: "main", label: "main", sub: "one integrated change" }
    ],
    routes: [
      ["user", "plan"], ["plan", "coord"], ["user", "coord"], ["coord", "int"], ["coord", "w1"], ["coord", "w2"],
      ["coord", "q"], ["w1", "int"], ["w2", "int"], ["rev", "int"], ["int", "main"]
    ],
    /* Each stage lists its routes in the direction the work travels at that stage: "a-b" runs along a
       route as drawn, "b-a" runs it reversed. */
    stages: [
      { nodes: ["user", "plan"], routes: ["user-plan"],
        text: "You start a planning session (Opus / medium) with the story. It writes the plan to ~/.claude/plans/story-42.md and the block descriptors beside it, sized with rung. You approve the plan; nothing runs before that." },
      { nodes: ["user", "plan", "coord"], routes: ["plan-coord", "user-coord"],
        text: "The approved plan goes to the coordinator (Sonnet / medium), started with claude --agent coordinator --model sonnet and the plan's path. You add merge authority. It steers, gates and integrates; it never plans, implements or reviews inline." },
      { nodes: ["coord", "int"], routes: ["coord-int"],
        text: "The coordinator creates story/42 from main and keeps it checked out in its own checkout. It is the one branch every block is cut from and merged back into." },
      { nodes: ["coord", "w1", "w2", "q"], routes: ["coord-w1", "coord-w2", "coord-q"],
        text: "Launch with the dispatch-block skill: one brief per block, first line Block <id>, model and effort as the plan records them, within the budget of 2 heavy sessions. T3 and T4 wait in the queue." },
      { nodes: ["w1", "w2", "int"], routes: ["w1-int", "w2-int"],
        text: "Each block-worker's first command cuts its block branch from story/42 and checks the base, then it commits there. A completion notification wakes the coordinator; nobody polls." },
      { nodes: ["coord", "int", "q"], routes: ["q-coord", "coord-int"],
        text: "Gate with the fleet-checks skill: evidence of liveness, base freshness, validation green, only owned paths touched. A fast-forward merge into story/42, then the next queued block comes off the queue." },
      { nodes: ["rev", "int"], routes: ["int-rev"],
        text: "A reviewer (Opus / high) with no author context reads each risky block's diff against its brief. Findings become new blocks, or a review-loop coordinator (Sonnet / medium) runs a bounded fix loop." },
      { nodes: ["int", "main", "coord"], routes: ["int-main"],
        text: "One integrated change goes from story/42 to main, carrying the single release-version change. Merging it is your call, not the coordinator's." },
      { nodes: ["coord", "main"], routes: [],
        text: "Close-out: rung audit compares what the coordinator spawned with what the plan's blocks prescribe, then the worktrees are removed and the removal checked. Only then is the fleet done." }
    ]
  };

  function routeKey(route) { return route[0] + "-" + route[1]; }

  function clampStage(index, count) {
    if (count < 1) { return 0; }
    return Math.max(0, Math.min(count - 1, index));
  }

  function lookup(ids) {
    var set = {};
    ids.forEach(function (id) { set[id] = true; });
    return set;
  }

  /* A stage's route entry as { key, dir }: key names the route as drawn, dir is "fwd" or "rev".
     Null when no drawn route joins the two stars. */
  function routeDirection(map, entry) {
    var ends = entry.split("-");
    var found = null;
    map.routes.forEach(function (r) {
      if (r[0] === ends[0] && r[1] === ends[1]) { found = { key: entry, dir: FWD }; }
      if (r[0] === ends[1] && r[1] === ends[0]) { found = { key: routeKey(r), dir: REV }; }
    });
    return found;
  }

  function stageRoutes(map, entries) {
    var set = {};
    entries.forEach(function (entry) {
      var found = routeDirection(map, entry);
      if (found) { set[found.key] = found.dir; }
    });
    return set;
  }

  /* Which stars and routes are lit at a stage (routes map to "fwd" or "rev"), its caption and its counter text. */
  function stageState(map, index) {
    var i = clampStage(index, map.stages.length);
    var stage = map.stages[i];
    return {
      index: i,
      nodes: lookup(stage.nodes),
      routes: stageRoutes(map, stage.routes),
      caption: stage.text,
      counter: STAGE_PREFIX + (i + 1) + " / " + map.stages.length
    };
  }

  function escapeText(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function round1(n) { return Math.round(n * 10) / 10; }

  /* The point ``dist`` along the unit vector ``u`` from ``p``. */
  function along(p, u, dist) { return [round1(p[0] + u[0] * dist), round1(p[1] + u[1] * dist)]; }

  /* An arrowhead pointing along ``u`` with its tip ``STAR_GAP`` short of the star at ``p``, as SVG points. */
  function arrowHead(p, u) {
    var tip = along(p, u, -STAR_GAP);
    var back = [p[0] - u[0] * (STAR_GAP + HEAD_LEN), p[1] - u[1] * (STAR_GAP + HEAD_LEN)];
    var left = [round1(back[0] - u[1] * HEAD_HALF), round1(back[1] + u[0] * HEAD_HALF)];
    var right = [round1(back[0] + u[1] * HEAD_HALF), round1(back[1] - u[0] * HEAD_HALF)];
    return [tip, left, right].map(function (pt) { return pt[0] + "," + pt[1]; }).join(" ");
  }

  /* A route's line, shortened at both ends to leave room for an arrowhead, and the two arrowheads. */
  function routeGeometry(at, route) {
    var a = at[route[0]], b = at[route[1]];
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var len = Math.sqrt(dx * dx + dy * dy);
    var u = [dx / len, dy / len];
    var back = [-u[0], -u[1]];
    return {
      from: along(a, u, STAR_GAP + HEAD_LEN),
      to: along(b, u, -(STAR_GAP + HEAD_LEN)),
      end: arrowHead(b, u),
      start: arrowHead(a, back)
    };
  }

  function headSvg(key, end, points) {
    return '<polygon class="f7-head" data-f7-head="' + key + '" data-f7-end="' + end + '" points="' + points + '"></polygon>';
  }

  function routeSvg(at, route) {
    var g = routeGeometry(at, route);
    var key = routeKey(route);
    return '<line class="f7-route ws-flow" data-f7-route="' + key + '" x1="' + g.from[0] + '" y1="' + g.from[1] +
      '" x2="' + g.to[0] + '" y2="' + g.to[1] + '"></line>' + headSvg(key, END, g.end) + headSvg(key, START, g.start);
  }

  /* A star's second line; a model name carries its family's colour and mark. */
  function subLabelSvg(node) {
    var classes = node.family ? "f7-sub f7-model ws-fam-" + node.family : "f7-sub";
    var mark = node.family ? FAMILY_MARKS[node.family] + " " : "";
    return '<text class="' + classes + '" y="33">' + mark + escapeText(node.sub) + "</text>";
  }

  function starSvg(node, point) {
    return '<g class="f7-star ws-pulse" data-f7-node="' + node.id + '" transform="translate(' + point[0] + " " + point[1] + ')">' +
      '<circle r="9"></circle><text y="-21">' + escapeText(node.label) + "</text>" + subLabelSvg(node) + "</g>";
  }

  function layoutSvg(map, name) {
    var layout = map.layouts[name];
    var dust = layout.dust.map(function (p) { return '<circle class="f7-dust" cx="' + p[0] + '" cy="' + p[1] + '" r="1.6"></circle>'; });
    var routes = map.routes.map(function (r) { return routeSvg(layout.at, r); });
    var stars = map.nodes.map(function (n) { return starSvg(n, layout.at[n.id]); });
    return '<svg class="f7-map f7-' + name + '" viewBox="0 0 ' + layout.width + " " + layout.height +
      '" role="img" aria-label="' + MAP_LABEL + '">' + dust.join("") + routes.join("") + stars.join("") + "</svg>";
  }

  function renderStarMap(map) {
    return Object.keys(map.layouts).map(function (name) { return layoutSvg(map, name); }).join("");
  }

  /* Every stage's caption at once: they share one grid cell, so the area is as tall as the longest. */
  function renderCaptions(map) {
    return map.stages.map(function (stage) { return "<div data-f7-stage>" + escapeText(stage.text) + "</div>"; }).join("");
  }

  /* Returns show(index), which swaps the caption the way a stepper swaps steps: the engine marks the outgoing one
     as leaving while it fades out. */
  function captionSwapper(items) {
    var current = 0;
    var leave = Workshop.leaver(items);
    return function (index) {
      if (index !== current) { leave(items[current]); }
      current = index;
      items.forEach(function (item, k) { item.classList.toggle(ON, k === index); });
    };
  }

  /* Whether an arrowhead shows: an unlit route shows its end head only; a lit one shows the head it travels towards. */
  function headShown(dir, end) {
    if (!dir) { return end === END; }
    return (end === END) === (dir === FWD);
  }

  function paintHead(head, state) {
    var dir = state.routes[head.getAttribute("data-f7-head")];
    var shown = headShown(dir, head.getAttribute("data-f7-end"));
    head.classList.toggle(ON, Boolean(dir) && shown);
    head.classList.toggle(HIDDEN, !shown);
  }

  function paint(box, state) {
    box.querySelectorAll("[data-f7-node]").forEach(function (n) {
      n.classList.toggle(ON, state.nodes[n.getAttribute("data-f7-node")] === true);
    });
    box.querySelectorAll("[data-f7-route]").forEach(function (r) {
      var dir = state.routes[r.getAttribute("data-f7-route")];
      r.classList.toggle(ON, Boolean(dir));
      r.classList.toggle(FLOW_REV, dir === REV);
    });
    box.querySelectorAll("[data-f7-head]").forEach(function (h) { paintHead(h, state); });
    box.querySelector("[data-f7-live]").textContent = state.caption;
    box.querySelector("[data-f7-count]").textContent = state.counter;
  }

  /* Tells the page the map moved, exactly as a stepper does. */
  function announce(box, state, dir) {
    box.setAttribute("data-ws-dir", dir);
    box.dispatchEvent(new CustomEvent("ws:step", { bubbles: true, detail: { index: state.index, count: STAR_MAP.stages.length, dir: dir } }));
  }

  function init(root) {
    var box = root.querySelector("[data-f7-starmap]");
    if (!box) return;
    box.querySelector("[data-f7-map]").innerHTML = renderStarMap(STAR_MAP);
    box.querySelector("[data-f7-captions]").innerHTML = renderCaptions(STAR_MAP);
    var showCaption = captionSwapper(Array.prototype.slice.call(box.querySelectorAll("[data-f7-stage]")));
    var i = 0;
    function go(next, dir) {
      var state = stageState(STAR_MAP, next);
      var moved = state.index !== i;
      i = state.index;
      paint(box, state);
      showCaption(i);
      if (dir && moved) { announce(box, state, dir); }
      return moved;
    }
    box.querySelector("[data-f7-prev]").addEventListener("click", function () { go(i - 1, "back"); });
    box.querySelector("[data-f7-next]").addEventListener("click", function () { go(i + 1, "forward"); });
    box.addEventListener("ws:advance", function (e) {
      var dir = e.detail.dir;
      if (go(i + (dir === "forward" ? 1 : -1), dir)) { e.preventDefault(); }
    });
    go(0);
  }

  var api = {
    data: STAR_MAP,
    routeKey: routeKey,
    clampStage: clampStage,
    routeDirection: routeDirection,
    routeGeometry: routeGeometry,
    headShown: headShown,
    stageState: stageState,
    render: renderStarMap,
    escapeText: escapeText
  };

  window.WorkshopStarMap = { api: api, init: init };
})();
