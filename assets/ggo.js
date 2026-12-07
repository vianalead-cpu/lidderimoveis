/* Lídder — Grupos de Gatilho de Origem (GGO), aprovado pelo Leo em 2026-12-07.
   O anúncio leva o grupo no link (ggo=1..4, ou utm_content começando com G1_..G4_):
     1 RAPIDEZ · 2 SEGURANÇA · 3 TRANQUILIDADE · 4 EXPERIÊNCIA
   A página é UMA só; aqui só mudam alguns textos (botão da barra, frase inicial
   do topo, dica do 1º passo, título "Pronto para visitar", chamadas do vídeo e
   dos destaques, 1ª pergunta frequente aberta, dica da motivação e mensagem de
   sucesso).
   Sem grupo no link = origem DIRETO (Leo, 2026-12-07): a página começa com a
   comunicação padrão e passa a usar os textos do grupo quando o cliente
   responde "O que pesa mais na sua decisão?" (Rapidez 1, Segurança 2,
   Tranquilidade 3, Novidade 4).
   O grupo é interno: nenhum texto da página cita grupo, perfil ou temperamento.
   Frases sempre verdadeiras, sem urgência ou escassez inventada.
   O número do LINK vai junto com o cadastro (campo "ggo"; 0 = DIRETO); o grupo
   CONFIRMADO é calculado no Apps Script a partir das respostas e da navegação. */
