// ═══════════════════════════════════════════════════════════════
// LIDDER IMÓVEIS — Captação de compradores (Fase 1: recebimento)
// Planilha e script próprios, na conta Google do gestor
// (separados da BASE INTELIGENTE).
// ═══════════════════════════════════════════════════════════════
//
// O QUE ESTA FASE FAZ (em poucos segundos, sem depender da IA):
//   1. Recebe o formulário do site (doPost).
//   2. Trava a fila e descarta envio repetido (mesma "chaveEnvio").
//   3. Gera o ID do cadastro (LDR-000001…) e grava a linha na aba CADASTROS.
//   4. Envia o e-mail imediato para a gestão comercial.
//   5. Registra a data/hora do e-mail e o ID da mensagem no Gmail
//      (prova da DATA OFICIAL DE CAPTAÇÃO) → status PENDENTE_IA.
//   Se o e-mail falhar: status ERRO_EMAIL e nova tentativa automática a cada
//   5 min (função processarPendencias, gatilho criado por configurar()).
//
// DESTINATÁRIO DO E-MAIL:
//   Por padrão, a própria conta dona do script. Para mudar sem editar código:
//   ⚙ Configurações do projeto → Propriedades do script → adicionar
//   EMAIL_GESTAO = endereço desejado (aceita vários, separados por vírgula).
//
// INSTALAÇÃO (uma vez):
//   1. Na conta Google do gestor, crie uma planilha nova
//      ("LIDDER — Controle Comercial").
//   2. Extensões → Apps Script. Apague o conteúdo e cole este arquivo inteiro.
//      (Também funciona como script avulso em script.google.com: nesse caso
//      configurar() cria a planilha e mostra o link no registro de execução.)
//   3. Salve. No seletor de funções escolha "configurar" e clique Executar.
//      Autorize os acessos pedidos (planilha, Gmail, gatilhos).
//   4. Escolha "testarCadastro" e Executar: deve aparecer uma linha na aba
//      CADASTROS e chegar um e-mail na conta.
//   5. Implantar → Nova implantação → tipo "App da Web":
//        Executar como: Eu
//        Quem pode acessar: Qualquer pessoa
//      Copie a URL que termina em /exec e cole no ENDPOINT do index.html.
//   Ao alterar o código depois: Implantar → Gerenciar implantações → editar
//   (lápis) → Versão: "Nova versão". Assim a URL /exec continua a mesma.
// ═══════════════════════════════════════════════════════════════

var CONFIG = {
  REMETENTE_NOME: 'Lidder Imóveis — Captação',
  TZ: 'America/Sao_Paulo',
  ABA_CADASTROS: 'CADASTROS',
  NOME_PLANILHA: 'LIDDER — Controle Comercial',
  MAX_TENTATIVAS_EMAIL: 5,
  // Cadastro que ficou em RECEBIDO por mais que isso (ex.: o script caiu entre
  // gravar e enviar) é tratado como e-mail pendente pela rotina de pendências.
  RECEBIDO_PRESO_MS: 10 * 60 * 1000
};

var STATUS = {
  RECEBIDO: 'RECEBIDO',
  PENDENTE_IA: 'PENDENTE_IA',
  ERRO_EMAIL: 'ERRO_EMAIL',
  FALHA_EMAIL: 'FALHA_EMAIL' // esgotou as tentativas: precisa de ação manual
};

// Ordem das colunas da aba CADASTROS. Colunas novas: sempre no FIM.
var CAB_CADASTROS = [
  'idCadastro', 'status', 'recebidoEm', 'emailEnviadoEm', 'emailMessageId',
  'nome', 'telefone', 'objetivo', 'motivo',
  'imovelOrigem', 'pagina',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid',
  'consentimentoLGPD', 'textoConsentimento',
  'tentativasEmail', 'ultimoErro',
  'tentativasIA', 'dossieEm', 'rankingImoveis', 'dossie',
  'chaveEnvio', 'recebidoTimestamp', 'userAgent'
];

