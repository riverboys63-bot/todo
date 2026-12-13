// 앱 파일을 휴대폰에 저장해 두고, 인터넷이 없어도 저장본으로 열어요.
// 앱을 고친 뒤 다시 올릴 때는 아래 버전 숫자를 올려 주세요.
const CACHE = 'todo-pwa-v2';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const FB = 'https://www.gstatic.com/firebasejs/11.0.2/';
const LIBS = ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => FB + f);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
    // 연동 기능 파일도 받아 둠(실패해도 앱 설치는 계속)
    await Promise.all(LIBS.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)).catch(() => {})));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url;
  // 연동 기능 파일: 저장본 우선
  if (url.startsWith(FB)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(url);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(url, res.clone());
      return res;
    }));
    return;
  }
  if (new URL(url).origin !== location.origin) return;
  // 앱 파일: 저장본을 먼저 보여 주고, 인터넷이 되면 뒤에서 새 버전으로 바꿔 둠
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(res => {
      if (res && res.ok) c.put(e.request, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || (e.request.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
