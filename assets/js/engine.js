/* Europe buyer discovery: the browser side. Pages are pre-rendered by src/site/build.mjs; this file only adds the
   gtm-engine template's behaviours: the nav menu, reveal on scroll, the hero canvas, the product switcher, the tile
   map, list filters, opening rows, and the "select and write the first message" composer. No dependencies. */
(function () {
  "use strict";
  var G = window.GTM || { cards: {}, tiers: [] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("ebd:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("ebd:" + k, JSON.stringify(v)); } catch (e) { /* storage off */ } }
  };
  function el(tag, props) {
    var e = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(function (c) { if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : document.createTextNode(String(c))); });
    return e;
  }
  var hashParams = function () { var o = {}; (location.hash || "").replace(/^#/, "").split("&").forEach(function (kv) { var p = kv.split("="); if (p[0] && p.length === 2) o[p[0]] = decodeURIComponent(p[1]); }); return o; };

  /* ---------- nav ---------- */
  var nav = $("#nav"), links = $("#navlinks"), toggle = $(".nav-toggle");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open)); toggle.textContent = open ? "Close" : "Menu";
    });
    links.addEventListener("click", function (e) { if (e.target.closest("a")) { links.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); toggle.textContent = "Menu"; } });
  }
  var onScroll = function () { if (nav) nav.classList.toggle("is-solid", window.scrollY > 40); };
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* ---------- reveal ---------- */
  var rv = $$(".rv");
  if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) rv.forEach(function (e) { e.classList.add("in"); });
  else { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -6% 0px" }); rv.forEach(function (e) { io.observe(e); }); }

  /* ---------- print ---------- */
  $$("[data-print]").forEach(function (b) { b.addEventListener("click", function () { window.print(); }); });

  /* ---------- product switcher (one per page) ---------- */
  var sw = $(".pswitch");
  function pick(id, scroll) {
    if (!sw) return;
    var btn = $('.trade[data-p="' + id + '"]', sw);
    if (!btn) return;
    $$(".trade", sw).forEach(function (b) { var on = b === btn; b.classList.toggle("is-on", on); b.setAttribute("aria-selected", String(on)); });
    $$(".ppanel").forEach(function (p) { p.classList.toggle("is-on", p.getAttribute("data-p") === id); });
    if (history.replaceState) history.replaceState(null, "", "#p=" + id);
    if (scroll) sw.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  if (sw) {
    $$(".trade", sw).forEach(function (b) { b.addEventListener("click", function () { pick(b.getAttribute("data-p")); }); });
    $$("[data-goto]").forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); pick(a.getAttribute("data-goto"), true); }); });
    var hp = hashParams();
    if (hp.p) pick(hp.p);
  }

  /* ---------- tile map: tap a country for its numbers ---------- */
  $$(".tilemap").forEach(function (map) {
    var info = $(".tile-info", map.parentNode);
    $$(".tile:not(.is-gap)", map).forEach(function (t) {
      t.addEventListener("click", function () {
        $$(".tile.is-sel", map).forEach(function (x) { x.classList.remove("is-sel"); });
        t.classList.add("is-sel");
        if (info) info.textContent = t.getAttribute("data-info");
      });
    });
  });

  /* ---------- company events filter ---------- */
  var evBox = $('[data-filter="events"]');
  if (evBox) {
    var items = $$(".evfeed .feed-i");
    var drawEv = function () {
      var f = {}; $$("select", evBox).forEach(function (s) { f[s.getAttribute("data-f")] = s.value; });
      var n = 0;
      items.forEach(function (i) { var ok = (!f.p || i.getAttribute("data-p") === f.p) && (!f.c || i.getAttribute("data-c") === f.c) && (!f.t || i.getAttribute("data-t") === f.t); i.hidden = !ok; if (ok) n++; });
      $("[data-count]", evBox).textContent = n + (n === 1 ? " event" : " events");
      var empty = $(".empty", evBox.parentNode); if (empty) empty.hidden = n > 0;
    };
    $$("select", evBox).forEach(function (s) { s.addEventListener("change", drawEv); });
  }

  /* ---------- accounts: tiers, filters, rows, selection ---------- */
  var acc = $('[data-filter="accounts"]');
  var selected = [];
  if (acc) {
    var rows = $$(".prow"), tabs = $$(".ptab"), chips = $$(".rfil .chip");
    var bar = $(".actbar"), selCount = $("[data-selcount]");
    var state = { tier: (tabs.filter(function (t) { return t.classList.contains("is-on"); })[0] || tabs[0]).getAttribute("data-tier"), reason: "", p: "", c: "", u: "", q: "" };
    var hp2 = hashParams();
    if (hp2.p) state.p = hp2.p; if (hp2.c) state.c = hp2.c; if (hp2.reason) state.reason = hp2.reason; if (hp2.tier) state.tier = hp2.tier;
    $$("select, input[type=search]", acc).forEach(function (s) { var k = s.getAttribute("data-f"); if (state[k]) s.value = state[k]; });
    var matches = function (r) {
      return (!state.p || r.getAttribute("data-p") === state.p) && (!state.c || r.getAttribute("data-c") === state.c) && (!state.u || r.getAttribute("data-u") === state.u) &&
        (!state.reason || (" " + r.getAttribute("data-r") + " ").indexOf(" " + state.reason + " ") >= 0) && (!state.q || r.getAttribute("data-q").indexOf(state.q) >= 0);
    };
    var draw = function () {
      var counts = {};
      rows.forEach(function (r) { if (matches(r)) counts[r.getAttribute("data-tier")] = (counts[r.getAttribute("data-tier")] || 0) + 1; });
      if (!counts[state.tier]) { var t2 = tabs.map(function (t) { return t.getAttribute("data-tier"); }).filter(function (t) { return counts[t]; })[0]; if (t2) state.tier = t2; }
      tabs.forEach(function (t) { var id = t.getAttribute("data-tier"), on = id === state.tier; t.classList.toggle("is-on", on); t.setAttribute("aria-selected", String(on)); $("b", t).textContent = counts[id] || 0; t.disabled = !counts[id]; });
      var shown = 0;
      rows.forEach(function (r) { var ok = r.getAttribute("data-tier") === state.tier && matches(r); r.classList.toggle("is-hidden", !ok); if (ok) shown++; });
      var empty = $(".empty", acc.closest(".wrap")); if (empty) empty.hidden = shown > 0;
      chips.forEach(function (c) { var on = c.getAttribute("data-reason") === state.reason; c.classList.toggle("is-on", on); c.setAttribute("aria-pressed", String(on)); });
    };
    tabs.forEach(function (t) { t.addEventListener("click", function () { state.tier = t.getAttribute("data-tier"); draw(); }); });
    chips.forEach(function (c) { c.addEventListener("click", function () { state.reason = c.getAttribute("data-reason"); draw(); }); });
    $$("select", acc).forEach(function (s) { s.addEventListener("change", function () { state[s.getAttribute("data-f")] = s.value; draw(); }); });
    $$("input[type=search]", acc).forEach(function (s) { s.addEventListener("input", function () { state.q = s.value.trim().toLowerCase(); draw(); }); });
    var syncBar = function () {
      selected = rows.filter(function (r) { return $("input[type=checkbox]", r).checked; }).map(function (r) { return r.getAttribute("data-id"); });
      rows.forEach(function (r) { r.classList.toggle("is-sel", $("input[type=checkbox]", r).checked); });
      selCount.textContent = selected.length + " selected";
      bar.classList.toggle("is-on", selected.length > 0);
    };
    rows.forEach(function (r) {
      var head = $(".prow-h", r), cb = $("input[type=checkbox]", r);
      var flip = function () { var open = r.classList.toggle("is-open"); head.setAttribute("aria-expanded", String(open)); };
      head.addEventListener("click", function (e) { if (e.target === cb || e.target.closest("a")) return; flip(); });
      head.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target === head) { e.preventDefault(); flip(); } });
      cb.addEventListener("click", function (e) { e.stopPropagation(); });
      cb.addEventListener("change", syncBar);
    });
    $$("[data-write]").forEach(function (b) { b.addEventListener("click", function (e) { e.stopPropagation(); openComposer([b.getAttribute("data-write")]); }); });
    $("[data-selall]").addEventListener("click", function () { var vis = rows.filter(function (r) { return !r.classList.contains("is-hidden"); }); var all = vis.every(function (r) { return $("input[type=checkbox]", r).checked; }); vis.forEach(function (r) { $("input[type=checkbox]", r).checked = !all; }); syncBar(); });
    $("[data-clear]").addEventListener("click", function () { rows.forEach(function (r) { $("input[type=checkbox]", r).checked = false; }); syncBar(); });
    $("[data-compose]").addEventListener("click", function () { openComposer(selected.slice()); });
    draw();
    var target = location.hash && document.getElementById(location.hash.slice(1));
    if (target && target.classList.contains("prow")) { target.classList.add("is-open"); target.scrollIntoView({ block: "center" }); }
  }

  /* ---------- first messages: only the card's facts, no dashes or hyphens ---------- */
  var noDash = function (s) {
    return String(s).replace(/[ \t]+[‒–—―−-][ \t]+/g, ", ").replace(/[‐‑‒–—―−⸺⸻﹘﹣－-]/g, " ")
      .replace(/[ \t]+,/g, ",").replace(/,[ \t]*,/g, ",").replace(/[ \t]{2,}/g, " ").replace(/[ \t]+\n/g, "\n");
  };
  var first = function (t) { var m = String(t || "").match(/^.*?[.!?](?=\s|$)/); return (m ? m[0] : String(t || "")).trim(); };
  var COMMON = /^(In|On|At|It|Its|The|A|An|Since|From|By|After|This|Last|Earlier|Says|Announced|Opened|Plans|Will|Has|Is|Was|Raised|Launched|Started|Bought|Built|Added|Posted)\b/;
  var lc1 = function (t) { return COMMON.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; };
  var cut = function (t, n) { if (t.length <= n) return t; var x = t.slice(0, n); return x.slice(0, x.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…"; };
  var wordsIn = function (t) { return (String(t).match(/\S+/g) || []).length; };
  function compose(c, ch, fn, me) {
    fn = (fn || "").trim() || "[first name]"; me = (me || "").trim() || "[your name]";
    var open = c.h ? "I noticed this about " + c.n + ": " + lc1(first(c.h)) : "I came across " + c.n + ". " + first(c.d || "");
    var offer = "We supply natural oleochemicals made in India, including " + c.p + ".";
    var r = (c.r || []).map(first);
    if (ch === "li") {
      var build = function (o, withR) { return "Hello " + fn + ", " + o + " " + offer + (withR && r[0] ? " " + r[0] : "") + " Open to a short call? " + me; };
      var text = build(open, true);
      if (text.length > 300) text = build(open, false);
      if (text.length > 300) text = build(cut(open, Math.max(60, 300 - (build("", false).length + 2))), false);
      return { body: noDash(text).slice(0, 300) };
    }
    var parts = function (useM, nR) {
      var p1 = open + (useM && c.m ? " " + first(c.m) : "");
      var p2 = r.slice(0, nR).join(" ");
      return ["Hello " + fn + ",", p1, p2, offer + " Would a short call next week help you compare a second source?", "Best regards,\n" + me].filter(Boolean).join("\n\n");
    };
    var body = parts(true, 2);
    if (wordsIn(body) > 120) body = parts(true, 1);
    if (wordsIn(body) > 120) body = parts(false, 1);
    if (wordsIn(body) > 120) body = parts(false, 0);
    return { subject: noDash(c.p.charAt(0).toUpperCase() + c.p.slice(1) + " from India for " + c.n), body: noDash(body) };
  }
  function copy(text, btn) {
    var done = function () { var old = btn.textContent; btn.textContent = "Copied"; btn.classList.add("is-done"); setTimeout(function () { btn.textContent = old; btn.classList.remove("is-done"); }, 1500); };
    try { navigator.clipboard.writeText(text).then(done, done); } catch (e) { done(); }
  }
  function closeComposer() { $("#overlay").replaceChildren(); document.body.style.overflow = ""; }
  function openComposer(ids) {
    ids = ids.filter(function (id) { return G.cards[id]; });
    if (!ids.length) return;
    var idx = 0, ch = store.get("channel", "li"), edits = {};
    var sender = el("input", { type: "text", placeholder: "Your name", value: store.get("sender", ""), autocomplete: "off" });
    var fname = el("input", { type: "text", placeholder: "Their first name", autocomplete: "off" });
    var list = el("div", { class: "dr-list" }), main = el("div", { class: "dr-main" });
    var onKey = function (e) { if (e.key === "Escape") { closeComposer(); document.removeEventListener("keydown", onKey); } };
    document.addEventListener("keydown", onKey);
    sender.addEventListener("input", function () { store.set("sender", sender.value); edits = {}; drawMsg(); });
    fname.addEventListener("input", function () { delete edits[ids[idx] + ch]; drawMsg(); });
    var msgBox = el("div", { class: "msgbox" });
    function drawList() {
      list.replaceChildren.apply(list, [el("h3", null, ids.length + (ids.length === 1 ? " company" : " companies")), el("p", null, "Each message uses only the facts on that company's card.")].concat(
        ids.map(function (id, i) { var c = G.cards[id]; return el("button", { class: "dr-i" + (i === idx ? " is-on" : ""), type: "button", onclick: function () { idx = i; fname.value = ""; drawList(); drawMain(); } }, el("b", null, c.n), el("small", null, c.c + " · " + c.pt)); })));
    }
    function drawMain() {
      var c = G.cards[ids[idx]];
      var x = el("button", { class: "dr-x", type: "button", "aria-label": "Close", onclick: closeComposer }, "×");
      var chans = el("div", { class: "touches", role: "tablist", "aria-label": "Channel" }, [["li", "LinkedIn note, 300 characters"], ["email", "Email, 120 words"]].map(function (k) {
        return el("button", { class: "touch" + (ch === k[0] ? " is-on" : ""), type: "button", onclick: function () { ch = k[0]; store.set("channel", ch); drawMain(); } }, k[1]);
      }));
      main.replaceChildren(
        el("div", { class: "dr-top" }, el("div", null, el("h2", null, c.n), el("div", { class: "chips", style: "margin-top:8px" }, el("span", { class: "chip is-lead" }, c.pt), c.lead ? el("span", { class: "chip" }, c.lead) : null, c.named ? el("span", { class: "chip" }, "Named contact found") : null)), x),
        el("div", { class: "dr-why" }, el("small", null, "Who to contact"), c.role + (c.rw ? " (" + c.rw + ")" : "") + "."),
        el("div", { class: "row2" }, el("div", { class: "field" }, el("label", null, "Their first name"), fname), el("div", { class: "field" }, el("label", null, "Your name"), sender)),
        chans, msgBox);
      drawMsg();
    }
    function drawMsg() {
      var c = G.cards[ids[idx]], key = ids[idx] + ch;
      var m = edits[key] || compose(c, ch, fname.value, sender.value);
      var subj = ch === "email" ? el("input", { type: "text", "aria-label": "Subject" }) : null;
      if (subj) subj.value = m.subject;
      var body = el("textarea", { "aria-label": "Message" }); body.value = m.body;
      var meter = el("p", { class: "meter" });
      var warn = el("div");
      var mail = el("a", { class: "pill", href: "#" }, "Open in email");
      var sync = function () {
        var clean = noDash(body.value);
        if (clean !== body.value) { var pos = body.selectionStart; body.value = clean; try { body.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } }
        if (subj) subj.value = noDash(subj.value);
        edits[key] = { subject: subj ? subj.value : "", body: body.value };
        var over = ch === "li" ? body.value.length > 300 : wordsIn(body.value) > 120;
        meter.textContent = ch === "li" ? body.value.length + " of 300 characters" : wordsIn(body.value) + " of 120 words";
        meter.classList.toggle("is-over", over);
        var left = (body.value + " " + (subj ? subj.value : "")).match(/\[[^\]]+\]/g) || [];
        warn.replaceChildren(left.length ? el("div", { class: "warnbox" }, "Fill before sending: " + left.filter(function (v, i, a) { return a.indexOf(v) === i; }).join(", ")) : "");
        mail.href = "mailto:?subject=" + encodeURIComponent(subj ? subj.value : "") + "&body=" + encodeURIComponent(body.value);
      };
      body.addEventListener("input", sync); if (subj) subj.addEventListener("input", sync);
      var cp = el("button", { class: "btn", type: "button" }, "Copy");
      cp.addEventListener("click", function () { copy((subj ? "Subject: " + subj.value + "\n\n" : "") + body.value, cp); });
      var nx = el("button", { class: "btn", type: "button", disabled: idx >= ids.length - 1 }, "Next company →");
      nx.addEventListener("click", function () { idx++; fname.value = ""; drawList(); drawMain(); });
      msgBox.replaceChildren(subj ? el("div", { class: "field" }, el("label", null, "Subject"), subj) : "", el("div", { class: "field" }, el("label", null, ch === "li" ? "LinkedIn note" : "Email"), body), meter, warn,
        (c.cond || []).length ? el("div", { class: "dr-why" }, el("small", null, "Before sending, confirm"), c.cond.join(". ") + ".") : "",
        el("div", { class: "dr-bar" }, el("div", { class: "toolbar" }, ch === "email" ? mail : null, cp, nx)),
        el("p", { class: "fineprint", style: "color:rgba(255,255,255,.5)" }, "Nothing is sent from this page. Names you type stay in this browser."));
      sync();
    }
    var scrim = el("div", { class: "scrim", onclick: closeComposer });
    var drawer = el("aside", { class: "drawer", role: "dialog", "aria-modal": "true", "aria-label": "Write the first message" }, list, main);
    drawList(); drawMain();
    document.body.style.overflow = "hidden";
    $("#overlay").replaceChildren(scrim, drawer);
  }
  window.__compose = compose;

  /* ---------- hero: every bright dot is one listed company, flowing into its list (template heroCanvas) ---------- */
  var cv = $("#herocv");
  if (cv && cv.getContext) {
    var css = function (n, fb) { return (getComputedStyle(document.documentElement).getPropertyValue(n) || "").trim() || fb; };
    var tiers = (G.tiers || []).filter(function (t) { return t.n > 0; });
    var cards = Object.keys(G.cards).map(function (k) { return G.cards[k]; });
    var ctx = cv.getContext("2d"), reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var LANE = {}, nT = tiers.length;
    tiers.forEach(function (t, i) { LANE[t.id] = (i - (nT - 1) / 2) * 1.1; });
    var NEAR = 0.86, FAR = 13, GATE = 4.4, W = 0, H = 0, D = 1, cx = 0, hz = 0, cc = 0, k = 0, raf = 0, last = 0, on = true;
    var ACC = css("--acc-rgb", "38,124,134"), LINE = css("--hero-line", "150,193,197"), BG = css("--hero-bg", "#00171b");
    var rnd = function (a, b) { return a + Math.random() * (b - a); };
    var nodes = cards.filter(function (c) { return LANE[c.t] !== undefined; }).slice(0, 360).map(function (c) { return { lane: LANE[c.t], x0: rnd(-4.2, 4.2), z: rnd(NEAR, FAR), sp: rnd(0.34, 0.46), r: 0.8 + Math.min(1.2, (c.s || 3) / 8) }; });
    var noise = Array.from({ length: 130 }, function () { return { x0: rnd(-5.5, 5.5), z: rnd(GATE, FAR + 4), sp: rnd(0.3, 0.5) }; });
    var sprite = function (rgb) { var c2 = document.createElement("canvas"); c2.width = c2.height = 64; var g = c2.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(" + rgb + ",1)"); r.addColorStop(0.18, "rgba(" + rgb + ",.9)"); r.addColorStop(0.42, "rgba(" + rgb + ",.22)"); r.addColorStop(1, "rgba(" + rgb + ",0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c2; };
    var hot = sprite(LINE), cold = sprite("226,236,236");
    var sm = function (t) { return t * t * (3 - 2 * t); }, clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    var X = function (x, z) { return cx + x * k / z; }, Y = function (z) { return hz + cc / z; };
    var size = function () { var r = cv.getBoundingClientRect(); D = Math.min(window.devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = Math.round(W * D); cv.height = Math.round(H * D); ctx.setTransform(D, 0, 0, D, 0, 0); var narrow = W < 760; cx = narrow ? W * 0.5 : W * 0.71; hz = H * (narrow ? 0.2 : 0.3); cc = (H - hz) * NEAR * 1.02; k = W * (narrow ? 0.3 : 0.152); };
    var frame = function (t) {
      var dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
      ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
      var g = ctx.createRadialGradient(W * 0.1, -H * 0.08, 0, W * 0.1, -H * 0.08, Math.max(W, H) * 0.86);
      g.addColorStop(0, "rgba(" + ACC + ",.5)"); g.addColorStop(0.45, "rgba(" + ACC + ",.14)"); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.lineWidth = 1;
      var shift = (t / 1000 * 0.42) % 0.7;
      for (var z = NEAR + 0.7 - shift; z < FAR; z += 0.7) { ctx.strokeStyle = "rgba(" + LINE + "," + clamp(0.16 - z * 0.011, 0.015, 0.16) + ")"; ctx.beginPath(); ctx.moveTo(0, Y(z)); ctx.lineTo(W, Y(z)); ctx.stroke(); }
      for (var x = -9; x <= 9; x += 0.5) { ctx.strokeStyle = "rgba(" + LINE + ",.06)"; ctx.beginPath(); ctx.moveTo(X(x, FAR), Y(FAR)); ctx.lineTo(X(x, 0.42), Y(0.42)); ctx.stroke(); }
      Object.keys(LANE).forEach(function (id) { var l = LANE[id], lg = ctx.createLinearGradient(0, Y(GATE), 0, H); lg.addColorStop(0, "rgba(" + LINE + ",.04)"); lg.addColorStop(1, "rgba(" + LINE + ",.3)"); ctx.strokeStyle = lg; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X(l, GATE), Y(GATE)); ctx.lineTo(X(l, 0.6), Y(0.6)); ctx.stroke(); });
      var gy = Y(GATE), gx0 = X(-2.6, GATE), gx1 = X(2.6, GATE), gg = ctx.createLinearGradient(gx0, 0, gx1, 0);
      gg.addColorStop(0, "rgba(" + LINE + ",0)"); gg.addColorStop(0.5, "rgba(" + LINE + ",.95)"); gg.addColorStop(1, "rgba(" + LINE + ",0)");
      ctx.strokeStyle = gg; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(gx0, gy); ctx.lineTo(gx1, gy); ctx.stroke();
      ctx.font = "500 10.5px " + css("--mono", "monospace"); ctx.textAlign = "center"; ctx.fillStyle = "rgba(255,255,255,.62)"; ctx.fillText("SCORE AND REVIEW", X(0, GATE), gy - 9);
      noise.forEach(function (p) { if (!reduce) { p.z -= p.sp * dt * Math.max(0.6, p.z * 0.42); if (p.z < GATE - 0.4) { p.z = FAR + rnd(0, 4); p.x0 = rnd(-5.5, 5.5); } } var a = clamp((p.z - GATE) / 1.1, 0, 1) * clamp((FAR + 2 - p.z) / 3, 0, 1); if (a <= 0) return; var r = 6 / p.z + 1.4; ctx.globalAlpha = a * 0.34; ctx.drawImage(cold, X(p.x0, p.z) - r, Y(p.z) - r, r * 2, r * 2); });
      nodes.forEach(function (p) { if (!reduce) { p.z -= p.sp * dt * Math.max(0.55, p.z * 0.42); if (p.z < NEAR * 0.86) { p.z = FAR; p.x0 = rnd(-4.2, 4.2); } } var m = sm(clamp((GATE + 1.3 - p.z) / 2.4, 0, 1)); var xx = p.x0 + (p.lane - p.x0) * m; var a = clamp((FAR - p.z) / 2, 0, 1); var r = (13 / p.z + 2) * p.r; ctx.globalAlpha = a * (0.55 + 0.45 * m); ctx.drawImage(m > 0.35 ? hot : cold, X(xx, p.z) - r, Y(p.z) - r, r * 2, r * 2); });
      ctx.globalAlpha = 1;
      if (W >= 760) { ctx.textAlign = "center"; ctx.font = "500 11px " + css("--mono", "monospace"); tiers.forEach(function (t) { var x2 = X(LANE[t.id], 1.24), y2 = Y(1.24); ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fillText(t.label.toUpperCase(), x2, y2); ctx.fillStyle = "rgba(" + LINE + ",1)"; ctx.fillText(String(t.n), x2, y2 + 15); }); }
      var fade = ctx.createLinearGradient(0, H * 0.55, 0, H); fade.addColorStop(0, "rgba(0,23,27,0)"); fade.addColorStop(1, "rgba(0,23,27,.7)"); ctx.fillStyle = fade; ctx.fillRect(0, 0, W * 0.6, H);
      if (on && !reduce) raf = requestAnimationFrame(frame);
    };
    size();
    var io2 = new IntersectionObserver(function (es) { var vis = es[0].isIntersecting; if (vis && !on) { on = true; last = performance.now(); raf = requestAnimationFrame(frame); } if (!vis) { on = false; cancelAnimationFrame(raf); } });
    io2.observe(cv);
    window.addEventListener("resize", function () { size(); if (reduce) frame(0); });
    raf = requestAnimationFrame(frame);
    if (reduce) frame(0);
  }
})();