var OBJETIVOS = { moradia: 'Moradia', investimento: 'Investimento' };

function emailGestao_() {
  var prop = PropertiesService.getScriptProperties().getProperty('EMAIL_GESTAO');
  return (prop && prop.trim()) || Session.getEffectiveUser().getEmail();
}


// ═══════════════════════════════════════════════════════════════
// ROTAS HTTP
// ═══════════════════════════════════════════════════════════════

function doGet() {
  return json_({ ok: true, servico: 'lidder-captacao' });
}

function doPost(e) {
  var d;
  try {
    d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, erro: 'corpo_invalido' });
  }
  if (d.acao !== 'cadastro') return json_({ ok: false, erro: 'acao_desconhecida' });
  // Campo-isca invisível: só robôs preenchem. Responde "ok" sem gravar nada.
  if (d.website) return json_({ ok: true });

  var dados = validar_(d);
  if (!dados.ok) return json_(dados);

  var reg;
  try {
    reg = registrarCadastro_(dados.valores);
  } catch (err) {
    console.error('Falha ao gravar cadastro: ' + (err && err.message || err));
    return json_({ ok: false, erro: 'erro_interno' });
  }
  if (!reg.ok) return json_(reg);
  if (!reg.duplicado) enviarEmailCadastro_(reg.idCadastro);
  return json_({ ok: true, idCadastro: reg.idCadastro });
}


// ═══════════════════════════════════════════════════════════════
// VALIDAÇÃO
// ═══════════════════════════════════════════════════════════════

function validar_(d) {
  var nome = texto_(d.nome, 120);
  var telefone = texto_(d.telefone, 30);
  var digitos = telefone.replace(/\D/g, '');
  var motivo = texto_(d.motivo, 2000);
  var objetivo = String(d.objetivo || '').toLowerCase();
  var chave = texto_(d.chaveEnvio, 64);

  if (nome.length < 2) return { ok: false, erro: 'nome_invalido' };
  if (digitos.length < 10 || digitos.length > 13) return { ok: false, erro: 'telefone_invalido' };
  if (!motivo) return { ok: false, erro: 'motivo_obrigatorio' };
  if (!OBJETIVOS[objetivo]) return { ok: false, erro: 'objetivo_invalido' };
  if (d.consentimentoLGPD !== true) return { ok: false, erro: 'consentimento_obrigatorio' };
  if (!/^[A-Za-z0-9-]{8,64}$/.test(chave)) return { ok: false, erro: 'chave_invalida' };

  return {
    ok: true,
    valores: {
      nome: nome,
      telefone: telefone,
      objetivo: OBJETIVOS[objetivo],
      motivo: motivo,
      imovelOrigem: texto_(d.imovelOrigem, 80),
      pagina: texto_(d.pagina, 300),
      utm_source: texto_(d.utm_source, 120),
      utm_medium: texto_(d.utm_medium, 120),
      utm_campaign: texto_(d.utm_campaign, 200),
      utm_content: texto_(d.utm_content, 200),
      utm_term: texto_(d.utm_term, 200),
      fbclid: texto_(d.fbclid, 300),
      consentimentoLGPD: 'SIM',
      textoConsentimento: texto_(d.textoConsentimento, 500),
      chaveEnvio: chave,
      userAgent: texto_(d.userAgent, 300)
    }
  };
}

function texto_(v, max) {
  return String(v == null ? '' : v).trim().slice(0, max);
}


// ═══════════════════════════════════════════════════════════════
// GRAVAÇÃO NA PLANILHA
// ═══════════════════════════════════════════════════════════════

