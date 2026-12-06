// 版本號：每次部署新版前改這個字串，所有已安裝的玩家都會自動更新
const CACHE_NAME = 'tetris-battle-v1.0.32';

const ASSETS_TO_CACHE = [
  './',
  'index.html',
  'manifest.json',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];

// 1. 安裝：預先快取（cache:'reload' 繞過 GitHub Pages 的 HTTP 快取，確保抓到最新檔）
//    直接 skipWaiting：新版下載完立刻接管，頁面會自動重新整理（對戰中則等結束後）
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

// 2. 啟用：刪除舊版快取並接管所有頁面
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 3. 攔截請求
//    頁面（HTML）：網路優先，連得上就拿最新版，離線才用快取
//    其他檔案（圖示、manifest）：快取優先
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (isPage) {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put('index.html', copy)); }
        return res;
      }).catch(() => caches.match('index.html').then(hit => hit || caches.match('./')))
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});

// 4. 頁面可以詢問目前版本（顯示在首頁下方）
self.addEventListener('message', event => {
  if (event.data === 'GET_VERSION' && event.source) event.source.postMessage({ version: CACHE_NAME });
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
