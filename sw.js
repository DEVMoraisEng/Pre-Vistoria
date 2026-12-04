// sw.js — Service Worker para Vistoria Morais Engenharia
// Versão: incrementar aqui força atualização do cache em todos os dispositivos
const CACHE = 'vistoria-morais-v6';   // v4 (04/12/26, nuvem): login do Acesso vencido leva ao login, não à cópia velha

// Todos os arquivos que compõem o app
const ARQUIVOS = [
  './vistoria_reparo.html',
  './manifest.json'
];

// ── INSTALL: baixa e armazena todos os arquivos no cache ──
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ARQUIVOS))
  );
  // Ativa imediatamente sem esperar o SW anterior terminar
  self.skipWaiting();
});

// ── ACTIVATE: remove caches antigos de versões anteriores ──
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ── FETCH: serve do cache, busca na rede só se necessário ──
self.addEventListener('fetch', e => {
  // Ignora requisições que não são GET
  if (e.request.method !== 'GET') return;

  // NAVEGAÇÃO: rede primeiro. Com o login do Acesso vencido a rede responde redirecionamento e ele passa direto (a pessoa
  // chega ao login); só falha de rede (ou rede parada por 4 s) abre a cópia guardada. O trabalho da pessoa fica no aparelho.
  if (e.request.mode === 'navigate') {
    const copia = () => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./vistoria_reparo.html'));
    e.respondWith(new Promise(resolve => {
      const t = setTimeout(() => copia().then(r => { if (r) resolve(r); }), 4000);
      fetch(new Request(e.request, { cache: 'no-cache' })).then(r => { clearTimeout(t); resolve(r); }).catch(() => { clearTimeout(t); copia().then(r => resolve(r || Response.error())); });
    }));
    return;
  }

  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached; // Serve do cache (offline ou não)

      // Se não está no cache, tenta buscar na rede e armazena
      return fetch(e.request)
        .then(response => {
          if (!response || response.status !== 200 || response.type !== 'basic' || response.redirected) {
            return response;
          }
          const responseClone = response.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, responseClone));
          return response;
        })
        .catch(() => {
          // Offline e não está no cache: retorna a página principal como fallback
          return caches.match('./vistoria_reparo.html');
        });
    })
  );
});