function registrarCadastro_(v) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  try {
    var aba = abaCadastros_();

    // Mesmo envio chegando de novo (clique duplo, reenvio após falha de rede).
    var existente = acharLinha_(aba, 'chaveEnvio', v.chaveEnvio);
    if (existente) {
      return { ok: true, duplicado: true, idCadastro: lerLinha_(aba, existente).idCadastro };
    }

    var agora = new Date();
    var registro = {};
    Object.keys(v).forEach(function (k) { registro[k] = v[k]; });
    registro.idCadastro = proximoId_();
    registro.status = STATUS.RECEBIDO;
    registro.recebidoEm = dataHora_(agora);
    registro.recebidoTimestamp = agora.getTime();
    registro.tentativasEmail = 0;
    registro.tentativasIA = 0;

    aba.appendRow(CAB_CADASTROS.map(function (col) {
      return celulaSegura_(registro[col]);
    }));
    return { ok: true, duplicado: false, idCadastro: registro.idCadastro };
  } finally {
    lock.releaseLock();
  }
}

// Sequencial guardado nas Propriedades do script (só é chamado dentro do lock).
function proximoId_() {
  var props = PropertiesService.getScriptProperties();
  var n = parseInt(props.getProperty('ULTIMO_ID_CADASTRO') || '0', 10) + 1;
  props.setProperty('ULTIMO_ID_CADASTRO', String(n));
  return 'LDR-' + ('000000' + n).slice(-6);
}

// Texto vindo de formulário público começando com = + - @ seria lido pelo
// Sheets como fórmula. O apóstrofo força o Sheets a tratar como texto.
function celulaSegura_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number') return v;
  var s = String(v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

// Funciona com o script criado dentro da planilha (Extensões → Apps Script)
// ou avulso (script.google.com). O ID fica salvo em PLANILHA_ID; se o script
// for avulso e não houver planilha ainda, configurar() cria uma.
function planilha_(criarSeFaltar) {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PLANILHA_ID');
  if (id) return SpreadsheetApp.openById(id);

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    if (!criarSeFaltar) throw new Error('Planilha não configurada: execute a função configurar() no editor.');
    ss = SpreadsheetApp.create(CONFIG.NOME_PLANILHA);
  }
  props.setProperty('PLANILHA_ID', ss.getId());
  return ss;
}

function abaCadastros_(criarSeFaltar) {
  var ss = planilha_(criarSeFaltar);
  var aba = ss.getSheetByName(CONFIG.ABA_CADASTROS);
  if (!aba) {
    aba = ss.insertSheet(CONFIG.ABA_CADASTROS);
    prepararCabecalho_(aba);
  }
  return aba;
}

function prepararCabecalho_(aba) {
  aba.getRange(1, 1, 1, CAB_CADASTROS.length)
    .setValues([CAB_CADASTROS])
    .setFontWeight('bold').setBackground('#1d4ed8').setFontColor('#ffffff');
  aba.setFrozenRows(1);
}

function coluna_(nome) {
  var i = CAB_CADASTROS.indexOf(nome);
  if (i < 0) throw new Error('Coluna desconhecida: ' + nome);
  return i + 1;
}

// Procura pelo VALOR (não pela posição), então ordenar ou filtrar a planilha
// à mão não quebra nada.
function acharLinha_(aba, nomeColuna, valor) {
  var ultima = aba.getLastRow();
  if (ultima < 2 || !valor) return 0;
  var valores = aba.getRange(2, coluna_(nomeColuna), ultima - 1, 1).getValues();
  for (var i = 0; i < valores.length; i++) {
    if (String(valores[i][0]) === String(valor)) return i + 2;
  }
  return 0;
}

function lerLinha_(aba, linha) {
  var vals = aba.getRange(linha, 1, 1, CAB_CADASTROS.length).getValues()[0];
  var obj = {};
  CAB_CADASTROS.forEach(function (col, i) { obj[col] = vals[i]; });
  return obj;
}

function atualizarCampos_(aba, linha, campos) {
  Object.keys(campos).forEach(function (col) {
    aba.getRange(linha, coluna_(col)).setValue(celulaSegura_(campos[col]));
  });
}

function dataHora_(d) {
  return Utilities.formatDate(d, CONFIG.TZ, 'dd/MM/yyyy HH:mm:ss');
}


// ═══════════════════════════════════════════════════════════════
// E-MAIL IMEDIATO (data oficial de captação)
// ═══════════════════════════════════════════════════════════════

