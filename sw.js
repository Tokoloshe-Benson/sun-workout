// 由 tools/build.mjs 產生 sw.js，請改 tools/sw.template.js。
const REV = '0.1.5-8d9e3dd5c744', SHELL = 'sf-shell-' + REV, MEDIA = 'sf-media', ART = 'sf-art';
const FILES = ["./","content/common.json","content/exercises-core-stretch.json","content/exercises-lower.json","content/exercises-upper.json","content/manifest.json","content/posture-issues.json","content/themes.json","css/Iansui-OFL.txt","css/Iansui.woff2","css/app.css","css/theme.css","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","index.html","js/app.js","js/backup.js","js/chart.js","js/content.js","js/db.js","js/device.js","js/media.js","js/model.js","js/session.js","js/store.js","js/timer.js","js/training.js","js/ui.js","manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
// 只清自己的舊外殼；影片、內容包、圖片不動
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('sf-shell-') && k !== SHELL) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  // 同網域的其他網站可能清掉我們的快取；開啟程式時檢查，缺了就整組補回
  if (e.data === 'REPAIR') e.waitUntil((async () => { const c = await caches.open(SHELL); if ((await c.keys()).length < FILES.length) await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))); })().catch(() => {}));
});
async function ranged(req) {
  const hit = await (await caches.open(MEDIA)).match(req.url); if (!hit) return new Response('', { status: 404 });
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || ''); if (!m || (!m[1] && !m[2])) return hit;
  const blob = await hit.blob(), size = blob.size;
  const start = m[1] ? +m[1] : Math.max(0, size - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (start >= size || start > end) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(start, end + 1), { status: 206, headers: { 'Content-Type': hit.headers.get('Content-Type') || 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const scope = new URL(self.registration.scope).pathname, path = u.pathname.slice(scope.length);
  if (path.startsWith('user-media/')) return e.respondWith(ranged(e.request));
  if (u.searchParams.has('check')) return; // 內容更新檢查一律走網路
  if (path.startsWith('media/')) return e.respondWith((async () => {
    if (/\.(mp4|webm)$/.test(path)) { const c = await caches.open(MEDIA); return await c.match(u.href) ? ranged(e.request) : fetch(e.request); }
    const c = await caches.open(ART), hit = await c.match(u.href); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok) { await c.put(u.href, r.clone()); const k = await c.keys(); if (k.length > 400) await c.delete(k[0]); } return r;
  })());
  // 外殼整組同版本，不混用新舊檔；新版由更新提示切換
  e.respondWith(caches.open(SHELL).then(async c => await c.match(e.request.mode === 'navigate' ? './index.html' : u.origin + u.pathname) || fetch(e.request)));
});
