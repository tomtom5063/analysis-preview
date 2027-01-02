// pwa.js — 分析網「放到手機桌面」（2026-12-08 Tom：學同業教客人把網站放到桌面，像 App 一樣）
//   頂部橫幅（手機、還沒放到桌面、14 天內沒按過 ×）＋頁尾「放到手機桌面」＋引導框
//   安卓 Chrome：瀏覽器給的「安裝」視窗（一鍵）；iPhone：圖解 Safari「分享 → 加入主畫面 → 新增」
//   LINE／Facebook 內建瀏覽器放不了桌面 → 請客人改用手機瀏覽器打開（LINE 的網址加 openExternalBrowser=1 會直接跳出去）
//   service worker（sw.js）只負責「沒網路時顯示提示頁」
(function () {
  var ua = navigator.userAgent || "";
  var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var isLine = /\bLine\//i.test(ua);
  var inApp = isLine || /FBAN|FBAV|FB_IAB|Instagram|MicroMessenger/i.test(ua);
  var mobile = isIOS || isAndroid;
  var KEY = "hfa_pwa_x", DAYS = 14;
  var bar = document.getElementById("pwaBar"), guide = document.getElementById("pwaGuide"), deferred = null;

  function ga(name, params) { try { if (window.gtag) window.gtag("event", name, params || {}); } catch (e) { /* 沒有 GA 就算了 */ } }
  function kind() {
    if (inApp) return "inapp";
    if (isIOS) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? "ios-other" : "ios";
    if (isAndroid) return "android";
    return "desktop";
  }

  // service worker：https（或本機測試）才註冊；網站根目錄＝這支 pwa.js 往上兩層（assets/pwa.js）
  var me = document.currentScript && document.currentScript.src;
  if (me && "serviceWorker" in navigator && (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    var root = me.replace(/assets\/pwa\.js(\?.*)?$/, "");
    // updateViaCache none：檢查 sw.js 有沒有新版時不吃手機快取（12/09 改成網頁一律回主機確認，要讓手機馬上換到新版）
    navigator.serviceWorker.register(root + "sw.js", { scope: root, updateViaCache: "none" }).catch(function () { /* 註冊失敗不影響看網站 */ });
  }

  // 從桌面圖示打開的（每次打開記一次）
  if (standalone) {
    try { if (!sessionStorage.getItem("hfa_pwa_open")) { sessionStorage.setItem("hfa_pwa_open", "1"); ga("pwa_open"); } } catch (e) { ga("pwa_open"); }
  }

  function dismissed() { try { return Date.now() - (+localStorage.getItem(KEY) || 0) < DAYS * 864e5; } catch (e) { return false; } }
  // 12/13 agy：第一次來，頂部橫幅＋跑馬燈＋底部按鈕吃掉首屏一大半 → 頂部橫幅改成「第二次來」才出現（這次瀏覽開始前就來過）
  //   頁尾的「放到手機桌面」第一次來照樣有
  function returning() {
    try {
      var r = sessionStorage.getItem("hfa_ret");
      if (r == null) { r = localStorage.getItem("hfa_seen") ? "1" : "0"; sessionStorage.setItem("hfa_ret", r); localStorage.setItem("hfa_seen", String(Date.now())); }
      return r === "1";
    } catch (e) { return false; }
  }
  function refresh() {
    if (standalone) return;   // 已經是從桌面打開的，什麼都不用顯示
    var can = mobile;   // 電腦版 Chrome 也能安裝，但按鈕寫的是「放到手機桌面」→ 只在手機出現
    [].forEach.call(document.querySelectorAll(".f-pwa[data-pwa-open]"), function (b) { b.hidden = !can; });
    if (bar && mobile && !dismissed() && returning()) { if (bar.hidden) ga("pwa_bar_show", { os: kind() }); bar.hidden = false; }
  }
  function hideBar(save) {
    if (bar) bar.hidden = true;
    if (save) { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* 無痕模式存不了，只在這頁有效 */ } }
  }
  function openGuide(k) {
    if (!guide) return;
    [].forEach.call(guide.querySelectorAll("[data-os]"), function (s) { s.hidden = s.getAttribute("data-os") !== k; });
    var po = document.getElementById("pgOpen");
    if (po && k === "inapp" && isLine) {
      try { var u = new URL(location.href); u.searchParams.set("openExternalBrowser", "1"); po.href = u.toString(); po.hidden = false; } catch (e) { po.hidden = true; }
    }
    guide.hidden = false;
    var x = document.getElementById("pgX");
    if (x) x.focus();
  }
  function closeGuide() { if (guide) guide.hidden = true; }

  // 安卓 Chrome（電腦版 Chrome 也有）：瀏覽器判定可以安裝時給這個事件 → 先存起來，按「放到桌面」才跳安裝視窗
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; refresh(); });
  window.addEventListener("appinstalled", function () { ga("pwa_installed", { os: kind() }); hideBar(true); deferred = null; });

  document.addEventListener("click", function (e) {
    var t = e.target;
    var b = t.closest && t.closest("[data-pwa-open]");
    if (b) {
      e.preventDefault();
      var k = kind();
      ga("pwa_click", { os: k, btn: b.classList.contains("pwa-go") ? "bar" : "footer", prompt: deferred && !inApp ? 1 : 0 });
      if (deferred && !inApp) {
        var d = deferred;
        d.prompt();
        d.userChoice.then(function (c) { ga("pwa_prompt", { outcome: c.outcome }); if (c.outcome === "accepted") hideBar(true); });
        deferred = null;   // 安裝視窗只能叫一次；之後再按就改顯示圖解
        return;
      }
      openGuide(k);
      return;
    }
    if (t.id === "pwaX") { hideBar(true); ga("pwa_dismiss"); return; }
    if (t.id === "pgX" || t === guide) closeGuide();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && guide && !guide.hidden) closeGuide(); });

  refresh();
})();
