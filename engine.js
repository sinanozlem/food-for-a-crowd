/* Kişi sayısından alışveriş miktarı. Gramlar kişi başı, yetişkin, normal iştah, ÇİĞ/satın alınan ağırlıktır (ml: içecek ve çorba).
   Dayanaklar ve seçilen değerler: KAYNAKLAR.md */
(function (root) {
  // id: [grup, miktar, birim, tek başına vejetaryen mi]
  var ITEMS = {
    beef: ["main", 180, "g"], bone: ["main", 250, "g"], chicken: ["main", 170, "g"], chickbone: ["main", 275, "g"], mince: ["main", 150, "g"], sausage: ["main", 150, "g"], fish: ["main", 180, "g"],
    beans: ["main", 70, "g", 1], pastamain: ["main", 110, "g", 1],
    rice: ["side", 65, "g"], bulgur: ["side", 60, "g"], pasta: ["side", 70, "g"], potato: ["side", 190, "g"],
    veg: ["veg", 200, "g"], salad: ["veg", 60, "g"], rawsalad: ["veg", 150, "g"],
    soup: ["extra", 250, "ml"], bread: ["extra", 75, "g"], cake: ["sweet", 120, "g"], fruit: ["sweet", 150, "g"],
    water: ["drink", 1000, "ml"], soft: ["drink", 350, "ml"], coffee: ["drink", 250, "ml"], wine: ["alc", 250, "ml"], beer: ["alc", 750, "ml"]
  };
  // Aynı gruptan n çeşit varsa kişi başı toplam artar ama n katına çıkmaz
  function spread(n) { return [0, 1, 1.3, 1.5, 1.65][Math.min(n, 4)] || 0; }
  var STYLE = { plate: { main: 1, side: 1, veg: 1 }, buffet: { main: 1.1, side: 1.1, veg: 1.1 }, bbq: { main: 1.8, side: 0.8, veg: 0.9 } };
  var APP = { light: 0.85, normal: 1, big: 1.2 };

  function calc(o) {
    var kid = o.kidPct == null ? 0.5 : o.kidPct, A = Math.max(0, o.adults | 0), K = Math.max(0, o.kids | 0), V = Math.min(A + K, Math.max(0, o.vegs | 0)), D = Math.min(A, Math.max(0, o.drinkers == null ? A : o.drinkers | 0));
    var count = {}, meat = 0, vegMain = 0;
    o.items.forEach(function (id) {
      var i = ITEMS[id], g = i[0]; count[g] = (count[g] || 0) + 1;
      if (g === "main") { if (i[3]) vegMain++; else meat++; }
    });
    var eq = A + K * kid, avg = A + K ? eq / (A + K) : 0, k = (APP[o.appetite] || 1) * (1 + (o.reserve || 0) / 100), st = STYLE[o.style] || STYLE.plate;
    var out = o.items.map(function (id) {
      var i = ITEMS[id], g = i[0], per = o.per && o.per[id] > 0 ? o.per[id] : i[1], n = count[g], ppl = eq, share = spread(n) / n;
      if (g === "main") {
        var ev = V * avg, em = eq - ev; // vejetaryen ve et yiyen eşdeğer kişi
        if (i[3]) ppl = em * share + ev * spread(vegMain) / vegMain; else ppl = em * share;
        share = 1;
      } else if (g === "alc") ppl = D; else if (g === "drink" && id === "coffee") ppl = A;
      var drink = g === "alc" || g === "drink";
      // İçecekte çocuk da tam sayılır, iştah ve servis biçimi etkilemez
      if (g === "drink" && id !== "coffee") ppl = A + K;
      if (g === "drink") share = 1;
      var total = per * ppl * share * (st[g] || 1) * (drink ? 1 + (o.reserve || 0) / 100 : k);
      return { id: id, unit: i[2], per: per, total: total };
    });
    return { items: out, people: A + K, noVegMain: V > 0 && meat > 0 && vegMain === 0 };
  }
  // Alışverişe uygun yukarı yuvarlama (g/ml girer, kg/l çıkar)
  function round(x) { var k = x / 1000, s = k < 2 ? 0.1 : k < 10 ? 0.25 : k < 50 ? 0.5 : 1; return Math.max(0, Math.ceil(k / s - 1e-6)) * s; }

  // Ölçü birimleri: [tür (m ağırlık, v hacim, n adet), gram veya ml karşılığı]
  var OZ = 28.3495, UNITS = {
    g: ["m", 1], kg: ["m", 1000], oz: ["m", OZ], lb: ["m", OZ * 16], ml: ["v", 1], l: ["v", 1000], t25: ["v", 2.5], tsp: ["v", 5], tbsp: ["v", 15],
    c100: ["v", 100], c200: ["v", 200], c240: ["v", 240], c250: ["v", 250], cup: ["v", 236.588],
    floz: ["v", 29.5735], pt: ["v", 473.176], qt: ["v", 946.353], gal: ["v", 3785.41], ukfloz: ["v", 28.4131], ukpt: ["v", 568.261], ukgal: ["v", 4546.09], pcs: ["n", 1]
  };
  function up(x, s) { return Math.max(0, Math.ceil(x / s - 1e-6)) * s; }
  function near(x, s) { return Math.round(x / s) * s; }
  function lbs(oz, nf) { var l = Math.floor(oz / 16 + 1e-9), o = oz - l * 16; return (l ? nf(l, 0) + " lb" : "") + (l && o > 1e-6 ? " " : "") + (o > 1e-6 || !l ? nf(o, 2) + " oz" : ""); }
  // Alışveriş miktarı: total g veya ml, yukarı yuvarlanır. sys: metric | us | uk | both. nf(sayı, ondalık) yerel sayı biçimi
  function shop(total, unit, sys, nf) {
    if (sys === "both") return shop(total, unit, "metric", nf) + " (" + shop(total, unit, "us", nf) + ")";
    if (sys !== "us" && sys !== "uk") return nf(round(total), 2) + (unit === "g" ? " kg" : " l");
    if (unit === "g") { var oz = total / OZ; return oz <= 16 ? lbs(up(oz, 1), nf) : oz < 160 ? lbs(up(oz, oz < 64 ? 2 : 4), nf) : nf(up(oz / 16, oz < 800 ? 0.5 : 1), 1) + " lb"; }
    var uk = sys === "uk", g = total / UNITS[uk ? "ukgal" : "gal"][1];
    if (g < 0.25) return nf(up(total / UNITS[uk ? "ukfloz" : "floz"][1], 1), 0) + " fl oz";
    if (g < 1) return uk ? nf(up(g * 8, 0.5), 1) + " pt" : nf(up(g * 4, 0.5), 1) + " qt";
    return nf(up(g, g < 10 ? 0.25 : g < 50 ? 0.5 : 1), 2) + (uk ? " UK gal" : " US gal");
  }
  function frac(v, nf) {
    if (v < 0.2) return nf(v, v < 0.02 ? 3 : 2);
    var r = near(v, v < 10 ? 0.25 : 0.5), i = Math.floor(r); return (i ? nf(i, 0) : "") + ["", "¼", "½", "¾"][Math.round((r - i) * 4)];
  }
  // Tarif miktarı: en yakın kullanışlı değere yuvarlanır. word(birim, sayı) birimin yerel adı
  function cook(amount, unit, sys, nf, word) {
    var u = UNITS[unit], x = amount * u[1], lit = function (v, big, small) {
      var r = v < 1 ? near(v, 0.1) || v : v < 20 ? near(v, 0.5) : v < 100 ? near(v, 1) : near(v, 5); return r >= 1000 ? nf(near(v / 1000, v < 1e4 ? 0.05 : 0.1), 2) + " " + big : nf(r, 2) + " " + small;
    }, say = function (id, v) { return frac(v == null ? x / UNITS[id][1] : v, nf) + " " + word(id, v == null ? x / UNITS[id][1] : v); };
    if (u[0] === "n") return (x < 1 ? frac(x, nf) : nf(near(x, 0.5), 1)) + " " + word("pcs", x);
    if (sys === "both") return cook(amount, unit, "metric", nf, word) + " (" + cook(amount, unit, "us", nf, word) + ")";
    if (u[0] === "m") {
      if (sys === "metric" || (sys === "same" && (unit === "g" || unit === "kg"))) return lit(x, "kg", "g");
      var oz = x / OZ; return oz < 15.8 ? frac(oz, nf) + " oz" : lbs(near(oz, 1), nf);
    }
    if (sys === "same") {
      if (unit === "ml" || unit === "l") return lit(x, "l", "ml");
      return say(unit) + (x >= 50 && /^(t|c)/.test(unit) ? " (" + lit(x, "l", "ml") + ")" : "");
    }
    if (sys === "metric") return x < 60 && /^t/.test(unit) ? say(x < 15 ? "tsp" : "tbsp") : lit(x, "l", "ml");
    if (x < 14) return say("tsp"); if (x < 58) return say("tbsp");
    if (sys === "uk") return say(x < 560 ? "ukfloz" : x < 4500 ? "ukpt" : "ukgal");
    return say(x < 940 ? "cup" : x < 3750 ? "qt" : "gal");
  }
  // "1 1/2", "½", "1,5", "1.500" (İngilizce dışında binlik) -> sayı; anlaşılmazsa NaN, boşsa null
  function parse(s, en) {
    s = String(s == null ? "" : s).trim(); if (!s) return null;
    s = s.replace(/[¼½¾⅓⅔⅛]/g, function (c) { return " " + { "¼": "1/4", "½": "1/2", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8" }[c]; }).trim();
    var m = /^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/.exec(s); if (m) return +m[3] ? (+m[1] || 0) + m[2] / m[3] : NaN;
    s = s.replace(/\s/g, "");
    if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s) && (!en || /,/.test(s))) s = s.replace(/\./g, "");
    else if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s) && (en || /\./.test(s))) s = s.replace(/,/g, "");
    s = s.replace(",", "."); return /^(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN;
  }
  root.Food = { ITEMS: ITEMS, UNITS: UNITS, calc: calc, round: round, shop: shop, cook: cook, parse: parse };
  if (typeof module !== "undefined") module.exports = root.Food;
})(typeof self !== "undefined" ? self : globalThis);
