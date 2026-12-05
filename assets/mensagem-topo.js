/* Lídder — mensagem discreta no cabeçalho, entre a logo e "Agendar visita"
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
    'font-size:.78rem;line-height:1.25;color:rgba(255,255,255,.86);cursor:pointer;opacity:0;transition:opacity .6s ease;' +
    'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.topo-msg.on{opacity:1}.topo-msg b{color:#FFB79C;font-weight:700}' +
    '@media (min-width:700px){.topo-msg{font-size:.86rem}}@media (max-width:340px){.topo-msg{display:none}}';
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
    mostradas.push(chave);
    try { cz() && cz().marco('mensagem_topo', mostradas.join(', ')); } catch (e) {}
  }

  // ── O que o cliente faz → frase ───────────────────────
  var PRIORIDADE = {
    'Espaço': '<b>Sinta o espaço</b> ao vivo',
    'Segurança': 'Veja a <b>portaria</b> na visita',
    'Localização': 'Conheça a <b>vizinhança</b>',
    'Lazer': 'Conheça o <b>lazer</b> ao vivo',
    'Acabamento': '<b>Acabamento</b> se vê ao vivo',
    'Preço': 'Tire dúvidas de <b>pagamento</b>'
  };
  function porClique(nome) {
    if (!nome) return;
    var m;
    if ((m = nome.match(/^prioridade_(.+)$/)) && PRIORIDADE[m[1]]) return mostrar('prio_' + m[1], PRIORIDADE[m[1]]);
    if (nome === 'foto_amei') return mostrar('amei', 'Ao vivo é <b>ainda melhor</b>');
    if (nome === 'foto_gostei') return mostrar('gostei', 'Que tal ver <b>pessoalmente</b>?');
    if (/^morar_Filhos/.test(nome)) return mostrar('filhos', 'Veja os <b>quartos das crianças</b>');
    if (nome === 'morar_Pets') return mostrar('pets', 'Veja o espaço do <b>seu pet</b>');
    if (nome === 'morar_Pais ou idosos') return mostrar('idosos', 'Confira os <b>acessos</b> com calma');
    if (nome === 'morar_É para investir') return mostrar('investir', 'Tire dúvidas de <b>investimento</b>');
    if (nome === 'conheceBairro: Não conheço' || nome === 'conheceBairro: Conheço pouco') {
      var b = bairro(); return mostrar('bairro', 'Conheça ' + (b ? 'o <b>' + esc(b) + '</b>' : 'o <b>bairro</b>'));
    }
    if (nome === 'conheceCondominio: Não conheço' || nome === 'conheceCondominio: Conheço de nome') return mostrar('condominio', 'Conheça o <b>condomínio</b> por dentro');
    if (nome === 'conheceCondominio: Já visitei') return mostrar('jaVisitou', 'Agora, veja <b>esta unidade</b>');
    if (nome === 'ver_video' || nome === 'video_play') return mostrar('video', 'Ao vivo é <b>outra coisa</b>');
    if (nome === 'ver_destaques') return mostrar('destaques', 'Veja os destaques <b>de perto</b>');
    if (nome === 'comparar' || /^interesse_/.test(nome)) return mostrar('opcoes', 'Visite <b>mais de uma</b> opção');
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-cz-clique]');
    if (el && el !== alvo) setTimeout(function () { porClique(el.getAttribute('data-cz-clique')); }, 400);
  }, true);

  alvo.addEventListener('click', function () {
    var b = document.querySelector('.topo-cta'); if (b) b.click();
  });

  // ── Tempo na página e volta do cliente ─────────────────
  function voltou() {
    try { var d = JSON.parse(localStorage.getItem('lidder_cz_v1') || '{}'); return (d.visitas || []).length > 1; } catch (e) { return false; }
  }
  setTimeout(function () {
    if (voltou()) mostrar('voltou', 'Que bom te ver <b>de novo</b>!');
    else mostrar('inicio', 'Visita <b>sem compromisso</b>');
  }, 6000);
  setTimeout(function () { mostrar('confirma', 'Corretor confirma <b>no WhatsApp</b>'); }, 45000);
  setTimeout(function () { mostrar('rapido', 'Agendar leva <b>menos de 1 min</b>'); }, 100000);

  // Depois do pedido enviado, a frase só confirma.
  var cta = document.querySelector('.topo-cta');
  if (cta && window.MutationObserver) new MutationObserver(function () {
    if (/enviado/i.test(cta.textContent) && !fim) { ultimaTroca = 0; mostrar('enviado', 'Pedido recebido <b>✓</b>', true); }
  }).observe(cta, { childList: true, characterData: true, subtree: true });
})();
