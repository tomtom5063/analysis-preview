// proto.js — 首頁（E 版焦點賽事）與原型 A～E 的互動（2026-11-22）。篩選、過關單、名詞解釋照樣由 hub.js 處理，這支只多做：
//   1. 找比賽：下拉選單「球種 → 聯盟 → 隊伍」＋查隊名／賽事編號，篩下面「全部賽事」（選了聯盟、隊伍或打字時四天一起篩，不用先切日期）
//   2. 焦點賽事：先顯示還沒開打裡最早的一場、‹ › 切換、路單／近 10 場切換
//   3. 報價表整列可以點
(function () {
  var q = document.getElementById("pq"), n = document.getElementById("pqn"), box = document.querySelector(".pgames");
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  var pick = { lg: "", tm: "" };   // 下拉選單選到的聯盟、隊伍（球種交給 hub.js 的球種按鈕）

  function run() {
    if (!box) return;
    var v = q ? q.value.trim().toLowerCase() : "", active = !!(v || pick.lg || pick.tm);
    box.classList.toggle("searching", active);
    var hit = 0;
    qa(".grow", box).forEach(function (r) {
      var ok = (!v || (r.getAttribute("data-q") || "").toLowerCase().indexOf(v) >= 0) &&
        (!pick.lg || r.getAttribute("data-lg") === pick.lg) &&
        (!pick.tm || (r.getAttribute("data-tm") || "").split("|").indexOf(pick.tm) >= 0);
      r.classList.toggle("q-out", !ok);
      if (ok && !r.hidden) hit++;
    });
    qa(".lg-block, details.more", box).forEach(function (b) {
      var any = b.querySelector(".grow:not([hidden]):not(.q-out)");
      b.classList.toggle("q-out", active && !any);
      if (active && any && b.tagName === "DETAILS") b.open = true;
    });
    qa(".day", box).forEach(function (d) { d.classList.toggle("q-out", active && !d.querySelector(".grow:not([hidden]):not(.q-out)")); });
    if (n) { n.hidden = !active; n.textContent = hit ? "找到 " + hit + " 場，往下看 ↓" : "這四天沒有符合的場次"; }
    teamCard(hit);
  }
  if (q) {
    q.addEventListener("input", run);
    q.addEventListener("keydown", function (e) { if (e.key === "Enter" && box) { e.preventDefault(); box.scrollIntoView({ behavior: "smooth" }); } });
  }

  // ── 焦點賽事 ──
  var fx = qa(".fx[data-start]"), fxn = document.getElementById("fxn"), fxi = 0;
  function roadsEnd(root) { qa(".fx-road", root).forEach(function (r) { r.scrollLeft = 0; }); }   // 路單停在最新那一邊（11/22 起最新在左）
  function fxShow(i) {
    if (!fx.length) return;
    fxi = (i + fx.length) % fx.length;
    fx.forEach(function (s, j) { s.hidden = j !== fxi; });
    qa(".fxr[data-fxi]").forEach(function (r) { r.hidden = Number(r.getAttribute("data-fxi")) !== fxi; });   // 右邊的走勢圖跟著換
    if (fxn) fxn.textContent = (fxi + 1) + " / " + fx.length;
    roadsEnd(fx[fxi]);
  }
  // 右邊「能單場買的」：點 NBA 焦點場次 → 左邊換成那一場；「全部 N 場」→ 下面賽事表按下「可單場」
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-fxgo]");
    if (a && fx.length) { e.preventDefault(); fxShow(Number(a.getAttribute("data-fxgo"))); var l = document.querySelector(".fx-l"); if (l) l.scrollIntoView({ behavior: "smooth" }); return; }
    var s = e.target.closest && e.target.closest("[data-showsingle]");
    if (s) { var f = document.querySelector('[data-flag="single"]'); if (f && f.getAttribute("aria-pressed") !== "true") f.click(); }
  });
  // 盤路畫法一鍵切換（路單／近 10 場），記在這台裝置（存不了就只在這頁有效）
  var fxl = document.querySelector(".fx-l"), VKEY = "hfa_fx_view";
  function setView(v) {
    if (!fxl) return;
    fxl.classList.toggle("road-view", v === "road");
    qa("[data-fxview]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-fxview") === v ? "true" : "false"); });
    if (v === "road") roadsEnd(fxl);
    try { localStorage.setItem(VKEY, v); } catch (e) { /* 無痕模式存不了 */ }
  }
  qa("[data-fxview]").forEach(function (b) { b.addEventListener("click", function () { setView(b.getAttribute("data-fxview")); }); });
  try { if (localStorage.getItem(VKEY) === "bead") setView("bead"); } catch (e) { /* 沒存就用預設的路單 */ }
  if (fx.length) {
    var now = Date.now(), first = -1;
    fx.forEach(function (s, j) { var t = Date.parse(s.getAttribute("data-start")); if (first < 0 && !(t <= now)) first = j; });
    fxShow(first < 0 ? fx.length - 1 : first);
    qa("[data-fx]").forEach(function (b) { b.addEventListener("click", function () { fxShow(fxi + Number(b.getAttribute("data-fx"))); }); });
    qa(".fx-all").forEach(function (b) { b.addEventListener("click", function () { b.closest(".fx").classList.add("all"); }); });
    if (window.matchMedia && window.matchMedia("(min-width: 1000px)").matches) qa(".fx-more").forEach(function (d) { d.open = true; });
  }

  // ── 找比賽：球種 → 聯盟 → 隊伍（11/22 晚 Tom）──
  var PK = window.HUB_PICK || [], sS = document.getElementById("pk-s"), sL = document.getElementById("pk-l"), sT = document.getElementById("pk-t"),
    card = document.getElementById("pk-card"), syncing = false;
  function sportObj() { for (var i = 0; i < PK.length; i++) if (PK[i].s === (sS ? sS.value : "")) return PK[i]; return null; }
  function lgObj() { var S = sportObj(); if (!S) return null; for (var i = 0; i < S.lgs.length; i++) if (S.lgs[i].lg === pick.lg) return S.lgs[i]; return null; }
  function teamObj() { var L = lgObj(); if (!L) return null; for (var i = 0; i < L.teams.length; i++) if (L.teams[i].t === pick.tm) return L.teams[i]; return null; }
  function reset(sel, ph) { sel.innerHTML = ""; sel.appendChild(new Option(ph, "")); }
  function fillLeagues() {
    if (!sL) return;
    reset(sL, "聯盟");
    var S = sportObj();
    sL.disabled = !S;
    if (!S) return;
    S.lgs.forEach(function (L) { sL.appendChild(new Option(L.name + (L.n ? "（" + L.n + " 場）" : "（近期沒比賽）"), L.lg)); });
  }
  function fillTeams() {
    if (!sT) return;
    reset(sT, "隊伍");
    var L = lgObj();
    sT.disabled = !L;
    if (!L) return;
    var has = L.teams.filter(function (t) { return t.n; }), rest = L.teams.filter(function (t) { return !t.n; });
    [["近四天有比賽", has], ["其他球隊（看球隊頁）", rest]].forEach(function (grp) {
      if (!grp[1].length) return;
      var og = document.createElement("optgroup"); og.label = grp[0];
      grp[1].forEach(function (t) { og.appendChild(new Option(t.t, t.t)); });
      sT.appendChild(og);
    });
  }
  // 選隊伍之後的小卡：這四天幾場＋球隊頁連結（只用 textContent 組，不拼 HTML）
  function teamCard(hit) {
    if (!card) return;
    var t = pick.tm ? teamObj() : null;
    if (!t) { card.hidden = true; card.textContent = ""; return; }
    card.textContent = "";
    var b = document.createElement("b"); b.textContent = t.t; card.appendChild(b);
    var s = document.createElement("span"); s.textContent = hit ? "這四天有 " + hit + " 場比賽，在下面「全部賽事」" : "這四天沒有比賽"; card.appendChild(s);
    if (t.f) { var a = document.createElement("a"); a.href = t.f; a.textContent = "球隊頁：完整路單、盤路統計 ›"; card.appendChild(a); }
    card.hidden = false;
  }
  function chipFor(s) { return document.querySelector('[data-sport-btn="' + s + '"]'); }
  if (sS) sS.addEventListener("change", function () {
    pick.lg = ""; pick.tm = "";
    fillLeagues(); fillTeams();
    var c = chipFor(sS.value) || chipFor("");
    if (c) { syncing = true; c.click(); syncing = false; }   // 跟賽事表上的球種按鈕同步
    run();
  });
  if (sL) sL.addEventListener("change", function () { pick.lg = sL.value; pick.tm = ""; fillTeams(); run(); });
  if (sT) sT.addEventListener("change", function () {
    pick.tm = sT.value; run();
    // 選到的隊如果是焦點賽事那幾場之一，左上的面板直接換過去
    if (pick.tm) for (var i = 0; i < fx.length; i++) if ((fx[i].getAttribute("data-tm") || "").split("|").indexOf(pick.tm) >= 0) { fxShow(i); break; }
  });
  // 直接按賽事表的球種按鈕 → 下拉選單跟著換、聯盟隊伍清掉
  qa("[data-sport-btn]").forEach(function (c) {
    c.addEventListener("click", function () {
      if (syncing || !sS) return;
      var s = c.getAttribute("data-sport-btn");
      sS.value = PK.some(function (x) { return x.s === s; }) ? s : "";
      pick.lg = ""; pick.tm = ""; fillLeagues(); fillTeams();
    });
  });
  var clr = document.getElementById("pk-x");
  if (clr) clr.addEventListener("click", function () {
    if (q) q.value = "";
    if (sS) sS.value = "";
    pick.lg = ""; pick.tm = ""; fillLeagues(); fillTeams();
    var c = chipFor(""); if (c) { syncing = true; c.click(); syncing = false; }
    qa('[data-flag][aria-pressed="true"]').forEach(function (f) { f.click(); });
    run();
  });

  // 篩選鈕是 hub.js 在處理；按完再把找比賽的條件套一次
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-flag],[data-sport-btn],[data-day-btn]")) setTimeout(run, 0);
    var tr = e.target.closest && e.target.closest("tr[data-href]");
    if (tr && !e.target.closest("a,button")) location.href = tr.getAttribute("data-href");
  });
})();

