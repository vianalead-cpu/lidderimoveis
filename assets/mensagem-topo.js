/* Lídder — mensagem discreta no cabeçalho, ao lado da logo
   (pedido do Leo, 2026-12-05). Muda conforme o que o cliente faz na página,
   sempre com frases verdadeiras e ligadas ao que ele mesmo escolheu. Regra do
   estudo de inteligência comercial: nada de pressão, escassez ou urgência
   inventada ("3 pessoas vendo agora", "última unidade" etc.).
   - Troca no máximo a cada 9 s, com fade; não repete a mesma frase.
   - Tocar na frase abre o agendamento (clique registrado como "mensagem_topo").
   - Cada frase mostrada vai para o MAX como marco "mensagem_topo".
   - Some em telas muito estreitas, onde não cabe ao lado da logo. */
(function () {
  'use strict';
  var alvo = document.getElementById('topo-msg');
  if (!alvo) return;

  var css = '.topo-msg{flex:1;min-width:0;text-align:center;padding:0 4px;' +
    'font-size:.88rem;line-height:1.18;color:rgba(255,255,255,.86);cursor:pointer;opacity:0;transition:opacity .6s ease;' +
    'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.topo-msg.on{opacity:1}.topo-msg b{color:#FFB79C;font-weight:700}' +
    '@media (min-width:700px){.topo-msg{font-size:1.02rem}}@media (max-width:340px){.topo-msg{display:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var MIN_MS = 9000, ultimaTroca = 0, atual = '', ditas = {}, mostradas = [], pendente = null, timer = 0, fim = false;

  function cz() { return window.LIDDER_CZ; }
  function bairro() { try { return (typeof MIX !== 'undefined' && MIX.bairro && MIX.bairro()) || ''; } catch (e) { return ''; } }

  function mostrar(chave, html, forte) {
    if (fim || (ditas[chave] && !forte)) return;
    if (chave === 'enviado') fim = true;
    var agora = Date.now();
    if (agora - ultimaTroca < MIN_MS) {
      // Guarda a mais recente e mostra quando der o tempo.
      pendente = [chave, html, forte];
      clearTimeout(timer); timer = setTimeout(function () { var p = pendente; pendente = null; if (p) mostrar(p[0], p[1], p[2]); }, MIN_MS - (agora - ultimaTroca) + 50);
      return;
    }
    ditas[chave] = true; ultimaTroca = agora; atual = chave;
    alvo.classList.remove('on');
    setTimeout(function () {
      alvo.innerHTML = html;
      alvo.classList.add('on');
    }, atual && alvo.textContent ? 600 : 0);
    var tmp = document.createElement('div'); tmp.innerHTML = html; mostradas.push(tmp.textContent.trim());
    try { cz() && cz().marco('mensagem_topo', mostradas.slice(-15)); } catch (e) {}
  }

  // ── O que o cliente faz → frase (tom leve, de conversa, com emoji) ──
  var PRIORIDADE = {
    'Espaço': 'Espaço a gente <b>sente ao vivo</b> 🏠',
    'Segurança': 'Bora ver a <b>portaria</b>? 🛡️',
    'Localização': 'Vem conhecer a <b>vizinhança</b> 📍',
    'Lazer': 'O <b>lazer</b> é ainda melhor ao vivo 🏊',
    'Acabamento': '<b>Acabamento</b> se vê de pertinho ✨',
    'Preço': 'Valores? A gente <b>conversa</b> 💬'
  };
  var MORAR = {
    'Só eu': 'Seu <b>cantinho</b> te espera 🙂',
    'Casal': 'Bora ver <b>a dois</b>? 💑',
    'Filhos pequenos': 'Vem ver o <b>quarto da criançada</b> 🧸',
    'Filhos adolescentes': 'Cada um no <b>seu canto</b> 🎧',
    'Pais ou idosos': 'Vem ver os <b>acessos</b> 🤝',
    'Pets': 'E o espaço do <b>pet</b>? 🐾',
    'É para investir': '<b>Investimento</b>? Bora falar 📈'
  };
  var PESA = {
    'Rapidez': 'Direto ao <b>ponto</b> ⏱️',
    'Segurança': 'Confira <b>tudo ao vivo</b> ✅',
    'Tranquilidade': 'No <b>seu ritmo</b> 🌿',
    'Novidade': 'Vem ver <b>cada canto</b> ✨'
  };
  function porClique(nome) {
    if (!nome) return;
    var m;
    if ((m = nome.match(/^prioridade_(.+)$/)) && PRIORIDADE[m[1]]) return mostrar('prio_' + m[1], PRIORIDADE[m[1]]);
    if ((m = nome.match(/^morar_(.+)$/)) && MORAR[m[1]]) return mostrar('morar_' + m[1], MORAR[m[1]]);
    if ((m = nome.match(/^pesa_mais_(.+)$/)) && PESA[m[1]]) return mostrar('pesa_' + m[1], PESA[m[1]]);
    if (nome === 'foto_amei') return mostrar('amei', 'Ao vivo é <b>ainda melhor</b> 😍');
    if (nome === 'foto_gostei') return mostrar('gostei', 'Bora ver <b>de pertinho</b>? 👀');
    if (nome === 'foto_nao_curti' && document.getElementById('opcoes')) return mostrar('naoCurti', 'Tem <b>mais opções</b> abaixo 👇');
    if (/^este ou aquele: /.test(nome)) return mostrar('eoa', '<b>Anotado!</b> Boa escolha 👌');
    if (nome === 'conheceBairro: Não conheço' || nome === 'conheceBairro: Conheço pouco') {
      var b = bairro(); return mostrar('bairro', (b ? (b.length > 14 ? 'Vem ver o <b>' : 'Vem conhecer o <b>') + esc(b) + '</b> 📍' : 'Vem conhecer o <b>bairro</b> 📍'));
    }
    if (nome === 'conheceBairro: Moro ou já morei' || nome === 'conheceBairro: Conheço bem') return mostrar('bairroCasa', 'Bairro que você <b>já conhece</b> 😉');
    if (nome === 'conheceCondominio: Não conheço' || nome === 'conheceCondominio: Conheço de nome') return mostrar('condominio', 'Vem ver o <b>condomínio</b> 🏢');
    if (nome === 'conheceCondominio: Já visitei') return mostrar('jaVisitou', 'Agora é ver <b>esta unidade</b> 🔑');
    if (nome === 'ver_video' || nome === 'video_play') return mostrar('video', 'Ao vivo é <b>outra coisa</b> 🎬');
    if (nome === 'ver_destaques') return mostrar('destaques', 'Curtiu? Veja <b>de pertinho</b> ✨');
    if (/^faq: /.test(nome)) return mostrar('faq', 'Dúvida? <b>Bora conversar</b> 💬');
    if (nome === 'comparar' || /^interesse_/.test(nome)) return mostrar('opcoes', 'Dá pra visitar <b>mais de uma</b> 😉');
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-cz-clique]');
    if (el && el !== alvo) setTimeout(function () { porClique(el.getAttribute('data-cz-clique')); }, 400);
  }, true);

  alvo.addEventListener('click', function () {
    var b = document.getElementById('barra-agendar') || document.querySelector('[data-abrir-form]'); if (b) b.click();
  });

  // ── Tempo na página e volta do cliente ─────────────────
  function voltou() {
    try { var d = JSON.parse(localStorage.getItem('lidder_cz_v1') || '{}'); return (d.visitas || []).length > 1; } catch (e) { return false; }
  }
  // Veio de anúncio com Grupo de Gatilho de Origem (/assets/ggo.js): a 1ª frase fala no tom do anúncio.
  var fraseGgo = function () { try { return window.LIDDER_GGO && LIDDER_GGO.fraseInicial(); } catch (e) { return ''; } };
  setTimeout(function () {
    var fg = fraseGgo();
    if (voltou()) mostrar('voltou', 'Que bom te ver <b>de novo</b>! 😄');
    else if (fg) mostrar('inicio', fg);
    else mostrar('inicio', Math.random() < .5 ? 'Oi! 👋 Fique <b>à vontade</b>' : 'Visita <b>sem compromisso</b> 😊');
  }, fraseGgo() ? 3000 : 6000);
  setTimeout(function () { mostrar('confirma', 'Confirmação <b>no WhatsApp</b> 📲'); }, 45000);
  setTimeout(function () { mostrar('rapido', 'Agendar leva <b>1 minutinho</b> ⏱️'); }, 100000);

  // Depois do pedido enviado, a frase só confirma.
  // (o botão "Agendar visita" do topo foi retirado a pedido do Leo; a barra de baixo segue)
  var cta = document.getElementById('barra-agendar');
  if (cta && window.MutationObserver) new MutationObserver(function () {
    if (/enviado/i.test(cta.textContent) && !fim) { ultimaTroca = 0; mostrar('enviado', '<b>Pedido recebido!</b> 🎉', true); }
  }).observe(cta, { childList: true, characterData: true, subtree: true });
})();
