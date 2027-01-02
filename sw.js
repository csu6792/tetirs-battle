// 版本號：每次部署新版前改這個字串，所有已安裝的玩家都會自動更新
const CACHE_NAME = 'tetris-battle-v1.961';

const ASSETS_TO_CACHE = [
  './',
  'index.html',
  'manifest.json',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];

// 只快取完整成功的回應（排除 206 部分內容），並吞掉寫入錯誤
const safePut = (key, res) => {
  if (!res || res.status !== 200) return;
  caches.open(CACHE_NAME).then(c => c.put(key, res)).catch(() => {});
};

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(
        ASSETS_TO_CACHE.map(file =>
          cache.add(new Request(file, { cache: 'reload' })).catch(err => console.log('cache fail:', file, err))
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // 音樂等 Range 請求（會回 206）直接交給瀏覽器，不經快取
  if (req.headers.has('range')) return;

  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (isPage) {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).then(res => {
        safePut('index.html', res.clone());
        return res;
      }).catch(() => caches.match('index.html').then(hit => hit || caches.match('./')))
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      safePut(req, res.clone());
      return res;
    }))
  );
});

self.addEventListener('message', event => {
  if (event.data === 'GET_VERSION' && event.source) event.source.postMessage({ version: CACHE_NAME });
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