// ── v3 首頁 12/08 改版：一場一張卡（build_analysis.js h4Card）──
(function () {
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  // 12/09 起賠率只顯示（Tom：「算獎金那個 function 不需要」）→ 點賠率就跟點卡片一樣打開；珠子 hub.js 自己會攔（跳說明、不開卡片）
  // ── 近 5 場切換：不讓分／讓分／大小（<html data-bm>，全站一起換、記在這台裝置）──
  //   卡片上的「近 5 場讓分 ⇄」點一下換下一種；清單上面那排三選一。切過一次之前，前兩張卡的 ⇄ 進頁面會閃兩下
  //   12/12 免費嚴鎖版（build_analysis.js --free）多一個單雙、預設不讓分：頁面上的 window.HFA_BMS／HFA_BMDEF 有給就照它
  var BMS = window.HFA_BMS || ["wl", "hcap", "ou"], BMDEF = window.HFA_BMDEF || "hcap", root = document.documentElement;
  function bmNow() { var m = root.getAttribute("data-bm"); return BMS.indexOf(m) >= 0 ? m : BMDEF; }
  function bmSync() { var m = bmNow(); qa("[data-bmset]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-bmset") === m ? "true" : "false"); }); }
  if (document.querySelector(".h4-bm, [data-bmset]")) {
    bmSync();
    document.addEventListener("click", function (e) {
      var t = e.target.closest && e.target.closest(".h4-bm, [data-bmset]");
      if (!t) return;
      e.preventDefault();   // 卡片標題裡的按鈕：只切換、不要順便打開卡片
      var m = t.hasAttribute("data-bmset") ? t.getAttribute("data-bmset") : BMS[(BMS.indexOf(bmNow()) + 1) % BMS.length];
      root.setAttribute("data-bm", m);
      try { localStorage.setItem("hfa_bm", m); localStorage.setItem("hfa_bm_seen", "1"); } catch (err) { /* 無痕模式存不了，只在這頁有效 */ }
      qa(".h4-bm.h4-pulse").forEach(function (b) { b.classList.remove("h4-pulse"); });
      bmSync();
    });
    var seen = null; try { seen = localStorage.getItem("hfa_bm_seen"); } catch (err) { /* 存不了就當沒看過 */ }
    if (!seen) qa('.h4-beads[data-bm="' + bmNow() + '"] .h4-bm').slice(0, 2).forEach(function (b) { b.classList.add("h4-pulse"); });
  }
  var h4 = document.querySelector(".h4-list");
  if (!h4) return;
  // 電腦版右欄「這場的賠率走勢」：點哪一場就換成哪一場（右欄只有電腦版看得到）
  var side = h4.querySelector(".h4-side");
  function pick(card) {
    if (!side || !card) return;
    var gi = card.getAttribute("data-gi"), sc = null;
    qa(".h4-sc", side).forEach(function (x) { var on = x.getAttribute("data-gi") === gi; x.hidden = !on; if (on) sc = x; });
    if (!sc) return;
    qa(".h4c.sel", h4).forEach(function (c) { c.classList.remove("sel"); });
    card.classList.add("sel");
  }
  if (side) {
    pick(h4.querySelector(".h4c"));
    h4.addEventListener("click", function (e) { var c = e.target.closest && e.target.closest(".h4c"); if (c && getComputedStyle(side).display !== "none") pick(c); });
  }
  // 篩選膠囊：全部／球種／只看單場／讓分盤有變；整組沒有場次就連標題一起藏
  var chips = qa("[data-h4f]"), empty = h4.querySelector(".h4-empty");
  chips.forEach(function (c) {
    c.addEventListener("click", function () {
      var f = c.getAttribute("data-h4f"), any = 0;
      chips.forEach(function (x) { x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
      qa(".h4c", h4).forEach(function (d) {
        var ok = f === "all" || (f.indexOf("s:") === 0 ? d.getAttribute("data-sport") === f.slice(2) : d.getAttribute("data-" + f) === "1");
        d.hidden = !ok; if (ok) any++;
      });
      qa(".h4-g", h4).forEach(function (g) { g.hidden = !g.querySelector(".h4c:not([hidden])"); });
      if (empty) empty.hidden = any > 0;
    });
  });
  if (empty) empty.addEventListener("click", function () { location.href = "games.html"; });
  // 🔍：點開原本的找隊列（球種 → 聯盟 → 隊伍＋查隊名、賽事編號；v2.js 的直達卡照用）
  var fb = document.getElementById("h4find"), fp = document.getElementById("h4fp");
  if (fb && fp) fb.addEventListener("click", function () {
    var open = fp.hidden;
    fp.hidden = !open;
    fb.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) { var i = document.getElementById("pq"); if (i) i.focus(); }
  });
})();
