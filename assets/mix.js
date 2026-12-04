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

  var pedido = (new URLSearchParams(location.search).get('id') || '').trim().toUpperCase();
  var mixGuardado = ler(CHAVE_MIX);
  var pgs = ler(CHAVE_PG) || {};
  pgs.porId = pgs.porId || {};
  var idInicial = pedido || pgs.padrao || '';
  var pgInicial = pgs.porId[idInicial] || null;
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
