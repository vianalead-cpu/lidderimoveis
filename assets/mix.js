// Dados da página do imóvel, do mix da campanha e dos horários de visita,
// lidos AUTOMATICAMENTE da planilha (Apps Script, GET ?acao=pagina&id=...).
// Só vão para o site imóveis ATIVOS e só a parte pública (Ficha pública e
// "Página do anúncio" do ADM) — a descrição interna nunca sai da planilha.
// A última resposta fica guardada no aparelho para abrir rápido; a nova
// substitui assim que chega.
(function () {
  var CHAVE_MIX = 'lidder_mix_v1';
  var CHAVE_PG = 'lidder_pg_v1';
  var AGENDA_VALIDADE_MS = 20 * 60 * 1000; // horários guardados valem pouco: mudam a cada pedido

  var ler = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var gravar = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  // Código do imóvel: ?id= na URL ou, nas páginas geradas para SEO
  // (/imovel/<código>/), o código gravado na própria página.
  var pre = window.LIDDER_PRE || null; // dados do imóvel gravados na página (SEO)
  var pedido = (new URLSearchParams(location.search).get('id') || window.LIDDER_ID_PAGINA || '').trim().toUpperCase();
  var mixGuardado = ler(CHAVE_MIX);
  var pgs = ler(CHAVE_PG) || {};
  pgs.porId = pgs.porId || {};
  var idInicial = pedido || pgs.padrao || (pre && pre.codigo) || '';
  var pgInicial = pgs.porId[idInicial] || (pre && pre.codigo === idInicial ? pre : null);
  var hoje = new Date().toISOString().slice(0, 10);
  var agendaGuardada = pgs.agenda && Date.now() - (pgs.agenda.em || 0) < AGENDA_VALIDADE_MS
    ? pgs.agenda.dias.filter(function (d) { return d.data >= hoje; }) : null;

  var MIX = window.LIDDER_MIX = {
    pedido: pedido,                                 // código pedido na URL (?id=)
    anuncio: pgInicial ? pgInicial.codigo : '',     // imóvel desta página (isca)
    imovel: pgInicial,                              // dados públicos + "pagina"
    imoveis: mixGuardado && Array.isArray(mixGuardado.imoveis) ? mixGuardado.imoveis : [],
    agenda: agendaGuardada,                         // null = ainda não sabemos
    duracaoVisitaMin: 45,
    atualizado: false, // true depois que os dados vieram do servidor nesta visita
    falhou: false,
    aviso: 'O corretor vai considerar todas as opções que você marcou e confirmará o agendamento com você antes, pelo WhatsApp informado.'
  };

  MIX.porCodigo = function (cod) {
    return MIX.imoveis.find(function (i) { return i.codigo === cod; }) || null;
  };
  MIX.preco = function (v) {
    return v ? 'R$ ' + Number(v).toLocaleString('pt-BR') : 'Preço sob consulta';
  };
  // Preço promocional: só existe quando "Preço original" está preenchido e é
  // MAIOR que o "Preço". Aí o original aparece riscado e o Preço em destaque.
  MIX.original = function (i) {
    var de = i && Number(i.precoOriginal), por = i && Number(i.preco);
    return de > 0 && por > 0 && de > por ? de : 0;
  };
  MIX.descontoPct = function (i) {
    var de = MIX.original(i);
    return de ? Math.max(1, Math.round((1 - Number(i.preco) / de) * 100)) : 0;
  };
  // HTML (para innerHTML): "De ~~R$ 1.050.000~~ R$ 949.000 -10%".
  MIX.precoHtml = function (i, semSelo) {
    var p = MIX.preco(i && i.preco);
    if (!MIX.original(i)) return p;
    return '<span class="pr-promo"><s class="pr-de" aria-label="Preço original ' + MIX.preco(MIX.original(i)) + '">' +
      MIX.preco(MIX.original(i)) + '</s> <span class="pr-por">' + p + '</span>' +
      (semSelo ? '' : ' <span class="pr-off">-' + MIX.descontoPct(i) + '%</span>') + '</span>';
  };
  // Texto simples (títulos, meta): "R$ 949.000 (de R$ 1.050.000)".
  MIX.precoTexto = function (i) {
    var p = MIX.preco(i && i.preco);
    return MIX.original(i) ? p + ' (de ' + MIX.preco(MIX.original(i)) + ')' : p;
  };
  (function () {
    var css = '.pr-promo{display:inline-flex;flex-wrap:wrap;align-items:baseline;gap:2px 7px}' +
      '.pr-de{color:#8a8a8a;font-weight:500;font-size:.78em;text-decoration:line-through;text-decoration-color:#EF6236;text-decoration-thickness:2px}' +
      '.pr-por{color:#C2431B;font-weight:800}' +
      '.pr-off{background:#C2431B;color:#fff;font-size:.68em;font-weight:800;padding:2px 7px;border-radius:99px;letter-spacing:0;align-self:center}';
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  })();
  // "98 m² · 3 quartos (1 suíte) · 2 vagas", pulando o que não foi preenchido.
  MIX.specs = function (i) {
    var p = [];
    if (i.area) p.push(i.area + ' m²');
    if (i.quartos) p.push(i.quartos);
    if (i.vagas) p.push(i.vagas + (i.vagas > 1 ? ' vagas' : ' vaga'));
    return p.join(' · ');
  };
  // Bairro = 1ª parte do campo "local" da página ("Jardim Goiás · Goiânia-GO").
  MIX.bairro = function () {
    var l = MIX.imovel && MIX.imovel.pagina && MIX.imovel.pagina.local;
    return l ? l.split(/\s*[·,]\s*/)[0] : '';
  };
  // Fotos (até 3, a 1ª é a capa), nesta ordem de preferência:
  // 1) coluna "fotos" da planilha (enviadas pelo ADM); 2) exemplos de /assets/fotos.js;
  // 3) arquivo /assets/imoveis/<código>.jpg (e .svg se faltar).
  MIX.fotos = function (cod) {
    var im = (MIX.imovel && MIX.imovel.codigo === cod) ? MIX.imovel : MIX.porCodigo(cod);
    var f = im && Array.isArray(im.fotos) && im.fotos.length ? im.fotos : (window.FOTOS && window.FOTOS[cod]);
    if (typeof f === 'string') f = [f];
    return f && f.length ? f.slice(0, 3) : ['/assets/imoveis/' + encodeURIComponent(cod) + '.jpg'];
  };
  MIX.foto = function (cod) { return MIX.fotos(cod)[0]; };
  MIX.fotoErro = "if(!this.dataset.f){this.dataset.f=1;this.src=this.src.replace(/\\.jpg$/,'.svg')}else if(this.closest('.op')){this.style.display='none'}else{this.style.visibility='hidden'}";

  MIX.definirAgenda = function (dias) {
    MIX.agenda = Array.isArray(dias) ? dias : [];
    pgs.agenda = { em: Date.now(), dias: MIX.agenda };
    gravar(CHAVE_PG, pgs);
  };

  // Busca tudo de novo. Resolve sempre (com o que estiver guardado se falhar).
  MIX.carregar = function () {
    var url = window.LIDDER_ENDPOINT;
    if (!url) { MIX.falhou = true; return Promise.resolve(MIX); }
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 15000);
    var q = 'acao=pagina' + (pedido ? '&id=' + encodeURIComponent(pedido) : '');
    return fetch(url + (url.indexOf('?') >= 0 ? '&' : '?') + q, { signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok || !Array.isArray(j.imoveis)) throw new Error('resposta_invalida');
        MIX.imoveis = j.imoveis;
        MIX.imovel = j.imovel || null;
        MIX.anuncio = j.imovel ? j.imovel.codigo : '';
        MIX.duracaoVisitaMin = j.duracaoVisitaMin || 45;
        MIX.atualizado = true;
        MIX.falhou = false;
        gravar(CHAVE_MIX, { em: Date.now(), imoveis: j.imoveis });
        if (j.imovel) {
          pgs.porId[j.imovel.codigo] = j.imovel;
          if (pedido && pedido !== j.imovel.codigo) pgs.porId[pedido] = j.imovel; // código antigo → isca atual
          if (!pedido) pgs.padrao = j.imovel.codigo;
        }
        MIX.definirAgenda(j.agenda);
        return MIX;
      })
      .catch(function () { MIX.falhou = true; return MIX; })
      .then(function (m) { clearTimeout(timer); return m; });
  };
})();
