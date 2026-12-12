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