function enviarEmailCadastro_(idCadastro) {
  var aba = abaCadastros_();
  var linha = acharLinha_(aba, 'idCadastro', idCadastro);
  if (!linha) return;
  var c = lerLinha_(aba, linha);
  var tentativas = (parseInt(c.tentativasEmail, 10) || 0) + 1;

  try {
    var assunto = '[' + c.idCadastro + '] Novo cadastro — ' + c.nome + ' · ' + c.objetivo;
    GmailApp.sendEmail(emailGestao_(), assunto, emailTexto_(c), {
      htmlBody: emailHtml_(c),
      name: CONFIG.REMETENTE_NOME
    });

    var prova = localizarEmailEnviado_(c.idCadastro);
    atualizarCampos_(aba, linha, {
      status: STATUS.PENDENTE_IA,
      emailEnviadoEm: dataHora_(prova ? prova.data : new Date()),
      emailMessageId: prova ? prova.id : 'nao_localizado',
      tentativasEmail: tentativas,
      ultimoErro: ''
    });
  } catch (err) {
    atualizarCampos_(aba, linha, {
      status: tentativas >= CONFIG.MAX_TENTATIVAS_EMAIL ? STATUS.FALHA_EMAIL : STATUS.ERRO_EMAIL,
      tentativasEmail: tentativas,
      ultimoErro: dataHora_(new Date()) + ' · ' + String(err && err.message || err).slice(0, 300)
    });
  }
}

// O Gmail não devolve o ID da mensagem no envio. Procura na caixa "Enviados"
// pelo ID do cadastro no assunto, para guardar ID + data reais da mensagem.
function localizarEmailEnviado_(idCadastro) {
  for (var t = 0; t < 3; t++) {
    var threads = GmailApp.search('in:sent subject:"[' + idCadastro + ']"', 0, 1);
    if (threads.length) {
      var msgs = threads[0].getMessages();
      var m = msgs[msgs.length - 1];
      return { id: m.getId(), data: m.getDate() };
    }
    Utilities.sleep(1500);
  }
  return null;
}

function emailTexto_(c) {
  return [
    'Cadastro: ' + c.idCadastro,
    'Recebido em: ' + c.recebidoEm,
    'Nome: ' + c.nome,
    'Telefone: ' + c.telefone,
    'Objetivo: ' + c.objetivo,
    'Motivo da compra: ' + c.motivo,
    'Imóvel de origem: ' + (c.imovelOrigem || '-'),
    'Campanha: ' + (c.utm_campaign || '-'),
    'WhatsApp: ' + linkWhatsApp_(c)
  ].join('\n');
}

function emailHtml_(c) {
  var e = escaparHtml_;
  var linhaTabela = function (rotulo, valor) {
    return '<tr><td style="padding:6px 12px 6px 0;color:#64748b;vertical-align:top;width:130px;">' + rotulo +
      '</td><td style="padding:6px 0;">' + e(valor || '-') + '</td></tr>';
  };
  var origem = [c.utm_source, c.utm_medium].filter(String).join(' / ');
  return '' +
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#1f2933;">' +
      '<div style="background:#1d4ed8;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0;">' +
        '<div style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;opacity:.85;">Novo cadastro · ' + e(c.idCadastro) + '</div>' +
        '<div style="font-size:15px;margin-top:2px;">' + e(c.imovelOrigem || 'lidderimoveis.com') + '</div>' +
      '</div>' +
      '<div style="border:1px solid #e2e8f0;border-top:none;padding:20px;border-radius:0 0 8px 8px;">' +
        '<div style="background:#eff4ff;border:1px solid #c7d7fe;border-radius:6px;padding:14px 16px;margin-bottom:16px;">' +
          '<div style="font-size:20px;font-weight:bold;">' + e(c.nome) + '</div>' +
          '<div style="font-size:16px;font-weight:bold;color:#1d4ed8;margin-top:4px;">' + e(c.telefone) + '</div>' +
          '<div style="font-size:12px;color:#64748b;margin-top:6px;">Recebido em ' + e(c.recebidoEm) + '</div>' +
        '</div>' +
        '<a href="' + linkWhatsApp_(c) + '" style="display:block;text-align:center;background:#25D366;color:#fff;' +
          'font-weight:bold;text-decoration:none;padding:12px;border-radius:6px;margin-bottom:18px;">' +
          'Falar com ' + e(c.nome) + ' no WhatsApp</a>' +
        '<table style="width:100%;border-collapse:collapse;font-size:14px;">' +
          linhaTabela('Objetivo', c.objetivo) +
          linhaTabela('Motivo da compra', c.motivo) +
          linhaTabela('Imóvel de origem', c.imovelOrigem) +
          linhaTabela('Campanha', c.utm_campaign) +
          linhaTabela('Origem', origem) +
        '</table>' +
        '<p style="font-size:12px;color:#94a3b8;margin:18px 0 0;">O dossiê da IA chegará em um e-mail separado.</p>' +
      '</div>' +
    '</div>';
}

