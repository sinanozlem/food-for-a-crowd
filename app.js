(function () {
  "use strict";
  var C = window.CFG, t = C.t, $ = function (id) { return document.getElementById(id); }, units, redraw = [];
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function nf(v, d) { return v.toLocaleString(C.locale, { maximumFractionDigits: d }); }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; /* bozuk veya kapalı kayıt */ } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* kayıt kapalı */ } }
  function copier(b, text) {
    b.addEventListener("click", function () {
      var s = text(), done = function () { b.textContent = t.copied; setTimeout(function () { b.textContent = t.copy; }, 1800); };
      var old = function () { var a = el("textarea"); a.value = s; document.body.appendChild(a); a.select(); var k = document.execCommand("copy"); a.remove(); if (k) done(); };
      if (navigator.clipboard) navigator.clipboard.writeText(s).then(done, old); else old();
    });
  }
  // Ölçü seçimi bütün sayfalarda ortaktır; listeye ve hızlı tabloya uygulanır
  units = load("food.units");
  if (["metric", "us", "uk", "both"].indexOf(units) < 0) units = C.locale === "en" && /^en-US/i.test(navigator.language || "") ? "us" : "metric";
  var pick = document.querySelectorAll("[data-units]");
  function applyUnits() {
    pick.forEach(function (s) { s.value = units; });
    document.querySelectorAll("[data-v]").forEach(function (c) { c.textContent = Food.shop(+c.dataset.v, "g", units, nf); });
    redraw.forEach(function (f) { f(); });
  }
  pick.forEach(function (s) { s.addEventListener("change", function () { units = this.value; save("food.units", units); applyUnits(); }); });

  function menuTool() {
    var KEY = "food." + C.kind, NUM = ["adults", "kids", "vegs", "drinkers", "reserve"], SEL = ["style", "app"], st, lines = [];
    function fresh() {
      var p = JSON.parse(JSON.stringify(C.preset));
      p.reserve = 10; p.app = "normal"; p.per = {}; return p;
    }
    st = load(KEY);
    if (!st || !Array.isArray(st.items) || !st.per) st = fresh();
    // Sayfanın hazır örneği (ör. 50 kişilik büfe) kişi sınırına takılmaz
    function sample() { return st.adults === C.preset.adults && st.kids === C.preset.kids; }
    function store() { save(KEY, st); }
    function imp() { return units === "us" || units === "uk"; }
    function amount(x) { return Food.shop(x.total, x.unit, units, nf); }
    function size(u) { return !imp() ? 1 : u === "g" ? 28.3495 : units === "us" ? 29.5735 : 28.4131; }
    function perOut(x) { return imp() ? Math.round(x.per / size(x.unit) * 10) / 10 : x.per; }
    function perIn(v, u) { return v * size(u); }

    function render() {
      var r = Food.calc({ adults: st.adults, kids: st.kids, vegs: st.vegs, drinkers: st.drinkers, reserve: st.reserve, style: st.style, appetite: st.app, items: st.items, per: st.per });
      var b = $("list"), msg = $("msg"); b.innerHTML = ""; msg.textContent = ""; msg.className = ""; lines = [];
      $("alcbox").hidden = !st.items.some(function (i) { return Food.ITEMS[i][0] === "alc"; });
      var has = r.people > 0 && r.items.length > 0, lock = Pro.locked(has && !sample() ? r.people : 0, $("pro")), show = has && !lock; $("out").hidden = !show;
      if (lock) return;
      if (!show) { msg.textContent = t.empty; msg.className = "warn"; return; }
      if (r.noVegMain) { msg.textContent = t.noveg; msg.className = "warn"; }
      $("who").textContent = t["for"].replace("{a}", st.adults).replace("{k}", st.kids);
      r.items.forEach(function (x) {
        var tr = el("tr"), name = el("th", "", t["i_" + x.id]), a = amount(x), td = el("td", "amt", a), p = el("td", "per"), i = el("input"); name.scope = "row";
        i.type = "number"; i.min = 0; i.step = "any"; i.value = perOut(x); i.setAttribute("aria-label", t.c_per + ": " + t["i_" + x.id]);
        i.addEventListener("change", function () { var v = +i.value; if (v > 0 && v < 1e5) st.per[x.id] = perIn(v, x.unit); else delete st.per[x.id]; store(); render(); });
        p.appendChild(i); p.appendChild(el("span", "", imp() ? (x.unit === "g" ? "oz" : "fl oz") : x.unit));
        tr.appendChild(name); tr.appendChild(td); tr.appendChild(p); b.appendChild(tr); lines.push("- " + t["i_" + x.id] + ": " + a);
      });
    }
    function fill() {
      NUM.forEach(function (k) { $(k).value = st[k]; }); SEL.forEach(function (k) { $(k).value = st[k]; });
      document.querySelectorAll("[data-item]").forEach(function (c) { c.checked = st.items.indexOf(c.dataset.item) >= 0; }); render();
    }
    NUM.forEach(function (k) { $(k).addEventListener("input", function () { st[k] = Math.max(0, Math.min(k === "reserve" ? 100 : 100000, Math.round(+this.value) || 0)); store(); render(); }); $(k).addEventListener("change", function () { this.value = st[k]; }); });
    SEL.forEach(function (k) { $(k).addEventListener("change", function () { st[k] = this.value; store(); render(); }); });
    document.querySelectorAll("[data-item]").forEach(function (c) {
      c.addEventListener("change", function () {
        var alc = function () { return st.items.some(function (i) { return Food.ITEMS[i][0] === "alc"; }); }, had = alc(), on = {};
        document.querySelectorAll("[data-item]").forEach(function (x) { if (x.checked) on[x.dataset.item] = 1; });
        st.items = Object.keys(Food.ITEMS).filter(function (i) { return on[i]; });
        if (!had && alc() && !st.drinkers) { st.drinkers = st.adults; $("drinkers").value = st.drinkers; }
        store(); render();
      });
    });
    $("reset").addEventListener("click", function () { st = fresh(); store(); fill(); });
    $("print").addEventListener("click", function () { document.body.className = "p-menu"; window.print(); });
    copier($("copy"), function () { return $("who").textContent + "\n" + lines.join("\n"); });
    redraw.push(render); fill();
  }

  function recipeTool() {
    var KEY = "food.recipe", st = load(KEY), IDS = Object.keys(Food.UNITS), en = C.locale === "en", lines = [];
    var ok = st && Array.isArray(st.rows) && st.rows.every(function (r) { return r && typeof r.n === "string" && typeof r.a === "string" && Food.UNITS[r.u]; });
    function fresh() { return { from: 4, to: 50, name: t.r_ex, sys: "same", rows: C.example.map(function (r) { return { a: r[0], u: r[1], n: r[2] }; }) }; }
    if (!ok) st = fresh();
    else if (!st.own) { ok = fresh(); st.rows = ok.rows; st.name = ok.name; } // dokunulmamış örnek sayfa dilinde yenilenir
    function store() { save(KEY, st); }
    function word(id, v) { return v > 1 && t["uu_" + id] ? t["uu_" + id] : t["us_" + id] || t["u_" + id]; }
    function factor() { return st.from > 0 && st.to > 0 ? st.to / st.from : 0; }
    // Yalnızca sonuçları yazar; kullanıcı yazarken kutular yeniden kurulmaz
    function results() {
      var lock = Pro.locked(!st.own && st.to === 50 ? 0 : st.to || 0, $("rpro")) /* hazır örnek açık */, f = lock ? 0 : factor(), out = $("rprint"), bad = false; out.innerHTML = ""; lines = [];
      $("rfactor").hidden = lock; $("rfactor").textContent = f ? t.r_factor.replace("{x}", nf(f, 2)) : t.r_need; $("rfactor").className = f ? "" : "warn";
      $("rtitle").textContent = (st.name ? st.name + ", " : "") + t.r_for.replace("{n}", nf(st.to || 0, 0));
      Array.prototype.forEach.call($("rows").children, function (box, i) {
        var r = st.rows[i], v = Food.parse(r.a, en), res = box.querySelector(".rres"), inp = box.querySelector(".ramt"), wrong = v !== null && !(v >= 0);
        inp.setAttribute("aria-invalid", wrong); bad = bad || wrong;
        var s = wrong ? "?" : v === null || v === 0 ? t.r_taste : f ? Food.cook(v * f, r.u, st.sys, nf, word) : "";
        res.textContent = s;
        if (r.n && f && !wrong) { var li = el("li"); li.appendChild(el("span", "", r.n)); li.appendChild(el("b", "", s)); out.appendChild(li); lines.push("- " + r.n + ": " + s); }
      });
      $("rbad").textContent = bad ? t.r_bad : ""; $("rbad").hidden = !bad;
    }
    function build() {
      var box = $("rows"); box.innerHTML = "";
      st.rows.forEach(function (r, i) {
        var d = el("div", "rrow"), n = el("input", "rname"), a = el("input", "ramt"), u = el("select", "runit"), x = el("button", "rdel", "×");
        n.value = r.n; n.placeholder = t.r_ing; n.setAttribute("aria-label", t.r_ing); n.maxLength = 80;
        a.value = r.a; a.placeholder = t.r_amt; a.setAttribute("aria-label", t.r_amt); a.maxLength = 12;
        u.setAttribute("aria-label", t.units);
        C.unitIds.concat(IDS.filter(function (id) { return id === r.u && C.unitIds.indexOf(id) < 0; })).forEach(function (id) { var o = el("option", "", t["u_" + id]); o.value = id; u.appendChild(o); }); u.value = r.u;
        x.type = "button"; x.setAttribute("aria-label", t.r_del + (r.n ? ": " + r.n : ""));
        n.addEventListener("input", function () { r.n = this.value; st.own = 1; store(); results(); });
        a.addEventListener("input", function () { r.a = this.value; st.own = 1; store(); results(); });
        u.addEventListener("change", function () { r.u = this.value; st.own = 1; store(); results(); });
        x.addEventListener("click", function () { st.rows.splice(i, 1); st.own = 1; store(); build(); $("radd").focus(); });
        [n, a, u, el("output", "rres"), x].forEach(function (e) { d.appendChild(e); }); box.appendChild(d);
      });
      results();
    }
    function fill() { $("rname").value = st.name || ""; $("rfrom").value = st.from; $("rto").value = st.to; $("rsys").value = st.sys; if (!$("rsys").value) $("rsys").value = st.sys = "same"; build(); }
    [["rfrom", "from"], ["rto", "to"]].forEach(function (p) { $(p[0]).addEventListener("input", function () { st[p[1]] = Math.max(0, Math.min(100000, +this.value || 0)); store(); results(); }); });
    $("rname").addEventListener("input", function () { st.name = this.value; st.own = 1; store(); results(); });
    $("rsys").addEventListener("change", function () { st.sys = this.value; store(); results(); });
    $("radd").addEventListener("click", function () { st.rows.push({ a: "", u: "g", n: "" }); st.own = 1; store(); build(); $("rows").lastChild.querySelector(".rname").focus(); });
    $("rclear").addEventListener("click", function () { st = { from: st.from, to: st.to, name: "", sys: st.sys, own: 1, rows: [{ a: "", u: "g", n: "" }] }; store(); build(); $("rname").value = ""; $("rname").focus(); });
    $("rreset").addEventListener("click", function () { st = fresh(); try { localStorage.removeItem(KEY); } catch (e) { /* kayıt kapalı */ } fill(); });
    $("rprintbtn").addEventListener("click", function () { document.body.className = "p-recipe"; window.print(); });
    copier($("rcopy"), function () { return $("rtitle").textContent + "\n" + lines.join("\n"); });
    redraw.push(results); fill();
  }

  if (C.preset) menuTool();
  if ($("recipe")) recipeTool();
  Pro.onChange(function () { redraw.forEach(function (f) { f(); }); });
  applyUnits();
  $("lang").addEventListener("change", function () { location.href = this.value; });
  var ask; window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); ask = e; $("install").hidden = false; });
  $("install").addEventListener("click", function () { if (ask) { ask.prompt(); ask = null; this.hidden = true; } });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register(C.base + "/sw.js").catch(function () { /* çevrimdışı destek yok, araç çalışır */ });
})();
