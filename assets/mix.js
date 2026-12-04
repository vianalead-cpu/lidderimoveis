// Mix da campanha, lido AUTOMATICAMENTE da aba PORTFOLIO (via Apps Script,
// GET ?acao=mix). Só vão para o site os imóveis ATIVOS e só a "Ficha pública"
// preenchida no ADM — a descrição interna nunca sai da planilha.
// A última lista recebida fica guardada no aparelho para abrir rápido e para
// o caso de o servidor demorar; a lista nova substitui assim que chega.
(function () {
  var CHAVE = 'lidder_mix_v1';
  var guardado = null;
  try { guardado = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) { guardado = null; }

  var MIX = window.LIDDER_MIX = {
    anuncio: 'EXE-01', // imóvel do anúncio desta landing (mesmo código do ADM)
    imoveis: guardado && Array.isArray(guardado.imoveis) ? guardado.imoveis : [],
    atualizado: false, // true depois que a lista veio do servidor nesta visita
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
  // Foto por convenção: /assets/imoveis/<código>.jpg, senão .svg.
  MIX.foto = function (cod) { return '/assets/imoveis/' + encodeURIComponent(cod) + '.jpg'; };
  MIX.fotoErro = "if(!this.dataset.f){this.dataset.f=1;this.src=this.src.replace(/\.jpg$/,'.svg')}else if(this.closest('.op')){this.style.display='none'}else{this.style.visibility='hidden'}";

  // Busca a lista atual. Resolve sempre (com a lista guardada se falhar).
  MIX.carregar = function () {
    var url = window.LIDDER_ENDPOINT;
    if (!url) return Promise.resolve(MIX.imoveis);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    return fetch(url + (url.indexOf('?') >= 0 ? '&' : '?') + 'acao=mix', { signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok || !Array.isArray(j.imoveis)) throw new Error('resposta_invalida');
        MIX.imoveis = j.imoveis;
        MIX.atualizado = true;
        try { localStorage.setItem(CHAVE, JSON.stringify({ em: Date.now(), imoveis: j.imoveis })); } catch (e) {}
        return MIX.imoveis;
      })
      .catch(function () { return MIX.imoveis; })
      .then(function (lista) { clearTimeout(timer); return lista; });
  };
})();
