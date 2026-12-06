// Service worker mínimo: só permite instalar o painel na tela do celular.
// Não guarda nada em cache (os dados dos clientes nunca ficam no aparelho).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
