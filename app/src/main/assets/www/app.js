(function () {
  "use strict";

  var KEY = "football-stats-v1";
  var PK = "goalverse-pos";
  var PRK = "goalverse-prof";
  var RK = "goalverse-room";
  var FK = "goalverse-friends-v1";
  var TK = "goalverse-theme";
  var AK = "goalverse-gemini-key";
  var V3K = "goalverse-v3-extra";

  var POS = {
    FWD: { n: "Forward", f: [["g", "Goals", "G"], ["a", "Assists", "A"], ["sot", "Shots on target", "SOT"]] },
    MID: { n: "Midfielder", f: [["g", "Goals", "G"], ["a", "Assists", "A"], ["kp", "Key passes", "KP"]] },
    DEF: { n: "Defender", f: [["t", "Tackles", "T"], ["i", "Interceptions", "INT"], ["c", "Clearances", "CLR"], ["g", "Goals", "G"]] },
    GK: { n: "Goalkeeper", f: [["s", "Saves", "SV"], ["ga", "Goals conceded", "GC"]] }
  };

  var CARD_THEMES = {
    trio: { name: "Trio Fusion", bg1: "#FFFFFF", bg2: "#EEF4FA", border: "#D4AF37", leftBg: "#060E2E", leftInk: "#F5D05B", ink: "#060E2E", accent: "#10B981", unlock: function () { return true; }, hint: "Free" },
    ucl: { name: "UCL Silver", bg1: "#060E2E", bg2: "#2563EB", border: "#CBD5E1", leftBg: "#E2E8F0", leftInk: "#060E2E", ink: "#F8FAFC", accent: "#CBD5E1", unlock: function () { return true; }, hint: "Free" },
    bento: { name: "Bento Green", bg1: "#065F46", bg2: "#10B981", border: "#D4AF37", leftBg: "#FFFFFF", leftInk: "#065F46", ink: "#FFFFFF", accent: "#F5D05B", unlock: function (ovr, n) { return n >= 3 || ovr >= 75; }, hint: "3+ matches or 75+ OVR" },
    blancos: { name: "Los Blancos", bg1: "#0B1F4B", bg2: "#00529F", border: "#D4AF37", leftBg: "#F5D05B", leftInk: "#0B1F4B", ink: "#FFFFFF", accent: "#F5D05B", unlock: function (ovr, n) { return n >= 5 || ovr >= 82; }, hint: "5+ matches or 82+ OVR" }
  };

  var GLOBAL_BOTS = [
    { id: "bot1", n: "Aarav Striker", p: "FWD", m: 14, r: 8.2, xp: 1148, bot: true },
    { id: "bot2", n: "Kabir Maestro", p: "MID", m: 11, r: 7.9, xp: 869, bot: true },
    { id: "bot3", n: "Rohan Wall", p: "DEF", m: 9, r: 7.6, xp: 684, bot: true },
    { id: "bot4", n: "Dev Keeper", p: "GK", m: 7, r: 7.4, xp: 518, bot: true },
    { id: "bot5", n: "Zoya Wing", p: "FWD", m: 4, r: 7.1, xp: 284, bot: true }
  ];

  var M = [];
  var P = "FWD";
  var PR = { n: "", i: "", j: "" };
  var ROOM = "GLOBAL";
  var FRIENDS = {};
  var THEME = "";
  var API_KEY = "";

  // New v3 persistent state
  var V3 = {
    photo: "",
    cardTheme: "trio",
    title: "Rookie",
    targets: { matches: 6, main: 5, rating: 7.5 },
    drills: [],       // { id, d, type, min, jug, spr, note }
    recovery: [],     // { id, d, energy, sleep, sore, note }
    claimedQuests: {},// { "W<wk>_<qid>": xp }
    questXp: 0
  };

  var editingProf = false;
  var per = "m";
  var logFilter = "ALL";
  var logQuery = "";
  var selectedOpp = "";
  var CH = [];
  var busy = false;
  var toastTimer = null;

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function showToast(msg) {
    var el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add("hidden"); }, 2600);
  }

  function loadState() {
    try {
      M = JSON.parse(localStorage.getItem(KEY) || "[]") || [];
      var sp = localStorage.getItem(PK);
      if (sp && POS[sp]) P = sp;
      var sp2 = JSON.parse(localStorage.getItem(PRK) || "null");
      if (sp2 && typeof sp2 === "object") PR = { n: sp2.n || "", i: sp2.i || "", j: sp2.j || "" };
      var sr = localStorage.getItem(RK);
      if (sr !== null) ROOM = sr;
      var sf = JSON.parse(localStorage.getItem(FK) || "{}");
      if (sf && typeof sf === "object") FRIENDS = sf;
      THEME = localStorage.getItem(TK) || "";
      API_KEY = localStorage.getItem(AK) || "";
      var sv3 = JSON.parse(localStorage.getItem(V3K) || "null");
      if (sv3 && typeof sv3 === "object") {
        V3.photo = sv3.photo || "";
        V3.cardTheme = CARD_THEMES[sv3.cardTheme] ? sv3.cardTheme : "trio";
        V3.title = sv3.title || "Rookie";
        if (sv3.targets) V3.targets = { matches: +sv3.targets.matches || 6, main: +sv3.targets.main || 5, rating: +sv3.targets.rating || 7.5 };
        if (Array.isArray(sv3.drills)) V3.drills = sv3.drills;
        if (Array.isArray(sv3.recovery)) V3.recovery = sv3.recovery;
        if (sv3.claimedQuests && typeof sv3.claimedQuests === "object") V3.claimedQuests = sv3.claimedQuests;
        V3.questXp = +sv3.questXp || 0;
      }
    } catch (e) {
      M = [];
    }
  }

  function saveState() {
    try {
      localStorage.setItem(KEY, JSON.stringify(M));
      localStorage.setItem(PK, P);
      localStorage.setItem(PRK, JSON.stringify(PR));
      localStorage.setItem(RK, ROOM);
      localStorage.setItem(FK, JSON.stringify(FRIENDS));
      localStorage.setItem(V3K, JSON.stringify(V3));
    } catch (e) {}
  }

  function applyTheme() {
    var root = document.documentElement;
    if (THEME === "dark" || THEME === "light") root.setAttribute("data-theme", THEME);
    else root.removeAttribute("data-theme");
    var isDark = THEME === "dark" || (!THEME && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if ($("themeLightBtn")) $("themeLightBtn").classList.toggle("active", !isDark);
    if ($("themeDarkBtn")) $("themeDarkBtn").classList.toggle("active", isDark);
    if ($("setThemeBadge")) $("setThemeBadge").textContent = isDark ? "Dark Aurora" : "Light Aurora";
    var mc = document.querySelector('meta[name="theme-color"]');
    if (mc) mc.setAttribute("content", isDark ? "#070D1F" : "#F4F7FB");
    try { if (window.AndroidBridge && window.AndroidBridge.setDarkMode) window.AndroidBridge.setDarkMode(!!isDark); } catch (e) {}
  }

  function todayStr() { return new Date().toISOString().slice(0, 10); }
  function monthStr() { return todayStr().slice(0, 7); }
  function mine() { return M.filter(function (m) { return (m.p || "FWD") === P; }); }
  function sumK(L, k) { return L.reduce(function (t, m) { return t + (+m[k] || 0); }, 0); }

  function rate(m) {
    var p = m.p || "FWD";
    var x = function (k) { return +m[k] || 0; };
    var r = 5;
    if (p === "FWD") r += 1.5 * x("g") + 0.8 * x("a") + 0.2 * x("sot");
    else if (p === "MID") r += x("g") + x("a") + 0.3 * x("kp");
    else if (p === "DEF") r += 0.3 * x("t") + 0.3 * x("i") + 0.15 * x("c") + x("g");
    else r += 0.3 * x("s") - 0.7 * x("ga") + (x("ga") === 0 ? 1.5 : 0);
    r += m.r === "W" ? 0.5 : m.r === "L" ? -0.5 : 0;
    return Math.max(1, Math.min(10, Math.round(r * 10) / 10));
  }

  function avgR(L) {
    return L.length ? L.reduce(function (t, m) { return t + rate(m); }, 0) / L.length : 0;
  }

  function totalXP() {
    var matchXp = Math.round(M.reduce(function (t, m) { return t + rate(m) * 10; }, 0));
    var drillXp = V3.drills.length * 15;
    return matchXp + drillXp + (+V3.questXp || 0);
  }

  function dayN(d) {
    return Math.floor(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5);
  }

  function wk(d) { return Math.floor((dayN(d) + 3) / 7); }

  function streaks() {
    var ws = {};
    M.forEach(function (m) { if (m.d) ws[wk(m.d)] = 1; });
    var ks = Object.keys(ws).map(Number).sort(function (a, b) { return a - b; });
    var best = 0, run = 0, prev = null;
    ks.forEach(function (k) {
      run = (prev !== null && k === prev + 1) ? run + 1 : 1;
      if (run > best) best = run;
      prev = k;
    });
    var nw = wk(todayStr());
    var k = ws[nw] ? nw : nw - 1;
    var c = 0;
    while (ws[k]) { c++; k--; }
    var S = M.slice().sort(function (x, y) { return y.d < x.d ? -1 : y.d > x.d ? 1 : y.id - x.id; });
    var cur = 0;
    for (var i = 0; i < S.length && S[i].r === "W"; i++) cur++;
    var bw = 0, r2 = 0;
    S.slice().reverse().forEach(function (m) {
      r2 = m.r === "W" ? r2 + 1 : 0;
      if (r2 > bw) bw = r2;
    });
    return { w: c, bw: best, ws: cur, bws: bw };
  }

  function badges(sk) {
    var n = M.length, g = 0, a = 0, w = 0, hat = 0, star = 0, cs = 0, tackles = 0, saves = 0;
    M.forEach(function (m) {
      g += +m.g || 0;
      a += +m.a || 0;
      tackles += +m.t || 0;
      saves += +m.s || 0;
      if (m.r === "W") w++;
      if ((+m.g || 0) >= 3) hat = 1;
      if (rate(m) >= 9) star = 1;
      if (m.p === "GK" && (+m.ga || 0) === 0) cs++;
    });
    return [
      ["⚽", "First match", n >= 1],
      ["🔟", "10 matches", n >= 10],
      ["🏆", "50 matches", n >= 50],
      ["🥇", "10 wins", w >= 10],
      ["🥅", "10 goals", g >= 10],
      ["🎯", "10 assists", a >= 10],
      ["🎩", "Hat-trick", !!hat],
      ["🛡️", "25 tackles", tackles >= 25],
      ["🧤", "25 saves", saves >= 25],
      ["🧱", "5 clean sheets", cs >= 5],
      ["⭐", "Rating 9+", !!star],
      ["🔥", "5-week streak", sk.bw >= 5]
    ];
  }

  function getTitles(sk) {
    var g = sumK(M, "g"), a = sumK(M, "a"), t = sumK(M, "t"), s = sumK(M, "s");
    var maxJug = V3.drills.reduce(function (mx, d) { return Math.max(mx, +d.jug || 0); }, 0);
    return [
      { id: "Rookie", label: "Rookie", ok: true, req: "Default" },
      { id: "Clutch Finisher", label: "Clutch Finisher", ok: g >= 5, req: "5+ career goals" },
      { id: "Playmaker", label: "Playmaker", ok: a >= 5, req: "5+ career assists" },
      { id: "Iron Wall", label: "Iron Wall", ok: t >= 15 || s >= 15, req: "15+ tackles or saves" },
      { id: "Training Beast", label: "Training Beast", ok: V3.drills.length >= 3 || maxJug >= 50, req: "3+ drills or 50 juggles" },
      { id: "Unstoppable", label: "Unstoppable", ok: sk.bws >= 3 || avgR(M) >= 8.2, req: "3-win streak or 8.2+ avg" }
    ];
  }

  function cells(a) {
    return a.map(function (x) { return "<div><b>" + x[1] + "</b><span>" + x[0] + "</span></div>"; }).join("");
  }

  function buildPos() {
    $("pos").innerHTML = Object.keys(POS).map(function (k) {
      return '<button type="button" data-p="' + k + '" aria-pressed="' + (k === P) + '">' + POS[k].n + "</button>";
    }).join("");
  }

  function buildForm(prefill) {
    var isEdit = !!(prefill && prefill.id);
    $("fh").textContent = (isEdit ? "Edit match (" : "Add match (") + POS[P].n + ")";
    $("submitBtn").textContent = isEdit ? "Update match" : "Add match";
    $("cancelEditBtn").classList.toggle("hidden", !isEdit);
    $("editId").value = isEdit ? String(prefill.id) : "";
    $("opp").value = isEdit ? (prefill.o || "") : "";
    $("date").value = isEdit ? (prefill.d || todayStr()) : todayStr();
    $("res").value = isEdit ? (prefill.r || "W") : "W";
    $("min").value = isEdit ? (prefill.m || 90) : 90;
    $("energy").value = isEdit && prefill.en ? String(prefill.en) : "4";
    $("note").value = isEdit ? (prefill.nt || "") : "";

    $("pf").innerHTML = POS[P].f.map(function (f) {
      var val = isEdit ? (+prefill[f[0]] || 0) : 0;
      return "<label>" + f[1] + '<input id="f_' + f[0] + '" type="number" min="0" max="60" value="' + val + '" inputmode="numeric"></label>';
    }).join("");
  }

  function renderProf() {
    var el = $("prof");
    if (editingProf) {
      el.innerHTML =
        '<div class="prof"><div class="pform">' +
        '<label class="full">Player name<input id="pn" maxlength="30" placeholder="e.g. Gaurav" value="' + esc(PR.n) + '"></label>' +
        '<label>Jersey number<input id="pj" type="number" min="0" max="99" inputmode="numeric" placeholder="10" value="' + esc(PR.j) + '"></label>' +
        '<label>Position<input id="pi" maxlength="30" placeholder="e.g. Striker / LW / CAM / CB" value="' + esc(PR.i) + '"></label>' +
        '<div class="full"><button type="button" class="psave" id="ps">Save profile</button> <button type="button" class="pcancel" id="pc">Cancel</button></div>' +
        "</div></div>";
    } else if (!PR.n && !PR.i && !PR.j) {
      el.innerHTML = '<div class="prof"><button type="button" class="padd" id="pe">+ Add player name, position &amp; jersey number</button></div>';
    } else {
      var L = mine();
      var ovrVal = L.length ? String(Math.round(avgR(L) * 10)) : "--";
      var leftBox = V3.photo
        ? '<div class="jers jers-photo"><img src="' + V3.photo + '" alt="Player photo"></div>'
        : '<div class="jers"><span class="jers-hash">#</span>' + esc(PR.j || "10") + "</div>";
      var roleTxt = PR.i ? esc(PR.i) : POS[P].n;
      el.innerHTML =
        '<div class="prof prof-banner">' +
        leftBox +
        '<div class="pinfo">' +
          '<div class="pname-row"><span class="pname">' + esc(PR.n || "Player") + '</span><span class="title-badge">' + esc(V3.title) + '</span></div>' +
          '<div class="pmeta-row">' +
            '<span class="pchip pchip-pos">' + roleTxt + '</span>' +
            '<span class="pchip pchip-xp">' + totalXP() + ' XP</span>' +
            (V3.club ? '<span class="pchip pchip-club">' + esc(V3.club) + '</span>' : '') +
          '</div>' +
        '</div>' +
        '<div class="prof-ovr" title="Overall Rating"><b>' + ovrVal + '</b><span>' + P + '</span></div>' +
        '</div>';
    }
  }

  /* ---- #3: SKILL RADAR CHART ---- */
  function computeRadar(L) {
    var n = L.length;
    if (!n) return [
      { k: "Attack", v: 45 }, { k: "Playmaking", v: 45 }, { k: "Defense", v: 45 },
      { k: "Form", v: 45 }, { k: "Consistency", v: 45 }, { k: "Win Impact", v: 45 }
    ];
    var clamp = function (x) { return Math.max(35, Math.min(99, Math.round(x))); };
    var gpm = sumK(L, "g") / n;
    var apm = sumK(L, "a") / n;
    var wr = L.filter(function (m) { return m.r === "W"; }).length / n;
    var ar = avgR(L);
    var rec = avgR(L.slice().sort(function (x, y) { return y.d < x.d ? -1 : y.d > x.d ? 1 : y.id - x.id; }).slice(0, 3));
    var minRate = L.reduce(function (mn, m) { return Math.min(mn, rate(m)); }, 10);

    var atk = P === "GK" ? clamp(40 + (sumK(L, "s") / n) * 10) : clamp(48 + gpm * 26 + (sumK(L, "sot") / n) * 5);
    var ply = P === "MID" ? clamp(52 + apm * 24 + (sumK(L, "kp") / n) * 8) : clamp(46 + apm * 26 + (sumK(L, "kp") / n) * 5);
    var def = P === "DEF" ? clamp(50 + (sumK(L, "t") / n) * 9 + (sumK(L, "i") / n) * 7) : (P === "GK" ? clamp(55 + (sumK(L, "s") / n) * 8 - (sumK(L, "ga") / n) * 9) : clamp(45 + wr * 25 + (sumK(L, "m") / n) * 0.25));
    var frm = clamp(rec * 10);
    var con = clamp(45 + minRate * 5.2);
    var win = clamp(42 + wr * 54);

    return [
      { k: P === "GK" ? "Shot Stop" : "Attack", v: atk },
      { k: "Playmaking", v: ply },
      { k: P === "GK" ? "Clean Sheet" : "Defense", v: def },
      { k: "Form", v: frm },
      { k: "Consistency", v: con },
      { k: "Win Impact", v: win }
    ];
  }

  function renderXpBar() {
    var el = $("xpStrip");
    if (!el) return;
    var xp = totalXP();
    var lvl = Math.floor(xp / 250) + 1;
    var cur = xp % 250;
    var pct = Math.min(100, Math.round((cur / 250) * 100));
    el.innerHTML =
      '<div class="xp-strip-top">' +
      '<span><span class="xp-lvl-pill">LVL ' + lvl + '</span>  ' + esc(V3.title) + '</span>' +
      '<span>' + cur + ' / 250 XP TO LVL ' + (lvl + 1) + '</span>' +
      '</div>' +
      '<div class="xp-bar"><div class="xp-fill" style="width:' + pct + '%"></div></div>';
  }

  function renderRadar(L) {
    var stats = computeRadar(L);
    var ovr = L.length ? Math.round(avgR(L) * 10) : "--";
    $("ovrPill").textContent = "OVR " + ovr;

    var cx = 140, cy = 118, R = 76;
    var rings = [0.33, 0.66, 1].map(function (scale) {
      var pts = stats.map(function (_, i) {
        var ang = (Math.PI * 2 * i) / 6 - Math.PI / 2;
        return (cx + Math.cos(ang) * R * scale).toFixed(1) + "," + (cy + Math.sin(ang) * R * scale).toFixed(1);
      }).join(" ");
      return '<polygon points="' + pts + '" fill="none" stroke="var(--line)" stroke-width="1"/>';
    }).join("");

    var axes = stats.map(function (s, i) {
      var ang = (Math.PI * 2 * i) / 6 - Math.PI / 2;
      var x2 = cx + Math.cos(ang) * R;
      var y2 = cy + Math.sin(ang) * R;
      var lx = cx + Math.cos(ang) * (R + 22);
      var ly = cy + Math.sin(ang) * (R + 18) + 4;
      return '<line x1="' + cx + '" y1="' + cy + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="var(--line)" stroke-width="1"/>' +
        '<text x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="currentColor">' + s.k + "</text>";
    }).join("");

    var dataPts = stats.map(function (s, i) {
      var ang = (Math.PI * 2 * i) / 6 - Math.PI / 2;
      var r = (s.v / 100) * R;
      return (cx + Math.cos(ang) * r).toFixed(1) + "," + (cy + Math.sin(ang) * r).toFixed(1);
    }).join(" ");

    var gridHtml = '<div class="radar-grid">' + stats.map(function (s) {
      return '<div class="radar-stat"><b>' + s.v + "</b><span>" + s.k + "</span></div>";
    }).join("") + "</div>";

    $("radarWrap").innerHTML =
      '<svg class="radar-svg" viewBox="0 0 280 236" role="img" aria-label="Skill radar chart">' +
      rings + axes +
      '<polygon points="' + dataPts + '" fill="var(--accent)" fill-opacity="0.28" stroke="var(--card)" stroke-width="2.5"/>' +
      "</svg>" + gridHtml;
  }

  /* ---- #3: MONTHLY TARGETS ---- */
  function renderTargets(L) {
    var curM = monthStr();
    var monthL = L.filter(function (m) { return (m.d || "").slice(0, 7) === curM; });
    var mainField = POS[P].f[0];
    $("tgMainLabel").firstChild.textContent = mainField[1] + " target";

    var mCur = monthL.length;
    var kCur = sumK(monthL, mainField[0]);
    var rCur = monthL.length ? avgR(monthL) : 0;

    var items = [
      { label: "Matches (" + curM + ")", cur: mCur, target: V3.targets.matches, disp: mCur + " / " + V3.targets.matches },
      { label: mainField[1] + " (" + curM + ")", cur: kCur, target: V3.targets.main, disp: kCur + " / " + V3.targets.main },
      { label: "Avg Rating (" + curM + ")", cur: rCur, target: V3.targets.rating, disp: "⭐" + rCur.toFixed(1) + " / " + V3.targets.rating.toFixed(1) }
    ];

    $("targetsView").innerHTML = items.map(function (it) {
      var pct = Math.min(100, Math.round((it.cur / Math.max(0.1, it.target)) * 100));
      return '<div class="prog-item">' +
        '<div class="prog-head"><span>' + esc(it.label) + "</span><span>" + esc(it.disp) + " (" + pct + "%)</span></div>" +
        '<div class="prog-bar"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
        "</div>";
    }).join("");
  }

  function renderChart(L) {
    var wrap = $("chartWrap");
    var recent = L.slice().sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : x.id - y.id; }).slice(-10);
    $("avgPill").textContent = "Avg ⭐" + (L.length ? avgR(L).toFixed(1) : "0.0");

    if (recent.length < 2) {
      wrap.innerHTML = '<div class="empty">Kam se kam 2 matches add kar (' + POS[P].n + ") to form graph yahan dikhega.</div>";
      return;
    }

    var w = 360, h = 115, padX = 24, padY = 18;
    var stepX = (w - padX * 2) / (recent.length - 1);
    var pts = recent.map(function (m, idx) {
      var rt = rate(m);
      return { x: padX + idx * stepX, y: h - padY - ((rt - 1) / 9) * (h - padY * 2), rt: rt, r: m.r };
    });

    var poly = pts.map(function (p) { return p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");
    var area = padX + "," + (h - padY) + " " + poly + " " + pts[pts.length - 1].x.toFixed(1) + "," + (h - padY);
    var dots = pts.map(function (p) {
      var col = p.r === "W" ? "#10B981" : p.r === "L" ? "#DC2626" : "#94A3B8";
      return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4.5" fill="' + col + '" stroke="#D4AF37" stroke-width="1.6"/>' +
        '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 8).toFixed(1) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="currentColor">' + p.rt.toFixed(1) + "</text>";
    }).join("");

    wrap.innerHTML =
      '<svg class="chart-svg" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" role="img" aria-label="Match rating trend">' +
      '<line x1="' + padX + '" y1="' + (h - padY) + '" x2="' + (w - padX) + '" y2="' + (h - padY) + '" stroke="var(--line)" stroke-width="1"/>' +
      '<line x1="' + padX + '" y1="' + (h / 2) + '" x2="' + (w - padX) + '" y2="' + (h / 2) + '" stroke="var(--line)" stroke-dasharray="3,3" stroke-width="1"/>' +
      '<polygon points="' + area + '" fill="var(--accent)" opacity="0.14"/>' +
      '<polyline points="' + poly + '" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' +
      dots + "</svg>";
  }

  /* ---- #5: HEAD-TO-HEAD OPPONENT HISTORY ---- */
  function renderH2H(L) {
    var map = {};
    L.forEach(function (m) {
      var key = (m.o || "Unknown").trim();
      var low = key.toLowerCase();
      if (!map[low]) map[low] = { name: key, list: [] };
      map[low].list.push(m);
    });
    var opps = Object.keys(map).sort(function (a, b) { return map[b].list.length - map[a].list.length; });
    $("h2hCount").textContent = opps.length + " teams";

    if (!opps.length) {
      $("h2hChips").innerHTML = "";
      $("h2hDetail").innerHTML = '<div class="empty">Matches add karoge to har opponent ka H2H record yahan dikhega.</div>';
      return;
    }

    if (!selectedOpp || !map[selectedOpp]) selectedOpp = opps[0];

    $("h2hChips").innerHTML = opps.slice(0, 12).map(function (k) {
      var active = k === selectedOpp;
      return '<button type="button" class="title-chip' + (active ? " active" : "") + '" data-opp="' + esc(k) + '">' + esc(map[k].name) + " (" + map[k].list.length + ")</button>";
    }).join("");

    var grp = map[selectedOpp];
    var list = grp.list;
    var w = list.filter(function (m) { return m.r === "W"; }).length;
    var d = list.filter(function (m) { return m.r === "D"; }).length;
    var l = list.filter(function (m) { return m.r === "L"; }).length;
    var f0 = POS[P].f[0];
    var bestR = list.reduce(function (mx, m) { return Math.max(mx, rate(m)); }, 0);

    $("h2hDetail").innerHTML =
      '<div class="h2h-box">' +
      '<div class="h2h-title">vs ' + esc(grp.name) + " (" + w + "W - " + d + "D - " + l + "L)</div>" +
      '<div class="h2h-stats">' +
      "<div><b>" + Math.round((w / list.length) * 100) + "%</b><span>Win Rate</span></div>" +
      "<div><b>" + sumK(list, f0[0]) + "</b><span>" + f0[1] + "</span></div>" +
      "<div><b>⭐" + avgR(list).toFixed(1) + "</b><span>Avg Rating</span></div>" +
      "<div><b>⭐" + bestR.toFixed(1) + "</b><span>Best Match</span></div>" +
      "</div></div>";
  }

  /* ---- #9: WEEKLY QUESTS ---- */
  function getWeeklyQuests() {
    var curW = wk(todayStr());
    var wMatches = M.filter(function (m) { return m.d && wk(m.d) === curW; });
    var wDrills = V3.drills.filter(function (d) { return d.d && wk(d.d) === curW; });
    var maxJug = V3.drills.reduce(function (mx, d) { return Math.max(mx, +d.jug || 0); }, 0);
    var wWins = wMatches.filter(function (m) { return m.r === "W"; }).length;
    var wHigh = wMatches.some(function (m) { return rate(m) >= 8.0; }) ? 1 : 0;

    return [
      { id: "W" + curW + "_m2", title: "Play 2 matches this week", cur: wMatches.length, goal: 2, xp: 60 },
      { id: "W" + curW + "_w1", title: "Win at least 1 match this week", cur: wWins, goal: 1, xp: 50 },
      { id: "W" + curW + "_r8", title: "Score an 8.0+ match rating", cur: wHigh, goal: 1, xp: 75 },
      { id: "W" + curW + "_tr1", title: "Log 1 training drill session", cur: wDrills.length, goal: 1, xp: 40 },
      { id: "W" + curW + "_jg50", title: "Hit 50+ juggles personal best", cur: maxJug, goal: 50, xp: 65 }
    ];
  }

  function renderQuests() {
    $("questXpPill").textContent = "+" + (+V3.questXp || 0) + " Quest XP";
    var qs = getWeeklyQuests();
    $("questsList").innerHTML = qs.map(function (q) {
      var done = q.cur >= q.goal;
      var claimed = !!V3.claimedQuests[q.id];
      var pct = Math.min(100, Math.round((q.cur / q.goal) * 100));
      var btnHtml = claimed
        ? '<span class="pill">Claimed ✓</span>'
        : (done ? '<button type="button" class="psave sm" data-claim="' + esc(q.id) + '" data-xp="' + q.xp + '">Claim +' + q.xp + " XP</button>"
                : '<span class="quest-xp">+' + q.xp + " XP</span>");
      return '<div class="quest-row">' +
        '<div class="quest-top"><span class="quest-title">' + esc(q.title) + "</span>" + btnHtml + "</div>" +
        '<div class="prog-bar"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
        "</div>";
    }).join("");
  }

  /* ---- #12: FITNESS & RECOVERY ---- */
  function getReadiness() {
    if (!V3.recovery.length) return { score: null, cls: "", msg: "Aaj ka energy, sleep aur soreness check-in log kar — AI Coach usi ke hisab se rest ya intense training batayega." };
    var latest = V3.recovery[0];
    var score = Math.round(((+latest.energy || 3) * 12) + Math.min(30, (+latest.sleep || 7) * 3.8) + (latest.sore === "Fresh" ? 12 : latest.sore === "Mild Soreness" ? 4 : latest.sore === "Fatigued" ? -8 : -18));
    score = Math.max(15, Math.min(100, score));
    if (latest.sore === "Minor Niggle" || score < 55) {
      return { score: score, cls: "danger", msg: "⚠️ Recovery Alert (" + score + "%): " + latest.sore + " logged hai (" + latest.sleep + "h sleep). Aaj heavy match/sprints avoid kar — sirf light stretching & rest le." };
    }
    if (score < 78) {
      return { score: score, cls: "warn", msg: "🟡 Moderate Readiness (" + score + "%): Light technical drills (passing / juggling) best rahenge, full-intensity sprint se bach." };
    }
    return { score: score, cls: "", msg: "🟢 Peak Readiness (" + score + "%): Body fresh hai! Match day ya high-intensity finishing/sprint session ke liye ready hai." };
  }

  function renderRecovery() {
    var rd = getReadiness();
    $("readyPill").textContent = rd.score !== null ? "Readiness " + rd.score + "%" : "No check-in";
    $("recoveryStatus").className = "rec-banner" + (rd.cls ? " " + rd.cls : "");
    $("recoveryStatus").textContent = rd.msg;

    var list = V3.recovery.slice(0, 6);
    $("recList").innerHTML = list.length ? list.map(function (r) {
      return '<div class="row">' +
        '<div class="res ' + (r.energy >= 4 ? "W" : r.energy <= 2 ? "L" : "D") + '">' + r.energy + "</div>" +
        '<div class="row-main"><div class="row-title">' + esc(r.sore) + "</div>" +
        "<small>" + esc(r.d) + " · Sleep " + esc(r.sleep) + "h</small>" +
        (r.note ? '<div class="row-note">“' + esc(r.note) + "”</div>" : "") +
        "</div><span></span>" +
        '<button type="button" class="del" data-rmrec="' + r.id + '" aria-label="Delete check-in">×</button>' +
        "</div>";
    }).join("") : "";
  }

  /* ---- #4: TRAINING & DRILL LOG ---- */
  function renderDrills() {
    var D = V3.drills;
    $("trainCountPill").textContent = D.length + " sessions";
    var bestJug = D.reduce(function (mx, d) { return Math.max(mx, +d.jug || 0); }, 0);
    var sprints = D.filter(function (d) { return +d.spr > 0; }).map(function (d) { return +d.spr; });
    var bestSpr = sprints.length ? Math.min.apply(null, sprints).toFixed(2) + "s" : "--";
    var totMin = D.reduce(function (t, d) { return t + (+d.min || 0); }, 0);

    $("pbGrid").innerHTML =
      '<div class="pb-card"><b>' + bestJug + "</b><span>Best Juggles</span></div>" +
      '<div class="pb-card"><b>' + bestSpr + "</b><span>Fastest 30m</span></div>" +
      '<div class="pb-card"><b>' + totMin + "m</b><span>Total Practice</span></div>";

    $("drillList").innerHTML = D.length ? D.slice(0, 12).map(function (d) {
      var extras = [];
      if (+d.jug > 0) extras.push(d.jug + " juggles");
      if (+d.spr > 0) extras.push("30m: " + d.spr + "s");
      return '<div class="row">' +
        '<div class="res W">🏋️</div>' +
        '<div class="row-main"><div class="row-title">' + esc(d.type) + " · " + d.min + " min</div>" +
        "<small>" + esc(d.d) + (extras.length ? " · " + extras.join(" · ") : "") + "</small>" +
        (d.note ? '<div class="row-note">“' + esc(d.note) + "”</div>" : "") +
        "</div><span></span>" +
        '<button type="button" class="del" data-rmdr="' + d.id + '" aria-label="Delete drill">×</button>' +
        "</div>";
    }).join("") : '<div class="empty">Abhi koi training session logged nahi hai. Upar apna pehla drill add kar!</div>';
  }

  function tbl() {
    var L = mine();
    var len = per === "m" ? 7 : 4;
    var g = {};
    var f = POS[P].f;
    L.forEach(function (m) {
      if (m.d) {
        var k = m.d.slice(0, len);
        (g[k] = g[k] || []).push(m);
      }
    });
    var ks = Object.keys(g).sort().reverse();
    if (!ks.length) return '<div class="empty">Match add karoge to yahan stats aayenge.</div>';
    return "<table><tr><th>" + (per === "m" ? "Month" : "Year") + "</th><th>M</th><th>W</th><th>" + f[0][2] + "</th><th>" + f[1][2] + "</th><th>⭐</th></tr>" +
      ks.map(function (k) {
        var A = g[k];
        return "<tr><td>" + esc(k) + "</td><td>" + A.length + "</td><td>" +
          A.filter(function (m) { return m.r === "W"; }).length + "</td><td>" +
          sumK(A, f[0][0]) + "</td><td>" + sumK(A, f[1][0]) + "</td><td>" +
          avgR(A).toFixed(1) + "</td></tr>";
      }).join("") + "</table>";
  }

  /* ---- #2: CUSTOM FIFA ID CARD + PHOTO + THEMES ---- */
  function renderCardThemes(ovrNum, matchCount) {
    $("removePhotoBtn").classList.toggle("hidden", !V3.photo);
    $("cardThemePicker").innerHTML = Object.keys(CARD_THEMES).map(function (k) {
      var th = CARD_THEMES[k];
      var unlocked = th.unlock(ovrNum, matchCount);
      return '<button type="button" data-cth="' + k + '" aria-pressed="' + (V3.cardTheme === k) + '">' +
        (unlocked ? "" : "🔒 ") + th.name + "</button>";
    }).join("");
  }

  function idCard(bd) {
    var L = mine();
    var n = L.length;
    var f = POS[P].f;
    var ovrNum = n ? Math.round(avgR(L) * 10) : 0;
    var ovr = n ? String(ovrNum) : "--";
    var since = n ? L.map(function (m) { return m.d; }).sort()[0] : "2026";
    var got = bd.filter(function (b) { return b[2]; }).length;
    var xp = totalXP();
    var lvl = Math.floor(xp / 250) + 1;
    var radarStats = computeRadar(L);
    renderCardThemes(ovrNum, M.length);

    var portraitInner = V3.photo
      ? '<img src="' + V3.photo + '" alt="Player">'
      : '<div class="idc-silhouette" aria-hidden="true">⚽</div>';

    var attrsHtml = radarStats.map(function (st) {
      return '<div><b>' + st.v + '</b><span>' + esc(String(st.k || '').slice(0, 3).toUpperCase()) + '</span></div>';
    }).join("");

    $("idc").innerHTML =
      '<div class="idc-stage">' +
        '<div class="idc theme-' + esc(V3.cardTheme) + '" id="proIdCard">' +
          '<div class="idc-top">' +
            '<span class="idc-brand">★ GOAL VERSE · PRO CARD</span>' +
            '<span class="idc-chip">LVL ' + lvl + '</span>' +
          '</div>' +
          '<div class="idc-hero">' +
            '<div class="idc-rating-col">' +
              '<div class="idc-ovr">' + ovr + '</div>' +
              '<div class="idc-pos-row">' +
                '<span class="idc-pos-pill">' + P + '</span>' +
                '<span class="idc-jersey">#' + esc(PR.j || "10") + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="idc-portrait-ring"><div class="idc-portrait-in">' + portraitInner + '</div></div>' +
          '</div>' +
          '<div class="idc-nameplate">' +
            '<div class="idc-name">' + esc(PR.n || "PLAYER ONE") + '</div>' +
            '<div class="idc-meta-row">' +
              '<span class="idc-title-pill">👑 ' + esc(V3.title) + '</span>' +
              '<span>' + POS[P].n + (PR.i ? ' · ' + esc(PR.i) : '') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="idc-stats">' +
            '<div class="idc-stat-box"><b>' + n + '</b><span>Matches</span></div>' +
            '<div class="idc-stat-box"><b>' + sumK(L, f[0][0]) + '</b><span>' + f[0][1] + '</span></div>' +
            '<div class="idc-stat-box"><b>' + sumK(L, f[1][0]) + '</b><span>' + f[1][1] + '</span></div>' +
            '<div class="idc-stat-box"><b>' + got + '</b><span>Badges</span></div>' +
          '</div>' +
          '<div class="idc-attrs">' + attrsHtml + '</div>' +
          '<div class="idc-footer">' +
            '<span>GOAL VERSE ID · ' + xp + ' XP · SINCE ' + esc(since) + '</span>' +
            '<span class="idc-barcode" aria-hidden="true"></span>' +
          '</div>' +
        '</div>' +
      '</div>';

    bindCard3DTilt();
  }

  function renderTitles(sk) {
    var ts = getTitles(sk);
    $("titleEquippedPill").textContent = V3.title;
    $("titlesList").innerHTML = ts.map(function (t) {
      var cls = "title-chip" + (V3.title === t.id ? " active" : "") + (t.ok ? "" : " locked");
      return '<button type="button" class="' + cls + '" data-title="' + esc(t.id) + '" data-ok="' + (t.ok ? "1" : "0") + '" data-req="' + esc(t.req) + '">' +
        (t.ok ? "👑 " : "🔒 ") + esc(t.label) + "</button>";
    }).join("");
  }

  function downloadIdCardPng() {
    var L = mine();
    var n = L.length;
    var f = POS[P].f;
    var ovr = n ? String(Math.round(avgR(L) * 10)) : "--";
    var since = n ? L.map(function (m) { return m.d; }).sort()[0] : "--";
    var sk = streaks();
    var got = badges(sk).filter(function (b) { return b[2]; }).length;
    var th = CARD_THEMES[V3.cardTheme] || CARD_THEMES.trio;

    var canvas = document.createElement("canvas");
    canvas.width = 860;
    canvas.height = 480;
    var c = canvas.getContext("2d");

    function finishDraw(img) {
      var grad = c.createLinearGradient(0, 0, 860, 480);
      grad.addColorStop(0, th.bg1);
      grad.addColorStop(1, th.bg2);
      c.fillStyle = grad;
      c.fillRect(0, 0, 860, 480);

      c.fillStyle = th.leftBg;
      c.fillRect(14, 14, 192, 452);

      c.strokeStyle = th.border;
      c.lineWidth = 14;
      c.strokeRect(7, 7, 846, 466);

      if (img) {
        c.save();
        c.beginPath();
        c.arc(110, 118, 56, 0, Math.PI * 2);
        c.closePath();
        c.clip();
        c.drawImage(img, 54, 62, 112, 112);
        c.restore();
        c.strokeStyle = "#FFFFFF";
        c.lineWidth = 4;
        c.beginPath();
        c.arc(110, 118, 56, 0, Math.PI * 2);
        c.stroke();
      }

      c.fillStyle = th.leftInk;
      c.textAlign = "center";
      c.font = "800 96px 'Barlow Condensed', Impact, sans-serif";
      c.fillText(ovr, 110, img ? 286 : 228);
      c.font = "700 22px 'Barlow', sans-serif";
      c.fillText("OVR", 110, img ? 320 : 264);
      c.font = "800 36px 'Barlow Condensed', sans-serif";
      c.fillText(P, 110, img ? 378 : 326);

      c.textAlign = "left";
      c.fillStyle = th.ink;
      c.font = "800 58px 'Barlow Condensed', Impact, sans-serif";
      c.fillText((PR.n || "GOAL VERSE PLAYER").slice(0, 22), 238, 100);

      c.fillStyle = th.accent;
      c.font = "700 22px 'Barlow', sans-serif";
      c.fillText("👑 " + V3.title.toUpperCase(), 238, 134);

      c.fillStyle = th.ink;
      c.globalAlpha = 0.88;
      c.font = "600 23px 'Barlow', sans-serif";
      var sub = "#" + (PR.j || "-") + "  •  " + POS[P].n + (PR.i ? "  •  " + PR.i : "");
      c.fillText(sub.slice(0, 42), 238, 170);
      c.globalAlpha = 1;

      c.fillStyle = "rgba(0,0,0,0.22)";
      c.fillRect(238, 206, 580, 140);

      var stats = [
        [String(n), "Matches"],
        [String(sumK(L, f[0][0])), f[0][1]],
        [String(sumK(L, f[1][0])), f[1][1]],
        [String(got), "Badges"]
      ];
      c.textAlign = "center";
      stats.forEach(function (st, idx) {
        var cx = 238 + idx * 145 + 72.5;
        c.fillStyle = th.accent;
        c.font = "800 46px 'Barlow Condensed', sans-serif";
        c.fillText(st[0], cx, 276);
        c.fillStyle = th.ink;
        c.font = "600 18px 'Barlow', sans-serif";
        c.fillText(st[1].slice(0, 14), cx, 312);
      });

      c.textAlign = "left";
      c.fillStyle = th.ink;
      c.globalAlpha = 0.82;
      c.font = "600 20px 'Barlow', sans-serif";
      c.fillText("GOAL VERSE ID  •  " + totalXP() + " XP  •  since " + since, 238, 412);
      c.globalAlpha = 1;

      try {
        var a = document.createElement("a");
        a.download = "goal-verse-id-card.png";
        a.href = canvas.toDataURL("image/png");
        a.click();
        launchConfetti(); showToast("HD ID Card PNG download ho gaya!");
      } catch (e) {
        showToast("Download nahi hua — screenshot le lo.");
      }
    }

    if (V3.photo) {
      var img = new Image();
      img.onload = function () { finishDraw(img); };
      img.onerror = function () { finishDraw(null); };
      img.src = V3.photo;
    } else {
      finishDraw(null);
    }
  }

  /* ---- #11: 9:16 MATCHDAY POSTER EXPORT (WHATSAPP STATUS / INSTA STORY) ---- */
  function downloadMatchPoster(m) {
    var th = CARD_THEMES[V3.cardTheme] || CARD_THEMES.trio;
    var canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    var c = canvas.getContext("2d");

    function drawPoster(img) {
      var grad = c.createLinearGradient(0, 0, 1080, 1920);
      grad.addColorStop(0, th.bg1);
      grad.addColorStop(1, th.bg2);
      c.fillStyle = grad;
      c.fillRect(0, 0, 1080, 1920);

      // Subtle pitch circle lines
      c.strokeStyle = "rgba(255,255,255,0.08)";
      c.lineWidth = 6;
      c.beginPath();
      c.arc(540, 960, 320, 0, Math.PI * 2);
      c.stroke();
      c.strokeRect(48, 48, 984, 1824);

      // Header
      c.textAlign = "center";
      c.fillStyle = th.accent;
      c.font = "800 44px 'Barlow Condensed', Impact, sans-serif";
      c.fillText("⚽  GOAL VERSE MATCHDAY", 540, 145);

      // Result Pill
      var resLabel = m.r === "W" ? "VICTORY" : m.r === "D" ? "DRAW" : "FULL TIME";
      var resCol = m.r === "W" ? "#22C55E" : m.r === "L" ? "#EF4444" : "#94A3B8";
      c.fillStyle = resCol;
      c.fillRect(340, 195, 400, 74);
      c.fillStyle = "#09160E";
      c.font = "800 40px 'Barlow Condensed', sans-serif";
      c.fillText(resLabel, 540, 246);

      // Avatar or Jersey Circle
      if (img) {
        c.save();
        c.beginPath();
        c.arc(540, 455, 130, 0, Math.PI * 2);
        c.closePath();
        c.clip();
        c.drawImage(img, 410, 325, 260, 260);
        c.restore();
        c.strokeStyle = th.border;
        c.lineWidth = 10;
        c.beginPath();
        c.arc(540, 455, 130, 0, Math.PI * 2);
        c.stroke();
      } else {
        c.fillStyle = th.leftBg;
        c.beginPath();
        c.arc(540, 455, 122, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = th.leftInk;
        c.font = "800 118px 'Barlow Condensed', Impact, sans-serif";
        c.fillText(PR.j || P, 540, 495);
      }

      // Player Name & Title
      c.fillStyle = th.ink;
      c.font = "800 92px 'Barlow Condensed', Impact, sans-serif";
      c.fillText((PR.n || "PLAYER").toUpperCase().slice(0, 18), 540, 700);
      c.fillStyle = th.accent;
      c.font = "700 34px 'Barlow', sans-serif";
      c.fillText("👑 " + V3.title.toUpperCase() + "  •  " + POS[m.p || P].n.toUpperCase(), 540, 758);

      // Opponent & Date
      c.fillStyle = th.ink;
      c.globalAlpha = 0.9;
      c.font = "700 54px 'Barlow Condensed', sans-serif";
      c.fillText("VS  " + (m.o || "OPPONENT").toUpperCase().slice(0, 24), 540, 865);
      c.font = "600 30px 'Barlow', sans-serif";
      c.fillText(m.d + "   •   " + m.m + " MINUTES PLAYED", 540, 920);
      c.globalAlpha = 1;

      // Giant Rating Badge
      c.fillStyle = th.leftBg;
      c.fillRect(310, 990, 460, 200);
      c.fillStyle = th.leftInk;
      c.font = "800 120px 'Barlow Condensed', Impact, sans-serif";
      c.fillText("⭐ " + rate(m).toFixed(1), 540, 1110);
      c.font = "700 28px 'Barlow', sans-serif";
      c.fillText("MATCH RATING", 540, 1160);

      // Position Stats Boxes
      var posFields = POS[m.p || P].f;
      var boxW = Math.floor(880 / posFields.length);
      posFields.forEach(function (f, idx) {
        var bx = 100 + idx * boxW;
        c.fillStyle = "rgba(0,0,0,0.28)";
        c.fillRect(bx + 10, 1260, boxW - 20, 210);
        c.fillStyle = th.accent;
        c.font = "800 96px 'Barlow Condensed', sans-serif";
        c.fillText(String(+m[f[0]] || 0), bx + boxW / 2, 1372);
        c.fillStyle = th.ink;
        c.font = "700 26px 'Barlow', sans-serif";
        c.fillText(f[1].toUpperCase().slice(0, 13), bx + boxW / 2, 1430);
      });

      // Match Note
      if (m.nt) {
        c.fillStyle = th.ink;
        c.globalAlpha = 0.92;
        c.font = "italic 600 36px 'Barlow', sans-serif";
        c.fillText("“" + m.nt.slice(0, 46) + "”", 540, 1580);
        c.globalAlpha = 1;
      }

      // Footer
      c.fillStyle = th.accent;
      c.font = "700 30px 'Barlow', sans-serif";
      c.fillText("TRACKED ON GOAL VERSE  •  " + totalXP() + " CAREER XP", 540, 1805);

      try {
        var a = document.createElement("a");
        a.download = "goal-verse-matchday-" + (m.d || "poster") + ".png";
        a.href = canvas.toDataURL("image/png");
        a.click();
        showToast("9:16 Matchday Poster PNG download ho gaya!");
      } catch (e) {
        showToast("Poster download fail hua.");
      }
    }

    if (V3.photo) {
      var img = new Image();
      img.onload = function () { drawPoster(img); };
      img.onerror = function () { drawPoster(null); };
      img.src = V3.photo;
    } else {
      drawPoster(null);
    }
  }

  function makeMyCode() {
    var payload = {
      n: (PR.n || "Player").slice(0, 24),
      p: P,
      m: M.length,
      r: Math.round(avgR(M) * 10) / 10,
      xp: totalXP()
    };
    try { return "GV1-" + btoa(unescape(encodeURIComponent(JSON.stringify(payload)))); }
    catch (e) { return ""; }
  }

  function parseFriendCode(raw) {
    var s = String(raw || "").trim();
    if (s.indexOf("GV1-") !== 0) return null;
    try {
      var obj = JSON.parse(decodeURIComponent(escape(atob(s.slice(4)))));
      if (!obj || typeof obj.n !== "string") return null;
      return {
        id: "fr_" + Date.now() + "_" + Math.floor(Math.random() * 999),
        n: obj.n.slice(0, 24),
        p: POS[obj.p] ? obj.p : "FWD",
        m: Math.max(0, parseInt(obj.m, 10) || 0),
        r: Math.max(0, Math.min(10, parseFloat(obj.r) || 0)),
        xp: Math.max(0, parseInt(obj.xp, 10) || 0),
        bot: false
      };
    } catch (e) { return null; }
  }

  function drawLb() {
    $("roomPill").textContent = ROOM ? "Room: " + ROOM : "No room";
    $("myXpHint").textContent = "Tera XP: " + totalXP() + " · Avg ⭐" + (M.length ? avgR(M).toFixed(1) : "0.0");

    if (!ROOM) {
      $("lb").innerHTML = '<div class="empty">Room code daal ke join kar, ya Global room / New code pe click kar.</div>';
      return;
    }

    var me = {
      id: "ME",
      n: PR.n || "You (Set Name)",
      p: P,
      m: M.length,
      r: Math.round(avgR(M) * 10) / 10,
      xp: totalXP(),
      isMe: true
    };

    var list = [me];
    if (ROOM === "GLOBAL") list = list.concat(GLOBAL_BOTS);
    list = list.concat(FRIENDS[ROOM] || []);
    list.sort(function (a, b) { return (+b.xp || 0) - (+a.xp || 0); });

    var html = '<div class="rt">Room ' + esc(ROOM) + " · " + list.length + " players</div>";
    html += list.map(function (d, i) {
      var medal = i < 3 ? ["🥇", "🥈", "🥉"][i] : String(i + 1);
      var rmBtn = (!d.isMe && !d.bot)
        ? '<button type="button" class="del" data-rmfr="' + esc(d.id) + '" aria-label="Remove friend">×</button>'
        : "<span></span>";
      return '<div class="lrow' + (d.isMe ? " me" : "") + '">' +
        "<b>" + medal + "</b>" +
        "<span>" + esc(d.n) + (d.isMe ? " (You)" : "") + "<small>" + esc(d.p) + " · " + esc(d.m) + " matches</small></span>" +
        "<span>⭐" + esc(d.r) + "</span>" +
        "<b>" + esc(d.xp) + " XP</b>" +
        rmBtn + "</div>";
    }).join("");

    $("lb").innerHTML = html;
  }

  function render() {
    var L = mine();
    var n = L.length;
    var w = 0;
    L.forEach(function (m) { if (m.r === "W") w++; });
    var win = n ? Math.round((w / n) * 100) + "%" : "0%";
    var cs = L.filter(function (m) { return (+m.ga || 0) === 0; }).length;
    function avg(k) { return n ? (sumK(L, k) / n).toFixed(2) : "0.00"; }

    var B = {
      FWD: [[["Goals", sumK(L, "g")], ["Assists", sumK(L, "a")], ["Matches", n]], [["Goals / match", avg("g")], ["Shots on target", sumK(L, "sot")], ["Win rate", win]]],
      MID: [[["Goals", sumK(L, "g")], ["Assists", sumK(L, "a")], ["Matches", n]], [["Goals / match", avg("g")], ["Key passes", sumK(L, "kp")], ["Win rate", win]]],
      DEF: [[["Tackles", sumK(L, "t")], ["Interceptions", sumK(L, "i")], ["Matches", n]], [["Clearances", sumK(L, "c")], ["Goals", sumK(L, "g")], ["Win rate", win]]],
      GK: [[["Saves", sumK(L, "s")], ["Clean sheets", cs], ["Matches", n]], [["Goals conceded", sumK(L, "ga")], ["Saves / match", avg("s")], ["Win rate", win]]]
    }[P];

    $("board").innerHTML = cells(B[0]);
    if ($("heroOvr")) $("heroOvr").textContent = n ? String(Math.round(avgR(L) * 10)) : "--";
    if ($("heroWin")) $("heroWin").textContent = win;
    if ($("heroPos")) $("heroPos").textContent = P;
    $("mini").innerHTML = cells(B[1]);

    var sk = streaks();
    var bd = badges(sk);
    var unlocked = bd.filter(function (b) { return b[2]; }).length;
    $("strk").innerHTML =
      '<div><b class="strk-val">' + '<svg class=\'g-ico ico-coral\' viewBox=\'0 0 24 24\' aria-hidden=\'true\'><path d=\'M12.6 3.2c.6 3.1-2.2 4.9-2.2 7.6 0 1.3.9 2.2 2 2.2 1.5 0 2.3-1.4 2.1-3.1 2.5 1.5 4.1 4.1 4.1 6.7a6.6 6.6 0 0 1-13.2 0c0-4.2 3.1-7.4 7.2-13.4z\' fill=\'currentColor\' fill-opacity=\'0.18\'/></svg>' + sk.w + '</b><span>Week streak (best ' + sk.bw + ')</span></div>' +
      '<div><b class="strk-val">' + '<svg class=\'g-ico ico-rose\' viewBox=\'0 0 24 24\' aria-hidden=\'true\'><path d=\'M7.5 4.5h9v5.2a4.5 4.5 0 0 1-9 0V4.5z\' fill=\'currentColor\' fill-opacity=\'0.18\'/><path d=\'M7.5 6.5H4.8a2.5 2.5 0 0 0 2.7 4.4M16.5 6.5h2.7a2.5 2.5 0 0 1-2.7 4.4M12 14.2v4.3M8.8 18.5h6.4\'/></svg>' + sk.ws + '</b><span>Win streak (best ' + sk.bws + ')</span></div>';

    renderXpBar();
    renderRadar(L);
    renderTargets(L);
    renderChart(L);
    renderH2H(L);
    renderQuests();
    renderRecovery();
    renderDrills();
    syncAuroraGateways(L);
    triggerKpiPop();

    // Filtered match log
    var rows = L.slice().sort(function (x, y) { return y.d < x.d ? -1 : y.d > x.d ? 1 : y.id - x.id; });
    if (logFilter !== "ALL") rows = rows.filter(function (m) { return m.r === logFilter; });
    if (logQuery) {
      var q = logQuery.toLowerCase();
      rows = rows.filter(function (m) {
        return (m.o || "").toLowerCase().indexOf(q) !== -1 || (m.nt || "").toLowerCase().indexOf(q) !== -1;
      });
    }
    $("logCount").textContent = rows.length + " / " + n + " matches";
    $("list").innerHTML = rows.length ? rows.map(function (m) {
      var t = POS[P].f.map(function (f) { return (+m[f[0]] || 0) + f[2]; }).join(" ");
      return '<div class="row">' +
        '<div class="res ' + m.r + '">' + m.r + "</div>" +
        '<div class="row-main"><div class="row-title">' + esc(m.o) + "</div>" +
        "<small>" + esc(m.d) + " · " + m.m + " min · ⭐" + rate(m) + (m.en ? " · ⚡" + m.en + "/5" : "") + "</small>" +
        (m.nt ? '<div class="row-note">“' + esc(m.nt) + "”</div>" : "") +
        "</div>" +
        '<div class="ga">' + t + "</div>" +
        '<div class="row-btns">' +
        '<button type="button" class="poster-btn" data-poster="' + m.id + '" aria-label="Download 9:16 poster" title="9:16 Matchday Poster">🖼️</button>' +
        '<button type="button" class="edit-btn" data-edit="' + m.id + '" aria-label="Edit match" title="Edit">✏️</button>' +
        '<button type="button" class="del" data-id="' + m.id + '" aria-label="Delete match" title="Delete">×</button>' +
        "</div></div>";
    }).join("") : '<div class="empty">' + (n ? "Is filter me koi match nahi mila." : POS[P].n + " ka abhi koi match nahi. Stats tab me pehla match add kar.") + "</div>";

    $("badgeCount").textContent = unlocked + " / " + bd.length;
    $("bdg").innerHTML = bd.map(function (b) {
      return '<div class="b' + (b[2] ? "" : " off") + '"><i>' + b[0] + "</i><span>" + b[1] + "</span></div>";
    }).join("");

    renderTitles(sk);
    $("tbl").innerHTML = tbl();
    idCard(bd);
    drawLb();
  }

  /* ---- OFFLINE SMART AI COACH (NOW RECOVERY & TRAINING AWARE!) ---- */
  function offlineCoachReply(q) {
    var low = q.toLowerCase();
    var L = mine();
    var n = L.length;
    var name = PR.n || "Champ";
    var posName = POS[P].n;
    var sk = streaks();
    var rd = getReadiness();

    if (low.indexOf("recover") !== -1 || low.indexOf("rest") !== -1 || low.indexOf("fit") !== -1 || low.indexOf("sore") !== -1 || low.indexOf("tired") !== -1) {
      if (rd.score === null) {
        return name + ", abhi koi Recovery check-in logged nahi hai! Train tab me jaakar aaj ka Energy (1-5), Sleep hours aur Soreness log kar, phir main exact recovery advice dunga.";
      }
      var latest = V3.recovery[0];
      return name + ", tera latest Readiness Score " + rd.score + "% hai (Energy " + latest.energy + "/5, Sleep " + latest.sleep + "h, Status: " + latest.sore + ").\n\n" +
        (rd.score < 55 ? "Advice: Aaj REST DAY le! 15 min light stretching, zyada paani aur 8+ ghante neend le—overtraining se injury risk badhta hai." :
         rd.score < 78 ? "Advice: Aaj medium-light technical session kar (juggling, wall passing, ball control). Heavy sprints skip kar." :
         "Advice: Body full charged hai! Aaj high-intensity " + posName + " drills ya full match khel sakta hai.");
    }

    if (low.indexOf("plan") !== -1 || low.indexOf("train") !== -1 || low.indexOf("hafte") !== -1 || low.indexOf("week") !== -1) {
      var plans = {
        FWD: "Mon: 30m finishing (1v1 & weak foot)\nTue: Sprint intervals (10×30m) + cones\nWed: Rest / mobility\nThu: First-touch + quick shot under pressure\nFri: Small-sided game (off-the-ball runs)\nSat: Match day\nSun: Recovery walk + review",
        MID: "Mon: Wall passing (200 crisp touches)\nTue: Box-to-box stamina (4×4 min)\nWed: Scanning & half-turn drills\nThu: Through-balls & long passes\nFri: 5v5 possession game\nSat: Match day\nSun: Mobility & cooldown",
        DEF: "Mon: Jockeying & 1v1 shadow defending\nTue: Explosive acceleration + backpedal\nWed: Aerial heading & clearance timing\nThu: Passing out from the back\nFri: Positioning in scrimmage\nSat: Match day\nSun: Core + hip mobility",
        GK: "Mon: Footwork ladder + set-position catches\nTue: Low diving & collapse saves\nWed: Distribution (goal kicks & throws)\nThu: High claims & 1v1 smothering\nFri: Reaction ball shot stopping\nSat: Match day\nSun: Shoulder & leg recovery"
      };
      var recNote = (rd.score !== null && rd.score < 60) ? "\n\n⚠️ Note: Tera readiness score abhi low (" + rd.score + "%) hai, to aaj rest se start kar!" : "";
      return name + ", tera 7-Day " + posName + " Training Plan:\n" + plans[P] + recNote;
    }

    if (!n) {
      return name + ", abhi " + posName + " me koi match logged nahi hai! Pehle kam se kam 2-3 matches add kar (ya ⚙️ → Load Sample Matches try kar), phir main tere exact stats ka analysis dunga.";
    }

    var ar = avgR(L);
    var wins = L.filter(function (m) { return m.r === "W"; }).length;
    var wr = Math.round((wins / n) * 100);
    var recent = L.slice().sort(function (x, y) { return y.d < x.d ? -1 : y.d > x.d ? 1 : y.id - x.id; }).slice(0, 3);
    var recAvg = avgR(recent);

    if (low.indexOf("rating") !== -1 || low.indexOf("ovr") !== -1 || low.indexOf("boost") !== -1) {
      var formulaHint = {
        FWD: "Goals (+1.5), Assists (+0.8), Shots on target (+0.2) aur Win (+0.5).",
        MID: "Goals (+1.0), Assists (+1.0), Key passes (+0.3) aur Win (+0.5).",
        DEF: "Tackles (+0.3), Interceptions (+0.3), Clearances (+0.15), Goals (+1.0) aur Win (+0.5).",
        GK: "Saves (+0.3), Clean Sheet (+1.5 bonus!) aur Win (+0.5). Goals conceded (-0.7) kam rakh."
      }[P];
      return name + ", tera current " + posName + " avg rating ⭐" + ar.toFixed(1) + " (OVR " + Math.round(ar * 10) + ") hai.\n\nRating tez badhane ka formula:\n" + formulaHint + "\nAgle 3 matches me 7.5+ target kar!";
    }

    if (low.indexOf("next") !== -1 || low.indexOf("agle") !== -1 || low.indexOf("improve") !== -1 || low.indexOf("tip") !== -1) {
      var tip = "";
      if (P === "FWD") {
        var gpm = sumK(L, "g") / n;
        tip = gpm < 0.7 ? "Box ke andar zyada runs bana aur shots on target badha (abhi " + gpm.toFixed(2) + " G/match hai)." : "Finishing solid hai (" + gpm.toFixed(2) + " G/match)! Ab assists aur pressing pe focus kar.";
      } else if (P === "MID") {
        var kpm = sumK(L, "kp") / n;
        tip = kpm < 2 ? "Ball receive karne se pehle scan kar aur forward key passes badha (abhi " + kpm.toFixed(1) + "/match)." : "Playmaking zabardast hai! Transition me defensive cover bhi add kar.";
      } else if (P === "DEF") {
        var tpm = sumK(L, "t") / n;
        tip = tpm < 2.5 ? "1v1 me jaldi dive mat kar, attacker ko side-line pe push kar (abhi " + tpm.toFixed(1) + " tackles/match)." : "Solid defending! Ab clean build-up passes aur set-piece goals target kar.";
      } else {
        var gcm = sumK(L, "ga") / n;
        tip = gcm > 1.2 ? "Near-post angles tighten kar aur defenders se loud communicate kar (abhi " + gcm.toFixed(1) + " GC/match)." : "Keeper form top class hai! Clean sheet streak build kar.";
      }
      return "Agle match ke liye 3 focused tips (" + posName + "):\n1. " + tip + "\n2. Recent 3-match form: ⭐" + recAvg.toFixed(1) + " — first 15 mins me simple touches se rhythm bana.\n3. Win streak abhi " + sk.ws + " hai; training log me " + V3.drills.length + " sessions complete hain!";
    }

    var f = POS[P].f;
    var statLine = f.map(function (q) { return q[1] + ": " + sumK(L, q[0]); }).join(" | ");
    var strength = ar >= 7.5 ? "Consistency aur match impact kaafi strong hai (Avg ⭐" + ar.toFixed(1) + ")." : (wr >= 55 ? "Winning mentality acchi hai (" + wr + "% win rate)." : "Match experience build ho raha hai (" + n + " matches logged).");
    var weakness = recAvg < ar ? "Recent form thoda dip hua hai (last 3 avg ⭐" + recAvg.toFixed(1) + " vs overall ⭐" + ar.toFixed(1) + ")." : (wr < 50 ? "Win rate (" + wr + "%) improve karne ke liye crucial moments me clinical banna hoga." : "Ab 9.0+ standout performances aur weekly quests complete karke XP badha!");

    return name + " (" + posName + ") Performance Report:\n• Matches: " + n + " | Win Rate: " + wr + "% | Avg: ⭐" + ar.toFixed(1) + "\n• Totals: " + statLine + (rd.score !== null ? "\n• Readiness: " + rd.score + "%" : "") + "\n\n✅ Strength: " + strength + "\n🎯 Focus Area: " + weakness;
  }

  function updateCoachModeUI() {
    if ($("coachModePill")) $("coachModePill").textContent = "Offline Smart Coach";
  }

  function drawChat() {
    var el = $("chat");
    el.textContent = "";
    if (!CH.length) {
      el.innerHTML = '<div class="empty">Upar koi chip dabao ya apna sawal likho — Coach turant jawab dega.</div>';
      return;
    }
    CH.forEach(function (m) {
      var d = document.createElement("div");
      d.className = "msg " + (m.role === "user" ? "u" : "a");
      d.textContent = m.content;
      el.appendChild(d);
    });
    el.scrollTop = el.scrollHeight;
  }

  function buildPromptContext() {
    var L = mine();
    var sk = streaks();
    var f = POS[P].f;
    var rd = getReadiness();
    var last = L.slice().sort(function (x, y) { return y.d < x.d ? -1 : y.d > x.d ? 1 : y.id - x.id; }).slice(0, 6).map(function (m) {
      return m.d + " vs " + m.o + " (" + m.r + ", rating " + rate(m) + ")";
    }).join("; ");
    return "You are GOAL VERSE AI Coach. Reply in short, energetic Hinglish (under 110 words). Real stats: Player=" + (PR.n || "Player") + ", Position=" + POS[P].n + ", Matches=" + L.length + ", AvgRating=" + avgR(L).toFixed(1) + ", Totals=(" + f.map(function (q) { return q[1] + ":" + sumK(L, q[0]); }).join(", ") + "), WeekStreak=" + sk.w + ", WinStreak=" + sk.ws + ", Drills=" + V3.drills.length + ", Readiness=" + (rd.score !== null ? rd.score + "%" : "unlogged") + ", Recent=[" + (last || "none") + "].";
  }

  async function askCoach(q) {
    q = (q || "").trim();
    if (!q || busy) return;
    $("cerr").textContent = "";
    busy = true;
    $("cs").disabled = true;

    CH.push({ role: "user", content: q });
    CH.push({ role: "assistant", content: "Thinking..." });
    drawChat();

    if (API_KEY) {
      try {
        var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" + encodeURIComponent(API_KEY);
        var resp = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: buildPromptContext() + "\n\nPlayer question: " + q }] }] })
        });
        if (!resp.ok) throw new Error("API error " + resp.status);
        var data = await resp.json();
        var txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
        CH[CH.length - 1].content = txt ? txt.trim() : offlineCoachReply(q);
      } catch (err) {
        CH[CH.length - 1].content = offlineCoachReply(q);
        $("cerr").textContent = "Live API connect nahi hua, Offline Smart Coach ne jawab diya.";
      }
    } else {
      await new Promise(function (res) { setTimeout(res, 240); });
      CH[CH.length - 1].content = offlineCoachReply(q);
    }

    busy = false;
    $("cs").disabled = false;
    drawChat();
  }

  function switchView(name) {
    document.querySelectorAll(".view").forEach(function (v) {
      v.classList.toggle("active", v.dataset.view === name);
    });
    document.querySelectorAll("#bottomNav button, #fabLogBtn").forEach(function (b) {
      if (b.dataset.nav === name) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast("Stat code copy ho gaya! Dosto ko bhej de.");
      }).catch(function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); showToast("Stat code copy ho gaya!"); }
    catch (e) { showToast("Copy fail hua."); }
    document.body.removeChild(ta);
  }

  /* ---- EVENT LISTENERS ---- */
  $("bottomNav").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (b && b.dataset.nav) switchView(b.dataset.nav);
  });

  if ($("themeLightBtn")) $("themeLightBtn").addEventListener("click", function () {
    THEME = "light";
    try { localStorage.setItem(TK, THEME); } catch (e) {}
    applyTheme();
    showToast("Light Aurora theme active");
  });
  if ($("themeDarkBtn")) $("themeDarkBtn").addEventListener("click", function () {
    THEME = "dark";
    try { localStorage.setItem(TK, THEME); } catch (e) {}
    applyTheme();
    showToast("Dark Aurora theme active");
  });

  $("pos").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    P = b.dataset.p;
    selectedOpp = "";
    saveState();
    buildPos();
  syncSettingsUI();
  /* ---- INSTAGRAM-STYLE SPLASH DISMISS ---- */
  (function initSplash() {
    var sp = $("gvSplash");
    if (!sp) return;
    setTimeout(function () {
      sp.classList.add("hide");
      setTimeout(function () { sp.style.display = "none"; }, 430);
    }, 1550);
  })();

    buildForm();
    renderProf();
    render();
  });

  /* Monthly targets edit */
  $("editTargetsBtn").addEventListener("click", function () {
    $("tgMatches").value = V3.targets.matches;
    $("tgMain").value = V3.targets.main;
    $("tgRating").value = V3.targets.rating;
    $("targetsForm").classList.toggle("hidden");
  });

  $("cancelTargetsBtn").addEventListener("click", function () {
    $("targetsForm").classList.add("hidden");
  });

  $("targetsForm").addEventListener("submit", function (e) {
    e.preventDefault();
    V3.targets = {
      matches: Math.max(1, parseInt($("tgMatches").value, 10) || 6),
      main: Math.max(1, parseInt($("tgMain").value, 10) || 5),
      rating: Math.max(5, Math.min(10, parseFloat($("tgRating").value) || 7.5))
    };
    saveState();
    $("targetsForm").classList.add("hidden");
    renderTargets(mine());
    showToast("Monthly targets update ho gaye!");
  });

  /* Add / Edit Match */
  $("f").addEventListener("submit", function (e) {
    e.preventDefault();
    var editId = $("editId").value ? Number($("editId").value) : null;
    var m = {
      id: editId || Date.now(),
      p: P,
      o: $("opp").value.trim(),
      d: $("date").value || todayStr(),
      r: $("res").value,
      m: +$("min").value || 90,
      en: +$("energy").value || 4,
      nt: $("note").value.trim()
    };
    POS[P].f.forEach(function (f) { m[f[0]] = +$("f_" + f[0]).value || 0; });

    if (editId) {
      M = M.map(function (item) { return item.id === editId ? m : item; });
      showToast("Match update ho gaya!");
    } else {
      M.push(m);
      showToast("Match added! ⭐" + rate(m));
    }
    saveState();
    buildForm();
    renderProf();
    render();
  });

  $("cancelEditBtn").addEventListener("click", function () { buildForm(); });

  /* Profile */
  $("prof").addEventListener("click", function (e) {
    var id = e.target.id;
    if (id === "pe") {
      editingProf = true;
      renderProf();
      var x = $("pn");
      if (x) x.focus();
    } else if (id === "pc") {
      editingProf = false;
      renderProf();
    } else if (id === "ps") {
      var j = $("pj").value.trim();
      PR = {
        n: $("pn").value.trim(),
        i: $("pi").value.trim(),
        j: j === "" ? "" : String(Math.max(0, Math.min(99, parseInt(j, 10) || 0)))
      };
      saveState();
      editingProf = false;
      renderProf();
      render();
      showToast("Profile save ho gaya!");
    }
  });

  /* H2H chip click */
  $("h2hChips").addEventListener("click", function (e) {
    var b = e.target.closest("[data-opp]");
    if (!b) return;
    selectedOpp = b.dataset.opp;
    renderH2H(mine());
  });

  /* Match log actions (Poster, Edit, Delete) */
  $("list").addEventListener("click", function (e) {
    var posterBtn = e.target.closest(".poster-btn");
    if (posterBtn) {
      var pid = +posterBtn.dataset.poster;
      var pm = M.find(function (m) { return m.id === pid; });
      if (pm) downloadMatchPoster(pm);
      return;
    }
    var delBtn = e.target.closest(".del");
    if (delBtn) {
      var id = +delBtn.dataset.id;
      M = M.filter(function (m) { return m.id !== id; });
      saveState();
      renderProf();
      render();
      showToast("Match delete ho gaya.");
      return;
    }
    var editBtn = e.target.closest(".edit-btn");
    if (editBtn) {
      var eid = +editBtn.dataset.edit;
      var target = M.find(function (m) { return m.id === eid; });
      if (target) {
        buildForm(target);
        switchView("stats");
        $("opp").focus();
      }
    }
  });

  $("logFilters").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || !b.dataset.f) return;
    logFilter = b.dataset.f;
    $("logFilters").querySelectorAll("button").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.f === logFilter));
    });
    render();
  });

  $("logSearch").addEventListener("input", function (e) {
    logQuery = e.target.value.trim();
    render();
  });

  $("tm").addEventListener("click", function () {
    per = "m";
    $("tm").setAttribute("aria-pressed", "true");
    $("ty").setAttribute("aria-pressed", "false");
    $("tbl").innerHTML = tbl();
  });

  $("ty").addEventListener("click", function () {
    per = "y";
    $("tm").setAttribute("aria-pressed", "false");
    $("ty").setAttribute("aria-pressed", "true");
    $("tbl").innerHTML = tbl();
  });

  /* Quests Claim */
  $("questsList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-claim]");
    if (!b) return;
    var qid = b.dataset.claim;
    var xp = +b.dataset.xp || 50;
    if (V3.claimedQuests[qid]) return;
    V3.claimedQuests[qid] = xp;
    V3.questXp = (+V3.questXp || 0) + xp;
    saveState();
    renderProf();
    render();
    showToast("Quest complete! +" + xp + " XP mila!");
  });

  /* Recovery Form & Delete */
  $("recForm").addEventListener("submit", function (e) {
    e.preventDefault();
    V3.recovery.unshift({
      id: Date.now(),
      d: todayStr(),
      energy: +$("recEnergy").value || 4,
      sleep: +$("recSleep").value || 7.5,
      sore: $("recSore").value,
      note: $("recNote").value.trim()
    });
    if (V3.recovery.length > 40) V3.recovery = V3.recovery.slice(0, 40);
    $("recNote").value = "";
    saveState();
    renderRecovery();
    showToast("Recovery check-in save ho gaya!");
  });

  $("recList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rmrec]");
    if (!b) return;
    var rid = +b.dataset.rmrec;
    V3.recovery = V3.recovery.filter(function (r) { return r.id !== rid; });
    saveState();
    renderRecovery();
  });

  /* Drill Form & Delete */
  $("drillForm").addEventListener("submit", function (e) {
    e.preventDefault();
    V3.drills.unshift({
      id: Date.now(),
      d: todayStr(),
      type: $("drType").value,
      min: +$("drMin").value || 30,
      jug: +$("drJug").value || 0,
      spr: +$("drSpr").value || 0,
      note: $("drNote").value.trim()
    });
    $("drJug").value = "0";
    $("drSpr").value = "";
    $("drNote").value = "";
    saveState();
    renderProf();
    render();
    showToast("Training session saved! +15 XP");
  });

  $("drillList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rmdr]");
    if (!b) return;
    var did = +b.dataset.rmdr;
    V3.drills = V3.drills.filter(function (d) { return d.id !== did; });
    saveState();
    renderProf();
    render();
    showToast("Drill delete ho gaya.");
  });

  /* Player Photo Upload (compressed to 240x240 JPEG for localStorage safety) */
  $("photoInput").addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas");
        c.width = 240;
        c.height = 240;
        var ctx = c.getContext("2d");
        var sz = Math.min(img.width, img.height);
        var sx = (img.width - sz) / 2;
        var sy = (img.height - sz) / 2;
        ctx.drawImage(img, sx, sy, sz, sz, 0, 0, 240, 240);
        V3.photo = c.toDataURL("image/jpeg", 0.82);
        saveState();
        renderProf();
        render();
        showToast("Player photo ID Card par lag gaya!");
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  });

  $("removePhotoBtn").addEventListener("click", function () {
    V3.photo = "";
    saveState();
    renderProf();
    render();
    showToast("Photo hata diya.");
  });

  /* Card Theme Picker */
  $("cardThemePicker").addEventListener("click", function (e) {
    var b = e.target.closest("[data-cth]");
    if (!b) return;
    var k = b.dataset.cth;
    var th = CARD_THEMES[k];
    var L = mine();
    var ovrNum = L.length ? Math.round(avgR(L) * 10) : 0;
    if (!th.unlock(ovrNum, M.length)) {
      showToast("Locked! Unlock condition: " + th.hint);
      return;
    }
    V3.cardTheme = k;
    saveState();
    render();
    showToast(th.name + " card theme active!");
  });

  /* Titles Picker */
  $("titlesList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-title]");
    if (!b) return;
    if (b.dataset.ok !== "1") {
      showToast("Locked! Requirement: " + b.dataset.req);
      return;
    }
    V3.title = b.dataset.title;
    saveState();
    renderProf();
    render();
    showToast("Title equipped: " + V3.title);
  });

  $("dlCardBtn").addEventListener("click", downloadIdCardPng);

  /* Coach events */
  $("cs").addEventListener("click", function () {
    var v = $("cq").value;
    $("cq").value = "";
    askCoach(v);
  });

  $("cq").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); $("cs").click(); }
  });

  $("cchips").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (b && b.dataset.q) askCoach(b.dataset.q);
  });

  $("cclr").addEventListener("click", function () {
    if (busy) return;
    CH = [];
    $("cerr").textContent = "";
    drawChat();
  });

  /* Room events */
  function setRoom(c, isNew) {
    c = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
    if (!c) { showToast("Sirf letters aur numbers daal (max 12)."); return; }
    ROOM = c;
    $("rc").value = c;
    saveState();
    drawLb();
    showToast(isNew ? "Naya room ban gaya: " + c : "Joined room " + c);
  }

  $("rj").addEventListener("click", function () { setRoom($("rc").value, false); });
  $("rn2").addEventListener("click", function () {
    var ch = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", c = "";
    for (var i = 0; i < 6; i++) c += ch[Math.floor(Math.random() * ch.length)];
    setRoom(c, true);
  });
  $("rg").addEventListener("click", function () { setRoom("GLOBAL", false); });
  $("rl").addEventListener("click", function () {
    ROOM = "";
    $("rc").value = "";
    saveState();
    drawLb();
    showToast("Room leave kar diya.");
  });

  $("copyCodeBtn").addEventListener("click", function () {
    var code = makeMyCode();
    if (code) copyText(code);
  });

  $("addFriendBtn").addEventListener("click", function () {
    if (!ROOM) { showToast("Pehle koi room join kar."); return; }
    var parsed = parseFriendCode($("friendCodeInput").value);
    if (!parsed) { showToast("Invalid code! GV1-... code paste kar."); return; }
    FRIENDS[ROOM] = FRIENDS[ROOM] || [];
    FRIENDS[ROOM].push(parsed);
    $("friendCodeInput").value = "";
    saveState();
    drawLb();
    showToast(parsed.n + " room me add ho gaya!");
  });

  $("lb").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rmfr]");
    if (!b || !ROOM) return;
    var fid = b.dataset.rmfr;
    FRIENDS[ROOM] = (FRIENDS[ROOM] || []).filter(function (f) { return f.id !== fid; });
    saveState();
    drawLb();
    showToast("Player remove ho gaya.");
  });

  /* Settings & Backup Modal */
  function showResetBtn() {
    $("reset").innerHTML = '<button type="button" id="rs">Reset all stats</button>';
  }

  

  $("exportJsonBtn").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify({ matches: M, pos: P, profile: PR, room: ROOM, friends: FRIENDS, v3: V3 }, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "goal-verse-v3-backup-" + todayStr() + ".json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast("Backup JSON download ho gaya!");
  });

  $("importJsonInput").addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result || "{}"));
        if (Array.isArray(data.matches)) M = data.matches;
        if (data.pos && POS[data.pos]) P = data.pos;
        if (data.profile) PR = data.profile;
        if (typeof data.room === "string") ROOM = data.room;
        if (data.friends) FRIENDS = data.friends;
        if (data.v3 && typeof data.v3 === "object") V3 = Object.assign(V3, data.v3);
        saveState();
        buildPos();
        buildForm();
        renderProf();
        render();
        
        showToast("Backup restore ho gaya!");
      } catch (err) {
        showToast("Invalid JSON backup file.");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  $("loadDemoBtn").addEventListener("click", function () {
    var now = Date.now();
    var d = function (ago) { return new Date(now - ago * 864e5).toISOString().slice(0, 10); };
    var samples = [
      { id: now + 1, p: P, o: "City United", d: d(14), r: "W", m: 90, en: 4, g: 2, a: 1, sot: 4, kp: 3, t: 4, i: 3, c: 5, s: 5, ga: 0, nt: "Top corner finish" },
      { id: now + 2, p: P, o: "Royal FC", d: d(10), r: "D", m: 85, en: 3, g: 1, a: 0, sot: 2, kp: 2, t: 3, i: 2, c: 4, s: 4, ga: 1, nt: "Tough away match" },
      { id: now + 3, p: P, o: "City United", d: d(6), r: "W", m: 90, en: 5, g: 3, a: 0, sot: 5, kp: 4, t: 5, i: 4, c: 6, s: 6, ga: 0, nt: "Hat-trick game!" },
      { id: now + 4, p: P, o: "Strikers SC", d: d(3), r: "L", m: 78, en: 2, g: 0, a: 1, sot: 2, kp: 3, t: 2, i: 2, c: 3, s: 3, ga: 2, nt: "Late comeback miss" },
      { id: now + 5, p: P, o: "Sunday Titans", d: d(1), r: "W", m: 90, en: 5, g: 1, a: 2, sot: 3, kp: 5, t: 4, i: 3, c: 5, s: 5, ga: 0, nt: "Man of the match" }
    ];
    M = M.concat(samples);
    V3.drills.unshift(
      { id: now + 11, d: d(2), type: "Juggling", min: 25, jug: 64, spr: 4.38, note: "New juggling PB!" },
      { id: now + 12, d: d(0), type: "Finishing", min: 40, jug: 45, spr: 0, note: "Weak foot curlers" }
    );
    V3.recovery.unshift({ id: now + 21, d: d(0), energy: 4, sleep: 8, sore: "Fresh", note: "Ready for Sunday match" });
    saveState();
    renderProf();
    render();
    
    showToast("Sample matches, drills & recovery add ho gaye!");
  });

  $("reset").addEventListener("click", function (e) {
    var id = e.target.id;
    if (id === "rs") {
      $("reset").innerHTML = '<p>Saare matches, drills aur recovery delete ho jayenge. Pakka?</p><button type="button" class="yes" id="ry">Yes, reset</button><button type="button" class="no" id="rn">Cancel</button>';
    } else if (id === "rn") {
      showResetBtn();
    } else if (id === "ry") {
      M = [];
      V3.drills = [];
      V3.recovery = [];
      V3.claimedQuests = {};
      V3.questXp = 0;
      saveState();
      buildForm();
      renderProf();
      render();
      showResetBtn();
      
      showToast("Saare stats reset ho gaye.");
    }
  });


  /* ---- SETTINGS TAB SYNC & HANDLERS ---- */
  function syncSettingsUI() {
    if ($("setProfName")) $("setProfName").value = PR.n || "";
    if ($("setProfJersey")) $("setProfJersey").value = PR.j || "";
    if ($("setProfIdol")) $("setProfIdol").value = PR.i || "";
    if ($("setProfPos")) $("setProfPos").value = P || "FWD";
    if ($("setProfFoot")) $("setProfFoot").value = V3.foot || "Right";
    if ($("setProfClub")) $("setProfClub").value = V3.club || "";
    var L = mine();
    var ovrTxt = L.length ? String(Math.round(avgR(L) * 10)) : "--";
    if ($("setOvrPill")) $("setOvrPill").textContent = "OVR " + ovrTxt + " · " + P;
    if ($("setStorageInfo")) {
      $("setStorageInfo").textContent = M.length + " matches · " + (V3.drills ? V3.drills.length : 0) + " drills";
    }
    var animOff = V3.reducedMotion === true;
    document.body.classList.toggle("reduced-motion", animOff);
    if ($("animToggleBtn")) {
      $("animToggleBtn").classList.toggle("on", !animOff);
      $("animToggleBtn").textContent = animOff ? "OFF" : "ON";
      $("animToggleBtn").setAttribute("aria-pressed", String(!animOff));
    }
    var confOff = V3.confettiOff === true;
    if ($("confettiToggleBtn")) {
      $("confettiToggleBtn").classList.toggle("on", !confOff);
      $("confettiToggleBtn").textContent = confOff ? "OFF" : "ON";
      $("confettiToggleBtn").setAttribute("aria-pressed", String(!confOff));
    }
  }

  if ($("setProfSaveBtn")) $("setProfSaveBtn").addEventListener("click", function () {
    PR.n = ($("setProfName").value || "").trim().slice(0, 30);
    PR.j = ($("setProfJersey").value || "").trim().slice(0, 2);
    PR.i = ($("setProfIdol").value || "").trim().slice(0, 30);
    var newPos = $("setProfPos").value;
    if (POS[newPos]) P = newPos;
    V3.foot = $("setProfFoot").value || "Right";
    V3.club = ($("setProfClub").value || "").trim().slice(0, 36);
    saveState();
    buildPos();
    buildForm();
    renderProf();
    render();
    syncSettingsUI();
    showToast("Player profile save ho gaya!");
  });

  if ($("setPhotoInput")) $("setPhotoInput").addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      V3.photo = String(reader.result || "");
      saveState();
      renderProf();
      render();
      showToast("Player photo update ho gayi!");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  });

  if ($("animToggleBtn")) $("animToggleBtn").addEventListener("click", function () {
    V3.reducedMotion = !V3.reducedMotion;
    saveState();
    syncSettingsUI();
    showToast(V3.reducedMotion ? "Animations OFF" : "Smooth Animations ON");
  });

  if ($("confettiToggleBtn")) $("confettiToggleBtn").addEventListener("click", function () {
    V3.confettiOff = !V3.confettiOff;
    saveState();
    syncSettingsUI();
    showToast(V3.confettiOff ? "Confetti OFF" : "Confetti ON");
  });

  /* ---- INIT ---- */
  loadState();
  applyTheme();
  $("rc").value = ROOM;
  updateCoachModeUI();
  renderProf();
  buildPos();
  buildForm();
  drawChat();
  render();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  }


  function bindCard3DTilt() {
    var card = $("proIdCard");
    if (!card) return;
    card.addEventListener("pointermove", function (e) {
      var rect = card.getBoundingClientRect();
      var x = (e.clientX - rect.left) / rect.width - 0.5;
      var y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = "rotateY(" + (x * 16).toFixed(1) + "deg) rotateX(" + (-y * 14).toFixed(1) + "deg) scale(1.015)";
    });
    card.addEventListener("pointerleave", function () {
      card.style.transform = "rotateY(0deg) rotateX(0deg) scale(1)";
    });
  }

  function triggerKpiPop() {
    document.querySelectorAll("#board b, #mini b, #heroOvr").forEach(function (el) {
      el.classList.remove("num-pop");
      void el.offsetWidth;
      el.classList.add("num-pop");
    });
  }

  function launchConfetti() {
    try {
      var cv = document.createElement("canvas");
      cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99;";
      cv.width = window.innerWidth;
      cv.height = window.innerHeight;
      document.body.appendChild(cv);
      var ctx = cv.getContext("2d");
      var colors = ["#10b981", "#3b82f6", "#f5d05b", "#a855f7", "#fb7185"];
      var parts = [];
      for (var i = 0; i < 42; i++) {
        parts.push({
          x: cv.width / 2 + (Math.random() - 0.5) * 140,
          y: cv.height * 0.45,
          vx: (Math.random() - 0.5) * 9,
          vy: -4 - Math.random() * 8,
          s: 4 + Math.random() * 5,
          c: colors[i % colors.length],
          a: 1
        });
      }
      var frame = 0;
      function tick() {
        frame++;
        ctx.clearRect(0, 0, cv.width, cv.height);
        parts.forEach(function (p) {
          p.x += p.vx; p.y += p.vy; p.vy += 0.34; p.a -= 0.018;
          if (p.a > 0) {
            ctx.globalAlpha = Math.max(0, p.a);
            ctx.fillStyle = p.c;
            ctx.fillRect(p.x, p.y, p.s, p.s * 0.7);
          }
        });
        if (frame < 58) requestAnimationFrame(tick);
        else cv.remove();
      }
      requestAnimationFrame(tick);
    } catch (e) {}
  }

  function syncAuroraGateways(L) {
    var sorted = L.slice().sort(function (x, y) { return y.d < x.d ? -1 : y.d > x.d ? 1 : y.id - x.id; });
    var lm = sorted[0];
    if ($("gwLastMatch")) {
      if (lm) {
        var rLbl = lm.r === "W" ? "WIN" : lm.r === "D" ? "DRAW" : "LOSS";
        var statStr = P === "GK" ? ((+lm.s || 0) + " Saves") : P === "DEF" ? ((+lm.t || 0) + " Tackles") : ((+lm.g || 0) + "G · " + (+lm.a || 0) + "A");
        $("gwLastMatch").textContent = "vs " + lm.o + " (" + rLbl + ") · " + statStr;
      } else {
        $("gwLastMatch").textContent = "Tap + to log your first match or load sample data";
      }
    }
    var recs = (V3 && V3.recovery) ? V3.recovery : [];
    var latestRec = recs[0];
    if ($("gwReady")) {
      if (latestRec) {
        var score = Math.min(100, Math.max(20, Math.round((+latestRec.e || 3) * 14 + Math.min(9, +latestRec.sl || 7) * 3.5 + (latestRec.so === "Fresh" ? 10 : latestRec.so === "Mild Soreness" ? 0 : -15))));
        $("gwReady").textContent = score + "% Match Ready · " + latestRec.sl + "h Sleep (" + latestRec.so + ")";
      } else {
        $("gwReady").textContent = "Log today's Energy & Sleep check-in";
      }
    }
    var drills = (V3 && V3.drills) ? V3.drills : [];
    var bestJug = 0, bestSpr = null;
    drills.forEach(function (d) {
      if (+d.j > bestJug) bestJug = +d.j;
      if (+d.sp > 0 && (bestSpr === null || +d.sp < bestSpr)) bestSpr = +d.sp;
    });
    if ($("gwDrills")) {
      if (drills.length) {
        $("gwDrills").textContent = "Juggling PB: " + bestJug + (bestSpr ? " · 30m Sprint: " + bestSpr + "s" : "") + " · " + drills.length + " sessions";
      } else {
        $("gwDrills").textContent = "Skill Radar · Monthly Targets · Juggling & Sprint PBs";
      }
    }
    if ($("gwTarget")) {
      var tg = (V3 && V3.targets) ? V3.targets : { matches: 6, main: 5 };
      var curMain = P === "GK" ? L.filter(function (m) { return (+m.ga || 0) === 0; }).length : P === "DEF" ? sumK(L, "t") : sumK(L, "g");
      var mainName = P === "GK" ? "Clean Sheets" : P === "DEF" ? "Tackles" : "Goals";
      $("gwTarget").textContent = "Target: " + curMain + " / " + (tg.main || 5) + " " + mainName;
    }
    if ($("gwQuestSub")) {
      var titleEl = $("titleEquippedPill");
      var eqTitle = titleEl ? titleEl.textContent : "Rookie";
      $("gwQuestSub").textContent = "Active Title: " + eqTitle + " · Upload Photo & Download HD PNG";
    }
    if ($("gwCoachTip")) {
      $("gwCoachTip").textContent = L.length ? ("Avg Rating " + avgR(L).toFixed(1) + " · Tap for AI tactics") : "Log a match for AI analysis";
    }
    if ($("gwRoomRank")) {
      $("gwRoomRank").textContent = ROOM ? ("Room: " + ROOM) : "Join GLOBAL Leaderboard";
    }
  }

  function bindAuroraNavigation() {
    var fab = $("fabLogBtn");
    if (fab) {
      fab.addEventListener("click", function () { switchView("log"); });
    }
    document.querySelectorAll("[data-go-tab]").forEach(function (el) {
      el.addEventListener("click", function () {
        var t = el.getAttribute("data-go-tab");
        if (t) switchView(t);
      });
      el.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          var t = el.getAttribute("data-go-tab");
          if (t) switchView(t);
        }
      });
    });
  }
  bindAuroraNavigation();

})();
