// v3.js — 分析中心 v3：VIP 鎖點彈窗（2026-11-24 Tom 拍板、agy 轉達；只有 build_analysis.js --v3 產的頁面會載入）
//   點 .vip-lock／.vipx／.vipgo（頁首、底部浮動列、主選單的黑金 VIP 鈕；跑馬燈的 VIP 那條、小花泡泡；單場頁「這場盤口有變動就通知我」、球隊頁「關注這隊，開賽前提醒我」）→ 就地打開 #vipModal
//   關閉：×、點背景、Esc；關掉後焦點回到原本那顆按鈕
//   GA4：vip_lock_click {block}＝點了哪個鎖點；vip_modal_cta {btn, block}＝彈窗裡點了哪顆（line／register／transfer）；vip_bubble_show＝小花泡泡出現
//   （本機預覽會拿掉 GA4，window.gtag 不存在就不送）
(function () {
  var m = document.getElementById("vipModal");
  if (!m) return;
  var last = null, from = "", bub = document.getElementById("vipBub"), hideBub = function () {};
  function ga(name, p) { try { if (typeof window.gtag === "function") window.gtag("event", name, p); } catch (e) { /* 統計失敗不影響彈窗 */ } }
  function open(btn) {
    hideBub();
    last = btn; from = btn.getAttribute("data-vip") || "";
    m.hidden = false;
    document.documentElement.classList.add("vipm-open");
    var f = m.querySelector(".vipm-main"); if (f) f.focus();
    ga("vip_lock_click", { block: from });
    // 12/10：打開過一次，這台裝置上的 VIP 鈕就不再動（手指＋免費角標）、小花泡泡也不再出現
    try { localStorage.setItem("hfa_vip_seen", "1"); } catch (e) { /* 無痕模式存不了就算了 */ }
    document.documentElement.classList.add("vip-seen");
  }
  function close() {
    m.hidden = true;
    document.documentElement.classList.remove("vipm-open");
    if (last && last.isConnected && last.offsetParent) last.focus();
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var b = t.closest(".vip-lock, .vipx, .vipgo");   // 12/10 起：黑金 VIP 鈕（.vipx）、跑馬燈 VIP 那條與小花泡泡（.vipgo）也打開同一個彈窗
    if (b) { e.preventDefault(); open(b); return; }
    if (m.hidden) return;
    if (t.closest("[data-vipx]")) { close(); return; }
    var c = t.closest("[data-vipcta]");
    if (c) ga("vip_modal_cta", { btn: c.getAttribute("data-vipcta"), block: from });
  });
  document.addEventListener("keydown", function (e) { if (!m.hidden && e.key === "Escape") close(); });

  // ── 12/10 深夜 Tom 選 D：小花泡泡「偷偷跟你說，指定 93021016，VIP 免費解鎖喔！」──
  //   往下滑超過 300px 才出現（第一眼不擋內容）、一天最多一次、打開過 VIP 彈窗的人不出現；7 秒後自己收，× 可以關
  //   指著看得到的那顆 VIP：手機＝底部條（出現期間底部條不藏）、筆電＝主選單、寬螢幕＝右側面板
  if (!bub) return;
  var d = new Date(), today = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(), KEY = "hfa_vip_bub";
  try { if (localStorage.getItem("hfa_vip_seen") || localStorage.getItem(KEY) === today) return; } catch (e) { return; }   // 存不了＝每頁都會跳 → 乾脆不跳
  var target = null, fbar = document.getElementById("fbar"), timer = 0, raf = 0;
  function pick() {
    var list = ["#fbar .vipx", ".mainnav .nv-vip", ".dock .dk-vip"];
    for (var i = 0; i < list.length; i++) { var el = document.querySelector(list[i]); if (el && el.offsetParent !== null && el.getClientRects().length) return el; }
    return null;
  }
  function place() {
    raf = 0;
    if (!target || bub.hidden) return;
    var r = target.getBoundingClientRect(), W = innerWidth, H = innerHeight, bw = bub.offsetWidth, bh = bub.offsetHeight, side = target.closest(".dock");
    bub.className = "vbub " + (side ? "rt" : target.closest("#fbar") ? "dn" : "up");
    if (side) {   // 寬螢幕右側面板：泡泡放按鈕左邊，箭頭朝右
      bub.style.right = (W - r.left + 14) + "px"; bub.style.left = "auto";
      bub.style.top = Math.max(8, r.top + r.height / 2 - bh / 2) + "px"; bub.style.bottom = "auto";
      bub.style.setProperty("--ay", (r.top + r.height / 2 - Math.max(8, r.top + r.height / 2 - bh / 2) - 7) + "px");
      return;
    }
    var cx = r.left + r.width / 2, right = Math.min(Math.max(8, W - cx - 65), W - bw - 8);
    bub.style.right = right + "px"; bub.style.left = "auto";
    bub.style.setProperty("--ax", Math.max(14, Math.min(bw - 28, W - right - cx - 7)) + "px");   // 箭頭對準按鈕中間
    if (target.closest("#fbar")) { bub.style.bottom = (H - r.top + 14) + "px"; bub.style.top = "auto"; }
    else { bub.style.top = (r.bottom + 14) + "px"; bub.style.bottom = "auto"; }
  }
  function onMove() { if (!raf) raf = requestAnimationFrame(place); }
  var gone = false;
  hideBub = function () {
    gone = true; clearTimeout(timer);
    if (fbar) fbar.classList.remove("hold");
    if (bub.hidden) return;
    bub.hidden = true;
    removeEventListener("scroll", onMove); removeEventListener("resize", onMove);
  };
  function show() {
    if (gone || document.documentElement.classList.contains("vip-seen") || !m.hidden) return;
    target = pick(); if (!target) return;
    try { localStorage.setItem(KEY, today); } catch (e) { return; }
    var wait = 0;
    if (fbar && target.closest("#fbar")) {   // 往下滑時底部條是藏起來的 → 先叫它出來、等它滑上來（.25s）再算泡泡位置
      if (fbar.classList.contains("is-hide")) wait = 320;
      fbar.classList.remove("is-hide"); fbar.classList.add("hold");
    }
    timer = setTimeout(function () {
      if (gone) return;
      bub.hidden = false; place();
      addEventListener("scroll", onMove, { passive: true }); addEventListener("resize", onMove);
      timer = setTimeout(hideBub, 7000);
      ga("vip_bubble_show", { block: target.getAttribute("data-vip") || "" });
    }, wait);
  }
  bub.querySelector(".vbub-x").addEventListener("click", hideBub);
  function onFirstScroll() {
    if (scrollY < 300) return;
    removeEventListener("scroll", onFirstScroll);
    setTimeout(show, 600);
  }
  addEventListener("scroll", onFirstScroll, { passive: true });
})();

