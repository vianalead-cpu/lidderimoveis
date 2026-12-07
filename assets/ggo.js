/* Lídder — Grupos de Gatilho de Origem (GGO), aprovado pelo Leo em 2026-12-07.
   O anúncio leva o grupo no link (ggo=1..4, ou utm_content começando com G1_..G4_):
     1 RAPIDEZ · 2 SEGURANÇA · 3 TRANQUILIDADE · 4 EXPERIÊNCIA
   A página é UMA só; aqui só mudam alguns textos (botão da barra, frase inicial
   do topo e a dica do 1º passo do agendamento). Sem grupo no link (busca
   orgânica, link direto) a página fica como sempre foi.
   O grupo é interno: nenhum texto da página cita grupo, perfil ou temperamento.
   Frases sempre verdadeiras, sem urgência ou escassez inventada.
   O número vai junto com o cadastro (campo "ggo"); o grupo CONFIRMADO é
   calculado no Apps Script a partir das respostas e da navegação. */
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

  var TEXTOS = {
    1: { botao: 'Garantir meu horário', dica: 'Escolha o dia e o horário. Leva menos de 1 minuto, e o corretor confirma com você pelo WhatsApp.' },
    2: { botao: 'Escolher o dia e conferir', dica: 'Escolha o dia e o horário. Na visita você confere tudo com calma, e o corretor confirma com você pelo WhatsApp antes.' },
    3: { botao: 'Escolher um dia sem compromisso', dica: 'Escolha o dia e o horário que combinam com a sua rotina. Sem compromisso: o corretor confirma com você pelo WhatsApp antes.' },
    4: { botao: 'Marcar minha visita', dica: 'Escolha o dia e o horário e venha ver de pertinho. Leva menos de 1 minuto, e o corretor confirma pelo WhatsApp.' }
  };

  function temNoImovel(palavra) {
    var t = '';
    try { t = (document.getElementById('imovel') || document.body).textContent || ''; } catch (e) {}
    return new RegExp(palavra, 'i').test(t);
  }

  window.LIDDER_GGO = {
    grupo: g,
    // Frase inicial do cabeçalho (mensagem-topo.js); vazio = frase padrão.
    fraseInicial: function () {
      if (g === 1) return 'Agende em <b>1 minuto</b> ⏱️';
      if (g === 2) return 'Tudo <b>detalhado aqui</b> ✅';
      if (g === 3) return 'Conheça <b>no seu ritmo</b> 🌿';
      if (g === 4) return temNoImovel('varanda') ? 'Olha essa <b>varanda</b>! 🤩' : 'Vem ver <b>de pertinho</b>! 🤩';
      return '';
    }
  };
  if (!g) return;

  function aplicar() {
    var t = TEXTOS[g];
    var b = document.getElementById('barra-agendar');
    if (b && /^\s*Agendar visita\s*$/.test(b.textContent)) {
      b.textContent = t.botao;
      if (t.botao.length > 22) { b.style.fontSize = '.86rem'; b.style.lineHeight = '1.15'; } // cabe em 2 linhas no celular
    }
    var t1 = document.getElementById('t1');
    var dica = t1 && t1.parentNode && t1.parentNode.querySelector('.hint');
    if (dica) dica.textContent = t.dica;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aplicar);
  else aplicar();
})();
