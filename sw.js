/* Gospel Reading — 서비스 워커 */
var CACHE = 'gospel-reading-v1.83';
var FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k !== CACHE && (k.indexOf('gospel-plan-') === 0 || k.indexOf('gospel-reading-') === 0); })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return; // 성구 링크 등 외부 사이트는 건드리지 않음
  if (/\/config\.json$/.test(url.pathname)) {
    // 공유 설정: 네트워크 우선(항상 최신), 오프라인이면 마지막으로 받은 것
    e.respondWith(fetch(req).then(function (res) {
      if (res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, cp); }); }
      return res;
    }).catch(function () { return caches.match(req); }));
    return;
  }
  if (req.mode === 'navigate') {
    // 화면: 네트워크 우선(새로 배포한 파일·암호가 바로 반영), 오프라인이거나 4초 안에 응답이 없으면 저장본
    e.respondWith(new Promise(function (resolve) {
      var done = false;
      var finish = function (r) { if (!done && r) { done = true; resolve(r); } };
      var t = setTimeout(function () { caches.match('./index.html').then(finish); }, 4000);
      fetch(req).then(function (res) {
        clearTimeout(t);
        if (res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put('./index.html', cp); }); }
        finish(res);
      }).catch(function () {
        clearTimeout(t);
        caches.match('./index.html').then(function (r) { finish(r || Response.error()); });
      });
    }));
    return;
  }
  e.respondWith(caches.match(req).then(function (r) { return r || fetch(req); }));
});

