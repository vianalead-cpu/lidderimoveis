/* Lídder — movimento na página (pedido do Leo, 2026-12-05: "está tudo muito
   estático durante a navegação").
   - Seções e itens entram suavemente ao rolar (de baixo para cima, em cascata).
   - Botões afundam ao tocar; cartões sobem um pouco no mouse.
   - Opção escolhida dá um "pulo"; "✓ Anotado" aparece deslizando.
   - "Agendar visita" da barra pisca um brilho de tempos em tempos.
   - Link "Ver ›" balança a seta; passos do formulário entram deslizando.
   Quem pediu menos movimento no aparelho (prefers-reduced-motion) não vê nada disso.
   Só mexe no visual: nada aqui é enviado nem muda o que o MAX recebe. */
(function () {
  'use strict';
  if (window.__lidderMov) return; window.__lidderMov = true;
  var reduzir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var css = [
    // Toque e mouse
    'button,.chip,.chip-op,.prio,.cz-chip,.cz-card,.cz-reage button,.choice label,.opt label,.quartos label,.btn,.esc,.btn-link,.seta{transition:transform .14s ease,box-shadow .2s ease,background-color .2s ease,color .2s ease,border-color .2s ease}',
    'button:active,.chip:active,.chip-op:active,.prio:active,.cz-chip:active,.cz-card:active,.choice label:active,.opt label:active,.quartos label:active,.btn:active,.esc:active{transform:scale(.96)}',
    '@media (hover:hover){.cz-card:hover,.prio:hover,.op:hover,.dest:hover,.faq details:hover{transform:translateY(-3px);box-shadow:0 8px 22px rgba(0,0,0,.08)}.btn-laranja:hover,.topo-cta:hover{transform:translateY(-2px);box-shadow:0 8px 20px rgba(239,98,54,.35)}}',
    '.op,.dest,.faq details{transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease}',
    // Escolheu: pulo
    '@keyframes mv-pop{0%{transform:scale(1)}40%{transform:scale(1.08)}100%{transform:scale(1)}}',
    '.chip[aria-pressed="true"],.prio[aria-pressed="true"],.cz-chip[aria-pressed="true"],.cz-card[aria-pressed="true"],.cz-reage button[aria-pressed="true"],.choice input:checked+label,.opt input:checked+label,.quartos input:checked+label,.op .interesse[aria-pressed="true"]{animation:mv-pop .34s cubic-bezier(.3,1.6,.5,1)}',
    // "✓ Anotado"
    '@keyframes mv-sobe{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
    '.cz-ok:not([hidden]){animation:mv-sobe .35s ease both}',
    // Passos do formulário
    '@keyframes mv-passo{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:none}}',
    '.step.active{animation:mv-passo .32s cubic-bezier(.2,.8,.2,1) both}',
    // Brilho no "Agendar visita" da barra e do topo
    '@keyframes mv-brilho{0%,72%{background-position:-160% 0}100%{background-position:260% 0}}',
    '#barra-agendar,.topo-cta{background-image:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.38) 50%,transparent 65%);background-size:220% 100%;background-repeat:no-repeat;animation:mv-brilho 4.5s ease-in-out infinite}',
    // "Ver ›"
    '@keyframes mv-seta{0%,60%,100%{transform:none}75%{transform:translateX(4px)}}',
    '.cz-abrir .v span{display:inline-block;animation:mv-seta 2.2s ease-in-out infinite}',
    // Entrar ao rolar
    '.mv{opacity:0;transform:translateY(22px);transition:opacity .55s ease,transform .6s cubic-bezier(.2,.8,.2,1)}',
    '.mv.mv-in{opacity:1;transform:none}',
    // (zoom das fotos do imóvel fica no próprio index.html)
    ''
  ].join('\n');

  if (reduzir) return;
  var st = document.createElement('style'); st.id = 'mv-estilo'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  // ── Entrar ao rolar ─────────────────────────────────────
  // Blocos inteiros e, dentro deles, os itens em cascata.
  var BLOCOS = 'main section.bloco, main section.pronto, main section.mais, .cz-bloco, .cz-abrir, .agendar-opcoes, section[data-cz="agendar_opcoes"], footer.empresa';
  var ITENS = '.dest, .tag, .cz-card, .cz-chip, .prio, .op, .faq details, .chip';
  if (!('IntersectionObserver' in window)) return;

  var fila = [], timer = 0;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target); fila.push(e.target);
    });
    if (!timer) timer = setTimeout(soltar, 16);
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });

  function soltar() {
    timer = 0;
    // Cascata: cada item do mesmo lote entra 55 ms depois do anterior (máx. 0,6 s).
    fila.forEach(function (el, i) {
      el.style.transitionDelay = Math.min(i * 55, 600) + 'ms';
      el.classList.add('mv-in');
      // Depois de entrar, sai das classes para o toque e o mouse voltarem a mexer.
      setTimeout(function () { el.style.transitionDelay = ''; el.classList.remove('mv', 'mv-in'); }, Math.min(i * 55, 600) + 700);
    });
    fila = [];
  }

  function naTela(el) {
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < (window.innerHeight || 800) * 0.95 && r.height > 0;
  }

  function preparar(el) {
    if (el.__mv) return; el.__mv = true;
    // "Perguntas rápidas!" trocam de pergunta o tempo todo: nunca esconder nada delas.
    if (el.closest && el.closest('#cz-r20, .r20-rapidas')) return;
    // O que já está na tela ao abrir a página fica como está (não pisca).
    if (naTela(el)) return;
    el.classList.add('mv'); io.observe(el);
  }

  function varrer() {
    document.querySelectorAll(BLOCOS).forEach(preparar);
    document.querySelectorAll(ITENS).forEach(function (el) {
      // Itens dentro de um bloco que ainda vai entrar seguem o bloco (sem cascata dupla),
      // exceto listas maiores, que ficam mais vivas em cascata.
      if (el.closest('.folha, .modal, [role="dialog"]')) return;
      preparar(el);
    });
  }

  var agendado = 0;
  function depois() { if (agendado) return; agendado = setTimeout(function () { agendado = 0; varrer(); }, 120); }

  function iniciar() {
    varrer();
    new MutationObserver(depois).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('lidder:imovel', depois);
    // Segurança: nada fica invisível se algo der errado (alguns navegadores de
    // aplicativo não avisam a entrada na tela). Ao rolar, mostra o que já passou
    // ou está na tela; e depois de 4 s mostra tudo de qualquer jeito.
    var revelar = function (tudo) {
      document.querySelectorAll('.mv:not(.mv-in)').forEach(function (el) {
        if (tudo || el.getBoundingClientRect().top < (window.innerHeight || 800)) { io.unobserve(el); el.classList.add('mv-in'); }
      });
    };
    var rr = 0;
    window.addEventListener('scroll', function () { if (rr) return; rr = setTimeout(function () { rr = 0; revelar(false); }, 150); }, { passive: true });
    setTimeout(function () { revelar(false); }, 2500);
    setTimeout(function () { revelar(true); }, 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