// 12/11 Tom：球隊頁「每場紀錄」預設最近 20 場，按鈕展開本季全部；收起來時捲回這一段開頭
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-logmore]");
  if (!b) return;
  var sec = b.closest("section"), t = sec && sec.querySelector(".log-x");
  if (!t) return;
  var on = t.classList.toggle("open");
  b.setAttribute("aria-expanded", on ? "true" : "false");
  if (!on) sec.scrollIntoView({ block: "start" });
});

// 12/13 agy：情境盤路等表格在手機上右邊被切掉、看不出可以往右滑 → 放不下的表格右上角加「可往右滑看更多 →」，滑過一次就收起來
//   ResizeObserver：收在分頁、點開才看得到的表格，打開那一刻才量得到寬度
(function () {
  if (!window.ResizeObserver) return;
  function check(w) { w.classList.toggle("x-over", w.scrollWidth > w.clientWidth + 4); }
  var ro = new ResizeObserver(function (es) { es.forEach(function (en) { check(en.target); }); });
  [].forEach.call(document.querySelectorAll(".tbl-scroll"), function (w) {
    ro.observe(w);
    w.addEventListener("scroll", function () { if (w.scrollLeft > 16) w.classList.add("x-done"); }, { passive: true });
  });
})();

// 12/13 agy 實測 21:16 看網頁、20:30 開打的還寫「未開賽」→ Tom「做」：網頁每 2 小時才重做，狀態改成手機自己看時間切
//   build_analysis.js 在還沒完賽的地方寫 data-ko＝開賽時間（毫秒）；過了開賽時間 →「進行中／已開賽」，開賽超過 5 小時還沒比分 →「比分更新中」
//   比賽卡、精簡列、單場頁狀態、單場頁「前往台灣運彩官網投注」（開賽後藏起來）、異動榜卡片（加「已開賽」小標）
(function () {
  var STALE = 5 * 36e5;   // 跟 build_analysis.js 的 STALE_H 一樣
  function run() {
    var now = Date.now();
    [].forEach.call(document.querySelectorAll("[data-ko]"), function (e) {
      var ko = +e.getAttribute("data-ko");
      if (!ko || now < ko) return;
      var stale = now - ko > STALE, lv = stale ? "stale" : "live";
      if (e.getAttribute("data-ko-st") === lv) return;
      e.setAttribute("data-ko-st", lv);
      var cl = e.classList;
      if (e.hasAttribute("data-ko-hide")) { e.hidden = true; return; }
      if (cl.contains("h4c")) {   // 比賽卡：時間旁邊加狀態、拿掉投注連結
        var bet = e.querySelector(".h4-bet"); if (bet) bet.parentNode.removeChild(bet);
        var st = e.querySelector(".h4-st"), more = e.querySelector(".h4-more");
        if (!st && more) { st = document.createElement("span"); st.className = "h4-st"; more.parentNode.insertBefore(st, more); }
        if (st) st.innerHTML = '<span class="p-live' + (stale ? " wait" : "") + '">' + (stale ? "比分更新中" : "進行中") + "</span>";
      } else if (cl.contains("st")) {   // 單場頁標題下的狀態
        e.className = "st " + (stale ? "done" : "live"); e.textContent = stale ? "比分更新中" : "已開賽";
      } else if (cl.contains("gr-st")) {   // 賽事表精簡列
        e.innerHTML = stale ? '<span class="st-wait">比分更新中</span>' : "進行中";
      } else if (cl.contains("mvc")) {   // 異動榜
        var h = e.querySelector(".mvc-h");
        if (h && !h.querySelector(".ko-tag")) { var dt = h.querySelector(".mvc-dt"), tag = '<em class="ko-tag">已開賽</em>'; if (dt) dt.insertAdjacentHTML("afterend", tag); else h.insertAdjacentHTML("beforeend", tag); }   // 放在時間旁邊
      }
    });
  }
  run();
  setInterval(run, 60000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) run(); });   // 手機切回來馬上更新
})();

