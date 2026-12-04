// Seletor de dia e horário da visita (usado na página do imóvel e em /agendar/).
// Os horários vêm do ADM → Agenda (via LIDDER_MIX.agenda). Horário já pedido por
// outro cliente não aparece; se alguém pegar o mesmo horário segundos antes,
// o servidor recusa e a página chama atualizar(agendaNova, true).
//
//   const ag = LidderAgenda(elemento, { aoEscolher(valor) {} });
//   ag.atualizar(dias)   // [{ data:'2026-12-07', semana:'seg', dia:'07/12', horarios:['09:00', ...] }] ou null (carregando)
//   ag.valor()           // { visitaData, visitaHora, visitaCombinar }
//   ag.valido()          // escolheu horário OU "combinar pelo WhatsApp"
//   ag.texto()           // "sábado, 06/12 às 09:45" | "a combinar pelo WhatsApp" | ""
(function () {
  var LONGO = { seg: 'segunda', ter: 'terça', qua: 'quarta', qui: 'quinta', sex: 'sexta', 'sáb': 'sábado', dom: 'domingo' };

  var css = '' +
    '.ag-dias{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px;margin:0 -2px;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch}' +
    '.ag-dia{flex:0 0 auto;scroll-snap-align:start;min-width:64px;display:grid;gap:1px;justify-items:center;padding:9px 10px;border:1.5px solid #e6e6e6;border-radius:12px;background:#fff;cursor:pointer;font:inherit;color:inherit}' +
    '.ag-dia small{font-size:.68rem;color:#666;text-transform:uppercase;letter-spacing:.04em}' +
    '.ag-dia b{font-size:1rem}' +
    '.ag-dia span{font-size:.66rem;color:#1f9d63;font-weight:600}' +
    '.ag-dia:hover{border-color:#bdbdbd}' +
    '.ag-dia[aria-checked="true"]{border-color:#EF6236;background:#fff1ec}' +
    '.ag-dia[aria-checked="true"] b{color:#C2431B}' +
    '.ag-horas{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:8px;margin-top:8px}' +
    '.ag-hora{padding:11px 4px;border:1.5px solid #e6e6e6;border-radius:10px;background:#fff;cursor:pointer;font:inherit;font-weight:700;font-variant-numeric:tabular-nums;color:inherit}' +
    '.ag-hora:hover{border-color:#bdbdbd}' +
    '.ag-hora[aria-checked="true"]{border-color:#EF6236;background:#EF6236;color:#fff}' +
    '.ag-rot{font-size:.8rem;font-weight:600;color:#666;margin:12px 0 0}' +
    '.ag-combinar{display:block;margin:14px auto 0;background:none;border:0;padding:4px;color:#666;font:inherit;font-size:.86rem;text-decoration:underline;cursor:pointer}' +
    '.ag-combinar[aria-pressed="true"]{color:#C2431B;font-weight:700;text-decoration:none}' +
    '.ag-resumo{display:flex;gap:9px;align-items:flex-start;margin:12px 0 0;padding:10px 12px;border-radius:12px;background:#e7f6ee;color:#17603d;font-size:.88rem;line-height:1.4}' +
    '.ag-aviso{margin:10px 0 0;padding:10px 12px;border-radius:12px;background:#fdecea;color:#c0392b;font-size:.86rem;line-height:1.4}' +
    '.ag-info{margin:0;padding:12px 14px;border-radius:12px;background:#f3f3f3;color:#3a3a3a;font-size:.9rem;line-height:1.45}' +
    '.ag-carregando{color:#666;font-size:.9rem;padding:10px 0}' +
    '.ag-dia:focus-visible,.ag-hora:focus-visible{outline:3px solid rgba(239,98,54,.45);outline-offset:2px}';
  var estilo = document.createElement('style');
  estilo.textContent = css;
  document.head.appendChild(estilo);

  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ICONE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;margin-top:1px"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/></svg>';

  window.LidderAgenda = function (box, opcoes) {
    opcoes = opcoes || {};
    var dias = null, diaSel = '', horaSel = '', combinar = false, aviso = '';

    function hojeISO(desloc) {
      var d = new Date(Date.now() + (desloc || 0) * 86400000);
      return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    }
    function rotuloDia(d) {
      if (d.data === hojeISO(0)) return 'hoje';
      if (d.data === hojeISO(1)) return 'amanhã';
      return d.semana;
    }
    function avisar() { if (opcoes.aoEscolher) opcoes.aoEscolher(api.valor()); }

    function render() {
      if (dias === null) { box.innerHTML = '<div class="ag-carregando">Carregando horários disponíveis…</div>'; return; }
      var html = '';
      if (!dias.length) {
        combinar = true;
        html = '<p class="ag-info">No momento não há horários livres no site. O corretor combina o melhor dia e horário com você pelo WhatsApp.</p>';
      } else {
        if (!diaSel || !dias.some(function (d) { return d.data === diaSel; })) diaSel = combinar ? '' : dias[0].data;
        html += '<div class="ag-dias" role="radiogroup" aria-label="Dia da visita">' + dias.map(function (d) {
          return '<button type="button" class="ag-dia" role="radio" aria-checked="' + (d.data === diaSel) + '" data-dia="' + esc(d.data) + '">' +
            '<small>' + esc(rotuloDia(d)) + '</small><b>' + esc(d.dia) + '</b><span>' + d.horarios.length + (d.horarios.length > 1 ? ' horários' : ' horário') + '</span></button>';
        }).join('') + '</div>';
        var dia = dias.filter(function (d) { return d.data === diaSel; })[0];
        if (dia) {
          html += '<p class="ag-rot">Horários de ' + esc(LONGO[dia.semana] || dia.semana) + ', ' + esc(dia.dia) + ' <span style="font-weight:400">(visitas de ' + ((window.LIDDER_MIX && LIDDER_MIX.duracaoVisitaMin) || 45) + ' min)</span></p>' +
            '<div class="ag-horas" role="radiogroup" aria-label="Horário da visita">' + dia.horarios.map(function (h) {
              return '<button type="button" class="ag-hora" role="radio" aria-checked="' + (h === horaSel) + '" data-hora="' + esc(h) + '">' + esc(h) + '</button>';
            }).join('') + '</div>';
        }
        html += '<button type="button" class="ag-combinar" aria-pressed="' + combinar + '">' + (combinar ? '✓ Vou combinar o horário pelo WhatsApp' : 'Nenhum horário serve? Combinar pelo WhatsApp') + '</button>';
      }
      if (aviso) html += '<p class="ag-aviso" role="alert">' + esc(aviso) + '</p>';
      if (api.valido()) html += '<div class="ag-resumo">' + ICONE + '<span>' + (combinar ? 'O corretor vai combinar o dia e o horário com você pelo WhatsApp.' : 'Visita: <b>' + esc(api.texto()) + '</b>. O corretor confirma com você pelo WhatsApp antes.') + '</span></div>';
      box.innerHTML = html;

      box.querySelectorAll('.ag-dia').forEach(function (b) {
        b.addEventListener('click', function () { diaSel = b.dataset.dia; horaSel = ''; combinar = false; aviso = ''; render(); avisar(); });
      });
      box.querySelectorAll('.ag-hora').forEach(function (b) {
        b.addEventListener('click', function () { horaSel = b.dataset.hora; combinar = false; aviso = ''; render(); avisar(); if (opcoes.aoCompletar) opcoes.aoCompletar(api.valor()); });
      });
      var c = box.querySelector('.ag-combinar');
      if (c) c.addEventListener('click', function () {
        combinar = !combinar; if (combinar) horaSel = ''; aviso = ''; render(); avisar();
        if (combinar && opcoes.aoCompletar) opcoes.aoCompletar(api.valor());
      });
    }

    var api = {
      // conflito=true: o servidor recusou o horário escolhido (outra pessoa pegou antes).
      atualizar: function (novos, conflito) {
        dias = Array.isArray(novos) ? novos : (novos === null ? null : []);
        if (dias && horaSel) {
          var dia = dias.filter(function (d) { return d.data === diaSel; })[0];
          if (conflito || !dia || dia.horarios.indexOf(horaSel) < 0) {
            aviso = 'O horário ' + horaSel + ' acabou de ser reservado por outra pessoa. Escolha outro, por favor.';
            horaSel = '';
          }
        }
        render(); avisar();
      },
      valor: function () {
        return { visitaData: !combinar && horaSel ? diaSel : '', visitaHora: !combinar ? horaSel : '', visitaCombinar: combinar };
      },
      valido: function () { return combinar || !!(diaSel && horaSel); },
      texto: function () {
        if (combinar) return 'a combinar pelo WhatsApp';
        if (!horaSel) return '';
        var dia = (dias || []).filter(function (d) { return d.data === diaSel; })[0];
        return dia ? (LONGO[dia.semana] || dia.semana) + ', ' + dia.dia + ' às ' + horaSel : '';
      },
      textoCurto: function () {
        if (combinar) return 'A combinar pelo WhatsApp';
        var dia = (dias || []).filter(function (d) { return d.data === diaSel; })[0];
        return dia && horaSel ? dia.semana + ' ' + dia.dia + ' · ' + horaSel : '';
      }
    };
    render();
    return api;
  };
})();
