// hub.js — 花惹發分析中心的互動（model/site/build_analysis.js 會複製到 <out>/assets/）。
// 頁面內容都是事先產生好的，這支只做：首頁日期／球種／可單場／場中篩選、路單捲到最新、走勢頁分頁、名詞解釋、過關單（點賠率加入）→ 帶進官網的過關計算機。
(function () {
  var MAX_LEGS = 12, KEY = "hfa_slip_v1";
  var main = document.body.getAttribute("data-main") || "../";
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // ── 首頁：日期分頁＋球種＋可單場／場中 ──
  // flags：single 可單場、live 有場中、moved 盤口有變動、streak 有連 3 場以上的隊（可同時選，全部都要符合）
  var state = { sport: "", flags: {} };
  function apply() {
    var on = Object.keys(state.flags).filter(function (k) { return state.flags[k]; }), flagOn = on.length > 0;
    qa(".day").forEach(function (day) {
      var any = false;
      qa(".grow", day).forEach(function (r) {
        var ok = (!state.sport || r.getAttribute("data-sport") === state.sport) &&
          on.every(function (k) { return r.getAttribute("data-" + k) === "1"; });
        r.hidden = !ok;
        if (ok) any = true;
      });
      qa(".lg-block", day).forEach(function (b) { b.hidden = !b.querySelector(".grow:not([hidden])"); });
      qa("details.more", day).forEach(function (d) {
        d.hidden = !d.querySelector(".grow:not([hidden])");
        if (flagOn && !d.hidden) d.open = true;   // 篩選後只剩少數場，收起來的聯賽直接打開
      });
      var em = day.querySelector(".empty-f");
      if (em) em.hidden = any || !day.querySelector(".grow");
    });
  }
  qa("[data-day-btn]").forEach(function (btn, _, all) {
    btn.addEventListener("click", function () {
      all.forEach(function (b) {
        var on = b === btn;
        b.setAttribute("aria-selected", on ? "true" : "false");
        var d = document.getElementById(b.getAttribute("data-day-btn"));
        if (d) d.hidden = !on;
      });
    });
  });
  qa("[data-sport-btn]").forEach(function (btn, _, all) {
    btn.addEventListener("click", function () {
      state.sport = btn.getAttribute("data-sport-btn");
      all.forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
      apply();
    });
  });
  qa("[data-flag]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var k = btn.getAttribute("data-flag");
      state.flags[k] = !state.flags[k];
      btn.setAttribute("aria-pressed", state.flags[k] ? "true" : "false");
      apply();
    });
  });

  // ── 12/08 Tom「改」：手機上站內連結（隊名、聯賽…原本開新分頁）改在同一頁開 ──
  //   手機開新分頁＝那個分頁沒有上一頁、客人以為剛剛那頁不見了；放到桌面的 iPhone 還會跳去 Safari。電腦照舊開新分頁（11/25 的設計）。
  //   只改站內連結；台灣運彩官網、申辦這些外部連結照舊開新視窗。用點擊時攔，之後才長出來的連結也算
  // 12/10 Tom：「點 LINE 連出去再回來是一片空白」→ 手機開新分頁去 lin.ee，手機馬上跳 LINE App，留下一個空白分頁；
  //   回到瀏覽器看到的是那個空白分頁（原本那頁藏在別的分頁）→ LINE 連結在手機上也改同一頁開：直接跳 LINE App，回來還是原本那頁
  //   （已測：測試網址同一頁跳出去再按上一頁，頁面完整、不用重打密碼）
  var PHONE = !!(window.matchMedia && (window.matchMedia("(hover: none) and (pointer: coarse)").matches || window.matchMedia("(display-mode: standalone)").matches)) || window.navigator.standalone === true;
  var LINE_HOST = /(^|\.)(lin\.ee|line\.me)$/i;
  if (PHONE) document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[target="_blank"]');
    if (!a || !a.getAttribute("href")) return;
    var u; try { u = new URL(a.getAttribute("href"), location.href); } catch (x) { return; }
    if (u.origin !== location.origin && !LINE_HOST.test(u.hostname)) return;
    e.preventDefault();
    location.href = u.href;
  }, true);

  // ── 12/08「‹ 上一頁」（主選單最左邊）：從站內點過來的就回上一頁；沒有站內上一頁（直接打開、LINE 進來、新分頁）就照連結回上一層 ──
  var nb = document.getElementById("navBack");
  if (nb) {
    var inSite = false;
    try { inSite = !!document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1; } catch (e) { /* 舊瀏覽器 */ }
    if (inSite || nb.getAttribute("data-home") !== "1") nb.hidden = false;   // 首頁又沒有上一頁＝不用出現
    nb.addEventListener("click", function (e) { if (inSite) { e.preventDefault(); history.back(); } });
  }

  // ── 單場頁：盤口｜盤路｜近況・對戰 分頁（網址帶 #road／#form 就直接開那一頁）──
  var ptabs = qa("[data-ptab]");
  function openTab(btn) {
    ptabs.forEach(function (b) {
      var on = b === btn;
      b.setAttribute("aria-selected", on ? "true" : "false");
      var p = document.querySelector('[data-ppane="' + b.getAttribute("data-ptab") + '"]');
      if (p) p.hidden = !on;
    });
  }
  ptabs.forEach(function (btn) { btn.addEventListener("click", function () { openTab(btn); requestAnimationFrame(ladders); }); });
  if (ptabs.length) {
    var want = (location.hash || "").slice(1);
    openTab(ptabs.filter(function (b) { return b.getAttribute("data-ptab") === want; })[0] || ptabs[0]);
  }

  // ── 12/08 盤口梯子圖（單場頁 NBA 讓分／大小每一條線）：一打開停在最新那一欄；主盤粗框之間連一條線 ──
  //   線只畫在格子之間的空隙；左邊線名欄固定不動，捲到線名底下的那段線剪掉。分頁藏起來時量不到大小 → 切回來再畫
  function ladders() {
    qa(".ladbox").forEach(function (box) {
      var svg = box.querySelector("svg.lk"), tb = box.querySelector("table");
      if (!svg || !tb || !box.offsetWidth) return;
      if (!box.getAttribute("data-init")) {
        box.setAttribute("data-init", "1");
        box.addEventListener("scroll", function () { clip(box, svg, tb); }, { passive: true });
        ["pointerdown", "touchstart", "wheel"].forEach(function (ev) { box.addEventListener(ev, function () { box.setAttribute("data-user", "1"); }, { passive: true }); });
      }
      if (!box.getAttribute("data-user")) box.scrollLeft = box.scrollWidth;   // 客人自己滑之前，一律停在最新（版面晚一點才定下來也跟著補）
      var R = box.getBoundingClientRect(), ox = box.scrollLeft - R.left, oy = box.scrollTop - R.top;
      var cells = qa("td[data-m]", tb).sort(function (a, b) { return +a.getAttribute("data-m") - +b.getAttribute("data-m"); });
      svg.setAttribute("width", tb.offsetWidth); svg.setAttribute("height", tb.offsetHeight);
      var d = "";
      for (var k = 0; k < cells.length - 1; k++) {
        var a = cells[k].getBoundingClientRect(), b = cells[k + 1].getBoundingClientRect();
        d += "M" + (a.right + ox).toFixed(1) + " " + (a.top + a.height / 2 + oy).toFixed(1) + " L" + (b.left + ox).toFixed(1) + " " + (b.top + b.height / 2 + oy).toFixed(1) + " ";
      }
      svg.innerHTML = d ? '<path d="' + d + '" stroke="#16191d" stroke-width="3" stroke-linecap="round" fill="none"/>' : "";
      clip(box, svg, tb);
    });
  }
  function clip(box, svg, tb) {
    var st = tb.querySelector("tbody .sticky");
    svg.style.clipPath = "inset(0 0 0 " + (box.scrollLeft + (st ? st.offsetWidth + 8 : 0)) + "px)";
  }
  ladders();
  window.addEventListener("load", ladders);
  window.addEventListener("resize", ladders);

  // ── 走勢頁：玩法分頁 ──
  qa("[data-mtab]").forEach(function (btn, _, all) {
    btn.addEventListener("click", function () {
      all.forEach(function (b) {
        var on = b === btn;
        b.setAttribute("aria-selected", on ? "true" : "false");
        var p = document.querySelector('[data-mpane="' + b.getAttribute("data-mtab") + '"]');
        if (p) p.hidden = !on;
      });
    });
  });

  // ── 盤路路單榜：球種篩選（11/22，跟玩法分頁可以疊）──
  qa("[data-tsport]").forEach(function (btn, _, all) {
    btn.addEventListener("click", function () {
      var sp = btn.getAttribute("data-tsport");
      all.forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
      qa("[data-mpane]").forEach(function (pane) {
        var any = false;
        qa("table.board tbody tr", pane).forEach(function (tr) { var ok = !sp || tr.getAttribute("data-sport") === sp; tr.hidden = !ok; if (ok) any = true; });
        var em = pane.querySelector(".tb-empty");
        if (em) em.hidden = any || !pane.querySelector("table.board");
      });
    });
  });

  // ── 名詞解釋（11/20）：點帶「?」的字，在旁邊跳出一句白話；再點一次、點別處或按 Esc 就收起來 ──
  var TERMS = window.HUB_TERMS || {}, tip = document.getElementById("tip"), tipFor = null;
  function closeTip() {
    if (!tip || tip.hidden) return;
    tip.hidden = true;
    if (tipFor) { tipFor.setAttribute("aria-expanded", "false"); tipFor.classList.remove("on"); }
    tipFor = null;
  }
  // box：說明框要避開的整塊區域（路單、珠子列、走勢圖）。12/08 Tom：手機點路單第 2 顆，說明框蓋住下面的珠子、點不到 →
  //   說明框改放在「整塊」的下面（放不下就放上面），左右照樣對準點的那顆；點到的那顆加黃框，知道現在看的是哪一顆
  function showTip(el, head, body, box) {
    if (!tip) return;
    closeTip();
    tip.textContent = "";
    if (head) { var h = document.createElement("b"); h.textContent = head; tip.appendChild(h); }
    if (body) { var p = document.createElement("span"); p.textContent = body; tip.appendChild(p); }
    tip.hidden = false;
    var r = el.getBoundingClientRect(), a = box ? box.getBoundingClientRect() : r, vw = document.documentElement.clientWidth, w = tip.offsetWidth, hgt = tip.offsetHeight, vh = window.innerHeight;
    var left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), vw - w - 8);
    var top = a.bottom + 8;
    if (top + hgt > vh - 8) {   // 下面放不下就放上面；整塊太高、上下都放不下，才退回貼著點的那顆
      if (a.top - hgt - 8 > 0) top = a.top - hgt - 8;
      else if (box) { top = r.bottom + 8; if (top + hgt > vh - 8 && r.top - hgt - 8 > 0) top = r.top - hgt - 8; }
    }
    tip.style.left = (left + window.pageXOffset) + "px";
    tip.style.top = (top + window.pageYOffset) + "px";
    el.setAttribute("aria-expanded", "true");
    el.classList.add("on");
    tipFor = el;
  }
  function openTip(btn) {
    var t = TERMS[btn.getAttribute("data-k")];
    if (t) showTip(btn, t[0], t[1]);
  }
  // 11/30 Tom：點珠子（手機用；桌面本來就有原生 title）顯示那場的讓分線、大小分
  // 12/08 Tom：賠率走勢圖的轉折點（.cpt，字放 data-tip）也一樣；桌面滑鼠移上去就出現
  function openBead(el) {
    var txt = el.getAttribute("title") || el.getAttribute("data-tip") || "";
    if (!txt) return;
    var box = el.closest(".road, .chain, .beads") || (el.ownerSVGElement || null);
    var i = txt.indexOf("｜");
    if (i < 0) showTip(el, "", txt, box);
    else showTip(el, txt.slice(0, i).trim(), txt.slice(i + 1).replace(/｜/g, "　").trim(), box);
  }
  var HOVER = !!(window.matchMedia && window.matchMedia("(hover:hover) and (pointer:fine)").matches);
  if (HOVER) {
    document.addEventListener("mouseover", function (e) { var c = e.target.closest && e.target.closest(".cpt[data-tip]"); if (c && tipFor !== c) openBead(c); });
    document.addEventListener("mouseout", function (e) {
      var c = e.target.closest && e.target.closest(".cpt[data-tip]");
      if (c && tipFor === c && !(e.relatedTarget && c.contains(e.relatedTarget))) closeTip();
    });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button.term");
    if (b) { e.preventDefault(); if (tipFor === b) closeTip(); else openTip(b); return; }
    var cp = e.target.closest && e.target.closest(".cpt[data-tip]");
    if (cp) { if (HOVER) { if (tipFor !== cp) openBead(cp); } else if (tipFor === cp) closeTip(); else openBead(cp); return; }
    var bd = e.target.closest && e.target.closest(".bead[title], .ring[title]");
    if (bd) { e.preventDefault(); if (tipFor === bd) closeTip(); else openBead(bd); return; }
    if (tip && !tip.contains(e.target)) closeTip();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeTip(); });
  window.addEventListener("resize", closeTip);

  // ── 路單：一打開就停在最新的那一邊（11/22 起最新在左，所以停在最左邊）──
  function roadsToEnd() { qa(".road").forEach(function (r) { r.scrollLeft = 0; }); }
  roadsToEnd();
  window.addEventListener("load", roadsToEnd);

  // ── 過關單：存在這台裝置的瀏覽器裡（換手機不會跟著走） ──
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "[]") || []; } catch (e) { return []; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 無痕模式存不了，只在這頁有效 */ } }
  var slip = load();
  var toastT;
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function paint() {
    qa("button.pick").forEach(function (b) {
      var on = slip.some(function (s) { return s.g === b.getAttribute("data-g") && s.l === b.getAttribute("data-l"); });
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var bar = document.getElementById("slip");
    if (!bar) return;
    bar.hidden = slip.length === 0;
    document.getElementById("slipN").textContent = slip.length;
    document.getElementById("slipGo").href = main + "?calc=" + slip.map(function (s) { return s.o; }).join(",") + "#calc";
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button.pick");
    if (!b) return;
    var g = b.getAttribute("data-g"), l = b.getAttribute("data-l"), o = b.getAttribute("data-o");
    var same = slip.filter(function (s) { return s.g === g; })[0];
    if (same && same.l === l) { slip = slip.filter(function (s) { return s !== same; }); save(slip); paint(); return; }
    if (same) {
      // 台灣運彩規則：同一場不同玩法不能串在同一張過關單
      slip = slip.map(function (s) { return s === same ? { g: g, l: l, o: o } : s; });
      toast("同一場只能選一個，已換成：" + l);
    } else {
      if (slip.length >= MAX_LEGS) { toast("過關單最多 12 場"); return; }
      slip.push({ g: g, l: l, o: o });
      toast("已加入過關單：" + l + " @" + o);
    }
    save(slip); paint();
  });
  var clr = document.getElementById("slipClear");
  if (clr) clr.addEventListener("click", function () { slip = []; save(slip); paint(); });
  paint();
})();
