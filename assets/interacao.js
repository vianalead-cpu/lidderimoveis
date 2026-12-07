// Elementos que convidam o visitante a interagir (um toque, sem digitar) e
// revelam o perfil dele para o MAX. As respostas ficam em LIDDER_CZ.resposta()
// e vão junto com o cadastro (e, com consentimento, para a aba VISITAS).
//
//   1. "O que mais importa para você?"  → cartões de prioridade (até 3)
//  1b. "Responda em 20 segundos" → um cartão, uma pergunta por vez: o que pesa mais, momento,
//      o que ver primeiro, o que conferir, quem vai morar, quem decide, conhece a região
//   2. Amei! / Gostei / Não curti nas fotos (isca e outras opções) → ambientes que encantam ou incomodam
//   3. (Simulador de parcela: retirado do site a pedido do Leo em 2026-12-05)
//   4. "Quem vai morar?"                → composição da família
//   5. "Este ou aquele?"                → estilo de vida e gosto
//   6. Comparar lado a lado             → finalistas e critérios
//   7. "O que faltou?" ao sair          → motivo de não avançar
//   9. "Você já conhece?"              → condomínio e bairro: conhece ou não
//   8. (Tempo até o trabalho: retirado do site a pedido do Leo em 2026-12-05)
//
// Depende de: /assets/comportamento.js (LIDDER_CZ) e /assets/mix.js (LIDDER_MIX).
// A página avisa quando o imóvel está na tela com o evento "lidder:imovel".
(function () {
  'use strict';
  var CZ = function () { return window.LIDDER_CZ || { resposta: function () {}, respostas: function () { return {}; }, marco: function () {} }; };
  var MIX = function () { return window.LIDDER_MIX; };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var resp = function (k) { return (CZ().respostas() || {})[k]; };
  var evento = function (n, d) { try { window.LIDDER_EVENTO && window.LIDDER_EVENTO(n, d || {}); } catch (e) {} };
  var imovel = null;

  // ── Estilos ───────────────────────────────────────────
  var css = document.createElement('style');
  css.textContent = [
    // Trava até responder "O que pesa mais" (Leo, 2026-12-07)
    'body.cz-trava-pesa #cz-pesa ~ *, body.cz-trava-pesa .barra, body.cz-trava-pesa .folha, body.cz-trava-pesa .fundo, body.cz-trava-pesa #topo-msg{display:none!important}',
    'body.cz-trava-pesa #cz-pesa{box-shadow:0 0 0 2px var(--orange,#EF6236);margin-bottom:40px}',
    '.cz-enquete{display:inline-block;margin:0 0 10px;padding:6px 12px;border-radius:99px;background:var(--orange,#EF6236);color:#fff;font-weight:800;font-size:.9rem;animation:cz-enq 1.6s ease-in-out infinite}',
    '.cz-enquete[hidden]{display:none}',
    '.cz-pesa-lista{display:grid;gap:10px}',
    '.cz-bloco .cz-pesa-op{display:grid;grid-template-columns:28px 1fr;justify-items:stretch;justify-content:stretch;align-items:center;text-align:left;gap:12px;padding:12px 14px;width:100%}',
    '.cz-bloco .cz-pesa-op .tx{justify-self:stretch;width:100%}',
    '.cz-pesa-op .ic{display:flex;color:var(--orange,#EF6236)}.cz-bloco .cz-pesa-op .tx{display:grid;gap:2px;justify-items:start;text-align:left}',
    '.cz-pesa-op b{font-size:1rem}.cz-pesa-op small{font-weight:500;font-size:.84rem;line-height:1.35;color:var(--muted,#555)}',
    '.cz-pesa-op[aria-pressed="true"] .ic,.cz-pesa-op[aria-pressed="true"] small{color:#fff}',
    '@keyframes cz-enq{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}',
    '@media (prefers-reduced-motion: reduce){.cz-enquete{animation:none}}',
    '.cz-bloco{margin:0 0 24px;background:var(--bg,#f3f3f3);border:0;border-radius:16px;padding:16px}',
    '.cz-bloco h2{font-size:1.02rem;margin:0 0 4px}.cz-bloco .cz-sub{color:var(--muted,#666);font-size:.86rem;margin:0 0 12px}',
    '.cz-grade{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}@media(max-width:420px){.cz-grade{grid-template-columns:repeat(2,1fr)}}',
    '.cz-grade.cz-grade4{grid-template-columns:repeat(4,1fr)}@media(max-width:420px){.cz-grade.cz-grade4{grid-template-columns:repeat(2,1fr)}}',
    '.cz-card{border:1.5px solid var(--orange-light,#F47A52);background:#fff;border-radius:12px;padding:10px 8px;cursor:pointer;text-align:center;font-weight:600;font-size:.86rem;color:#333;display:grid;gap:4px;justify-items:center}',
    '.cz-card .ic{font-size:1.35rem;line-height:1}.cz-card[aria-pressed="true"]{border-color:var(--orange,#EF6236);background:var(--orange,#EF6236);color:#fff}',
    '.cz-card .ord{font-size:.7rem;background:var(--orange,#EF6236);color:#fff;border-radius:99px;padding:0 6px;min-width:18px}',
    '.cz-ok{margin:10px 0 0;font-size:.86rem;color:var(--ok,#1f9d63);font-weight:600}',
    '.cz-chips{display:flex;flex-wrap:wrap;gap:8px}',
    '.cz-chip{font-size:.86rem;padding:8px 13px;border-radius:99px;cursor:pointer;border:1.5px solid var(--orange-light,#F47A52);background:#fff;color:#3a3a3a}',
    '.cz-chip[aria-pressed="true"]{background:var(--orange,#EF6236);border-color:var(--orange,#EF6236);color:#fff;font-weight:600}',
    '.cz-par{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:stretch}.cz-par .ou{align-self:center;font-weight:700;color:var(--muted,#666);font-size:.8rem}',
    '.cz-par .cz-card{padding:14px 10px;font-size:.9rem}.cz-prog{font-size:.78rem;color:var(--muted,#666);margin-top:8px;text-align:center}',
    '.cz-reage{position:absolute;left:10px;bottom:10px;display:flex;gap:6px;z-index:3}',
    '.cz-reage button{display:inline-flex;align-items:center;gap:5px;border:1.5px solid var(--orange,#EF6236);border-radius:99px;background:#fff;color:var(--orange,#EF6236);font-size:.8rem;font-weight:700;padding:6px 11px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.18);transition:background .15s,color .15s,transform .1s}',
    '.cz-reage button svg{width:15px;height:15px;flex-shrink:0}',
    '.cz-reage button:active{transform:scale(.94)}',
    '.cz-reage button[data-r="amei"][aria-pressed="true"]{background:#E8174B;border-color:#E8174B;color:#fff}',
    '.cz-reage button[data-r="gostei"][aria-pressed="true"]{background:#F28C00;border-color:#F28C00;color:#fff}',
    '.cz-reage button[data-r="nao"][aria-pressed="true"]{background:#5B6577;border-color:#5B6577;color:#fff}',
    '.cz-reage button{white-space:nowrap}.cz-reage.cz-op{left:8px;top:8px;bottom:auto;flex-wrap:nowrap}.cz-reage.cz-op button{font-size:.74rem;padding:4px 8px}.cz-reage.cz-op button svg{width:13px;height:13px}',
    '.cz-oculto{display:none !important}',
    // Vídeo/Destaques fechados: só um link de texto com "Ver" ao lado (pedido do Leo). Abriu, fica aberto.
    '.cz-abrir{display:grid;grid-template-columns:auto 1fr;column-gap:14px;align-items:center;width:100%;margin:6px 0 14px;padding:6px 0;background:none !important;border:0 !important;border-radius:0;font:inherit;color:var(--ink,#262626);cursor:pointer;text-align:left}',
    '.cz-abrir .ic{grid-row:1 / span 3;position:relative;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#F47A52,#EF6236 55%,#C2431B);box-shadow:0 6px 16px rgba(239,98,54,.35)}',
    '.cz-abrir .ic svg{width:24px;height:24px}',
    '.cz-abrir .ic:after{content:"";position:absolute;inset:-5px;border-radius:50%;border:2px solid rgba(239,98,54,.55);animation:cz-anel 2.4s ease-out infinite}',
    '@keyframes cz-anel{0%{transform:scale(.85);opacity:.9}80%,100%{transform:scale(1.35);opacity:0}}',
    '.cz-abrir .t{font-weight:800;font-size:1.15rem;line-height:1.2}',
    '.cz-abrir .d{color:var(--muted,#6b6b6b);font-size:.9rem;line-height:1.35;margin-top:2px}',
    '.cz-abrir .v{justify-self:start;margin-top:4px;color:var(--orange-ink,#C2431B);font-size:1rem;font-weight:800;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px;white-space:nowrap}.cz-abrir:hover .v{color:var(--orange,#EF6236)}',
    '@media (prefers-reduced-motion: reduce){.cz-abrir .ic:after{animation:none;opacity:0}}',
    '.cz-foto1{position:relative}.cz-foto1 img{display:block;width:100%}',
    '@media(max-width:979px){#im-galeria .cz-reage{bottom:56px;left:12px}}',
    '.cz-sim-abrir{background:#fff;border:1.5px solid var(--orange-light,#F47A52);border-radius:99px;padding:7px 14px;margin:6px 0 0;color:var(--orange-ink,#C2431B);font-weight:700;cursor:pointer;font-size:.9rem}',
    '.cz-sim{margin:10px 0 4px;background:#fafafa;border:1px solid var(--line,#e6e6e6);border-radius:14px;padding:14px}',
    '.cz-sim label{display:block;font-size:.84rem;color:#444;margin:8px 0 2px}.cz-sim input[type=range]{width:100%;accent-color:var(--orange,#EF6236)}',
    '.cz-sim .res{display:flex;justify-content:space-between;gap:8px;margin-top:10px;font-size:.86rem;flex-wrap:wrap}.cz-sim .res b{font-size:1.15rem;color:var(--ink,#262626)}',
    '.cz-sim .nota{font-size:.74rem;color:var(--muted,#666);margin:8px 0 0}',
    '.cz-trab{margin-top:14px;border-top:1px solid var(--line,#e6e6e6);padding-top:12px}.cz-trab .lin{display:flex;gap:8px;flex-wrap:wrap}',
    '.cz-trab input{flex:1;min-width:170px;border:1px solid #d0d0d0;border-radius:10px;padding:9px 12px}',
    '.cz-btn{border:2px solid var(--charcoal,#404040);border-radius:10px;padding:9px 14px;font-weight:700;background:var(--charcoal,#404040);color:#fff;cursor:pointer}',
    '.cz-comparar{width:100%;border:1.5px solid var(--charcoal,#404040);background:#fff;color:var(--charcoal,#404040);border-radius:12px;padding:11px;font-weight:700;cursor:pointer}',
    '.cz-modal{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.5);display:grid;place-items:center;padding:12px}',
    '.cz-modal .cx{background:#fff;border-radius:16px;max-width:900px;width:100%;max-height:90vh;overflow:auto;padding:16px}',
    '.cz-modal table{border-collapse:collapse;width:100%;font-size:.86rem}.cz-modal td,.cz-modal th{border-bottom:1px solid #eee;padding:8px;text-align:left;vertical-align:top}',
    '.cz-modal th{font-size:.8rem;color:#666;font-weight:600;width:110px}.cz-modal img{width:100%;max-width:200px;aspect-ratio:3/2;object-fit:cover;border-radius:8px}',
    '.cz-modal .fim{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}',
    '.cz-sair{position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:9997;max-width:460px;margin:0 auto;background:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 12px 40px rgba(0,0,0,.25);border:1px solid #eee}',
    '@media(min-width:980px){.cz-sair{bottom:20px}}',
    '.cz-sair h3{margin:0 0 8px;font-size:1rem}.cz-sair .x{position:absolute;right:8px;top:6px;border:0;background:none;font-size:1.3rem;cursor:pointer;color:#888}'
  ].join('\n');
  document.head.appendChild(css);

  function secao(id, nomeCz, titulo, sub) {
    var s = document.createElement('section');
    s.className = 'cz-bloco'; s.id = id; s.setAttribute('data-cz', nomeCz);
    s.innerHTML = '<h2>' + esc(titulo) + '</h2>' + (sub ? '<p class="cz-sub">' + esc(sub) + '</p>' : '');
    return s;
  }
  function depois(ref, el) { if (ref && ref.parentNode) ref.parentNode.insertBefore(el, ref.nextSibling); }

  // ── 1. O que mais importa para você? ──────────────────
  var CARTOES = [['🏠', 'Espaço'], ['🛡️', 'Segurança'], ['📍', 'Localização'], ['🏊', 'Lazer'], ['✨', 'Acabamento'], ['💰', 'Preço']];
  function montarPrioridades() {
    if ($('cz-prio')) return;
    var s = secao('cz-prio', 'prioridades_cartoes', 'O que mais importa para você?', 'Toque em até 3, na ordem de importância. Assim o especialista prepara a visita do seu jeito.');
    var grade = document.createElement('div'); grade.className = 'cz-grade';
    var ok = document.createElement('p'); ok.className = 'cz-ok'; ok.hidden = true;
    var sel = (resp('prioridadesCartoes') || []).slice();
    var desenhar = function () {
      grade.querySelectorAll('.cz-card').forEach(function (b) {
        var i = sel.indexOf(b.dataset.v);
        b.setAttribute('aria-pressed', String(i >= 0));
        b.querySelector('.ord').textContent = i >= 0 ? i + 1 : '';
        b.querySelector('.ord').hidden = i < 0;
      });
      ok.hidden = !sel.length;
      ok.textContent = sel.length ? '✓ Anotado: ' + sel.join(', ') + '. Vamos destacar isso no seu atendimento.' : '';
    };
    CARTOES.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cz-card'; b.dataset.v = c[1]; b.setAttribute('data-cz-clique', 'prioridade_' + c[1]);
      b.innerHTML = '<span class="ic" aria-hidden="true">' + c[0] + '</span><span>' + c[1] + '</span><span class="ord" hidden></span>';
      b.addEventListener('click', function () {
        var i = sel.indexOf(c[1]);
        if (i >= 0) sel.splice(i, 1); else { if (sel.length >= 3) sel.shift(); sel.push(c[1]); }
        CZ().resposta('prioridadesCartoes', sel.slice());
        desenhar();
      });
      grade.appendChild(b);
    });
    s.appendChild(grade); s.appendChild(ok);
    depois($('im-pronto-box'), s);
    desenhar();
  }

  // ── 1b. O que pesa mais na sua decisão? (Leo, 2026-12-07) ──
  // Um toque, uma escolha. É o sinal mais forte do Grupo de Gatilho de Origem
  // confirmado (calculado no Apps Script). Nada aqui cita grupo ou perfil.
  var PESA = [['⏱️', 'Rapidez'], ['🛡️', 'Segurança'], ['🌿', 'Tranquilidade'], ['✨', 'Novidade']];
  // Leo (2026-12-07): cada opção explica o raciocínio em uma linha, com ícone
  // simples em traço. Os valores gravados continuam os mesmos (Rapidez etc.).
  var PESA_DESC = {
    Rapidez: ['<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>', 'Quero resolver logo: imóvel pronto, visita rápida e decisão sem enrolação.'],
    'Segurança': ['<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>', 'Quero ter certeza de tudo: documentos, valores e condições bem claros.'],
    Tranquilidade: ['<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19c0-8 6-13 14-14-1 8-6 14-14 14z"/><path d="M5 19l7-7"/></svg>', 'Quero decidir no meu tempo, com calma e sem pressão.'],
    Novidade: ['<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/></svg>', 'Quero algo novo, com acabamento e detalhes que façam diferença.']
  };
  function montarPesaMais() {
    if ($('cz-pesa')) return;
    var s = secao('cz-pesa', 'pesa_mais', 'O que pesa mais na sua decisão ao adquirir um imóvel nesse momento?', 'Um toque só.');
    // Leo (2026-12-07): até responder, o resto da página (inclusive a barra e
    // o formulário de agendamento) fica escondido e aparece só este aviso.
    var aviso = document.createElement('p'); aviso.className = 'cz-enquete'; aviso.setAttribute('role', 'status');
    aviso.innerHTML = '<span aria-hidden="true">👇</span> Enquete rápida para continuar...';
    s.insertBefore(aviso, s.firstChild);
    var grade = document.createElement('div'); grade.className = 'cz-pesa-lista';
    var ok = document.createElement('p'); ok.className = 'cz-ok'; ok.hidden = true;
    var atual = resp('pesaMais') || '';
    var desenhar = function () {
      grade.querySelectorAll('.cz-card').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === atual)); });
      ok.hidden = !atual; ok.textContent = atual ? '✓ Anotado. ' + PESA_OK[atual] : '';
      aviso.hidden = !!atual;
      var tinha = document.body.classList.contains('cz-trava-pesa');
      document.body.classList.toggle('cz-trava-pesa', !atual);
      if (tinha && atual) {
        CZ().marco('liberou_pagina');
        if (window.LIDDER_MV && LIDDER_MV.revelar) LIDDER_MV.revelar();
      }
    };
    PESA.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cz-card cz-pesa-op'; b.dataset.v = c[1]; b.setAttribute('data-cz-clique', 'pesa_mais_' + c[1]);
      b.innerHTML = '<span class="ic">' + PESA_DESC[c[1]][0] + '</span><span class="tx"><b>' + c[1] + '</b><small>' + esc(PESA_DESC[c[1]][1]) + '</small></span>';
      b.addEventListener('click', function () {
        if (atual === c[1]) return; // escolha única: tocar de novo não desmarca (pode trocar)
        atual = c[1];
        CZ().resposta('pesaMais', atual);
        if (window.LIDDER_GGO && LIDDER_GGO.pelaResposta) LIDDER_GGO.pelaResposta(atual); // DIRETO: adapta os textos
        desenhar();
      });
      grade.appendChild(b);
    });
    s.appendChild(grade); s.appendChild(ok);
    // Leo (2026-12-07): pergunta sozinha, sempre visível, logo depois de
    // "Condomínio · IPTU" (antes de Características), para confirmar o grupo.
    depois($('im-preco-box'), s);
    desenhar();
  }

  // ── 2. Amei! / Gostei / Não curti em cada foto (isca e outras opções) ──
  // Ícones em traço (cor do texto): laranja sem clicar, branco no botão colorido.
  var ICO = function (d, cheio) { return '<svg viewBox="0 0 24 24" fill="' + (cheio ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var REACOES = [
    ['amei', ICO('<path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.6.7-1.4 2.2-2.6 4.3-2.6 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/>', true) + 'Amei!', 'foto_amei'],
    ['gostei', ICO('<path d="M7 10v11H3V10h4zM7 10l4-7c1.7 0 2.8 1.3 2.5 3L13 9h6c1.3 0 2.2 1.2 1.9 2.4l-1.8 7.5c-.2 1.2-1.2 2.1-2.4 2.1H7"/>') + 'Gostei', 'foto_gostei'],
    ['nao', ICO('<path d="M17 14V3h4v11h-4zM17 14l-4 7c-1.7 0-2.8-1.3-2.5-3l.5-3H5c-1.3 0-2.2-1.2-1.9-2.4l1.8-7.5C5.1 3.9 6.1 3 7.3 3H17"/>') + 'Não curti', 'foto_nao_curti']
  ];
  function ligarReacoes(caixa, trilho, codigo, classe) {
    if (!caixa || !trilho || caixa.querySelector('.cz-reage')) return;
    var box = document.createElement('div'); box.className = 'cz-reage' + (classe ? ' ' + classe : '');
    box.innerHTML = REACOES.map(function (r) {
      return '<button type="button" data-r="' + r[0] + '" data-cz-clique="' + r[2] + '" aria-pressed="false">' + r[1] + '</button>';
    }).join('');
    var atual = function () { return trilho.children.length ? Math.round(trilho.scrollLeft / Math.max(1, trilho.clientWidth)) : 0; };
    var chave = function () { return codigo() + '#' + (atual() + 1); };
    var desenhar = function () {
      var r = (resp('reacoesFotos') || {})[chave()] || '';
      box.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.r === r)); });
    };
    box.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var todas = Object.assign({}, resp('reacoesFotos') || {}), k = chave();
        if (todas[k] === b.dataset.r) delete todas[k]; else todas[k] = b.dataset.r;
        var ks = Object.keys(todas); if (ks.length > 40) delete todas[ks[0]];
        CZ().resposta('reacoesFotos', todas);
        desenhar();
      });
    });
    caixa.appendChild(box);
    var raf;
    trilho.addEventListener('scroll', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(desenhar); }, { passive: true });
    desenhar();
  }
  function montarReacoes() {
    ligarReacoes($('im-galeria'), $('im-trilho'), function () { return imovel && imovel.codigo || ''; }, '');
    ligarReacoesOpcoes();
  }
  // Fotos das outras opções (os cartões são remontados quando o mix muda).
  function ligarReacoesOpcoes() {
    document.querySelectorAll('.op').forEach(function (card) {
      var cod = card.dataset.codigo;
      var fotos = card.querySelector('.op-fotos');
      if (fotos) { ligarReacoes(fotos, fotos.querySelector('.op-trilho'), function () { return cod; }, 'cz-op'); return; }
      // Cartão com uma foto só: envolve a imagem para pôr os botões em cima.
      var img = card.querySelector(':scope > img');
      if (!img || card.querySelector('.cz-foto1')) return;
      var w = document.createElement('div'); w.className = 'cz-foto1';
      img.parentNode.insertBefore(w, img); w.appendChild(img);
      ligarReacoes(w, w, function () { return cod; }, 'cz-op');
    });
  }
  var listaOp = $('lista-opcoes');
  if (listaOp && 'MutationObserver' in window) {
    var tOp = null;
    new MutationObserver(function () { clearTimeout(tOp); tOp = setTimeout(ligarReacoesOpcoes, 100); }).observe(listaOp, { childList: true });
  }

  // ── 3. Simulador de parcela ───────────────────────────
  var TAXA_ANO = 0.115; // ilustrativa
  var brl = function (v) { return 'R$ ' + Math.round(v).toLocaleString('pt-BR'); };
  function montarSimulador() {
    var precoBox = $('im-preco-box');
    if (!precoBox || !imovel || !imovel.preco) return;
    var abrir = $('cz-sim-abrir'), painel = $('cz-sim');
    if (!abrir) {
      abrir = document.createElement('button');
      abrir.type = 'button'; abrir.id = 'cz-sim-abrir'; abrir.className = 'cz-sim-abrir'; abrir.setAttribute('data-cz-clique', 'simular_parcela');
      abrir.textContent = 'Simular parcela';
      painel = document.createElement('div'); painel.id = 'cz-sim'; painel.className = 'cz-sim'; painel.hidden = true; painel.setAttribute('data-cz', 'simulador');
      depois(precoBox, abrir); depois(abrir, painel);
      abrir.addEventListener('click', function () {
        painel.hidden = !painel.hidden;
        abrir.textContent = painel.hidden ? 'Simular parcela' : 'Fechar simulação';
        if (!painel.hidden) CZ().marco('abriu_simulador');
      });
    }
    var s0 = resp('simulacao') || {};
    painel.innerHTML =
      '<div class="cz-chips" role="group" aria-label="Forma de pagamento">' +
        ['Vou financiar', 'À vista', 'Ainda não sei'].map(function (t) { return '<button type="button" class="cz-chip" data-f="' + t + '" aria-pressed="' + (s0.forma === t) + '">' + t + '</button>'; }).join('') + '</div>' +
      '<div class="cz-fin"><label for="cz-entrada">Entrada: <b id="cz-entrada-v"></b></label><input type="range" id="cz-entrada" min="10" max="90" step="5" value="' + (s0.entradaPct || 20) + '">' +
      '<label for="cz-prazo">Prazo: <b id="cz-prazo-v"></b></label><input type="range" id="cz-prazo" min="5" max="35" step="5" value="' + (s0.prazoAnos || 30) + '">' +
      '<div class="res"><span>Parcela estimada<br><b id="cz-parcela"></b></span><span>Valor financiado<br><b id="cz-financiado"></b></span></div>' +
      '<p class="nota">Simulação ilustrativa (tabela Price, taxa de 11,5% ao ano, sem seguros e taxas). O especialista simula com o seu banco.</p></div>';
    var ent = painel.querySelector('#cz-entrada'), prz = painel.querySelector('#cz-prazo'), forma = s0.forma || '', mexeu = s0.ajustes || 0, timer;
    var calc = function (gravar) {
      var preco = imovel.preco, e = Number(ent.value), n = Number(prz.value) * 12;
      var fin = preco * (1 - e / 100), i = Math.pow(1 + TAXA_ANO, 1 / 12) - 1;
      var parcela = fin * i / (1 - Math.pow(1 + i, -n));
      painel.querySelector('#cz-entrada-v').textContent = e + '% (' + brl(preco * e / 100) + ')';
      painel.querySelector('#cz-prazo-v').textContent = prz.value + ' anos';
      painel.querySelector('#cz-parcela').textContent = brl(parcela) + '/mês';
      painel.querySelector('#cz-financiado').textContent = brl(fin);
      painel.querySelector('.cz-fin').hidden = forma === 'À vista';
      if (gravar) {
        clearTimeout(timer);
        timer = setTimeout(function () {
          CZ().resposta('simulacao', { imovel: imovel.codigo, forma: forma, entradaPct: e, entradaValor: Math.round(preco * e / 100), prazoAnos: Number(prz.value), parcela: Math.round(parcela), ajustes: mexeu });
        }, 600);
      }
    };
    [ent, prz].forEach(function (r) { r.addEventListener('input', function () { mexeu++; calc(true); }); });
    painel.querySelectorAll('.cz-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        forma = forma === b.dataset.f ? '' : b.dataset.f;
        painel.querySelectorAll('.cz-chip').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.f === forma)); });
        calc(true);
      });
    });
    calc(false);
  }

  // ── 4. Quem vai morar? ────────────────────────────────
  function montarMorar() {
    if ($('cz-morar')) return;
    var s = secao('cz-morar', 'quem_vai_morar', 'Quem vai morar com você?', 'Toque em todos que se aplicam.');
    var box = document.createElement('div'); box.className = 'cz-chips';
    var ok = document.createElement('p'); ok.className = 'cz-ok'; ok.hidden = true;
    var sel = (resp('quemVaiMorar') || []).slice();
    MORAR.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cz-chip'; b.textContent = t; b.setAttribute('aria-pressed', String(sel.indexOf(t) >= 0));
      b.setAttribute('data-cz-clique', 'morar_' + t);
      b.addEventListener('click', function () {
        var i = sel.indexOf(t);
        if (i >= 0) sel.splice(i, 1);
        else {
          if (t === 'Só eu') sel = sel.filter(function (x) { return x !== 'Casal'; });
          if (t === 'Casal') sel = sel.filter(function (x) { return x !== 'Só eu'; });
          sel.push(t);
        }
        box.querySelectorAll('.cz-chip').forEach(function (x) { x.setAttribute('aria-pressed', String(sel.indexOf(x.textContent) >= 0)); });
        CZ().resposta('quemVaiMorar', sel.slice());
        ok.hidden = !sel.length; ok.textContent = '✓ Anotado. O especialista vai pensar nos espaços para ' + (sel.length === 1 && sel[0] === 'Só eu' ? 'você' : 'todos') + '.';
      });
      box.appendChild(b);
    });
    s.appendChild(box); s.appendChild(ok);
    depois($('cz-pesa') || $('cz-prio') || $('im-pronto-box'), s); // logo depois de "O que pesa mais"
  }

  // ── 5. Este ou aquele? ────────────────────────────────
  var PARES = [
    ['cozinha', ['🍳', 'Cozinha aberta, integrada à sala'], ['🚪', 'Cozinha fechada, separada']],
    ['espaco', ['🏊', 'Mais lazer no condomínio'], ['🛋️', 'Mais espaço dentro de casa']],
    ['andar', ['🌇', 'Andar alto, com vista'], ['🚶', 'Andar baixo, saída rápida']],
    ['rotina', ['🚗', 'Perto do trabalho e da escola'], ['🌳', 'Bairro mais tranquilo, mesmo mais longe']]
  ];
  function montarEstOuAquele() {
    if ($('cz-eoa')) return;
    var s = secao('cz-eoa', 'este_ou_aquele', 'Este ou aquele?', 'Escolha rápida: qual combina mais com você?');
    var area = document.createElement('div'), prog = document.createElement('div'); prog.className = 'cz-prog';
    var esc_ = Object.assign({}, resp('esteOuAquele') || {});
    var i = PARES.findIndex ? PARES.findIndex(function (p) { return !esc_[p[0]]; }) : 0;
    var desenhar = function () {
      if (i < 0 || i >= PARES.length) {
        area.innerHTML = '<p class="cz-ok">✓ Obrigado! Suas escolhas: ' + PARES.map(function (p) { return esc(esc_[p[0]] || ''); }).filter(String).join(' · ') + '.</p>' +
          '<button type="button" class="cz-sim-abrir" data-refazer>Refazer</button>';
        area.querySelector('[data-refazer]').addEventListener('click', function () { i = 0; desenhar(); });
        prog.textContent = '';
        return;
      }
      var p = PARES[i];
      area.innerHTML = '<div class="cz-par">' +
        '<button type="button" class="cz-card" data-cz-clique="este ou aquele: ' + esc(p[1][1]) + '" aria-pressed="' + (esc_[p[0]] === p[1][1]) + '"><span class="ic" aria-hidden="true">' + p[1][0] + '</span><span>' + esc(p[1][1]) + '</span></button>' +
        '<span class="ou">ou</span>' +
        '<button type="button" class="cz-card" data-cz-clique="este ou aquele: ' + esc(p[2][1]) + '" aria-pressed="' + (esc_[p[0]] === p[2][1]) + '"><span class="ic" aria-hidden="true">' + p[2][0] + '</span><span>' + esc(p[2][1]) + '</span></button></div>';
      prog.textContent = (i + 1) + ' de ' + PARES.length;
      area.querySelectorAll('.cz-card').forEach(function (b, k) {
        b.addEventListener('click', function () {
          esc_[p[0]] = p[k + 1][1];
          CZ().resposta('esteOuAquele', Object.assign({}, esc_));
          b.setAttribute('aria-pressed', 'true');
          setTimeout(function () { i++; desenhar(); }, 250);
        });
      });
    };
    s.appendChild(area); s.appendChild(prog);
    depois($('cz-morar') || $('cz-prio') || $('im-pronto-box'), s); // logo depois de "Quem vai morar"
    desenhar();
  }

  // ── 8. Tempo até o trabalho ───────────────────────────
  function montarTrabalho() {
    var box = $('im-localizacao-box'); if (!box || !imovel) return;
    var ant = $('cz-trab'); if (ant) ant.remove();
    var destino = [((imovel.pagina || {}).local || ''), 'Goiânia-GO'].filter(String).join(', ');
    var t0 = resp('trabalho') || {};
    var d = document.createElement('div'); d.className = 'cz-trab'; d.id = 'cz-trab'; d.setAttribute('data-cz', 'trajeto');
    d.innerHTML = '<b>Quanto tempo até o seu trabalho?</b><p class="cz-sub" style="margin:2px 0 8px">Digite o bairro ou o local e veja o trajeto no mapa.</p>' +
      '<div class="lin"><input type="text" id="cz-trab-local" maxlength="60" placeholder="Ex.: Setor Bueno" value="' + esc(t0.local || '') + '" aria-label="Bairro ou local do trabalho">' +
      '<button type="button" class="cz-btn" id="cz-trab-ir" data-cz-clique="ver_trajeto">Ver trajeto</button></div>' +
      '<div class="cz-chips" style="margin-top:8px"><button type="button" class="cz-chip" id="cz-trab-casa" aria-pressed="' + (!!t0.remoto) + '" data-cz-clique="trabalho_em_casa">Trabalho de casa</button></div>';
    box.appendChild(d);
    var inp = d.querySelector('#cz-trab-local');
    inp.addEventListener('change', function () {
      var local = inp.value.trim().slice(0, 60), t = resp('trabalho') || {};
      if (local) CZ().resposta('trabalho', { local: local, remoto: !!t.remoto, abriuMapa: !!t.abriuMapa });
    });
    d.querySelector('#cz-trab-ir').addEventListener('click', function () {
      var local = inp.value.trim().slice(0, 60);
      if (!local) { inp.focus(); return; }
      CZ().resposta('trabalho', { local: local, remoto: false, abriuMapa: true });
      window.open('https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(local + ', Goiânia-GO') + '&destination=' + encodeURIComponent(destino) + '&travelmode=driving', '_blank', 'noopener');
    });
    d.querySelector('#cz-trab-casa').addEventListener('click', function (e) {
      var on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
      e.currentTarget.setAttribute('aria-pressed', String(on));
      CZ().resposta('trabalho', { local: inp.value.trim().slice(0, 60), remoto: on, abriuMapa: !!(resp('trabalho') || {}).abriuMapa });
    });
  }

  // ── 6. Comparar lado a lado ───────────────────────────
  function marcados() {
    return Array.prototype.map.call(document.querySelectorAll('.op.marcado'), function (c) { return c.dataset.codigo; });
  }
  function montarComparar() {
    var box = $('revisar-box'); if (!box || $('cz-comparar')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'cz-comparar'; b.className = 'cz-comparar'; b.setAttribute('data-cz-clique', 'comparar');
    b.textContent = 'Comparar lado a lado';
    box.insertBefore(b, box.querySelector('.desmarcar'));
    var atualizar = function () { var n = marcados().length + (imovel ? 1 : 0); b.hidden = n < 2; };
    new MutationObserver(atualizar).observe($('lista-opcoes') || box, { subtree: true, attributes: true, attributeFilter: ['class'] });
    atualizar();
    b.addEventListener('click', abrirComparacao);
  }
  function abrirComparacao() {
    var M = MIX(); if (!M) return;
    var cods = (imovel ? [imovel.codigo] : []).concat(marcados()).filter(function (c, i, a) { return a.indexOf(c) === i; }).slice(0, 4);
    var ims = cods.map(function (c) { return M.porCodigo(c) || (imovel && imovel.codigo === c ? imovel : null); }).filter(Boolean);
    CZ().resposta('comparou', cods);
    evento('comparar', { codigos: cods });
    var linha = function (rot, f) { return '<tr><th>' + rot + '</th>' + ims.map(function (i) { return '<td>' + f(i) + '</td>'; }).join('') + '</tr>'; };
    var m = document.createElement('div'); m.className = 'cz-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Comparar imóveis');
    m.setAttribute('data-cz', 'comparacao');
    m.innerHTML = '<div class="cx"><h2 style="margin:0 0 10px;font-size:1.1rem">Comparar lado a lado</h2><div style="overflow-x:auto"><table>' +
      linha('', function (i) { return '<img src="' + esc(M.foto(i.codigo)) + '" alt="">'; }) +
      linha('Imóvel', function (i) { return '<b>' + esc(i.titulo) + '</b>' + (i.codigo === (imovel && imovel.codigo) ? '<br><small>(este anúncio)</small>' : ''); }) +
      linha('Preço', function (i) { return M.precoHtml ? M.precoHtml(i) : esc(M.preco(i.preco)); }) +
      linha('Área', function (i) { return i.area ? esc(i.area + ' m²') : '—'; }) +
      linha('Quartos', function (i) { return esc(i.quartos || '—'); }) +
      linha('Vagas', function (i) { return esc(i.vagas || '—'); }) +
      linha('R$ por m²', function (i) { return i.area && i.preco ? esc(brl(i.preco / i.area)) : '—'; }) +
      linha('Situação', function (i) { return esc([i.situacao, i.ocupacao].filter(Boolean).join(' · ') || '—'); }) +
      linha('Destaque', function (i) { return esc(i.destaque || '—'); }) +
      linha('Qual prefere?', function (i) { return '<button type="button" class="cz-chip" data-pref="' + esc(i.codigo) + '" aria-pressed="' + (resp('preferiuNaComparacao') === i.codigo) + '">Prefiro este</button>'; }) +
      '</table></div><div class="fim"><button type="button" class="cz-btn" data-fechar>Fechar</button></div></div>';
    var fechar = function () { m.remove(); document.removeEventListener('keydown', tecla); };
    var tecla = function (e) { if (e.key === 'Escape') fechar(); };
    m.addEventListener('click', function (e) { if (e.target === m || e.target.hasAttribute('data-fechar')) fechar(); });
    m.querySelectorAll('[data-pref]').forEach(function (b) {
      b.addEventListener('click', function () {
        CZ().resposta('preferiuNaComparacao', b.dataset.pref);
        m.querySelectorAll('[data-pref]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      });
    });
    document.addEventListener('keydown', tecla);
    document.body.appendChild(m);
    m.querySelector('[data-fechar]').focus();
  }

  // ── 7. "O que faltou?" ao sair ────────────────────────
  var CH_SAIR = 'lidder_cz_sair';
  var FALTOU = ['Preço acima do que penso', 'Queria mais fotos ou vídeo', 'A localização não me atende', 'Tamanho ou quartos', 'Estou só olhando por enquanto', 'Prefiro falar com alguém'];
  var formAberto = false, inicio = Date.now();
  function podePerguntar() {
    if (formAberto || $('cz-sair') || document.querySelector('.cz-modal')) return false;
    if (document.querySelector('#card.done')) return false;
    var ult = 0; try { ult = Number(localStorage.getItem(CH_SAIR) || sessionStorage.getItem(CH_SAIR) || 0); } catch (e) {}
    return Date.now() - ult > 3 * 864e5 && Date.now() - inicio > 20000;
  }
  function perguntarSaida(gatilho) {
    if (!podePerguntar()) return;
    try { localStorage.setItem(CH_SAIR, String(Date.now())); } catch (e) { try { sessionStorage.setItem(CH_SAIR, String(Date.now())); } catch (e2) {} }
    CZ().marco('perguntouOQueFaltou', gatilho);
    var d = document.createElement('div'); d.className = 'cz-sair'; d.id = 'cz-sair'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'O que faltou?');
    d.innerHTML = '<button type="button" class="x" aria-label="Fechar">×</button><h3>Antes de ir: o que faltou para você?</h3><div class="cz-chips">' +
      FALTOU.map(function (t) { return '<button type="button" class="cz-chip">' + esc(t) + '</button>'; }).join('') + '</div>';
    d.querySelector('.x').addEventListener('click', function () { CZ().marco('fechouOQueFaltou'); d.remove(); });
    d.querySelectorAll('.cz-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        CZ().resposta('oQueFaltou', b.textContent);
        var outras = $('ver-opcoes') && !$('mais').hidden && /Preço|Tamanho|localização/i.test(b.textContent);
        d.innerHTML = '<h3>Obrigado! Isso ajuda muito.</h3>' + (outras
          ? '<p style="margin:0 0 10px;font-size:.9rem">Temos outras opções que podem atender melhor.</p><button type="button" class="cz-btn" data-ver>Ver outras opções</button> '
          : '') + '<button type="button" class="cz-chip" data-ok>Fechar</button>';
        var ver = d.querySelector('[data-ver]');
        if (ver) ver.addEventListener('click', function () { d.remove(); $('ver-opcoes').click(); });
        d.querySelector('[data-ok]').addEventListener('click', function () { d.remove(); });
      });
    });
    document.body.appendChild(d);
  }
  function ligarSaida() {
    // Computador: o mouse sai pelo topo da janela (ir fechar a aba ou voltar).
    document.addEventListener('mouseout', function (e) { if (!e.relatedTarget && e.clientY <= 0) perguntarSaida('mouse_saiu'); });
    // Celular: 60 s ativo sem abrir o formulário e voltando para o topo.
    var ativo = 0, ultY = window.scrollY;
    setInterval(function () { if (!document.hidden) ativo++; }, 1000);
    window.addEventListener('scroll', function () {
      var y = window.scrollY;
      if (ativo > 60 && y < 200 && ultY - y > 150 && matchMedia('(max-width: 979px)').matches) perguntarSaida('voltou_ao_topo');
      ultY = y;
    }, { passive: true });
    document.querySelectorAll('[data-abrir-form]').forEach(function (b) { b.addEventListener('click', function () { formAberto = true; }); });
  }

  // ── Você já conhece? (o condomínio/empreendimento e o bairro) ──
  function ehCondominio(im) {
    var pg = im.pagina || {};
    return (pg.lazer || []).length > 0 || /apto|apartamento|condom|residencial|edif[ií]cio|torre/i.test([im.titulo, pg.manchete, im.descricao].join(' '));
  }
  function montarConhece() {
    if (!imovel) return;
    var bairro = (MIX() && MIX().bairro && MIX().bairro()) || '';
    var ant = $('cz-conhece'); if (ant && ant.dataset.chave === imovel.codigo + '|' + bairro) return;
    if (ant) ant.remove();
    var perguntas = [];
    if (ehCondominio(imovel)) perguntas.push({ chave: 'conheceCondominio', titulo: 'Você já conhece este condomínio?',
      opcoes: ['Já visitei', 'Conheço de nome', 'Não conheço'] });
    perguntas.push({ chave: 'conheceBairro', titulo: bairro ? 'Você já conhece o bairro ' + bairro + '?' : 'Você já conhece o bairro?',
      opcoes: ['Moro ou já morei', 'Conheço bem', 'Conheço pouco', 'Não conheço'] });
    var s = secao('cz-conhece', 'conhece', 'Você já conhece a região?', 'Assim o especialista sabe o que mostrar com mais calma na visita.');
    s.dataset.chave = imovel.codigo + '|' + bairro;
    perguntas.forEach(function (q) {
      var atual = (resp(q.chave) || {}).resposta || '';
      var bloco = document.createElement('div'); bloco.style.margin = '8px 0 12px';
      bloco.innerHTML = '<b style="display:block;margin:0 0 8px;font-size:.95rem">' + esc(q.titulo) + '</b><div class="cz-chips">' +
        q.opcoes.map(function (o) { return '<button type="button" class="cz-chip" data-cz-clique="' + esc(q.chave + ': ' + o) + '" aria-pressed="' + (atual === o) + '">' + esc(o) + '</button>'; }).join('') + '</div>';
      bloco.querySelectorAll('.cz-chip').forEach(function (b) {
        b.addEventListener('click', function () {
          var marcar = b.getAttribute('aria-pressed') !== 'true';
          bloco.querySelectorAll('.cz-chip').forEach(function (x) { x.setAttribute('aria-pressed', String(marcar && x === b)); });
          CZ().resposta(q.chave, marcar ? { resposta: b.textContent, imovel: imovel.codigo, bairro: bairro } : null);
        });
      });
      s.appendChild(bloco);
    });
    depois($('cz-eoa') || $('cz-morar') || $('cz-prio') || $('im-pronto-box'), s);
  }

  // ── Perguntas do perfil (antes "Responda em 20 segundos"; desde 2026-12-07
  // são as "Perguntas rápidas!" que aparecem ao tocar em Vídeo/Destaques).
  // Uma pergunta de um toque por vez, obrigatórias, com Voltar. Junta
  // "O que pesa mais", "Quem vai morar" e "Você já conhece a região?" e traz
  // 4 perguntas novas (momento, o que ver primeiro, o que conferir, quem decide).
  // A 1ª pergunta muda conforme o anúncio (ggo.js). Tudo é DECLARADO para o MAX.
  // Os nomes de clique (data-cz-clique) seguem os antigos: pesa_mais_*, morar_*,
  // conheceBairro: *, conheceCondominio: *.
  var R20_CSS = document.createElement('style');
  R20_CSS.textContent = [
    '.r20{background:#fff;border:1px solid var(--line,#e6e6e6);border-radius:16px;padding:14px 14px 12px;box-shadow:0 2px 10px rgba(0,0,0,.05)}',
    '.r20-top{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:.78rem;color:var(--muted,#666);margin:0 0 6px}',
    '.r20-barra{height:5px;border-radius:99px;background:#eee;overflow:hidden;margin:0 0 12px}.r20-barra i{display:block;height:100%;background:var(--orange,#EF6236);transition:width .3s}',
    '.r20 h3{font-size:1.02rem;margin:0 0 4px;line-height:1.3}.r20 .r20-dica{font-size:.82rem;color:var(--muted,#666);margin:0 0 10px}',
    '.r20-nav{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:12px;min-height:38px}',
    // Botões de navegação: com cara de botão (contorno ou fundo), nunca só texto solto.
    '.r20-rapidas{margin:6px 0 18px}',
    '.r20-voltar{font:inherit;font-size:.86rem;font-weight:700;border:1.5px solid var(--orange-light,#F47A52);background:#fff;color:var(--orange-ink,#C2431B);border-radius:99px;padding:7px 14px;cursor:pointer}',
    '.r20-prox{font:inherit;font-size:.9rem;font-weight:800;border:0;background:var(--orange,#EF6236);color:#fff;border-radius:99px;padding:9px 18px;cursor:pointer;box-shadow:0 3px 10px rgba(239,98,54,.3)}',
    '.r20-prox[disabled]{opacity:.45;cursor:default;box-shadow:none}',
    '.r20 .cz-ok{min-height:1.2em}',
    '.r20-fim{text-align:center;padding:6px 0 2px}.r20-fim b{display:block;font-size:1rem;margin:0 0 4px}.r20-fim p{margin:0 0 10px;font-size:.86rem;color:var(--muted,#666)}',
    '.r20-selo{display:inline-block;margin-top:8px;font-size:.8rem;font-weight:700;color:var(--ok,#1f9d63)}',
    // Texto de leitura: sem contorno, sem fundo, sem cara de botão.
    '.r20-transp{font-size:.74rem;color:var(--muted,#777);margin:10px 0 0;text-align:center}',
    '.r20 .cz-card{min-height:64px}.r20-anim{animation:r20-in .25s ease-out}@keyframes r20-in{from{opacity:0;transform:translateX(12px)}to{opacity:1;transform:none}}',
    '@media (prefers-reduced-motion: reduce){.r20-anim{animation:none}}'
  ].join('\n');
  document.head.appendChild(R20_CSS);

  var PESA_OK = { 'Rapidez': 'Vamos direto ao que importa.', 'Segurança': 'Na visita você confere cada detalhe com calma.',
    'Tranquilidade': 'Tudo no seu ritmo, sem pressa.', 'Novidade': 'Prepare-se para ver cada ambiente de pertinho.' };
  var MORAR = ['Só eu', 'Casal', 'Filhos pequenos', 'Filhos adolescentes', 'Pais ou idosos', 'Pets', 'É para investir'];
  function perguntasR20() {
    var bairro = (MIX() && MIX().bairro && MIX().bairro()) || '';
    var lista = [
      { k: 'pesaMais', clique: 'pesa_mais_', titulo: 'O que pesa mais na sua decisão ao adquirir um imóvel nesse momento?', tipo: 'card',
        opcoes: [['⏱️', 'Rapidez'], ['🛡️', 'Segurança'], ['🌿', 'Tranquilidade'], ['✨', 'Novidade']],
        ok: function (v) { return PESA_OK[v]; } },
      { k: 'momento', clique: 'momento_', titulo: 'Em que momento você está?', tipo: 'chip',
        opcoes: ['Só olhando', 'Comparando opções', 'Se eu gostar, quero fechar'],
        ok: function (v) { return v === 'Só olhando' ? 'Sem pressão: a visita é para conhecer.' : v === 'Comparando opções' ? 'O corretor ajuda você a comparar.' : 'O corretor leva as condições para conversar.'; } },
      { k: 'comodoPrimeiro', clique: 'comodo_', titulo: 'O que você quer ver primeiro na visita?', tipo: 'card',
        opcoes: [['🛋️', 'Sala e varanda'], ['🍳', 'Cozinha'], ['🛏️', 'Quartos'], ['🏊', 'Lazer'], ['🌇', 'Vista']],
        ok: function (v) { return 'O corretor começa por: ' + v.toLowerCase() + '.'; } },
      { k: 'conferir', clique: 'conferir_', titulo: 'O que você mais quer conferir com calma?', tipo: 'chip', lista: true,
        opcoes: ['Documentação', 'Custos do condomínio', 'Estado de conservação', 'Sol e ventilação', 'Barulho'],
        ok: function (v) { return 'O corretor prepara: ' + v.join(' e ').toLowerCase() + '.'; } },
      { k: 'quemVaiMorar', clique: 'morar_', titulo: 'Quem vai morar com você?', tipo: 'chip', lista: true, dica: 'Toque no que mais pesa.', opcoes: MORAR,
        ok: function (v) { return 'O corretor vai pensar nos espaços para ' + (v.length === 1 && v[0] === 'Só eu' ? 'você' : 'todos') + '.'; } },
      { k: 'quemDecide', clique: 'decide_', titulo: 'Quem decide a compra com você?', tipo: 'chip',
        opcoes: ['Decido sozinho(a)', 'Com cônjuge', 'Com a família', 'Com alguém de confiança'],
        ok: function (v) { return v === 'Decido sozinho(a)' ? 'Anotado.' : 'Quem decide junto pode vir na visita também.'; } },
      { k: 'pagamento', clique: 'pagamento_', titulo: 'Como você pensa em pagar?', tipo: 'chip',
        opcoes: ['Financiamento', 'Financiamento + FGTS', 'À vista', 'Ainda não sei'],
        ok: function (v) { return v === 'Ainda não sei' ? 'O corretor explica as opções com calma.' : 'O corretor já leva as condições para isso.'; } },
      { k: 'imovelAtual', clique: 'imovel_atual_', titulo: 'Você tem um imóvel para vender ou dar na troca?', tipo: 'chip',
        opcoes: ['Preciso vender antes', 'Quero dar na troca', 'Não tenho'],
        ok: function (v) { return v === 'Não tenho' ? 'Anotado.' : 'O corretor conversa com você sobre isso na visita.'; } }
    ];
    if (imovel && ehCondominio(imovel)) lista.push({ k: 'conheceCondominio', clique: 'conheceCondominio: ', titulo: 'Você já conhece este condomínio?', tipo: 'chip', regiao: true,
      opcoes: ['Já visitei', 'Conheço de nome', 'Não conheço'], ok: function () { return 'O corretor sabe o que mostrar com mais calma.'; } });
    lista.push({ k: 'conheceBairro', clique: 'conheceBairro: ', titulo: bairro ? 'Você já conhece o bairro ' + bairro + '?' : 'Você já conhece o bairro?', tipo: 'chip', regiao: true, bairro: bairro,
      opcoes: ['Moro ou já morei', 'Conheço bem', 'Conheço pouco', 'Não conheço'], ok: function () { return 'O corretor sabe o que mostrar com mais calma.'; } });
    return lista;
  }
  function valorR20(q) {
    var v = resp(q.k);
    if (q.regiao) return v && v.resposta ? v.resposta : '';
    if (q.lista) return Array.isArray(v) ? v.slice() : (v ? [v] : []);
    return v || '';
  }
  function respondidaR20(q) { var v = valorR20(q); return Array.isArray(v) ? v.length > 0 : !!v; }
  // "Perguntas rápidas!" (Leo, 2026-12-07): no lugar do bloco fixo, ao tocar
  // em "Quero ver" do vídeo ou dos destaques aparecem 3 perguntas obrigatórias
  // (as primeiras ainda sem resposta da lista de cada um) e, respondidas, abre o
  // conteúdo. Abrindo os dois, o cliente responde 6 perguntas diferentes.
  var ORDEM_RAPIDAS = {
    // "O que pesa mais" saiu daqui: fica sozinha e visível na página (Leo, 2026-12-07).
    ver_video: ['comodoPrimeiro', 'momento', 'conheceCondominio', 'quemDecide', 'conferir', 'conheceBairro', 'quemVaiMorar', 'pagamento', 'imovelAtual'],
    ver_destaques: ['conferir', 'quemDecide', 'conheceBairro', 'quemVaiMorar', 'conheceCondominio', 'momento', 'comodoPrimeiro', 'pagamento', 'imovelAtual'],
    ver_caracteristicas: ['quemVaiMorar', 'pagamento', 'imovelAtual', 'conheceCondominio', 'quemDecide', 'conferir', 'momento', 'comodoPrimeiro', 'conheceBairro']
  };
  // Leo (2026-12-07): Vídeo pede 2, Características 3, Destaques 3.
  var QTD_RAPIDAS = { ver_video: 2, ver_caracteristicas: 3, ver_destaques: 3 };
  function perguntasPendentes(clique) {
    var todas = perguntasR20(), porK = {};
    todas.forEach(function (q) { porK[q.k] = q; });
    return (ORDEM_RAPIDAS[clique] || []).map(function (k) { return porK[k]; })
      .filter(function (q) { return q && !respondidaR20(q); }).slice(0, QTD_RAPIDAS[clique] || 3);
  }
  function quizRapido(qs, rotulo, aoTerminar) {
    var bairro = (MIX() && MIX().bairro && MIX().bairro()) || '';
    var s = document.createElement('div');
    s.className = 'cz-bloco r20-rapidas';
    // Mesmo aviso de "O que pesa mais" (Leo, 2026-12-07).
    s.innerHTML = '<p class="cz-enquete" role="status"><span aria-hidden="true">👇</span> Enquete rápida para continuar...</p><p class="cz-sub">Responda ' + (qs.length === 1 ? 'a pergunta' : 'as ' + qs.length + ' perguntas') + ' para ver ' + esc(rotulo) + '. Um toque em cada.</p>';
    var cx = document.createElement('div'); cx.className = 'r20'; s.appendChild(cx);
    var tr = document.createElement('p'); tr.className = 'r20-transp'; tr.textContent = 'Usamos suas respostas só para preparar a sua visita.'; s.appendChild(tr);
    var i = 0, timer = null, fim = false;
    function gravar(q, v) {
      if (q.regiao) CZ().resposta(q.k, v ? { resposta: v, imovel: imovel.codigo, bairro: q.bairro || bairro } : null);
      else CZ().resposta(q.k, Array.isArray(v) ? v.slice() : v);
      if (q.k === 'pesaMais' && window.LIDDER_GGO && LIDDER_GGO.pelaResposta) LIDDER_GGO.pelaResposta(v); // DIRETO: adapta os textos
    }
    function ir(n) {
      clearTimeout(timer);
      i = Math.max(0, n);
      if (i >= qs.length) {
        var falta = -1; for (var k = 0; k < qs.length; k++) if (!respondidaR20(qs[k])) { falta = k; break; }
        if (falta >= 0) i = falta;
        else { if (!fim) { fim = true; aoTerminar(); } return; }
      }
      desenhar(true);
    }
    function desenhar(anim) {
      var q = qs[i], v = valorR20(q);
      var opc;
      if (q.tipo === 'card') {
        opc = '<div class="cz-grade' + (q.opcoes.length === 4 ? ' cz-grade4' : '') + '">' + q.opcoes.map(function (o) {
          return '<button type="button" class="cz-card" data-v="' + esc(o[1]) + '" data-cz-clique="' + esc(q.clique + o[1]) + '" aria-pressed="' + (v === o[1]) + '"><span class="ic" aria-hidden="true">' + o[0] + '</span><span>' + esc(o[1]) + '</span></button>';
        }).join('') + '</div>';
      } else {
        opc = '<div class="cz-chips">' + q.opcoes.map(function (o) {
          var on = Array.isArray(v) ? v.indexOf(o) >= 0 : v === o;
          return '<button type="button" class="cz-chip" data-v="' + esc(o) + '" data-cz-clique="' + esc(q.clique + o) + '" aria-pressed="' + on + '">' + esc(o) + '</button>';
        }).join('') + '</div>';
      }
      cx.innerHTML = '<div class="' + (anim ? 'r20-anim' : '') + '">' +
        '<div class="r20-top"><span>Pergunta ' + (i + 1) + ' de ' + qs.length + '</span></div>' +
        '<div class="r20-barra"><i style="width:' + Math.round(i / qs.length * 100) + '%"></i></div>' +
        '<h3>' + esc(q.titulo) + '</h3>' + (q.dica ? '<p class="r20-dica">' + esc(q.dica) + '</p>' : '') + opc +
        '<p class="cz-ok" role="status"></p>' +
        '<div class="r20-nav">' +
          (i > 0 ? '<button type="button" class="r20-voltar" data-cz-clique="rapidas_voltar">‹ Voltar</button>' : '<span></span>') +
        '</div></div>';
      var ok = cx.querySelector('.cz-ok');
      var mostrarOk = function (val) { ok.textContent = (Array.isArray(val) ? val.length : val) ? '✓ Anotado. ' + q.ok(val) : ''; };
      mostrarOk(v);
      cx.querySelectorAll('[data-v]').forEach(function (b) {
        b.addEventListener('click', function () {
          var x = b.getAttribute('data-v');
          // Um toque = resposta e já passa para a próxima (sem botão "Próxima",
          // Leo 2026-12-07). Perguntas que antes aceitavam várias respostas
          // (quem vai morar, o que conferir) viraram de um toque: grava [x].
          gravar(q, q.lista ? [x] : x); // obrigatória: tocar de novo não desmarca
          cx.querySelectorAll('[data-v]').forEach(function (y) { y.setAttribute('aria-pressed', String(y.getAttribute('data-v') === x)); });
          mostrarOk(q.lista ? [x] : x);
          clearTimeout(timer);
          timer = setTimeout(function () { ir(i + 1); }, 1100); // tempo para ler o retorno
        });
      });
      var vt = cx.querySelector('.r20-voltar'); if (vt) vt.addEventListener('click', function () { ir(i - 1); });
    }
    desenhar(false);
    return s;
  }

  // ── Vídeo e Destaques ficam fechados até o cliente pedir para ver ──
  // "Destaques do imóvel" abre junto Lazer do condomínio e Localização.
  var GRUPOS = [
    { id: 'cz-ver-caract', rotulo: 'Características', clique: 'ver_caracteristicas', caixas: ['im-carac-box'],
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>',
      chamada: function () {
        var p = [];
        document.querySelectorAll('#im-specs .spec b').forEach(function (x) { var t = x.textContent.trim(); if (t && p.length < 3) p.push(t); });
        return (p.length ? p.join(' · ') + ' e ' : '') + 'a ficha completa do imóvel.';
      } },
    { id: 'cz-ver-video', rotulo: 'Vídeo do imóvel', clique: 'ver_video', caixas: ['im-video-box'],
      ic: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
      chamada: function () { return 'Faça um passeio rápido pelo imóvel, como se já estivesse lá dentro.'; } },
    { id: 'cz-ver-destaques', rotulo: 'Destaques do imóvel', clique: 'ver_destaques', caixas: ['im-dest-box', 'im-lazer-box', 'im-localizacao-box'],
      ic: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.8l2.75 5.57 6.15.9-4.45 4.33 1.05 6.12L12 16.83l-5.5 2.89 1.05-6.12L3.1 9.27l6.15-.9z"/></svg>',
      chamada: function () {
        // Mostra o que tem lá dentro para dar vontade de abrir: 2 destaques + lazer + localização.
        var p = [];
        document.querySelectorAll('#im-dest-box .dest b').forEach(function (x) { var t = x.textContent.trim(); if (p.length < 2 && t) p.push(p.length ? t.charAt(0).toLowerCase() + t.slice(1) : t); });
        var lz = $('im-lazer-box'), lc = $('im-localizacao-box');
        if (lz && !lz.hidden) p.push('lazer do condomínio');
        if (lc && !lc.hidden) p.push('localização');
        if (!p.length) return 'Tudo o que faz deste imóvel uma boa escolha.';
        var ult = p.pop();
        return (p.length ? p.join(', ') + ' e ' + ult : ult).replace(/^./, function (c) { return c.toUpperCase(); }) + '.';
      } }
  ];
  function montarFechados() {
    GRUPOS.forEach(function (g) {
      var primeira = $(g.caixas[0]); if (!primeira) return;
      var b = $(g.id);
      if (!b) {
        b = document.createElement('button');
        b.type = 'button'; b.id = g.id; b.className = 'cz-abrir'; b.setAttribute('data-cz-clique', g.clique);
        b.setAttribute('aria-expanded', 'false');
        b.innerHTML = '<span class="ic">' + g.ic + '</span><span class="t">' + esc(g.rotulo) + '</span><span class="d"></span><span class="v">Quero ver <span aria-hidden="true">›</span></span>';
        primeira.parentNode.insertBefore(b, primeira);
        g.caixas.forEach(function (id) { var c = $(id); if (c) c.classList.add('cz-oculto'); });
        var abrir = function () {
          // Abriu, fica aberto: o link some e o título da própria seção aparece.
          b.setAttribute('aria-expanded', 'true');
          b.hidden = true;
          var qz = $(g.id + '-rapidas'); if (qz) qz.remove();
          g.caixas.forEach(function (id) { var c = $(id); if (c) c.classList.remove('cz-oculto'); });
          CZ().marco('abriu_' + g.clique.replace(/^ver_/, ''));
          var alvo = $(g.caixas[0]); if (alvo && alvo.scrollIntoView) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
        b.addEventListener('click', function () {
          if (b.getAttribute('aria-expanded') === 'true' || b.dataset.rapidas) return;
          // Antes de abrir: até 3 "Perguntas rápidas!" ainda sem resposta (obrigatórias).
          var qs = perguntasPendentes(g.clique);
          if (!qs.length) { abrir(); return; }
          b.dataset.rapidas = '1'; b.hidden = true;
          CZ().marco('rapidas_' + g.clique.replace(/^ver_/, ''));
          var qz = quizRapido(qs, { ver_video: 'o vídeo', ver_destaques: 'os destaques', ver_caracteristicas: 'as características' }[g.clique] || 'o conteúdo', abrir);
          qz.id = g.id + '-rapidas';
          b.parentNode.insertBefore(qz, b.nextSibling);
          if (qz.scrollIntoView) qz.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
      var tg = window.LIDDER_GGO && LIDDER_GGO.texto && g.clique !== 'ver_caracteristicas' ? LIDDER_GGO.texto(g.clique === 'ver_video' ? 'video' : 'destaques') : '';
      b.querySelector('.d').textContent = tg || g.chamada();
      // Some o botão quando o imóvel não tem nada para mostrar no grupo.
      b.hidden = b.getAttribute('aria-expanded') === 'true' || !!b.dataset.rapidas || g.caixas.every(function (id) { var c = $(id); return !c || c.hidden; });
    });
  }

  // ── Ligação com a página ──────────────────────────────
  function montarTudo(im) {
    imovel = im || imovel;
    if (!imovel) return;
    try { CZ().imovel(imovel.codigo); } catch (e) {}
    // montarPrioridades(); — retirado a pedido do Leo (2026-12-07): "O que mais importa para você?"
    montarPesaMais(); // de volta, sozinha e visível depois de Condomínio · IPTU (Leo, 2026-12-07)
    // montarMorar(); montarConhece(); — viraram "Perguntas rápidas!" dentro de Vídeo e Destaques (Leo, 2026-12-07)
    montarReacoes();
    // montarSimulador(); — retirado a pedido do Leo (2026-12-05)
    // montarEstOuAquele(); — retirado a pedido do Leo (2026-12-05): página mais curta para quem tem pressa
    montarFechados();
    // montarTrabalho(); — retirado a pedido do Leo (2026-12-05)
    montarComparar();
  }
  document.addEventListener('lidder:imovel', function (e) { montarTudo(e.detail); });
  document.addEventListener('lidder:ggo', function () { if (imovel) montarFechados(); }); // textos do grupo (ggo.js)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligarSaida); else ligarSaida();
})();
