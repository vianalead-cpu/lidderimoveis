// Rastreamento do site: Meta Pixel, Google Analytics 4 e Microsoft Clarity.
// Os IDs ficam em /config.js (window.LIDDER_RASTREIO). ID vazio = ferramenta
// desligada: nada é carregado nem enviado para ela.
// Nenhum dado pessoal (nome, telefone, e-mail) é enviado a essas ferramentas:
// só o código do imóvel, o preço e o tipo de ação.
//
// Uso nas páginas:  LIDDER_EVENTO('ver_imovel', { codigo, titulo, preco })
// Eventos: ver_imovel, abrir_formulario, marcar_opcao, lead, agendamento,
//          cadastro, whatsapp.
//
// Consentimento (aviso de cookies de /assets/comportamento.js): as ferramentas
// só são carregadas depois de "Aceitar". Eventos de antes ficam na fila e são
// enviados ao aceitar; com "Só o essencial" nada é carregado nem enviado.
(function () {
  var consent = '';
  try { consent = localStorage.getItem('lidder_consentimento') || ''; } catch (e) {}
  var fila = [];
  if (consent !== 'sim') {
    window.LIDDER_EVENTO = function (nome, d) { if (consent !== 'nao' && fila.length < 50) fila.push([nome, d]); };
    document.addEventListener('lidder:consentimento', function (e) {
      consent = e.detail;
      if (consent === 'sim') { ligar(); fila.forEach(function (x) { window.LIDDER_EVENTO(x[0], x[1]); }); }
      fila = [];
    });
    return;
  }
  ligar();

  function ligar() {
  var cfg = window.LIDDER_RASTREIO || {};
  var pixel = String(cfg.metaPixel || '').trim();
  var ga4 = String(cfg.ga4 || '').trim();
  var clarityId = String(cfg.clarity || '').trim();
  var debug = /[?&]debug_rastreio=1/.test(location.search);
  var log = function () { if (debug && window.console) console.log.apply(console, ['[rastreio]'].concat([].slice.call(arguments))); };

  var add = function (src) {
    var s = document.createElement('script'); s.async = true; s.src = src;
    (document.head || document.documentElement).appendChild(s);
  };

  // ── Meta Pixel ─────────────────────────────────────────
  if (/^\d{5,20}$/.test(pixel)) {
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', pixel);
    window.fbq('track', 'PageView');
    log('Meta Pixel ligado', pixel);
  } else pixel = '';

  // ── Google Analytics 4 ─────────────────────────────────
  if (/^G-[A-Z0-9]{4,20}$/i.test(ga4)) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ga4, debug ? { debug_mode: true } : {});
    add('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ga4));
    log('GA4 ligado', ga4);
  } else ga4 = '';

  // ── Microsoft Clarity ──────────────────────────────────
  if (/^[a-z0-9]{6,20}$/i.test(clarityId)) {
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    add('https://www.clarity.ms/tag/' + encodeURIComponent(clarityId));
    log('Clarity ligado', clarityId);
  } else clarityId = '';

  // Campanha que trouxe a pessoa (Clarity: filtrar gravações por anúncio).
  if (clarityId) {
    var p = new URLSearchParams(location.search);
    ['utm_source', 'utm_campaign', 'utm_content'].forEach(function (k) { if (p.get(k)) window.clarity('set', k, p.get(k).slice(0, 100)); });
  }

  var feitos = {};
  var item = function (d) {
    return { item_id: d.codigo || '', item_name: d.titulo || d.codigo || '', item_category: 'Imóvel', price: Number(d.preco) || 0, quantity: 1 };
  };
  var ids = function (d) { return d.codigos && d.codigos.length ? d.codigos : (d.codigo ? [d.codigo] : []); };

  // Tradução de cada evento do site para cada ferramenta.
  var MAPA = {
    ver_imovel: function (d) {
      if (pixel) window.fbq('track', 'ViewContent', { content_ids: ids(d), content_type: 'home_listing', content_name: d.titulo || '', value: Number(d.preco) || 0, currency: 'BRL' });
      if (ga4) window.gtag('event', 'view_item', { currency: 'BRL', value: Number(d.preco) || 0, items: [item(d)] });
      if (clarityId) window.clarity('set', 'imovel', d.codigo || '');
    },
    abrir_formulario: function (d) {
      if (pixel) window.fbq('trackCustom', 'AbrirFormulario', { content_ids: ids(d) });
      if (ga4) window.gtag('event', 'form_start', { form_id: d.formulario || 'agendar', imovel: d.codigo || '' });
    },
    marcar_opcao: function (d) {
      if (pixel) window.fbq('track', 'AddToWishlist', { content_ids: ids(d), content_type: 'home_listing' });
      if (ga4) window.gtag('event', 'add_to_wishlist', { currency: 'BRL', value: Number(d.preco) || 0, items: [item(d)] });
    },
    lead: function (d) {
      // eventID = protocolo do cadastro: permite deduplicar com a API de Conversões no futuro.
      var opt = d.protocolo ? { eventID: 'lead-' + d.protocolo } : undefined;
      if (pixel) window.fbq('track', 'Lead', { content_ids: ids(d), content_type: 'home_listing', value: Number(d.preco) || 0, currency: 'BRL' }, opt);
      if (ga4) window.gtag('event', 'generate_lead', { currency: 'BRL', value: Number(d.preco) || 0, lead_source: d.formulario || 'site', imovel: d.codigo || '' });
    },
    agendamento: function (d) {
      var opt = d.protocolo ? { eventID: 'schedule-' + d.protocolo } : undefined;
      if (pixel) window.fbq('track', 'Schedule', { content_ids: ids(d) }, opt);
      if (ga4) window.gtag('event', 'agendar_visita', { imovel: d.codigo || '', opcoes: ids(d).length, a_combinar: !!d.aCombinar });
    },
    cadastro: function (d) {
      var opt = d.protocolo ? { eventID: 'reg-' + d.protocolo } : undefined;
      if (pixel) window.fbq('track', 'CompleteRegistration', {}, opt);
      if (ga4) window.gtag('event', 'sign_up', { method: 'cadastro' });
    },
    whatsapp: function (d) {
      if (pixel) window.fbq('track', 'Contact', { content_ids: ids(d) });
      if (ga4) window.gtag('event', 'contato_whatsapp', { imovel: d.codigo || '' });
    }
  };

  // d.unico = chave para mandar o evento só uma vez por página.
  window.LIDDER_EVENTO = function (nome, d) {
    d = d || {};
    if (d.unico) { if (feitos[nome + ':' + d.unico]) return; feitos[nome + ':' + d.unico] = 1; }
    log(nome, d);
    try {
      if (MAPA[nome]) MAPA[nome](d);
      if (clarityId) window.clarity('event', nome);
    } catch (e) { log('falhou', e); }
  };
  }
})();
