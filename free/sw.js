// sw.js — 分析網「放到手機桌面」用（build_analysis.js 產生，不要手改）
// 只做一件事：沒網路時顯示 offline.html。網頁一律從網路抓最新的（盤口每 2 小時在變，不能給舊的）。
// 12/11 Tom：「換頁要等很久，隊徽又隔幾秒才出來」→ 網頁主機（GitHub）從台灣連偶爾要等好幾秒 →
//   隊徽、圖片、CSS、JS（assets/ 底下）先拿手機裡存的（立刻出來），背景再跟主機要新的換掉；第一次看到的照常從網路抓、順便存起來
//   網頁本身照舊每次跟主機要最新的（盤口每 2 小時在變，不能給舊的）
const V = "hfa-pwa-3", A = "hfa-assets-1", KEEP = ["offline.html", "assets/img/icon-192.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(KEEP)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k !== A).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.mode === "navigate") {
    // 12/09：網頁主機叫手機把每一頁留 10 分鐘（Cache-Control max-age=600）→ 剛更新完 Tom 手機還是舊版。
    //   網頁一律回主機確認有沒有新的（cache: no-cache；沒變的話主機只回「沒變」）
    e.respondWith(fetch(r, { cache: "no-cache" }).catch(() => caches.match("offline.html")));
    return;
  }
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin || !u.pathname.includes("/assets/")) return;
  e.respondWith(caches.open(A).then((c) => c.match(r).then((hit) => {
    const net = fetch(r).then((res) => {
      if (res.ok) {
        c.put(r, res.clone());
        // CSS／JS 網址帶版本號（?v=）：存新版時把同一個檔的舊版刪掉，手機裡不會越堆越多
        if (u.search) c.keys().then((ks) => ks.forEach((k) => { const x = new URL(k.url); if (x.pathname === u.pathname && k.url !== r.url) c.delete(k); }));
      }
      return res;
    }).catch(() => hit || Response.error());
    if (hit) { e.waitUntil(net.then(() => {}, () => {})); return hit; }
    return net;
  })));
});