(function () {
  'use strict';
  var CHAVE = 'lidder_ggo';
  var p = new URLSearchParams(location.search);
  var g = Number(p.get('ggo'));
  if (!(g >= 1 && g <= 4)) {
    var m = String(p.get('utm_content') || '').match(/^G([1-4])(?:[_\-\s]|$)/i);
    g = m ? Number(m[1]) : 0;
  }
  // Guarda só nesta aba (passa de / para /agendar/ mesmo se o link perder o parâmetro).
  try {
    if (g) sessionStorage.setItem(CHAVE, String(g));
    else g = Number(sessionStorage.getItem(CHAVE)) || 0;
  } catch (e) {}
  if (!(g >= 1 && g <= 4)) g = 0;

  var PESA = { 'Rapidez': 1, 'Segurança': 2, 'Tranquilidade': 3, 'Novidade': 4 };
  // DIRETO: o grupo "ativo" vem da resposta do cliente (fica nesta aba).
  var ativo = g;
  if (!g) {
    try {
      var r = (window.LIDDER_CZ && LIDDER_CZ.respostas && LIDDER_CZ.respostas()) || {};
      ativo = PESA[r.pesaMais] || 0;
    } catch (e) {}
  }

  var TEXTOS = {
    1: { botao: 'Garantir meu horário', dica: 'Escolha o dia e o horário. Leva menos de 1 minuto, e o corretor confirma com você pelo WhatsApp.',
         pronto: 'Pronto para visitar já', video: 'Veja em 30 segundos.', destaques: 'Os pontos fortes, direto.',
         faq: /visitar hoje/i, motivo: 'Em uma frase: o que não pode faltar?', sucesso: 'Pronto! Seu horário já foi para o corretor.' },
    2: { botao: 'Escolher o dia e conferir', dica: 'Escolha o dia e o horário. Na visita você confere tudo com calma, e o corretor confirma com você pelo WhatsApp antes.',
         pronto: 'O que já está conferido', video: 'Veja cada ambiente com calma.', destaques: 'A ficha completa: lazer, localização, detalhes.',
         faq: /documenta/i, motivo: 'Quais pontos você quer conferir na visita?', sucesso: 'Pedido recebido. Você recebe o resumo por e-mail.' },
    3: { botao: 'Visitar sem compromisso', dica: 'Escolha o dia e o horário que combinam com a sua rotina. Sem compromisso: o corretor confirma com você pelo WhatsApp antes.',
         pronto: 'Tudo pronto, sem correria', video: 'Sinta o espaço antes de vir.', destaques: 'O bairro e a rotina por perto.',
         faq: /bairro|regi[aã]o|vizinhan/i, motivo: 'Como é a sua rotina hoje?', sucesso: 'Pedido recebido, sem compromisso.' },
    4: { botao: 'Marcar minha visita', dica: 'Escolha o dia e o horário e venha ver de pertinho. Leva menos de 1 minuto, e o corretor confirma pelo WhatsApp.',
         pronto: 'Pronto para você conhecer', video: 'Entre e veja tudo por dentro.', destaques: 'Lazer, varanda e convívio.',
         faq: /lazer/i, motivo: 'Como você imagina a vida aqui?', sucesso: 'Pedido recebido! Até já!' }
  };

  function temNoImovel(palavra) {
    var t = '';
    try { t = (document.getElementById('imovel') || document.body).textContent || ''; } catch (e) {}
    return new RegExp(palavra, 'i').test(t);
  }

  window.LIDDER_GGO = {
    grupo: g,                                   // do link (vai no cadastro; 0 = DIRETO)
    ativo: function () { return ativo; },       // o que a página usa agora
    // Texto do grupo ativo (video, destaques, sucesso...) ou '' = texto padrão.
    texto: function (k) { return ativo && TEXTOS[ativo] ? TEXTOS[ativo][k] || '' : ''; },
    // Frase inicial do cabeçalho (mensagem-topo.js); vazio = frase padrão.
    fraseInicial: function () {
      if (ativo === 1) return 'Agende em <b>1 minuto</b> ⏱️';
      if (ativo === 2) return 'Tudo <b>detalhado aqui</b> ✅';
      if (ativo === 3) return 'Conheça <b>no seu ritmo</b> 🌿';
      if (ativo === 4) return temNoImovel('varanda') ? 'Olha essa <b>varanda</b>! 🤩' : 'Vem ver <b>de pertinho</b>! 🤩';
      return '';
    },
    // "O que pesa mais" respondido: só muda os textos quando a origem é DIRETO.
    pelaResposta: function (valor) {
      if (g) return;
      var novo = PESA[valor] || 0;
      if (novo === ativo) return;
      ativo = novo;
      aplicar();
    }
  };

  // Guarda o texto padrão de cada elemento na 1ª vez, para poder voltar a ele.
  function trocar(el, texto) {
    if (!el) return;
    if (el.dataset.ggoPadrao === undefined) el.dataset.ggoPadrao = el.textContent;
    el.textContent = texto || el.dataset.ggoPadrao;
  }
  var faqAberta = null;
  function aplicar() {
    var t = TEXTOS[ativo] || {};
    var b = document.getElementById('barra-agendar');
    if (b && (b.dataset.ggoPadrao !== undefined || /^\s*Agendar visita\s*$/.test(b.textContent))) {
      trocar(b, t.botao);
      var longo = (t.botao || '').length > 22;
      b.style.fontSize = longo ? '.86rem' : ''; b.style.lineHeight = longo ? '1.15' : ''; // cabe em 2 linhas no celular
    }
    var t1 = document.getElementById('t1');
    trocar(t1 && t1.parentNode && t1.parentNode.querySelector('.hint'), t.dica);
    // Título "Pronto para visitar" (o ponto pulsando fica).
    var tp = document.getElementById('t-pronto');
    if (tp) {
      var no = null;
      for (var i = 0; i < tp.childNodes.length; i++) if (tp.childNodes[i].nodeType === 3 && tp.childNodes[i].textContent.trim()) no = tp.childNodes[i];
      if (no) { if (tp.dataset.ggoPadrao === undefined) tp.dataset.ggoPadrao = no.textContent; no.textContent = ' ' + (t.pronto || tp.dataset.ggoPadrao.trim()); }
    }
    // Chamadas do vídeo e dos destaques: interacao.js monta e lê LIDDER_GGO.texto().
    try { document.dispatchEvent(new CustomEvent('lidder:ggo', { detail: { ativo: ativo } })); } catch (e) {}
    // 1ª pergunta frequente aberta: só se a pergunta existir neste imóvel.
    if (faqAberta && faqAberta.dataset.ggoAbriu) { faqAberta.open = false; delete faqAberta.dataset.ggoAbriu; faqAberta = null; }
    if (t.faq) {
      var ds = document.querySelectorAll('#im-faq details');
      for (var j = 0; j < ds.length; j++) {
        var s = ds[j].querySelector('summary');
        if (s && t.faq.test(s.textContent)) { if (!ds[j].open) { ds[j].open = true; ds[j].dataset.ggoAbriu = '1'; faqAberta = ds[j]; } break; }
      }
    }
    // Dica da motivação no formulário.
    var t4 = document.getElementById('t4');
    trocar(t4 && t4.parentNode && t4.parentNode.querySelector('.hint'), t.motivo);
  }
  function quandoPronto() { aplicar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', quandoPronto);
  else quandoPronto();
  // O imóvel chega depois (fotos, FAQ, vídeo): aplica de novo quando a página montar.
  document.addEventListener('lidder:imovel', function () { setTimeout(aplicar, 60); });
})();