function linkWhatsApp_(c) {
  var tel = String(c.telefone || '').replace(/\D/g, '');
  if (tel.length === 10 || tel.length === 11) tel = '55' + tel;
  var msg = 'Olá ' + c.nome + '! Aqui é da Lidder Imóveis. Recebemos o seu cadastro' +
    (c.imovelOrigem ? ' sobre ' + c.imovelOrigem : '') + '. Podemos conversar?';
  return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg);
}

function escaparHtml_(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}


// ═══════════════════════════════════════════════════════════════
// PENDÊNCIAS (gatilho a cada 5 min)
// ═══════════════════════════════════════════════════════════════

function processarPendencias() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return; // outra execução em andamento
  var ids = [];
  try {
    var aba = abaCadastros_();
    var ultima = aba.getLastRow();
    if (ultima < 2) return;
    var dados = aba.getRange(2, 1, ultima - 1, CAB_CADASTROS.length).getValues();
    var iStatus = coluna_('status') - 1;
    var iId = coluna_('idCadastro') - 1;
    var iTs = coluna_('recebidoTimestamp') - 1;
    var agora = Date.now();
    dados.forEach(function (r) {
      var preso = r[iStatus] === STATUS.RECEBIDO && agora - Number(r[iTs] || 0) > CONFIG.RECEBIDO_PRESO_MS;
      if (r[iStatus] === STATUS.ERRO_EMAIL || preso) ids.push(r[iId]);
    });
  } finally {
    lock.releaseLock();
  }
  ids.forEach(enviarEmailCadastro_);
  // Fase 2 (IA) será chamada daqui: cadastros em PENDENTE_IA.
}


// ═══════════════════════════════════════════════════════════════
// INSTALAÇÃO E TESTE (executar pelo editor)
// ═══════════════════════════════════════════════════════════════

function configurar() {
  var aba = abaCadastros_(true);
  prepararCabecalho_(aba);
  // Planilha criada agora costuma vir com uma "Página1" vazia: remove.
  var ss = aba.getParent();
  ss.getSheets().forEach(function (s) {
    if (s.getName() !== CONFIG.ABA_CADASTROS && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });

  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'processarPendencias') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('processarPendencias').timeBased().everyMinutes(5).create();

  Logger.log('Pronto: aba ' + CONFIG.ABA_CADASTROS + ' preparada, gatilho de pendências a cada 5 min.');
  Logger.log('Planilha: ' + ss.getUrl());
  Logger.log('E-mails irão para: ' + emailGestao_());
}

function testarCadastro() {
  var resp = doPost({ postData: { contents: JSON.stringify({
    acao: 'cadastro',
    nome: 'TESTE — pode apagar',
    telefone: '(11) 98765-4321',
    motivo: 'Teste de instalação do recebimento.',
    objetivo: 'moradia',
    imovelOrigem: 'teste',
    pagina: 'editor do Apps Script',
    consentimentoLGPD: true,
    textoConsentimento: 'teste',
    chaveEnvio: Utilities.getUuid()
  }) } });
  Logger.log(resp.getContent());
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
