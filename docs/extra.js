/* Data Quality and Health Patterns: site behaviour for pkgdown.
 *
 * 1. Restores two DataTables scripts that pkgdown removes from Quarto
 *    articles, so the searchable tables in the vignettes render.
 * 2. Draws the "Key estimates" forest plot on the homepage from the tables
 *    in README.md. Without JavaScript (or on GitHub) the tables show instead.
 */
(function () {
  "use strict";

  /* 1. DataTables in Quarto articles ------------------------------------
   * pkgdown drops every <script> in a Quarto article's <head> whose path
   * contains "jquery", which also removes jquery.dataTables.min.js and
   * jquery.nouislider.min.js. Their stylesheets survive, so the script
   * paths can be rebuilt from them. This file is loaded in <head> after the
   * widget libraries, so document.write keeps the original load order.
   */
  (function restoreWidgetScripts() {
    if (document.readyState !== "loading") return;
    var wanted = [
      { css: /\/dt-core-[^/]+\/css\/jquery\.dataTables\.min\.css$/, js: function (href) {
          return href.replace(/\/css\/jquery\.dataTables\.min\.css$/, "/js/jquery.dataTables.min.js"); } },
      { css: /\/nouislider-[^/]+\/jquery\.nouislider\.min\.css$/, js: function (href) {
          return href.replace(/\.css$/, ".js"); } }
    ];
    var links = document.querySelectorAll('head link[rel="stylesheet"]');
    var scripts = Array.prototype.map.call(document.scripts, function (s) { return s.getAttribute("src") || ""; });
    wanted.forEach(function (w) {
      Array.prototype.forEach.call(links, function (link) {
        var href = link.getAttribute("href") || "";
        if (!w.css.test(href)) return;
        var src = w.js(href);
        if (scripts.indexOf(src) !== -1) return;   // already present
        document.write('<script src="' + src + '"><\/script>');
      });
    });
  })();

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  ready(function () {
    var search = document.getElementById("search-input");
    if (search) search.setAttribute("placeholder", "Search");

    var keyEstimates = document.querySelector(".key-estimates");
    if (keyEstimates) buildForest(keyEstimates);
  });

  /* 2. Forest plot ------------------------------------------------------- */

  var SVG = "http://www.w3.org/2000/svg";
  var MINUS = "\u2212";

  function svg(name, attrs, parent) {
    var node = document.createElementNS(SVG, name);
    for (var key in attrs) if (attrs[key] !== undefined) node.setAttribute(key, attrs[key]);
    if (parent) parent.appendChild(node);
    return node;
  }

  function num(text) {
    return parseFloat(String(text).replace(/[−–—]/g, "-").replace(/,/g, ""));
  }

  function fmtTick(v) {
    var s = Math.abs(v) < 1e-9 ? "0" : String(+v.toPrecision(3));
    return s.charAt(0) === "-" ? MINUS + s.slice(1) : s;
  }

  // Each .estimates block holds one table:
  // label | Sample (Full or Sensitivity) | Records | Estimate | 95% CI ("lo to hi")
  function readPanel(block) {
    var table = block.querySelector("table");
    if (!table) return null;
    var rows = [];
    Array.prototype.forEach.call(table.querySelectorAll("tbody tr"), function (tr) {
      var c = Array.prototype.map.call(tr.children, function (td) { return td.textContent.trim(); });
      if (c.length < 5) return;
      var ci = c[4].split(/\s+to\s+/i);
      var row = {
        label: c[0], sample: c[1], sens: /^sens/i.test(c[1]), records: c[2],
        estText: c[3], ciText: c[4], est: num(c[3]), lo: num(ci[0]), hi: num(ci[1])
      };
      if (isFinite(row.est) && isFinite(row.lo) && isFinite(row.hi)) rows.push(row);
    });
    if (!rows.length) return null;
    var log = block.getAttribute("data-scale") === "log";
    var nullValue = block.hasAttribute("data-null") ? num(block.getAttribute("data-null")) : (log ? 1 : 0);
    var t = log ? function (v) { return Math.log10(v); } : function (v) { return v; };
    var lo = Math.min.apply(null, rows.map(function (r) { return t(r.lo); }));
    var hi = Math.max.apply(null, rows.map(function (r) { return t(r.hi); }));
    var tn = t(nullValue);
    var left = Math.max(tn - lo, 0), right = Math.max(hi - tn, 0);
    var pad = (left + right) * 0.06;
    return {
      rows: rows, log: log, t: t, nullValue: nullValue,
      left: left + pad, right: Math.max(right + pad, (left + right) * 0.12),
      title: block.getAttribute("data-title") || "",
      axis: block.getAttribute("data-axis") || "",
      below: block.getAttribute("data-below") || "",
      above: block.getAttribute("data-above") || "",
      metric: (table.querySelectorAll("thead th")[3] || {}).textContent || "Estimate"
    };
  }

  // Where the shared null line sits (fraction of the plot width): chosen so
  // the worst-used panel still uses as much of the width as possible.
  function nullPosition(panels) {
    var best = 0.7, bestScore = -1;
    for (var p = 0.5; p <= 0.86; p += 0.005) {
      var score = Math.min.apply(null, panels.map(function (pl) {
        return (pl.left + pl.right) * Math.min(p / pl.left, (1 - p) / pl.right);
      }));
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  function ticksFor(panel, v0, v1) {
    if (panel.log) {
      var out = [];
      [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].forEach(function (v) {
        var tv = Math.log10(v);
        if (tv >= v0 - 1e-9 && tv <= v1 + 1e-9) out.push({ value: v, at: tv });
      });
      return out;
    }
    var rough = (v1 - v0) / 6, mag = Math.pow(10, Math.floor(Math.log10(rough))), r = rough / mag;
    var step = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
    var ticks = [];
    for (var v = Math.ceil(v0 / step) * step; v <= v1 + 1e-9; v += step) {
      ticks.push({ value: +v.toFixed(10), at: +v.toFixed(10) });
    }
    return ticks;
  }

  // Wrap a label into tspans no wider than maxWidth (measured, not guessed).
  function wrapText(textNode, str, maxWidth, lineHeight) {
    var words = str.split(/\s+/), line = [], lines = 0;
    var tspan = svg("tspan", { x: textNode.getAttribute("x"), dy: 0 }, textNode);
    words.forEach(function (word) {
      line.push(word);
      tspan.textContent = line.join(" ");
      if (tspan.getComputedTextLength() > maxWidth && line.length > 1) {
        line.pop();
        tspan.textContent = line.join(" ");
        line = [word];
        tspan = svg("tspan", { x: textNode.getAttribute("x"), dy: lineHeight }, textNode);
        tspan.textContent = word;
        lines++;
      }
    });
    return lines + 1;
  }

  function buildForest(root) {
    var blocks = Array.prototype.slice.call(root.querySelectorAll(".estimates"));
    var panels = blocks.map(readPanel).filter(Boolean);
    if (!panels.length) return;

    var legend = document.createElement("div");
    legend.className = "forest-legend";
    legend.innerHTML = '<span class="key-main">Full analysis sample</span>' +
      '<span class="key-sens">Sensitivity sample (records removed)</span>';

    var fig = document.createElement("div");
    fig.className = "forest";
    var tip = document.createElement("div");
    tip.className = "forest-tip";
    tip.setAttribute("aria-hidden", "true");

    blocks[0].parentNode.insertBefore(legend, blocks[0]);
    blocks[0].parentNode.insertBefore(fig, blocks[0]);

    // The tables move into a disclosure under the chart (still readable by
    // screen readers and still the source of every number on the chart).
    var details = document.createElement("details");
    details.className = "forest-table";
    details.innerHTML = "<summary>Show the numbers</summary>";
    var note = root.querySelector(".figure-note");
    var anchor = note || blocks[blocks.length - 1];
    anchor.parentNode.insertBefore(details, anchor.nextSibling);
    blocks.forEach(function (b) { details.appendChild(b); });

    var lastWidth = 0;
    function draw(force) {
      var width = Math.round(fig.clientWidth);
      if (!width || (width === lastWidth && !force)) return;
      lastWidth = width;
      render(fig, panels, width);
      fig.appendChild(tip);
      wireTooltip(fig, tip);
    }
    draw();

    // The layout is measured from the text, so lay it out again once the web
    // fonts have arrived (until then the browser measures a fallback font).
    // The entrance animation waits for that final layout.
    var started = false;
    function start() {
      if (started) return;
      started = true;
      draw(true);
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduce && "IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (entries) {
          if (!entries[0].isIntersecting) return;
          io.disconnect();
          fig.classList.add("is-entering");
          setTimeout(function () { fig.classList.remove("is-entering"); }, 2200);
        }, { threshold: 0.3 });
        io.observe(fig);
      }
    }
    if (document.fonts && document.fonts.load) {
      Promise.all([
        document.fonts.load('400 14px "Public Sans"'),
        document.fonts.load('italic 400 12px "Public Sans"')
      ]).then(start, start);
      setTimeout(start, 3000);   // never wait on a font that fails to load
    } else {
      start();
    }

    if ("ResizeObserver" in window) {
      var queued = false;
      new ResizeObserver(function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(function () { queued = false; draw(); });
      }).observe(fig);
    } else {
      window.addEventListener("resize", draw);
    }
  }

  function render(fig, panels, W) {
    var old = fig.querySelector("svg");
    if (old) old.remove();

    var root = svg("svg", { width: W, height: 10, viewBox: "0 0 " + W + " 10", role: "group",
      "aria-label": "Forest plot of the key estimates. The same numbers are in the table below the chart." }, fig);

    // Measure the text columns before deciding on the layout
    var probe = svg("text", { x: 0, y: -50 }, root);
    function measure(str, cls) { probe.setAttribute("class", cls); probe.textContent = str; return probe.getComputedTextLength(); }
    var labelW = 0, estW = 0, ciW = 0;
    panels.forEach(function (pl) {
      pl.rows.forEach(function (r) {
        labelW = Math.max(labelW, measure(r.label, "f-label"));
        estW = Math.max(estW, measure(r.estText, "f-value"));
        ciW = Math.max(ciW, measure("(" + r.ciText + ")", "f-ci"));
      });
    });
    var nullLabelW = measure("No difference", "f-null-label");
    root.removeChild(probe);
    labelW = Math.ceil(labelW) + 4;
    var valueW = Math.ceil(estW + 10 + ciW);

    var narrow = labelW + valueW + 56 + 300 > W;
    var x0 = narrow ? 6 : labelW + 24;
    var x1 = narrow ? W - 6 : W - valueW - 32;
    var P = x1 - x0;
    var p = nullPosition(panels);
    var nullX = x0 + p * P;
    var rowH = narrow ? 56 : 34;

    // Layers, bottom to top: row highlights, grid, null line, data
    var gHit = svg("g", {}, root), gGrid = svg("g", {}, root), gNull = svg("g", {}, root), gRows = svg("g", {}, root);
    var y = 0, rowIndex = 0, segments = [];

    panels.forEach(function (panel, pi) {
      var scale = P * Math.min(p / panel.left, (1 - p) / panel.right);
      var tn = panel.t(panel.nullValue);
      var X = function (v) { return nullX + (panel.t(v) - tn) * scale; };
      var v0 = tn - (nullX - x0) / scale, v1 = tn + (x1 - nullX) / scale;

      if (pi > 0) y += narrow ? 30 : 36;
      var title = svg("text", { x: 0, y: y + 15, class: "f-title" }, root);
      title.textContent = panel.title;
      var sub = svg("text", { x: 0, y: y + 35, class: "f-axis-title" }, root);
      var subLines = wrapText(sub, panel.axis, narrow ? W - 4 : nullX - 20, 17);
      y += 35 + (subLines - 1) * 17 + 30;

      var top = y;
      panel.rows.forEach(function (row) {
        var cy = narrow ? y + 38 : y + rowH / 2;
        var g = svg("g", { class: "f-row " + (row.sens ? "sens" : "main"), tabindex: 0, role: "img",
          "aria-label": row.label + ": " + panel.metric.toLowerCase() + " " + row.estText + ", 95% CI " +
            row.ciText + ", " + row.records + " records" }, gRows);
        var hit = svg("rect", { class: "f-row-hit", x: -8, y: y + 1, width: W + 16, height: rowH - 2, rx: 6 }, gHit);
        g.__hit = hit;
        hit.__row = g;

        if (narrow) {
          var label = svg("text", { x: 0, y: y + 18, class: "f-label" }, g);
          label.textContent = row.label;
          var est = svg("text", { x: W, y: y + 18, "text-anchor": "end", class: "f-value" }, g);
          est.textContent = row.estText;
        } else {
          var lab = svg("text", { x: 0, y: cy + 5, class: "f-label" }, g);
          lab.textContent = row.label;
          var e = svg("text", { x: W - ciW - 10, y: cy + 5, "text-anchor": "end", class: "f-value" }, g);
          e.textContent = row.estText;
          var c = svg("text", { x: W, y: cy + 5, "text-anchor": "end", class: "f-ci" }, g);
          c.textContent = "(" + row.ciText + ")";
        }

        var xl = X(row.lo), xh = X(row.hi), xe = X(row.est);
        svg("line", { class: "f-ci-line", x1: xl, x2: xh, y1: cy, y2: cy,
          style: "--i:" + rowIndex + ";transform-origin:" + xe.toFixed(1) + "px " + cy.toFixed(1) + "px" }, g);
        svg("circle", { class: "f-point", cx: xe, cy: cy, r: 5.5, style: "--i:" + rowIndex }, g);
        g.__tip = { row: row, panel: panel, x: xe, y: cy };
        rowIndex++;
        y += rowH;
      });

      var bottom = y + 4;
      segments.push({ top: top - 18, bottom: bottom });

      // Hairline grid at the ticks, the axis baseline and the tick labels
      ticksFor(panel, v0, v1).forEach(function (tk) {
        var tx = nullX + (tk.at - tn) * scale;
        if (Math.abs(tx - nullX) > 0.5) svg("line", { class: "f-grid", x1: tx, x2: tx, y1: top, y2: bottom }, gGrid);
        var lbl = svg("text", { x: tx, y: bottom + 18, "text-anchor": "middle", class: "f-tick" }, root);
        lbl.textContent = fmtTick(tk.value);
      });
      svg("line", { class: "f-baseline", x1: x0, x2: x1, y1: bottom, y2: bottom }, gGrid);

      // Which way is which, either side of the null line
      var dirY = bottom + 38;
      if (panel.below) {
        var lb = svg("text", { x: nullX - 10, y: dirY, "text-anchor": "end", class: "f-dir" }, root);
        lb.textContent = panel.below;
        if (nullX - 10 - lb.getComputedTextLength() < 0) {  // no room on the left
          lb.setAttribute("x", 0);
          lb.setAttribute("text-anchor", "start");
        }
      }
      if (panel.above) {
        var la = svg("text", { x: nullX + 10, y: dirY, "text-anchor": "start", class: "f-dir" }, root);
        la.textContent = panel.above;
        if (nullX + 10 + la.getComputedTextLength() > W) {  // no room on the right: own line, right-aligned
          dirY += 17;
          la.setAttribute("y", dirY);
          la.setAttribute("x", W);
          la.setAttribute("text-anchor", "end");
        }
      }
      y = dirY + 8;
    });

    // The null line: one continuous rule through both panels on wide screens
    if (!narrow) segments = [{ top: segments[0].top, bottom: segments[segments.length - 1].bottom }];
    segments.forEach(function (s, i) {
      svg("line", { class: "f-null", x1: nullX, x2: nullX, y1: s.top, y2: s.bottom,
        style: "transform-origin:" + nullX.toFixed(1) + "px " + s.top.toFixed(1) + "px" }, gNull);
      if (i > 0) return;
      var right = nullX + 8 + nullLabelW <= W;
      var nl = svg("text", { x: right ? nullX + 8 : nullX - 8, y: s.top + 10,
        "text-anchor": right ? "start" : "end", class: "f-null-label" }, gNull);
      nl.textContent = "No difference";
    });

    var H = Math.ceil(y + 4);
    root.setAttribute("height", H);
    root.setAttribute("viewBox", "0 0 " + W + " " + H);
  }

  function wireTooltip(fig, tip) {
    var current = null;
    function show(g) {
      var d = g.__tip;
      if (!d) return;
      if (current && current !== g) {
        current.__hit.classList.remove("is-active");
        current.classList.remove("is-active");
      }
      current = g;
      g.__hit.classList.add("is-active");
      g.classList.add("is-active");
      tip.innerHTML = "<strong></strong><div></div><span></span>";
      tip.children[0].textContent = d.row.label;
      tip.children[1].textContent = d.panel.metric + " " + d.row.estText + " (95% CI " + d.row.ciText + ")";
      tip.children[2].textContent = d.row.records + " records, " + (d.row.sens ? "sensitivity sample" : "full analysis sample");
      // Sit above the point, centred on it, and never outside the figure
      var w = fig.clientWidth, tw = tip.offsetWidth || 240, th = tip.offsetHeight || 64;
      var left = Math.min(Math.max(0, d.x - tw / 2), Math.max(0, w - tw));
      var top = d.y - th - 14;
      if (top < 0) top = d.y + 14;
      tip.style.left = left + "px";
      tip.style.top = top + "px";
      tip.classList.add("is-visible");
    }
    function hide() {
      tip.classList.remove("is-visible");
      if (current) {
        current.__hit.classList.remove("is-active");
        current.classList.remove("is-active");
      }
      current = null;
    }
    Array.prototype.forEach.call(fig.querySelectorAll(".f-row"), function (g) {
      g.__hit.addEventListener("mouseenter", function () { show(g); });
      g.__hit.addEventListener("mouseleave", hide);
      g.addEventListener("focus", function () { show(g); });
      g.addEventListener("blur", hide);
    });
  }
})();
