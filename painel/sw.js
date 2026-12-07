// Service worker do app MAX-Imob (Painel do Corretor).
// • Permite instalar o painel na tela do celular.
// • Recebe as notificações (Web Push). O aviso chega VAZIO: o app pergunta ao
//   sistema da Lidder o título curto daquele aparelho e mostra. Se não
//   conseguir, mostra um aviso genérico.
// • Não guarda nada em cache: os dados dos clientes nunca ficam no aparelho.
const VERSAO_SW = '2026-12-07.4';
self.window = self; // config.js escreve em window.*
try { importScripts('/config.js'); } catch (e) { /* sem config: aviso genérico */ }

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function buscarAvisos() {
  const ENDPOINT = self.LIDDER_ENDPOINT;
  const sub = await self.registration.pushManager.getSubscription();
  if (!ENDPOINT || !sub) return [];
  const r = await fetch(ENDPOINT, { method: 'POST', body: JSON.stringify({ acao: 'painel_push_ultimo', endpoint: sub.endpoint }) });
  const j = await r.json();
  return (j && j.ok && Array.isArray(j.avisos)) ? j.avisos : [];
}

self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let avisos = [];
    try { avisos = await buscarAvisos(); } catch (err) { /* rede fraca: genérico */ }
    if (!avisos.length) avisos = [{ t: 'MAX-Imob', c: 'Você tem novidades no Painel do Corretor.', u: '/painel/' }];
    for (const a of avisos.slice(-3)) {
      const u = /^\/[\w\-\/?=&#.%]*$/.test(a.u || '') ? a.u : '/painel/';
      await self.registration.showNotification(a.t || 'MAX-Imob', {
        body: a.c || '', icon: '/painel/icone-192.png', badge: '/painel/icone-192.png',
        tag: 'maximob-' + (a.em || Date.now()), renotify: true, data: { url: u }
      });
    }
    if (self.navigator && self.navigator.setAppBadge) { try { await self.navigator.setAppBadge(); } catch (err) { /* opcional */ } }
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/painel/', self.location.origin).href;
  e.waitUntil((async () => {
    const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of abertas) {
      if (c.url.startsWith(self.location.origin + '/painel/') && 'focus' in c) { try { await c.navigate(url); } catch (err) { /* mesma página */ } return c.focus(); }
    }
    return self.clients.openWindow(url);
  })());
});

// Inscrição trocada pelo navegador: o app reinscreve na próxima abertura.
self.addEventListener('pushsubscriptionchange', () => {});