// 12/17 Tom（店員建議）：路單最新一顆的「點我」、標題旁「👆 點珠子看是哪一場」→ 客人點過任何一顆珠子，這支手機整站都不再出現
(function () {
  var K = "hub-bead-tapped", root = document.documentElement;
  try { if (localStorage.getItem(K)) root.classList.add("tapped"); } catch (e) { /* 無痕模式：每次都顯示 */ }
  document.addEventListener("click", function (e) {
    if (!(e.target.closest && e.target.closest(".ring[title], .bead[title]"))) return;
    root.classList.add("tapped-now");
    try { localStorage.setItem(K, "1"); } catch (e2) { /* 存不了就只在這頁有效 */ }
  });
})();

// 12/17 Tom：黃框「用哪一個盤口計算？」、珠子提示預設打開，客人收起來就記在這支手機（每一隊的頁面都收著），再打開也記住
//   頁面一出來的套用在 build_analysis.js 的 foldBox（緊接在框後面的小 script），這裡管之後的點擊
(function () {
  document.addEventListener("toggle", function (e) {
    var d = e.target;
    if (!d.matches || !d.matches("details.fold[data-fold]")) return;
    var k = "hub-fold-" + d.getAttribute("data-fold");
    try { if (d.open) localStorage.removeItem(k); else localStorage.setItem(k, "1"); } catch (x) { /* 無痕模式：只在這頁有效 */ }
  }, true);   // toggle 不會往上傳，要用捕捉階段
  // 12/30：單場頁收起來的（其他玩法、說明文字、賽程體力）＝預設收著，展開過就記住，之後每一場都自動展開
  document.addEventListener("toggle", function (e) {
    var d = e.target;
    if (!d.matches || !d.matches("details.xfold[data-xfold]")) return;
    var k = "hub-open-" + d.getAttribute("data-xfold");
    try { if (d.open) localStorage.setItem(k, "1"); else localStorage.removeItem(k); } catch (x) { /* 無痕模式 */ }
  }, true);
  document.addEventListener("click", function (e) {   // 框最下面的「收起來」：收完如果標題跑到畫面上面，捲回標題那一行
    var b = e.target.closest && e.target.closest("[data-fold-close]");
    if (!b) return;
    var d = b.closest("details.fold");
    if (!d) return;
    d.open = false;
    var hb = parseInt(getComputedStyle(document.documentElement).getPropertyValue("--hb"), 10) || 0;   // 上面停住的黑色列
    if (d.getBoundingClientRect().top < hb) d.scrollIntoView({ block: "start" });
  });
})();
