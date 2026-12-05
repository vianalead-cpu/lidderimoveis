// Comportamento do visitante na página (dado próprio da Lídder, não vai para
// Meta/Google/Microsoft). Serve para o MAX ler o que o cliente MOSTRA
// navegando: tempo em cada parte, fotos, rolagem, cliques e não-cliques,
// retornos, origem, aparelho e cidade aproximada.
//
// Consentimento (aviso de cookies no rodapé):
//   'sim'  → guarda no aparelho (para contar retornos), busca a cidade
//            aproximada e manda um resumo anônimo da visita para a aba VISITAS.
//   'nao'  → nada é coletado.
//   sem escolha → só conta em memória e o resumo vai junto com o formulário,
//            cujo texto de autorização cita a navegação.
// Nunca é guardado: texto digitado, IP, GPS, gravação de tela.
//
// Uso nas páginas:
//   <section data-cz="fotos">…   parte da página cujo tempo é medido
//   <button data-cz-clique="whatsapp">  botão cujo clique/não-clique é medido
//   LIDDER_CZ.imovel('EXE-01')  LIDDER_CZ.foto('EXE-01', 0)
//   LIDDER_CZ.marco('abriu_formulario')  LIDDER_CZ.resposta('quemVaiMorar', [...])
//   LIDDER_CZ.resumo()  → objeto compacto para enviar com o cadastro
(function () {
  'use strict';
  var CH_CONS = 'lidder_consentimento';
  var CH_DADOS = 'lidder_cz_v1';
  var NOVA_VISITA_MS = 30 * 60 * 1000;
  var MAX_VISITAS = 15;
  var INATIVO_MS = 30000;
  var debug = /[?&]debug_rastreio=1/.test(location.search);
  var log = function () { if (debug && window.console) console.log.apply(console, ['[comportamento]'].concat([].slice.call(arguments))); };
  var agora = function () { return Date.now(); };

  function lerLS(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravarLS(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function apagarLS(k) { try { localStorage.removeItem(k); } catch (e) {} }

  var consent = lerLS(CH_CONS) || ''; // 'sim' | 'nao' | ''
  if (consent === 'nao') {
    // Sem coleta: API vazia para as páginas não quebrarem.
    window.LIDDER_CZ = { consentimento: function () { return 'nao'; }, visitante: function () { return ''; }, imovel: function () {}, foto: function () {},
      marco: function () {}, resposta: function () {}, respostas: function () { return {}; }, cadastrou: function () {}, resumo: function () { return { semConsentimento: true }; } };
    return;
  }
  var id = function (p) { return p + '-' + agora().toString(36) + Math.random().toString(36).slice(2, 8); };

  // ── Dados (no aparelho só com consentimento) ───────────
  var dados = null;
  if (consent === 'sim') { try { dados = JSON.parse(lerLS(CH_DADOS) || 'null'); } catch (e) { dados = null; } }
  if (!dados || !dados.v) dados = { v: id('v'), criado: agora(), visitas: [], respostas: {}, cadastros: [] };

  // Recarregou a página (F5 / puxar para atualizar) = começa do zero (pedido do Leo,
  // 2026-12-05): apaga as respostas marcadas e os dados de navegação desta visita.
  // Fica só o identificador do aparelho e o resumo leve das visitas anteriores
  // (quantas, quando, de onde veio, tempo e imóveis), para saber que o cliente voltou.
  var recarregou = false;
  try {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    recarregou = nav ? nav.type === 'reload' : !!(performance.navigation && performance.navigation.type === 1);
  } catch (e) {}
  function zerarVisita(v) {
    v.ativoMs = 0; v.imoveis = []; v.secoes = {}; v.rolagem = 0; v.reviu = {}; v.cliques = {}; v.vistos = {}; v.fotos = {}; v.campos = {};
    v.marcos = v.marcos && v.marcos.enviouCadastro ? { enviouCadastro: true } : {};
  }
  function enxugarVisita(v) {
    if (v.leve) return;
    var m = v.marcos || {};
    v.secoes = {}; v.reviu = {}; v.cliques = {}; v.vistos = {}; v.fotos = {}; v.campos = {}; v.rolagem = 0;
    v.marcos = {}; if (m.abriu_formulario) v.marcos.abriu_formulario = true; if (m.enviouCadastro) v.marcos.enviouCadastro = true;
    v.leve = true;
  }

  var ultima = dados.visitas[dados.visitas.length - 1];
  var visita;
  if (ultima && agora() - (ultima.fim || ultima.ini) < NOVA_VISITA_MS) {
    visita = ultima;
    // Mesma visita (conta como 1 só), mas recarregada: zera o que foi medido e marcado.
    if (recarregou) { zerarVisita(visita); dados.respostas = {}; }
  } else {
    // Visita nova: as anteriores ficam só como resumo leve e nada vem marcado.
    dados.visitas.forEach(enxugarVisita);
    dados.respostas = {};
    visita = { id: id('s'), ini: agora(), fim: agora(), ativoMs: 0, paginas: [], imoveis: [], secoes: {}, rolagem: 0,
               reviu: {}, cliques: {}, vistos: {}, fotos: {}, campos: {}, marcos: {}, origem: origem_() };
    dados.visitas.push(visita);
    if (dados.visitas.length > MAX_VISITAS) dados.visitas = dados.visitas.slice(-MAX_VISITAS);
  }
  var pagina = location.pathname.replace(/\/index\.html$/, '/') || '/';
  if (visita.paginas.indexOf(pagina) < 0 && visita.paginas.length < 12) visita.paginas.push(pagina);

  function salvar() {
    visita.fim = agora();
    if (consent === 'sim') gravarLS(CH_DADOS, JSON.stringify(dados));
  }

  // ── Origem do acesso ─────────────────────────────────
  function origem_() {
    var p = new URLSearchParams(location.search);
    var ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch (e) {}
    if (ref && ref === location.hostname.replace(/^www\./, '')) ref = '';
    var ua = navigator.userAgent || '';
    var site = /google\./.test(ref) ? 'Google' : /instagram/.test(ref) || /Instagram/.test(ua) ? 'Instagram'
      : /facebook|fb\.com/.test(ref) || /FBAN|FBAV|FB_IAB/.test(ua) ? 'Facebook' : /whatsapp|wa\.me/.test(ref) || /WhatsApp/.test(ua) ? 'WhatsApp'
      : /bing\./.test(ref) ? 'Bing' : /youtube/.test(ref) ? 'YouTube' : /lidderimobiliaria/.test(ref) ? 'Site da Lídder' : ref ? ref : 'Direto';
    return {
      site: site.slice(0, 60),
      utm_source: (p.get('utm_source') || '').slice(0, 60),
      utm_campaign: (p.get('utm_campaign') || '').slice(0, 100),
      utm_content: (p.get('utm_content') || '').slice(0, 100),
      anuncio: !!(p.get('fbclid') || p.get('gclid') || p.get('utm_source'))
    };
  }

  // ── Aparelho ─────────────────────────────────────────
  function dispositivo_() {
    var ua = navigator.userAgent || '';
    var tablet = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var tipo = tablet ? 'Tablet' : /Mobi|iPhone|Android/.test(ua) ? 'Celular' : 'Computador';
    var sistema = /iPhone|iPad|iPod/.test(ua) || (tablet && /Macintosh/.test(ua)) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
      : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Outro';
    var nav = /Instagram/.test(ua) ? 'Instagram (navegador do app)' : /FBAN|FBAV|FB_IAB/.test(ua) ? 'Facebook (navegador do app)'
      : /WhatsApp/.test(ua) ? 'WhatsApp' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Edg\//.test(ua) ? 'Edge'
      : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Outro';
    var con = navigator.connection || {};
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    return {
      tipo: tipo, sistema: sistema, navegador: nav,
      tela: (screen.width || 0) + 'x' + (screen.height || 0),
      idioma: (navigator.language || '').slice(0, 10), fuso: tz.slice(0, 40),
      conexao: con.type === 'wifi' ? 'Wi-Fi' : con.type === 'cellular' ? 'Dados móveis' : (con.effectiveType || '').toUpperCase()
    };
  }

  // ── Cidade aproximada (só com consentimento; o IP não é guardado) ──
  function buscarCidade() {
    if (consent !== 'sim' || !window.fetch) return;
    if (dados.geo && agora() - dados.geo.em < 7 * 864e5) return;
    fetch('https://get.geojs.io/v1/ip/geo.json').then(function (r) { return r.json(); }).then(function (g) {
      dados.geo = { cidade: String(g.city || '').slice(0, 60), uf: String(g.region || '').slice(0, 40), pais: String(g.country_code || '').slice(0, 4), em: agora() };
      salvar(); log('cidade', dados.geo);
    }).catch(function () {});
  }

  // ── Tempo ativo (aba visível + mexeu nos últimos 30 s) e por parte da página ──
  var ultimoMovimento = agora();
  ['scroll', 'click', 'keydown', 'touchstart', 'mousemove'].forEach(function (ev) {
    window.addEventListener(ev, function () { ultimoMovimento = agora(); }, { passive: true, capture: true });
  });
  var visiveis = {};    // data-cz → razão de visibilidade
  var fotoAtual = null; // 'COD#i'
  var observador = 'IntersectionObserver' in window ? new IntersectionObserver(function (itens) {
    itens.forEach(function (it) {
      var nome = it.target.getAttribute('data-cz');
      if (nome) {
        // Parte visível de verdade: metade dela ou metade da tela.
        var alto = it.boundingClientRect.height, tela = window.innerHeight || 1;
        var vis = it.intersectionRect.height;
        if (it.isIntersecting && (vis >= alto * 0.5 || vis >= tela * 0.5)) visiveis[nome] = 1; else delete visiveis[nome];
      }
      var cl = it.target.getAttribute('data-cz-clique');
      if (cl) {
        if (it.isIntersecting) it.target.__czDesde = it.target.__czDesde || agora();
        else if (it.target.__czDesde) {
          if (agora() - it.target.__czDesde > 2000) visita.vistos[cl] = 1;
          it.target.__czDesde = 0;
        }
      }
    });
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] }) : null;
  var observados = typeof WeakSet === 'function' ? new WeakSet() : null;
  function observarNovos() {
    if (!observador) return;
    document.querySelectorAll('[data-cz],[data-cz-clique]').forEach(function (el) {
      if (observados && observados.has(el)) return;
      if (observados) observados.add(el);
      observador.observe(el);
    });
  }
  // Parte da página em foco AGORA: só uma por segundo (a que está no meio da tela,
  // ou o formulário quando o cliente está digitando nele). Antes, todas as partes
  // visíveis contavam ao mesmo tempo e, no computador, o tempo ficava inflado.
  function secaoEmFoco() {
    // Formulário aberto por cima da página (folha no celular): conta para ele.
    var aberto = document.querySelector('[data-cz].aberta, [data-cz][role="dialog"]:not([hidden])');
    if (aberto) return aberto.getAttribute('data-cz');
    var ae = document.activeElement;
    var f = ae && ae !== document.body && ae.closest && ae.closest('[data-cz]');
    if (f && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return f.getAttribute('data-cz');
    var w = window.innerWidth || 1, h = window.innerHeight || 1, xs = [0.5, 0.33, 0.7];
    for (var i = 0; i < xs.length; i++) {
      var el = document.elementFromPoint(w * xs[i], h * 0.45);
      var s = el && el.closest && el.closest('[data-cz]');
      if (s) return s.getAttribute('data-cz');
    }
    return Object.keys(visiveis)[0] || null;
  }
  function tique() {
    // Ativo = aba visível, janela em foco e mexeu nos últimos 30 s.
    if (document.hidden || agora() - ultimoMovimento > INATIVO_MS) return;
    if (document.hasFocus && !document.hasFocus()) return;
    visita.ativoMs += 1000;
    var foco = secaoEmFoco();
    if (foco) visita.secoes[foco] = (visita.secoes[foco] || 0) + 1;
    if (fotoAtual && visiveis.fotos) visita.fotos[fotoAtual] = (visita.fotos[fotoAtual] || 0) + 1;
    // Botão visível há mais de 2 s conta como "visto".
    document.querySelectorAll('[data-cz-clique]').forEach(function (el) {
      if (el.__czDesde && agora() - el.__czDesde > 2000) visita.vistos[el.getAttribute('data-cz-clique')] = 1;
    });
    if (visita.ativoMs % 5000 === 0) salvar();
  }
  setInterval(tique, 1000);

  // ── Rolagem: profundidade e "voltou para rever" ─────────
  var maiorY = 0, subida = 0, ultimoY = window.scrollY || 0, timerParou = null;
  window.addEventListener('scroll', function () {
    var y = window.scrollY || 0;
    var alto = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var pct = Math.min(100, Math.round(y / alto * 100));
    if (pct > visita.rolagem) visita.rolagem = pct;
    if (y > maiorY) maiorY = y;
    if (y < ultimoY) subida += ultimoY - y; else if (y > ultimoY + 50) subida = 0;
    ultimoY = y;
    clearTimeout(timerParou);
    timerParou = setTimeout(function () {
      if (subida > 400) {
        var alvo = secaoEmFoco();
        if (alvo) { visita.reviu[alvo] = (visita.reviu[alvo] || 0) + 1; log('voltou para', alvo); }
      }
      subida = 0;
    }, 400);
  }, { passive: true });

  // ── Cliques ────────────────────────────────────────────
  // Nome legível para cada clique (o MAX e o Funil leem estes nomes). Botões com
  // data-cz-clique usam o próprio nome; os demais seguem a tabela abaixo. O que
  // não tem nome claro não é registrado (antes entrava "›", "avancar", "qui10/129…").
  var NOMES_POR_ID = {
    avancar: 'formulário: avançar', voltar: 'formulário: voltar', fechar: 'formulário: fechar',
    enviar: 'agendar: enviar pedido', 'tentar-de-novo': 'tentar carregar de novo',
    'link-voltar': 'agendar: voltar às opções', 'link-mais': 'agendar: ver mais opções',
    'desmarcar-todas': 'desmarcar_todas', 'incluir-anuncio': 'agendar: incluir o imóvel do anúncio'
  };
  function textoDe(el) { return (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' '); }
  function nomeDoClique(el) {
    var n = el.getAttribute('data-cz-clique');
    if (n) return n;
    if (el.id && NOMES_POR_ID[el.id]) return NOMES_POR_ID[el.id];
    var c = el.classList;
    if (c.contains('ag-dia')) return 'agenda: escolheu o dia';
    if (c.contains('ag-hora')) return 'agenda: escolheu o horário';
    if (c.contains('ag-combinar')) return 'agenda: vou combinar com o corretor';
    if (c.contains('seta')) return 'outras opções: ' + (c.contains('ant') ? 'foto anterior' : 'próxima foto');
    if (el.hasAttribute('data-remover')) return 'agendar: remover opção';
    if (el.hasAttribute('data-ver-opcoes-sucesso')) return 'após o envio: ver outras opções';
    if (el.hasAttribute('data-pref')) return 'comparação: prefiro este';
    if (el.hasAttribute('data-ver')) return 'o que faltou: ver outras opções';
    if (el.hasAttribute('data-fechar') || el.hasAttribute('data-ok') || c.contains('x')) return 'fechar janela';
    if (c.contains('brand')) return 'logo';
    if (c.contains('voltar-site')) return 'voltar ao site';
    if (c.contains('mais-link')) return 'agendar: ver mais opções';
    var t = textoDe(el);
    if (el.closest('.cz-sair') && c.contains('cz-chip')) return 'o que faltou: ' + t;
    if (c.contains('chip-op') || el.closest('form')) return t ? 'formulário: ' + t : '';
    if (c.contains('prio') && el.dataset.valor) return 'agendar importa: ' + el.dataset.valor;
    if (el.tagName === 'A' && /privacidade/.test(el.getAttribute('href') || '')) return 'política de privacidade';
    if (el.tagName === 'A' && /cadastro/.test(el.getAttribute('href') || '')) return 'procura outro tipo de imóvel';
    // Sem nome claro (só símbolo, número ou vazio): não registra.
    if (!t || t.length < 3 || /^[^a-zA-ZÀ-ú]*$/.test(t) || /\d+\/\d+/.test(t)) return '';
    return t.slice(0, 40);
  }
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('[data-cz-clique],button,a,summary');
    if (!el || el.closest('#cz-aviso')) return;
    var nome = nomeDoClique(el);
    if (!nome) return;
    nome = nome.slice(0, 50);
    var k = Object.keys(visita.cliques);
    if (visita.cliques[nome] || k.length < 60) visita.cliques[nome] = (visita.cliques[nome] || 0) + 1;
    ultimoMovimento = agora();
    salvar();
  }, true);

  // ── Formulário: tempo e correções por campo (nunca o que foi digitado) ──
  var focoDesde = {};
  document.addEventListener('focusin', function (e) {
    var el = e.target; if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    if (el.type === 'hidden' || el.id === 'website') return;
    focoDesde[el.id || el.name] = agora();
  });
  document.addEventListener('focusout', function (e) {
    var el = e.target, k = el && (el.id || el.name); if (!k || !focoDesde[k]) return;
    var c = visita.campos[k] = visita.campos[k] || { seg: 0, correcoes: 0 };
    c.seg += Math.round((agora() - focoDesde[k]) / 1000); delete focoDesde[k];
  });
  document.addEventListener('input', function (e) {
    var el = e.target, k = el && (el.id || el.name); if (!k || el.id === 'website') return;
    if (e.inputType && e.inputType.indexOf('delete') === 0) {
      var c = visita.campos[k] = visita.campos[k] || { seg: 0, correcoes: 0 };
      c.correcoes++;
    }
  });

  // ── Saída: resumo anônimo para a aba VISITAS (só com consentimento) ──
  var ultimoEnvio = 0;
  function enviarVisita(forcar) {
    salvar();
    if (consent !== 'sim' || !window.LIDDER_ENDPOINT || !navigator.sendBeacon) return;
    if (visita.ativoMs < 5000) return;
    if (!forcar && agora() - ultimoEnvio < 20000) return;
    ultimoEnvio = agora();
    var corpo = JSON.stringify({ acao: 'visita', visitante: dados.v, visita: visitaCompacta(visita), dispositivo: dispositivo_(),
      local: dados.geo ? { cidade: dados.geo.cidade, uf: dados.geo.uf, pais: dados.geo.pais } : null,
      numeroDaVisita: dados.visitas.length, respostas: dados.respostas, idCadastro: dados.cadastros[dados.cadastros.length - 1] || '' });
    if (corpo.length > 12000) return;
    try { navigator.sendBeacon(window.LIDDER_ENDPOINT, new Blob([corpo], { type: 'text/plain' })); log('visita enviada', corpo.length); } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) enviarVisita(false); });
  window.addEventListener('pagehide', function () { enviarVisita(true); });

  // ── Resumos ───────────────────────────────────────────
  var DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  function quando(ts) { var d = new Date(ts); return DIAS[d.getDay()] + ' ' + d.getHours() + 'h'; }
  function topo(obj, n) {
    return Object.keys(obj || {}).sort(function (a, b) { return obj[b] - obj[a]; }).slice(0, n)
      .reduce(function (o, k) { o[k] = obj[k]; return o; }, {});
  }
  // Mapa de TODOS os botões e partes que abrem/fecham na página: o que foi
  // clicado, o que foi visto e não clicado e o que nem chegou a aparecer.
  // A falta de interação também é sinal (pedido do Leo).
  function nomesNaPagina() {
    var n = [];
    document.querySelectorAll('[data-cz-clique]').forEach(function (el) {
      var k = el.getAttribute('data-cz-clique'); if (k && n.indexOf(k) < 0 && n.length < 80) n.push(k);
    });
    return n;
  }
  function ocultasNaPagina(cliques) {
    var o = {};
    document.querySelectorAll('[aria-expanded][data-cz-clique]').forEach(function (el) {
      var k = el.getAttribute('data-cz-clique');
      // Escondido sem ter sido aberto = não se aplica a este imóvel.
      if (el.hidden && el.getAttribute('aria-expanded') !== 'true') return;
      o[k] = el.getAttribute('aria-expanded') === 'true' || !!cliques[k] ? 'abriu' : 'não abriu';
    });
    document.querySelectorAll('details > summary[data-cz-clique]').forEach(function (el) {
      var k = el.getAttribute('data-cz-clique');
      o[k] = el.parentNode.open || !!cliques[k] ? 'abriu' : 'não abriu';
    });
    return o;
  }
  function mapaInteracoes(cliques, vistos) {
    var todos = nomesNaPagina(), m = { clicou: [], viuENaoClicou: [], naoChegouAVer: [] };
    Object.keys(cliques).forEach(function (k) { if (/^[a-z_]|^faq: /.test(k) || todos.indexOf(k) >= 0) m.clicou.push(k + (cliques[k] > 1 ? ' (' + cliques[k] + 'x)' : '')); });
    todos.forEach(function (k) {
      if (cliques[k]) return;
      (vistos[k] ? m.viuENaoClicou : m.naoChegouAVer).push(k);
    });
    m.secoesOcultas = ocultasNaPagina(cliques);
    m.totalDeBotoes = todos.length;
    return m;
  }

  function visitaCompacta(v) {
    return {
      id: v.id, inicio: new Date(v.ini).toISOString(), quando: quando(v.ini), ativoSeg: Math.round(v.ativoMs / 1000),
      origem: v.origem, paginas: v.paginas, imoveis: v.imoveis, secoesSeg: topo(v.secoes, 12), rolagemPct: v.rolagem,
      voltouPara: v.reviu, cliques: topo(v.cliques, 20), viuSemClicar: Object.keys(v.vistos).filter(function (k) { return !v.cliques[k]; }).slice(0, 15),
      fotosSeg: topo(v.fotos, 8), marcos: v.marcos,
      interacoes: v === visita ? mapaInteracoes(v.cliques, v.vistos) : undefined
    };
  }
  function somar(campo) {
    var t = {};
    dados.visitas.forEach(function (v) { Object.keys(v[campo] || {}).forEach(function (k) { t[k] = (t[k] || 0) + v[campo][k]; }); });
    return t;
  }

  window.LIDDER_CZ = {
    consentimento: function () { return consent; },
    visitante: function () { return dados.v; },
    imovel: function (cod) { cod = String(cod || '').slice(0, 20); if (cod && visita.imoveis.indexOf(cod) < 0 && visita.imoveis.length < 20) { visita.imoveis.push(cod); salvar(); } },
    foto: function (cod, i) { fotoAtual = String(cod || '') + '#' + (Number(i) + 1); },
    marco: function (nome, valor) {
      nome = String(nome).slice(0, 40);
      if (nome === 'passo') { visita.marcos.passoMax = Math.max(visita.marcos.passoMax || 0, Number(valor) || 0); }
      else visita.marcos[nome] = valor === undefined ? true : valor;
      salvar();
    },
    resposta: function (chave, valor) {
      dados.respostas[String(chave).slice(0, 40)] = valor;
      visita.marcos['respondeu_' + String(chave).slice(0, 30)] = true;
      salvar(); log('resposta', chave, valor);
    },
    respostas: function () { return dados.respostas; },
    cadastrou: function (idCadastro) {
      if (idCadastro) dados.cadastros.push(String(idCadastro).slice(0, 20));
      visita.marcos.enviouCadastro = true;
      enviarVisita(true);
    },
    // Resumo compacto para ir com o cadastro (todas as visitas deste aparelho).
    resumo: function () {
      if (consent === 'nao') return { semConsentimento: true };
      salvar();
      var vs = dados.visitas;
      var origens = [], horarios = [], imoveis = [];
      vs.forEach(function (v) {
        var o = [v.origem.site, v.origem.utm_campaign].filter(String).join(' · ');
        if (origens.indexOf(o) < 0) origens.push(o);
        horarios.push(quando(v.ini));
        v.imoveis.forEach(function (c) { if (imoveis.indexOf(c) < 0) imoveis.push(c); });
      });
      var campos = {};
      Object.keys(visita.campos).forEach(function (k) {
        var c = visita.campos[k];
        if (c.seg >= 8 || c.correcoes >= 3) campos[k] = c;
      });
      var cliques = somar('cliques'), vistos = {};
      vs.forEach(function (v) { Object.keys(v.vistos).forEach(function (k) { vistos[k] = 1; }); });
      var tentativas = vs.filter(function (v) { return v !== visita && v.marcos.abriu_formulario && !v.marcos.enviouCadastro; }).length;
      return {
        visitante: dados.v,
        consentimentoCookies: consent || 'sem escolha',
        visitas: vs.length,
        primeiraVisita: new Date(vs[0].ini).toISOString(),
        diasDesdeAPrimeira: Math.floor((agora() - vs[0].ini) / 864e5),
        horarios: horarios.slice(-8),
        origens: origens.slice(0, 5),
        dispositivo: dispositivo_(),
        local: dados.geo ? { cidade: dados.geo.cidade, uf: dados.geo.uf, pais: dados.geo.pais } : null,
        tempoAtivoSeg: Math.round(vs.reduce(function (s, v) { return s + v.ativoMs; }, 0) / 1000),
        tempoAtivoNestaVisitaSeg: Math.round(visita.ativoMs / 1000),
        imoveisVistos: imoveis.slice(0, 15),
        secoesSeg: topo(somar('secoes'), 12),
        rolagemMaxPct: Math.max.apply(null, vs.map(function (v) { return v.rolagem || 0; })),
        voltouPara: somar('reviu'),
        fotosSeg: topo(somar('fotos'), 8),
        cliques: topo(cliques, 40),
        viuSemClicar: Object.keys(vistos).filter(function (k) { return !cliques[k]; }).slice(0, 30),
        mapaDeInteracoes: mapaInteracoes(cliques, vistos),
        formularioCampos: campos,
        tentativasAnterioresDeCadastro: tentativas,
        // Frases que o site mostrou no cabeçalho (mensagem-topo.js), em todas as visitas.
        mensagensDoTopo: vs.reduce(function (l, v) { (Array.isArray(v.marcos.mensagem_topo) ? v.marcos.mensagem_topo : []).forEach(function (x) { if (l.indexOf(x) < 0 && l.length < 20) l.push(x); }); return l; }, []),
        respostas: dados.respostas
      };
    }
  };

  // ── Aviso de cookies ─────────────────────────────────
  function decidir(v) {
    consent = v; gravarLS(CH_CONS, v);
    if (v === 'nao') { apagarLS(CH_DADOS); dados.visitas = [visita]; }
    else { salvar(); buscarCidade(); }
    try { document.dispatchEvent(new CustomEvent('lidder:consentimento', { detail: v })); } catch (e) {}
    var b = document.getElementById('cz-aviso'); if (b) b.remove();
  }
  function aviso() {
    if (consent || /\/adm\//.test(location.pathname)) return;
    var css = document.createElement('style');
    css.textContent = '#cz-aviso{position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:9999;max-width:560px;margin:0 auto;background:#1f1f1f;color:#f3f3f3;' +
      'border-radius:14px;padding:14px 16px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25)}' +
      '@media(min-width:980px){#cz-aviso{bottom:16px}}#cz-aviso a{color:#ffb38a}#cz-aviso .bt{display:flex;gap:8px;margin-top:10px;justify-content:flex-end;flex-wrap:wrap}' +
      '#cz-aviso button{border:0;border-radius:99px;padding:9px 16px;font:inherit;font-weight:700;cursor:pointer}' +
      '#cz-aviso .ok{background:#F26A2E;color:#fff}#cz-aviso .no{background:transparent;color:#ddd;border:1px solid #555}';
    document.head.appendChild(css);
    var d = document.createElement('div');
    d.id = 'cz-aviso'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Aviso de cookies');
    d.innerHTML = 'Utilizamos cookies para melhorar sua experiência. Consulte nossa ' +
      '<a href="/privacidade/" target="_blank" rel="noopener">Política de Privacidade</a>.' +
      '<div class="bt"><button type="button" class="no">Só o essencial</button><button type="button" class="ok">Aceitar</button></div>';
    d.querySelector('.ok').addEventListener('click', function () { decidir('sim'); });
    d.querySelector('.no').addEventListener('click', function () { decidir('nao'); });
    document.body.appendChild(d);
  }

  function iniciar() {
    observarNovos();
    if ('MutationObserver' in window) {
      var t = null;
      new MutationObserver(function () { clearTimeout(t); t = setTimeout(observarNovos, 300); })
        .observe(document.body, { childList: true, subtree: true });
    }
    aviso();
    buscarCidade();
    salvar();
    log('visitante', dados.v, 'visita', visita.id, 'consentimento', consent || '(sem escolha)');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
