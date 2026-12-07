// ═══════════════════════════════════════════════════════════════
// LIDDER IMÓVEIS — Captação de compradores
// Fase 1: recebimento · Fase 2: dossiê por IA em PDF
// Planilha e script próprios, na conta Google do gestor
// (separados da BASE INTELIGENTE).
// ═══════════════════════════════════════════════════════════════
//
// O QUE ESTA FASE FAZ (em poucos segundos, sem depender da IA):
//   1. Recebe o formulário do site (doPost).
//   2. Trava a fila e descarta envio repetido (mesma "chaveEnvio").
//   3. Gera o ID do cadastro (LDR-000001…) e grava a linha na aba CADASTROS.
//   4. Status PENDENTE_IA. Logo depois que o site recebe o "ok", ele pede o
//      dossiê (acao "dossie", com a mesma chaveEnvio): o MAX analisa na hora
//      e a equipe + o corretor da vez recebem UM ÚNICO e-mail, já com o dossiê
//      (cerca de 20 a 40 s após o cadastro). O formulário não espera a IA.
//   5. Registra a data/hora desse e-mail e o ID da mensagem no Gmail
//      (prova da DATA OFICIAL DE CAPTAÇÃO).
//   RESERVA: se a IA falhar (ou não houver OPENAI_API_KEY), vai na hora o
//   e-mail simples do cadastro, para o lead nunca esperar; o dossiê segue em
//   nova tentativa e chega depois. Se o site não pedir o dossiê (ex.: página
//   antiga em cache), o gatilho de 5 min faz o mesmo serviço.
//   6. Se o cliente informou e-mail, manda para ele o e-mail "SOLICITAÇÃO DE
//      AGENDAMENTO ENVIADA - AGUARDE CONFIRMAÇÃO !" com o resumo do pedido
//      (coluna emailClienteEnviadoEm guarda quando foi, ou o erro).
//   Se o e-mail falhar: status ERRO_EMAIL e nova tentativa automática a cada
//   5 min (função processarPendencias, gatilho criado por configurar()).
//
// DESTINATÁRIOS DOS E-MAILS (cadastro + dossiê):
//   Cadastrados no ADM → aba "Destinatários" (nome, e-mail, função, ativo),
//   gravados na aba DESTINATARIOS da planilha. Todos os ATIVOS (e o corretor
//   da vez) recebem o e-mail com o dossiê.
//   Sem nenhum destinatário ativo, vai para EMAIL_GESTAO (Propriedades do
//   script, aceita vários separados por vírgula) ou, sem ela, para a própria
//   conta dona do script. Avisos técnicos (teste diário, falha da IA, prévias)
//   continuam indo só para EMAIL_GESTAO / conta dona.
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
//
// PAINEL DO CORRETOR (lidderimoveis.com/painel) — seção "PAINEL DO CORRETOR":
//   ADM → Corretores → "Cadastro de corretores": o gestor cadastra (nome,
//   e-mail, celular, CRECI) e envia o convite; o corretor cria a senha pelo
//   link do e-mail (48 h, uso único) e entra em /painel. A senha fica só como
//   hash (HMAC-SHA256 com sal e "pimenta") nas Propriedades do script, nunca na
//   planilha. Chave "Agenda por corretor" (propriedade AGENDA_POR_CORRETOR =
//   SIM, ligada no ADM): o site só mostra horários que algum corretor marcou e
//   que ainda estão livres para ele; o rodízio passa a considerar só os
//   corretores livres no horário (1 livre = vai direto e ganha a marca
//   "recebeuDireto"; quem tem a marca é pulado na próxima vez em que for o da
//   vez). Com a chave ligada, status das visitas, relatório e dossiês ficam no
//   painel do corretor; o ADM só acompanha (e remarca). Corretor recebe por
//   e-mail só avisos curtos com o botão "Abrir no painel"; os Gestores de
//   Venda continuam recebendo os PDFs. Ações ficam na aba LOG_ACOES.
//   Desligada: tudo funciona como antes (grade única do ADM).
//
// RODÍZIO + RELATÓRIO DA VISITA:
//   ADM → Destinatários → "Rodízio de atendimento" (aba RODIZIO, fila): cada
//   cadastro vai para o 1º ativo da fila, que passa para o fim (o corretor não
//   é trocado no ADM; na Agenda só se altera data e hora). O corretor da vez também recebe o e-mail do cadastro e o dossiê
//   daquele cliente (a lista de Destinatários virou "Gestores de Venda", que
//   recebem todos). ADM → aba Corretores: painel de atendimentos e
//   assertividade no uso da ferramenta. Marcada como REALIZADA, o corretor recebe por e-mail o link do
//   relatório (/relatorio/?k=chave única da visita, sem senha). O ADM mostra
//   RELATÓRIO PENDENTE ou confirmado; o teste diário lembra 1 vez após 20 h.
//   Visita CONFIRMADA: 1 h depois do horário, o corretor recebe "VISITA
//   REALIZADA / NÃO REALIZADA" (/visita/?k=chave); sem resposta, lembrete às
//   9 h por até 6 dias. Realizada → pedido do relatório; não → CANCELADO.
//   O corretor escreve ou grava em áudio (transcrito pela OpenAI) como foi a
//   visita, marca feedbacks rápidos e dá notas de 1 a 5 ao cliente. Fica na
//   aba RELATORIOS_VISITA; no gatilho de 5 min o MAX analisa (objeções,
//   o que mudou, próximo passo, imóveis para mostrar, condução da visita) e
//   gestores + corretor recebem o PDF "Dossiê Analítico Pós-Visita" por e-mail
//   (nota do MAX antes → depois, o que mudou, imóveis do MIX e da BASE com COD IMOBZI).
//   Opcional nas Propriedades: OPENAI_TRANSCRICAO (padrão gpt-4o-mini-transcribe).
//
// FASE 2 — DOSSIÊ POR IA (roda sozinha no gatilho de 5 min):
//   A IA se chama MAX (instruções em PROMPT_SISTEMA_): analisa o cliente pelas
//   4 etapas da venda consultiva (passado e presente, dores e desejos, se nada
//   mudar, futuro desejado — Pilar B do estudo de inteligência comercial), de
//   forma curta e humana, e lê o que o cliente mostra mas não diz (insights-
//   chave): mensagem curta para confirmar a visita, postura e momentos que
//   fazem a diferença na visita, e cruza com o mix.
//   PAINEL (topo do dossiê e do e-mail): nota do MAX 0–100 calculada no código
//   (aderência 30, urgência 20, engajamento 20, clareza 15, orçamento 15),
//   temperatura, estágio, humor da compra, necessidade, oportunidade, ponto
//   crítico e quem decide. Vai para CADASTROS: notaMax, temperaturaMax, pontoCriticoMax.
//   Cadastros em PENDENTE_IA → OpenAI analisa → PDF salvo na pasta do Drive
//   "LIDDER — Dossiês" → 2º e-mail com o PDF anexo → status DOSSIE_OK.
//   Falhou 3 vezes → ERRO_IA + e-mail de aviso.
//   PRIVACIDADE: a IA NÃO recebe nome, telefone nem e-mail completos.
//   Recebe só telefone mascarado (DDD + 4 últimos dígitos) e e-mail mascarado
//   (2 primeiros + 2 últimos caracteres do usuário + @domínio). Nome, telefones
//   e e-mails digitados dentro do "motivo" também são mascarados antes do envio.
//   Configuração (Propriedades do script):
//     OPENAI_API_KEY = chave da OpenAI (obrigatória; nunca no código)
//     OPENAI_MODEL   = modelo (opcional; padrão em IA.MODELO_PADRAO)
//
// PÁGINA ADM (lidderimoveis.com/adm) — mix de imóveis da campanha:
//   ADM_SENHA = senha de acesso (Propriedades do script; nunca no código).
//   Os imóveis ficam na aba PORTFOLIO (ISCA = anunciado, AFIM = alternativa).
//   Os imóveis ATIVOS vão para a IA junto com o cadastro: ela avalia a oferta
//   isca para aquele comprador, ranqueia todo o mix e indica com qual imóvel
//   abrir a conversa (seção 7 do dossiê). Telefones e e-mails escritos nas
//   descrições dos imóveis são mascarados antes do envio.
//
// PÁGINA DO IMÓVEL: lidderimoveis.com/?id=<idImovel> (só ISCA ativa). Conteúdo
//   vem da Ficha pública + "Página do imóvel" do ADM (coluna "pagina" da aba
//   PORTFOLIO). Sem ?id, o site mostra a 1ª isca ativa.
//
// AGENDA DE VISITAS: ADM → aba Agenda define dias/horários (visitas a cada
//   45 min). O cliente escolhe dia e horário no 1º passo do formulário; o
//   horário pedido some do site (aba AGENDAMENTOS). No ADM a visita não é
//   apagada: é marcada como REALIZADA ou CONFIRMADA (mantêm o horário), CANCELADA ou
//   ERRO NO CADASTRO (devolvem o horário ao site) e vai para o "Histórico de
//   agendamentos". Dois clientes no mesmo horário: o 2º recebe aviso para trocar.
//
// BASE IMOBZI (etapa 1 do Dossiê Pós-Visita): a cada 60 min o gatilho de 5 min
//   copia os imóveis À VENDA do CRM Imobzi para a aba BASE_IMOBZI (chave em
//   IMOBZI_TOKEN nas Propriedades). ADM → aba "Base Imobzi" mostra o total, a
//   última cópia e tem o botão "Sincronizar agora". Detalhes na seção BASE IMOBZI.
//   No editor: testarImobzi (confere a chave) e sincronizarImobziAgora.
//   Etapa 2 (seção PÓS-VISITA): a análise da visita refaz o perfil, monta a
//   busca, filtra e dá nota a MIX + BASE e o MAX escolhe 3 a 5 imóveis; cada
//   um com COD IMOBZI em destaque e selo IMÓVEL DO MIX / IMÓVEL DA BASE. Aba
//   SUGESTOES_POS_VISITA. No editor: preverBuscaPosVisita.
//   Melhorias (seção MELHORIAS DO PÓS-VISITA): botões Vou oferecer / Não serve
//   (/oferta/), seleção para o cliente (/selecao/) e alerta de imóvel novo no CRM.
//
// TESTE DIÁRIO (7h): confere site, URL/versão do Apps Script, página do
//   anúncio, horários livres e fila de cadastros; manda e-mail se algo falhar.
//   VERSAO_CODIGO: aumente a cada mudança no código — o teste avisa quando o
//   site ainda roda uma implantação antiga ("Nova versão" esquecida).
//
//   Funções para rodar no editor:
//     testarAgora          → roda o teste diário agora e mostra no registro
//     testarEmailCliente   → manda para a gestão a prévia do e-mail ao cliente
//     preverEntradaIA      → mostra no registro EXATAMENTE o que seria enviado à IA
//     testarIA             → gera agora o dossiê dos cadastros em PENDENTE_IA
//     refazerUltimoDossie  → refaz o dossiê do último cadastro (ex.: após mudar o mix)
//
// FOTOS DOS IMÓVEIS: até 3 por imóvel (a 1ª é a capa), enviadas pelo ADM.
//   Cada foto vai para a pasta do Drive "LIDDER — Fotos dos imóveis" com
//   acesso "qualquer pessoa com o link pode ver" e a URL fica na coluna
//   "fotos" da aba PORTFOLIO (lista JSON).
//
// PREÇO PROMOCIONAL: coluna "precoOriginal" (Q) da aba PORTFOLIO, campo
//   "Preço original" no ADM. Se estiver preenchida e MAIOR que "preco", o
//   site mostra o original riscado e o "preco" em destaque, com o % de desconto.
//
// COD IMOBZI: coluna "codImobzi" (R) da aba PORTFOLIO, campo "COD IMOBZI" no
//   ADM. É o código do imóvel no CRM da imobiliária (Imobzi), digitado à mão.
//   O site mostra esse código ao cliente na página do imóvel e na lista de opções.
//   Também vai para a planilha: CADASTROS → "codImobziInteresse" (códigos
//   Imobzi dos imóveis que o cliente marcou, o da 1ª visita primeiro),
//   AGENDAMENTOS → "codImobzi", e aparece nos e-mails da equipe e no dossiê.
//
// VÍDEO DO YOUTUBE: coluna "video" (S) da aba PORTFOLIO, campo "Vídeo do
//   YouTube" no ADM (só imóvel ISCA, em "Página do anúncio"). Aceita link de
//   Shorts, youtu.be, watch?v= ou embed. O site mostra o vídeo em formato
//   vertical (9:16) com a capa do YouTube; só toca quando o cliente clica.
//
// COMPORTAMENTO NA PÁGINA (site: /assets/comportamento.js e interacao.js):
//   O site mede como o visitante navega (tempo em cada parte, fotos, rolagem,
//   cliques e botões vistos sem clicar, retornos, origem, aparelho, cidade
//   aproximada) e as respostas dos elementos de interação (o que mais importa,
//   gostei/não curti nas fotos, simulador de parcela, quem vai morar, este ou
//   aquele, comparar, o que faltou, trajeto até o trabalho).
//   • Com o cadastro: resumo em colunas novas no fim de CADASTROS (visitante …
//     comportamentoJson) → o MAX recebe "comportamentoNaPagina" e o dossiê
//     ganha "O que ele mostrou navegando"; o e-mail da equipe ganha a linha
//     "Navegação".
//   • Sem cadastro (só quem clicou em "Aceitar" no aviso de cookies): resumo
//     anônimo da visita na aba VISITAS (ação "visita"), base do painel
//     ADM → Funil. Linhas com mais de 90 dias são apagadas no teste diário.
//   Nunca é guardado: IP, GPS, texto digitado, gravação de tela.
// ═══════════════════════════════════════════════════════════════

// Aumente a cada alteração do código (o teste diário compara com a implantação).
var VERSAO_CODIGO = '2026-12-07.12';

var CONFIG = {
  SITE: 'https://lidderimoveis.com',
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
  FALHA_EMAIL: 'FALHA_EMAIL', // esgotou as tentativas: precisa de ação manual
  DOSSIE_OK: 'DOSSIE_OK',
  ERRO_IA: 'ERRO_IA'          // IA falhou 3 vezes: precisa de ação manual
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
  'chaveEnvio', 'recebidoTimestamp', 'userAgent',
  'dossiePdfUrl',
  'email', 'quartos', 'prioridades',
  'imoveisInteresse', 'visitarPrimeiro',
  'faixaInvestimento', 'prazoCompra', 'visitaSolicitada', 'idAgendamento',
  'emailClienteEnviadoEm',
  'emailDestinatarios',
  'codImobziInteresse',
  // Comportamento na página (resumo de /assets/comportamento.js)
  'visitante', 'dispositivo', 'navegador', 'cidadeAprox', 'origemAcesso',
  'visitasAoSite', 'tempoNoSiteSeg', 'rolagemMaxPct', 'secoesMaisVistas',
  'fotosMaisVistas', 'respostasInterativas', 'viuSemClicar', 'resumoComportamento',
  'comportamentoJson',
  'interacoesPagina',
  // Rodízio: corretor da vez que recebeu este cadastro (e-mail, dossiê e visita)
  'corretor', 'corretorEmail',
  // Painel do MAX (topo do dossiê)
  'notaMax', 'temperaturaMax', 'pontoCriticoMax',
  // Grupos de Gatilho de Origem (GGO 1–4): anúncio, página, corretor
  'ggoOrigem', 'ggoConfirmado', 'ggoGrau', 'ggoCorretor', 'ggoPontos'
];

var OBJETIVOS = { moradia: 'Moradia', investimento: 'Investimento' };
var QUARTOS = ['1', '2', '3', '4+'];
// Perguntas opcionais do formulário (texto exato).
var FAIXAS_INVESTIMENTO = ['Até R$ 700 mil', 'R$ 700 a 850 mil', 'R$ 850 mil a R$ 1 milhão', 'Acima de R$ 1 milhão'];
var PRAZOS_COMPRA = ['O quanto antes', 'Em até 3 meses', 'De 3 a 6 meses', 'Mais de 6 meses'];
// Opções do formulário "O que é mais importante encontrar" (texto exato).
var PRIORIDADES = [
  'Localização e proximidade de serviços', 'Segurança e tranquilidade', 'Conforto para minha família',
  'Planta e distribuição dos ambientes', 'Quantidade de quartos e suítes', 'Varanda e área de lazer',
  'Acabamento e qualidade construtiva', 'Vagas de garagem', 'Preço e condições de pagamento',
  'Potencial de valorização do imóvel', 'Facilidade para alugar'
];

function emailGestao_() {
  var prop = PropertiesService.getScriptProperties().getProperty('EMAIL_GESTAO');
  return (prop && prop.trim()) || Session.getEffectiveUser().getEmail();
}

// Quem recebe o e-mail do cadastro e o do dossiê: os destinatários ATIVOS do
// ADM; sem nenhum ativo, cai no emailGestao_().
// Regra do Leo (2026-12-07): dossiê (captação e pós-visita) vai SÓ para a
// equipe de gestão. O corretor recebe apenas o aviso curto e lê tudo no painel.
function paraCadastro_(c) {
  return emailsEquipe_();
}
function faixaCorretor_(c) {
  if (!c || !c.corretorEmail) return '';
  var cc = corretorPorEmail_(c.corretorEmail);
  return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto 10px;background:#fff1ec;border:1px solid #f6c7b4;color:#C2431B;padding:10px 14px;border-radius:8px;font-size:14px;">' +
    '<b>Corretor da vez (rodízio):</b> ' + escaparHtml_(String(c.corretor || '').replace(/^\'/, '')) + (cc && cc.telefone ? ' · ' + escaparHtml_(cc.telefone) : '') + '</div>';
}

function emailsEquipe_() {
  var lista = [];
  try {
    lista = listarDestinatarios_().filter(function (d) { return d.ativo; }).map(function (d) { return d.email; });
  } catch (e) { console.error('Destinatários: ' + (e && e.message || e)); }
  return lista.length ? lista.join(',') : emailGestao_();
}


// ═══════════════════════════════════════════════════════════════
// ROTAS HTTP
// ═══════════════════════════════════════════════════════════════

function doGet(e) {
  var acao = e && e.parameter && e.parameter.acao;
  try {
    if (acao === 'mix') return json_({ ok: true, imoveis: mixPublico_() });
    if (acao === 'pagina') return json_(paginaPublica_(e.parameter.id));
    if (acao === 'saude') return json_({ ok: true, servico: 'lidder-captacao', versao: VERSAO_CODIGO });
  } catch (err) {
    console.error('Falha no GET ' + acao + ': ' + (err && err.message || err));
    return json_({ ok: false, erro: 'erro_interno' });
  }
  return json_({ ok: true, servico: 'lidder-captacao', versao: VERSAO_CODIGO });
}

function doPost(e) {
  var d;
  try {
    d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, erro: 'corpo_invalido' });
  }
  // Página ADM (lidderimoveis.com/adm): ações "adm_*", protegidas por senha.
  if (String(d.acao || '').indexOf('adm_') === 0) {
    try {
      return json_(rotaAdm_(d));
    } catch (err) {
      console.error('Falha no ADM: ' + (err && err.message || err));
      return json_({ ok: false, erro: 'erro_interno' });
    }
  }
  // Painel do Corretor (lidderimoveis.com/painel): login próprio de cada corretor.
  if (String(d.acao || '').indexOf('painel_') === 0) {
    try { return json_(rotaPainel_(d)); }
    catch (err) { console.error('Falha no painel: ' + (err && err.message || err)); return json_({ ok: false, erro: 'erro_interno' }); }
  }
  // Resumo anônimo da visita (aviso de cookies aceito), enviado pelo site ao sair.
  if (d.acao === 'visita') {
    try { return json_(registrarVisita_(d)); }
    catch (err) { console.error('Falha ao gravar visita: ' + (err && err.message || err)); return json_({ ok: false, erro: 'erro_interno' }); }
  }
  // RELATÓRIO DA VISITA pelo link do e-mail do corretor (chave única por visita, sem senha do ADM).
  if (String(d.acao || '').indexOf('relatorio_') === 0) {
    try { return json_(rotaRelatorio_(d)); }
    catch (err) { console.error('Falha no relatório: ' + (err && err.message || err)); return json_({ ok: false, erro: 'erro_interno' }); }
  }
  // Pós-visita: corretor marca Vou oferecer / Não serve (/oferta/) e cliente vê a seleção (/selecao/).
  if (String(d.acao || '').indexOf('oferta_') === 0) {
    try { return json_(rotaOferta_(d)); }
    catch (err) { console.error('Falha na oferta: ' + (err && err.message || err)); return json_({ ok: false, erro: 'erro_interno' }); }
  }
  if (String(d.acao || '').indexOf('selecao_') === 0) {
    try { return json_(rotaSelecao_(d)); }
    catch (err) { console.error('Falha na seleção: ' + (err && err.message || err)); return json_({ ok: false, erro: 'erro_interno' }); }
  }
  // Site pede o dossiê logo depois do "ok" do cadastro (mesma chaveEnvio).
  if (d.acao === 'dossie') {
    try { return json_(dossieAgora_(d)); }
    catch (err) { console.error('Falha no dossiê imediato: ' + (err && err.message || err)); return json_({ ok: false, erro: 'erro_interno' }); }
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
  if (!reg.ok) return json_(reg); // inclui horario_indisponivel (+ agenda atualizada)
  if (!reg.duplicado) {
    // A equipe recebe UM e-mail, já com o dossiê, pedido pelo site em seguida
    // (acao "dossie"). Aqui só marca a fila; sem chave da OpenAI, vai o e-mail
    // simples do cadastro na hora (reserva).
    prepararDossie_(reg.idCadastro);
    enviarEmailCliente_(reg.idCadastro);
    { try { avisarNovoCliente_(reg.idCadastro); } catch (err) { console.error('Aviso ao corretor: ' + err); } }
  }
  if (!reg.duplicado && dados.valores.comportamento && dados.valores.comportamento.visitante) {
    try { ligarVisitasAoCadastro_(dados.valores.comportamento.visitante, reg.idCadastro); } catch (err) { console.error('VISITAS: ' + err); }
  }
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
  // Campos novos: opcionais aqui para o formulário antigo (/cadastro) continuar valendo.
  var email = texto_(d.email, 120).toLowerCase();
  var quartos = QUARTOS.indexOf(texto_(d.quartos, 3)) >= 0 ? texto_(d.quartos, 3) : '';
  var prioridades = (Array.isArray(d.prioridades) ? d.prioridades : [])
    .map(function (p) { return String(p); })
    .filter(function (p, i, arr) { return PRIORIDADES.indexOf(p) >= 0 && arr.indexOf(p) === i; });

  // Imóveis em que o cliente marcou interesse (códigos do mix) e o da 1ª visita.
  var interesse = (Array.isArray(d.imoveisInteresse) ? d.imoveisInteresse : [])
    .map(function (s) { return String(s).trim().toUpperCase(); })
    .filter(function (s, i, arr) { return /^[A-Z]{3}-\d{2,6}$/.test(s) && arr.indexOf(s) === i; })
    .slice(0, 10);
  var primeiro = String(d.visitarPrimeiro || '').trim().toUpperCase();
  if (interesse.indexOf(primeiro) < 0) primeiro = interesse[0] || '';

  // Perguntas opcionais e horário da visita (o horário é conferido de novo na gravação).
  var faixa = FAIXAS_INVESTIMENTO.indexOf(String(d.faixaInvestimento || '')) >= 0 ? String(d.faixaInvestimento) : '';
  var prazo = PRAZOS_COMPRA.indexOf(String(d.prazoCompra || '')) >= 0 ? String(d.prazoCompra) : '';
  var visitaData = RE_DATA_.test(String(d.visitaData || '')) ? String(d.visitaData) : '';
  var visitaHora = RE_HORA_.test(String(d.visitaHora || '')) ? String(d.visitaHora) : '';
  if (!visitaData || !visitaHora) { visitaData = ''; visitaHora = ''; }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, erro: 'email_invalido' };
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
      userAgent: texto_(d.userAgent, 300),
      email: email,
      quartos: quartos,
      prioridades: prioridades.join('; '),
      imoveisInteresse: interesse.join(', '),
      visitarPrimeiro: primeiro,
      faixaInvestimento: faixa,
      prazoCompra: prazo,
      visitaData: visitaData,
      visitaHora: visitaHora,
      visitaSolicitada: visitaData ? rotuloVisita_(visitaData, visitaHora) : (d.visitaCombinar === true ? 'A combinar pelo WhatsApp' : ''),
      comportamento: limparComportamento_(d.comportamento),
      // Grupo de Gatilho de Origem: parâmetro ggo=1..4 do link do anúncio (ou utm_content "G2_...").
      ggoOrigem: ggoDoLink_(d.ggo, d.utm_content)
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

    // Horário pedido ainda livre? (outro cliente pode ter pegado segundos antes)
    if (v.visitaData) {
      var livres = horariosLivres_();
      var dia = livres.filter(function (x) { return x.data === v.visitaData; })[0];
      if (!dia || dia.horarios.indexOf(v.visitaHora) < 0) return { ok: false, erro: 'horario_indisponivel', agenda: livres };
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
    registro.codImobziInteresse = codImobziInteresse_(v);
    var cz = colunasComportamento_(v.comportamento);
    Object.keys(cz).forEach(function (k) { registro[k] = cz[k]; });
    // GGO confirmado: calculado no código (regra fixa), nunca pela IA.
    try {
      var g = calcularGgo_(v, v.comportamento);
      registro.ggoOrigem = g.origem || GGO.DIRETO; // sem origem no link = DIRETO
      registro.ggoConfirmado = g.confirmado || '';
      registro.ggoGrau = g.grau;
      registro.ggoPontos = g.texto;
      v.ggoUsado = g.confirmado || g.origem || '';
    } catch (err) { console.error('GGO: ' + err); }
    // Rodízio: o corretor da vez recebe este cadastro, o dossiê e a visita.
    var daVez = null;
    try {
      daVez = painelLigado_() && v.visitaData
        ? escolherNaFila_(corretoresLivres_(v.visitaData, v.visitaHora)) // só quem está livre no horário
        : sortearCorretor_();
    } catch (err) { console.error('Rodízio: ' + err); }
    registro.corretor = daVez ? daVez.nome : '';
    registro.corretorEmail = daVez ? daVez.email : '';
    if (v.visitaData) registro.idAgendamento = reservarHorario_(v, registro.idCadastro, daVez);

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
  } else if (aba.getLastColumn() < CAB_CADASTROS.length) {
    prepararCabecalho_(aba); // versão nova do script trouxe colunas no fim
  }
  return aba;
}

function prepararCabecalho_(aba) {
  // A aba pode ter menos colunas que o cabeçalho novo: cria as que faltam.
  if (aba.getMaxColumns() < CAB_CADASTROS.length) aba.insertColumnsAfter(aba.getMaxColumns(), CAB_CADASTROS.length - aba.getMaxColumns());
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
    var assunto = '[' + c.idCadastro + '] Novo cadastro — ' + c.nome + ' · ' + c.objetivo +
      (c.visitarPrimeiro ? ' · visitar ' + c.visitarPrimeiro : '') +
      (c.visitaSolicitada ? ' · ' + c.visitaSolicitada : '');
    var para = paraCadastro_(c);
    GmailApp.sendEmail(para, assunto, emailTexto_(c) + (c.corretor ? '\nCorretor da vez: ' + c.corretor : ''), {
      htmlBody: faixaCorretor_(c) + emailHtml_(c),
      name: CONFIG.REMETENTE_NOME
    });

    var prova = localizarEmailEnviado_(c.idCadastro);
    atualizarCampos_(aba, linha, {
      // Na reserva o cadastro já pode estar em ERRO_IA/DOSSIE_OK: não volta.
      status: (c.status === STATUS.ERRO_IA || c.status === STATUS.DOSSIE_OK) ? c.status : STATUS.PENDENTE_IA,
      emailEnviadoEm: dataHora_(prova ? prova.data : new Date()),
      emailMessageId: prova ? prova.id : 'nao_localizado',
      tentativasEmail: tentativas,
      ultimoErro: '',
      emailDestinatarios: para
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

// { 'IMV-001': '12345', ... } com o COD IMOBZI de cada imóvel do PORTFOLIO.
function mapaImobzi_() {
  var mapa = {};
  try { listarPortfolio_().forEach(function (im) { var c = codImobzi_(im); if (c) mapa[String(im.idImovel)] = c; }); } catch (e) { /* sem mapa */ }
  return mapa;
}

// "12345 (1ª visita), 67890": códigos Imobzi dos imóveis marcados pelo cliente.
function codImobziInteresse_(c) {
  var mapa = mapaImobzi_();
  var cods = codigosInteresse_(c);
  if (c.visitarPrimeiro) cods = [c.visitarPrimeiro].concat(cods.filter(function (x) { return x !== c.visitarPrimeiro; }));
  return cods.filter(function (x) { return mapa[x]; })
    .map(function (x) { return mapa[x] + (x === c.visitarPrimeiro ? ' (1ª visita)' : ''); }).join(', ');
}

function codigosInteresse_(c) {
  return String(c.imoveisInteresse || '').split(',').map(function (s) { return s.trim(); }).filter(String);
}

// "EXE-03 — Apto 3Q 87 m²" usando o título do PORTFOLIO (se a aba falhar, só o código).
function descreverImoveis_(codigos) {
  if (!codigos.length) return [];
  var titulos = {}, imobzi = {};
  try {
    listarPortfolio_().forEach(function (im) {
      titulos[String(im.idImovel)] = im.titulo;
      imobzi[String(im.idImovel)] = codImobzi_(im);
    });
  } catch (e) { /* segue só com códigos */ }
  return codigos.map(function (cod) {
    var nome = cod + (imobzi[cod] ? ' (Imobzi ' + imobzi[cod] + ')' : '');
    return titulos[cod] ? nome + ' — ' + titulos[cod] : nome;
  });
}

// Texto do interesse declarado para e-mail/PDF.
function textoInteresse_(c) {
  var lista = descreverImoveis_(codigosInteresse_(c));
  return {
    primeiro: c.visitarPrimeiro ? descreverImoveis_([c.visitarPrimeiro])[0] : '',
    outros: lista.filter(function (s) { return s.indexOf(c.visitarPrimeiro + ' ') !== 0 && s !== c.visitarPrimeiro; })
  };
}

function emailTexto_(c) {
  var int = textoInteresse_(c);
  return [
    'VISITA SOLICITADA: ' + (c.visitaSolicitada || '-') + ' (confirmar com o cliente pelo WhatsApp)',
    'Quer visitar primeiro: ' + (int.primeiro || '-'),
    'Também tem interesse: ' + (int.outros.join(' | ') || '-'),
    'Cadastro: ' + c.idCadastro,
    'Recebido em: ' + c.recebidoEm,
    'Nome: ' + c.nome,
    'Telefone: ' + c.telefone,
    'E-mail: ' + (c.email || '-'),
    'Objetivo: ' + c.objetivo,
    'Quartos: ' + (c.quartos || '-'),
    'Faixa de investimento: ' + (c.faixaInvestimento || 'não informou'),
    'Prazo para comprar: ' + (c.prazoCompra || 'não informou'),
    'Prioridades: ' + (c.prioridades || '-'),
    'Motivo da compra: ' + c.motivo,
    'Imóvel de origem: ' + (c.imovelOrigem || '-'),
    'Campanha: ' + (c.utm_campaign || '-'),
    'Navegação: ' + (c.resumoComportamento || '-'),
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
  var interesse = textoInteresse_(c);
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
        (c.visitaSolicitada ? '<div style="background:#fff1ec;border:1px solid #f6c4b2;border-radius:6px;padding:12px 16px;margin-bottom:16px;">' +
          '<div style="font-size:12px;color:#C2431B;font-weight:bold;letter-spacing:.04em;text-transform:uppercase;">Visita solicitada</div>' +
          '<div style="font-size:17px;font-weight:bold;margin-top:2px;">' + e(c.visitaSolicitada) + '</div>' +
          '<div style="font-size:12px;color:#64748b;margin-top:4px;">Confirme com o cliente pelo WhatsApp antes. Depois o corretor marca no Painel do Corretor (lidderimoveis.com/painel): Confirmada, Cancelada ou Erro no cadastro.</div></div>' : '') +
        '<table style="width:100%;border-collapse:collapse;font-size:14px;">' +
          linhaTabela('Visitar primeiro', interesse.primeiro) +
          linhaTabela('Também tem interesse', interesse.outros.join(' | ')) +
          linhaTabela('E-mail', c.email) +
          linhaTabela('Objetivo', c.objetivo) +
          linhaTabela('Quartos', c.quartos) +
          linhaTabela('Investimento', c.faixaInvestimento || 'não informou') +
          linhaTabela('Prazo', c.prazoCompra || 'não informou') +
          linhaTabela('Prioridades', c.prioridades) +
          linhaTabela('Motivo da compra', c.motivo) +
          linhaTabela('Imóvel de origem', c.imovelOrigem) +
          linhaTabela('Campanha', c.utm_campaign) +
          linhaTabela('Origem', origem) +
          (c.resumoComportamento ? linhaTabela('Navegação', c.resumoComportamento) : '') +
        '</table>' +
        '<p style="font-size:12px;color:#94a3b8;margin:18px 0 0;">O dossiê do MAX não ficou pronto a tempo: ele chega em seguida, em outro e-mail.</p>' +
      '</div>' +
    '</div>';
}

function linkWhatsApp_(c, texto) {
  var tel = String(c.telefone || '').replace(/\D/g, '');
  if (tel.length === 10 || tel.length === 11) tel = '55' + tel;
  // Mensagem pronta do MAX (ex.: "Mensagem para confirmar a visita" do dossiê).
  if (texto) return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texto);
  // A mensagem vai para o CLIENTE: nada de código interno de imóvel.
  var doAnuncio = c.imovelOrigem && ['home', 'cadastro', 'teste'].indexOf(String(c.imovelOrigem)) < 0;
  var msg = 'Olá ' + String(c.nome || '').split(/\s+/)[0] + '! Aqui é da Lídder Imobiliária. Recebemos o seu cadastro' +
    (doAnuncio ? ' sobre o apartamento do anúncio' : '') + '. Podemos conversar?';
  return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg);
}

// ═══════════════════════════════════════════════════════════════
// E-MAIL PARA O CLIENTE (confirmação de que o pedido de visita chegou)
// ═══════════════════════════════════════════════════════════════
// Enviado uma vez, logo após o cadastro, só se o cliente informou e-mail.
// Não há nova tentativa automática (para nunca mandar em dobro nem disparar
// para cadastros antigos): se falhar, o erro fica em emailClienteEnviadoEm.

var ASSUNTO_EMAIL_CLIENTE = 'SOLICITAÇÃO DE AGENDAMENTO ENVIADA - AGUARDE CONFIRMAÇÃO !';

function enviarEmailCliente_(idCadastro) {
  var aba, linha;
  try {
    aba = abaCadastros_();
    linha = acharLinha_(aba, 'idCadastro', idCadastro);
    if (!linha) return;
    var c = lerLinha_(aba, linha);
    if (!c.email || c.emailClienteEnviadoEm) return;
    GmailApp.sendEmail(String(c.email), ASSUNTO_EMAIL_CLIENTE, emailClienteTexto_(c), {
      htmlBody: emailClienteHtml_(c),
      name: 'Lidder Imóveis'
    });
    atualizarCampos_(aba, linha, { emailClienteEnviadoEm: dataHora_(new Date()) });
  } catch (err) {
    console.error('Falha no e-mail ao cliente ' + idCadastro + ': ' + (err && err.message || err));
    try {
      if (aba && linha) atualizarCampos_(aba, linha, {
        emailClienteEnviadoEm: 'ERRO ' + dataHora_(new Date()) + ' · ' + String(err && err.message || err).slice(0, 200)
      });
    } catch (e2) { /* nada a fazer */ }
  }
}

// Para o cliente: só o título do imóvel, nunca o código interno.
function titulosParaCliente_(codigos) {
  if (!codigos.length) return [];
  var titulos = {};
  try { listarPortfolio_().forEach(function (im) { titulos[String(im.idImovel)] = im.titulo; }); } catch (e) { /* sem títulos */ }
  return codigos.map(function (cod) { return titulos[cod] || ''; }).filter(String);
}

function resumoCliente_(c) {
  var primeiro = c.visitarPrimeiro ? titulosParaCliente_([c.visitarPrimeiro])[0] || '' : '';
  var outros = titulosParaCliente_(codigosInteresse_(c).filter(function (cod) { return cod !== c.visitarPrimeiro; }));
  var linhas = [
    ['Protocolo', c.idCadastro],
    ['Data e horário pedidos', c.visitaSolicitada || 'A combinar pelo WhatsApp'],
    ['Imóvel da 1ª visita', primeiro],
    ['Também tem interesse', outros.join(' · ')],
    ['Nome', c.nome],
    ['WhatsApp / telefone', c.telefone],
    ['E-mail', c.email],
    ['Objetivo', c.objetivo],
    ['Quartos', c.quartos],
    ['Enviado em', c.recebidoEm instanceof Date ? dataHora_(c.recebidoEm) : c.recebidoEm]
  ];
  return linhas.filter(function (l) { return l[1]; });
}

function emailClienteTexto_(c) {
  var nome = String(c.nome || '').split(/\s+/)[0];
  return [
    'Olá, ' + nome + '!',
    '',
    'Recebemos a sua solicitação de agendamento de visita. Confira o resumo:',
    ''
  ].concat(resumoCliente_(c).map(function (l) { return l[0] + ': ' + l[1]; })).concat([
    '',
    '>>> IMPORTANTE: AGUARDE A CONFIRMAÇÃO DO AGENDAMENTO <<<',
    'A sua visita ainda NÃO está confirmada. O corretor responsável pelo agendamento',
    'vai entrar em contato pelo WhatsApp (' + c.telefone + ') para confirmar o dia e o horário.',
    '',
    'Lidder Imóveis',
    CONFIG.SITE
  ]).join('\n');
}

function emailClienteHtml_(c) {
  var e = escaparHtml_;
  var nome = String(c.nome || '').split(/\s+/)[0];
  var tabela = resumoCliente_(c).map(function (l) {
    return '<tr><td style="padding:7px 12px 7px 0;color:#64748b;vertical-align:top;width:160px;">' + e(l[0]) +
      '</td><td style="padding:7px 0;font-weight:bold;">' + e(l[1]) + '</td></tr>';
  }).join('');
  return '' +
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#1f2933;">' +
      '<div style="background:#1d4ed8;color:#fff;padding:18px 22px;border-radius:8px 8px 0 0;">' +
        '<div style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;opacity:.85;">Lidder Imóveis</div>' +
        '<div style="font-size:18px;font-weight:bold;margin-top:4px;">Solicitação de agendamento enviada</div>' +
      '</div>' +
      '<div style="border:1px solid #e2e8f0;border-top:none;padding:22px;border-radius:0 0 8px 8px;">' +
        '<p style="font-size:15px;margin:0 0 16px;">Olá, ' + e(nome) + '! Recebemos a sua solicitação de agendamento de visita.</p>' +
        '<div style="background:#fff7e6;border:2px solid #f59e0b;border-radius:8px;padding:16px 18px;margin-bottom:20px;">' +
          '<div style="font-size:16px;font-weight:bold;color:#b45309;text-transform:uppercase;">Aguarde a confirmação do agendamento</div>' +
          '<div style="font-size:15px;margin-top:8px;line-height:1.45;">A sua visita <b>ainda não está confirmada</b>. ' +
            'O corretor responsável pelo agendamento vai falar com você <b>pelo WhatsApp</b> ' +
            '(' + e(c.telefone) + ') para confirmar o dia e o horário.</div>' +
        '</div>' +
        '<div style="font-size:12px;color:#64748b;letter-spacing:.05em;text-transform:uppercase;margin-bottom:6px;">Resumo da sua solicitação</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:14px;">' + tabela + '</table>' +
        '<p style="font-size:12px;color:#94a3b8;margin:20px 0 0;">Você recebeu este e-mail porque pediu uma visita em ' +
          '<a href="' + CONFIG.SITE + '" style="color:#94a3b8;">lidderimoveis.com</a>.</p>' +
      '</div>' +
    '</div>';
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
  var inicio = Date.now();
  reenviarEmailsPendentes_();
  processarIA_(inicio);
  try { processarConfirmacoes_(); } catch (err) { console.error('Confirmações de visita: ' + err); } // corretor confirma se a visita aconteceu
  try { if (painelLigado_()) processarPrazosPainel_(); } catch (err) { console.error('Prazos do painel: ' + err); } // visita solicitada sem resposta
  processarRelatoriosIA_(inicio); // análise das visitas (relatório do corretor)
  // Cópia da base do Imobzi (a cada 60 min, em partes; só se sobrar tempo nesta execução).
  var gasto = Date.now() - inicio;
  if (gasto < 90000) {
    try { sincronizarBaseImobzi_({ orcamentoMs: Math.min(IMOBZI.ORCAMENTO_MS, 240000 - gasto) }); }
    catch (err) { console.error('Base Imobzi: ' + err); }
  }
}

function reenviarEmailsPendentes_() {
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
}


// ═══════════════════════════════════════════════════════════════
// ADM — PORTFÓLIO DA CAMPANHA (página lidderimoveis.com/adm)
// ═══════════════════════════════════════════════════════════════
// Cada imóvel do mix é um texto livre + papel (ISCA = anunciado / AFIM =
// alternativa). A senha fica SÓ em Propriedades do script → ADM_SENHA.
// Login gera um token de sessão (6 h, CacheService). 5 senhas erradas
// seguidas bloqueiam o login por 15 min.

var ABA_PORTFOLIO = 'PORTFOLIO';
// As colunas depois de atualizadoEm são os dados PÚBLICOS que o site mostra
// na lista de opções (a descricao é só interna/IA e nunca vai para o site).
var CAB_PORTFOLIO = ['idImovel', 'papel', 'titulo', 'descricao', 'ativo', 'criadoEm', 'atualizadoEm',
  'preco', 'area', 'quartos', 'vagas', 'situacao', 'ocupacao', 'destaque', 'pagina', 'fotos', 'precoOriginal', 'codImobzi', 'video'];
var SITUACOES = ['Novo', 'Revenda'];
var CACHE_MIX = 'mix_publico_v4';
var PAPEIS = { ISCA: 'ISCA', AFIM: 'AFIM' };
var ADM = { SESSAO_SEG: 6 * 60 * 60, MAX_FALHAS: 5, BLOQUEIO_SEG: 15 * 60, MAX_DESCRICAO: 5000 };
var FOTOS = { MAX: 3, MAX_BYTES: 4 * 1024 * 1024, PASTA: 'LIDDER — Fotos dos imóveis', PROP_PASTA: 'FOTOS_PASTA_ID' };

function rotaAdm_(d) {
  if (d.acao === 'adm_login') return admLogin_(d.senha);
  if (!sessaoAdmValida_(d.token)) return { ok: false, erro: 'nao_autenticado' };
  if (d.acao === 'adm_listar') return { ok: true, imoveis: listarPortfolio_() };
  if (d.acao === 'adm_salvar') return salvarImovel_(d.imovel || {});
  if (d.acao === 'adm_excluir') return excluirImovel_(d.idImovel);
  if (d.acao === 'adm_foto_enviar') return admEnviarFoto_(d);
  if (d.acao === 'adm_agenda') return admAgenda_();
  if (d.acao === 'adm_agenda_salvar') return admSalvarAgenda_(d.config);
  // O status da visita é marcado só pelo corretor, no painel dele (Leo, 2026-12-06): o ADM só acompanha.
  if (['adm_agendamento_status', 'adm_agendamento_excluir', 'adm_relatorio_reenviar'].indexOf(d.acao) >= 0) return { ok: false, erro: 'acao_no_painel' };
  if (d.acao === 'adm_agendamento_status') return admStatusAgendamento_(d.idAgendamento, d.status);
  if (d.acao === 'adm_agendamento_excluir') return admStatusAgendamento_(d.idAgendamento, STATUS_AG.CANCELADO); // painel antigo
  if (d.acao === 'adm_agendamento_reatribuir') return admReatribuirAgendamento_(d.idAgendamento, d.email);
  if (d.acao === 'adm_corretor_convite') return admConviteCorretor_(d.email);
  if (d.acao === 'adm_corretor_convite_todos') return admConviteTodos_();
  if (d.acao === 'adm_painel_ligar') return admLigarPainel_(d.ligado);
  if (d.acao === 'adm_log') return admLog_(d.limite);
  if (d.acao === 'adm_dashboard') return admDashboard_();
  if (d.acao === 'adm_destinatarios') return admDestinatarios_();
  if (d.acao === 'adm_destinatarios_salvar') return admSalvarDestinatarios_(d.destinatarios);
  if (d.acao === 'adm_destinatarios_testar') return admTestarDestinatarios_();
  if (d.acao === 'adm_funil') return admFunil_(d.dias);
  if (d.acao === 'adm_ggo') return admGgo_(d.dias);
  if (d.acao === 'adm_custos') return { ok: true, custos: listarCustos_(), nomes: GGO.NOMES };
  if (d.acao === 'adm_custos_salvar') return admSalvarCustos_(d.custos);
  if (d.acao === 'adm_imobzi') return admBaseImobzi_();
  if (d.acao === 'adm_imobzi_sincronizar') return admSincronizarImobzi_();
  if (d.acao === 'adm_rodizio') return admRodizio_();
  if (d.acao === 'adm_corretores') return admCorretores_(d.dias);
  if (d.acao === 'adm_rodizio_salvar') return admSalvarRodizio_(d.corretores);
  if (d.acao === 'adm_agendamento_remarcar') return admRemarcarAgendamento_(d.idAgendamento, d.data, d.hora);
  if (d.acao === 'adm_relatorio_reenviar') return admReenviarPedido_(d.idAgendamento);
  if (d.acao === 'adm_sair') {
    CacheService.getScriptCache().remove('adm_' + d.token);
    return { ok: true };
  }
  return { ok: false, erro: 'acao_desconhecida' };
}

function admLogin_(senha) {
  var senhaCerta = PropertiesService.getScriptProperties().getProperty('ADM_SENHA');
  if (!senhaCerta) return { ok: false, erro: 'senha_nao_configurada' };
  var cache = CacheService.getScriptCache();
  var falhas = parseInt(cache.get('adm_falhas') || '0', 10);
  if (falhas >= ADM.MAX_FALHAS) return { ok: false, erro: 'bloqueado' };

  if (hash_(senha) !== hash_(senhaCerta)) {
    cache.put('adm_falhas', String(falhas + 1), ADM.BLOQUEIO_SEG);
    return { ok: false, erro: 'senha_incorreta' };
  }
  cache.remove('adm_falhas');
  var token = Utilities.getUuid();
  cache.put('adm_' + token, '1', ADM.SESSAO_SEG);
  return { ok: true, token: token };
}

function sessaoAdmValida_(token) {
  if (!token || !/^[A-Za-z0-9-]{8,64}$/.test(String(token))) return false;
  return CacheService.getScriptCache().get('adm_' + token) === '1';
}

function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s || ''), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function abaPortfolio_() {
  var ss = planilha_(false);
  var aba = ss.getSheetByName(ABA_PORTFOLIO);
  if (!aba) {
    aba = ss.insertSheet(ABA_PORTFOLIO);
    aba.getRange(1, 1, 1, CAB_PORTFOLIO.length).setValues([CAB_PORTFOLIO])
      .setFontWeight('bold').setBackground('#c8963e').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  } else if (aba.getRange(1, CAB_PORTFOLIO.length).getValue() !== CAB_PORTFOLIO[CAB_PORTFOLIO.length - 1]) {
    // Aba antiga: acrescenta as colunas novas no fim, sem mexer nos dados.
    aba.getRange(1, 1, 1, CAB_PORTFOLIO.length).setValues([CAB_PORTFOLIO])
      .setFontWeight('bold').setBackground('#c8963e').setFontColor('#ffffff');
  }
  return aba;
}

// Lista PÚBLICA do mix (sem descricao interna), lida pelo site com GET ?acao=mix.
// Fica 5 min em cache; salvar/excluir no ADM limpa o cache na hora.
function mixPublico_() {
  var cache = CacheService.getScriptCache();
  var guardado = cache.get(CACHE_MIX);
  if (guardado) return JSON.parse(guardado);
  var lista = listarPortfolio_()
    .filter(function (im) { return im.ativo; })
    .map(function (im) {
      return {
        codigo: String(im.idImovel),
        papel: im.papel === PAPEIS.ISCA ? PAPEIS.ISCA : PAPEIS.AFIM,
        titulo: String(im.titulo || ''),
        preco: numero_(im.preco),
        precoOriginal: precoOriginal_(im),
        codImobzi: codImobzi_(im),
        area: numero_(im.area),
        quartos: String(im.quartos || ''),
        vagas: numero_(im.vagas),
        situacao: SITUACOES.indexOf(String(im.situacao)) >= 0 ? String(im.situacao) : '',
        ocupacao: String(im.ocupacao || ''),
        destaque: String(im.destaque || ''),
        fotos: im.fotos
      };
    });
  try { cache.put(CACHE_MIX, JSON.stringify(lista), 300); } catch (err) { /* lista grande demais p/ cache: segue sem */ }
  return lista;
}

// "Preço original" (coluna precoOriginal) só vale se for MAIOR que o "Preço":
// aí o site mostra o original riscado e o Preço como promocional. Senão → null.
function precoOriginal_(im) {
  var de = numero_(im.precoOriginal), por = numero_(im.preco);
  return de && por && de > por ? de : null;
}

// Código do imóvel no Imobzi (CRM da imobiliária): texto curto, digitado no ADM.
function codImobzi_(im) { return texto_(im && im.codImobzi, 30); }

// Link do YouTube → ID do vídeo (11 caracteres). Aceita youtube.com/shorts/ID,
// youtu.be/ID, watch?v=ID, embed/ID, live/ID ou o ID sozinho. Inválido → ''.
function idVideo_(v) {
  var t = String(v == null ? '' : v).trim();
  if (!t) return '';
  if (/^[A-Za-z0-9_-]{11}$/.test(t)) return t;
  var m = t.match(/^(?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtube(?:-nocookie)?\.com\/(?:shorts\/|embed\/|live\/|v\/|watch\?(?:[^#]*&)?v=)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/i);
  return m ? m[1] : '';
}

// "0123" viraria o número 123 no Sheets: o apóstrofo guarda como texto.
function celulaImobzi_(c) { return /^0\d/.test(c) ? "'" + c : c; }

function limparCacheMix_() { CacheService.getScriptCache().remove(CACHE_MIX); }

// "949.000", "R$ 949.000,00", 949000 → 949000. Vazio/ inválido → null.
function numero_(v) {
  if (typeof v === 'number') return isFinite(v) && v >= 0 ? v : null;
  var t = String(v == null ? '' : v).replace(/[^\d,.]/g, '');
  if (!t) return null;
  t = t.replace(/[.,]\d{1,2}$/, ''); // descarta centavos/decimais (",00", ".5")
  var n = Number(t.replace(/[.,]/g, ''));
  return isFinite(n) ? n : null;
}

function listarPortfolio_() {
  var aba = abaPortfolio_();
  var ultima = aba.getLastRow();
  if (ultima < 2) return [];
  return aba.getRange(2, 1, ultima - 1, CAB_PORTFOLIO.length).getValues()
    .filter(function (r) { return r[0]; })
    .map(function (r) {
      var o = {};
      CAB_PORTFOLIO.forEach(function (col, i) { o[col] = r[i] instanceof Date ? dataHora_(r[i]) : r[i]; });
      o.ativo = o.ativo !== 'NÃO';
      o.pagina = limparPagina_(o.pagina);
      o.fotos = limparFotos_(o.fotos);
      return o;
    });
}

function linhaPortfolio_(aba, idImovel) {
  var ultima = aba.getLastRow();
  if (ultima < 2 || !idImovel) return 0;
  var ids = aba.getRange(2, 1, ultima - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(idImovel)) return i + 2;
  return 0;
}

function salvarImovel_(im) {
  var titulo = texto_(im.titulo, 80);
  var descricao = texto_(im.descricao, ADM.MAX_DESCRICAO);
  var papel = PAPEIS[String(im.papel || '').toUpperCase()];
  if (!titulo) return { ok: false, erro: 'titulo_obrigatorio' };
  if (!papel) return { ok: false, erro: 'papel_invalido' };
  var idv = papel === PAPEIS.ISCA ? idVideo_(im.video) : '';
  if (papel === PAPEIS.ISCA && String(im.video || '').trim() && !idv) return { ok: false, erro: 'video_invalido' };

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  try {
    var aba = abaPortfolio_();
    var agora = dataHora_(new Date());
    var linha = im.idImovel ? linhaPortfolio_(aba, im.idImovel) : 0;
    if (im.idImovel && !linha) return { ok: false, erro: 'imovel_nao_encontrado' };

    var reg;
    if (linha) {
      reg = { idImovel: im.idImovel, criadoEm: aba.getRange(linha, CAB_PORTFOLIO.indexOf('criadoEm') + 1).getValue() };
    } else {
      var props = PropertiesService.getScriptProperties();
      var n = parseInt(props.getProperty('ULTIMO_ID_IMOVEL') || '0', 10) + 1;
      props.setProperty('ULTIMO_ID_IMOVEL', String(n));
      reg = { idImovel: 'IMV-' + ('000' + n).slice(-3), criadoEm: agora };
    }
    reg.papel = papel;
    reg.titulo = titulo;
    reg.descricao = descricao;
    reg.ativo = im.ativo === false ? 'NÃO' : 'SIM';
    reg.atualizadoEm = agora;
    reg.preco = numero_(im.preco) || '';
    reg.precoOriginal = precoOriginal_(im) || '';
    reg.codImobzi = codImobzi_(im);
    reg.codImobzi = celulaImobzi_(reg.codImobzi);
    // Vídeo só vale para ISCA (é a página do anúncio); guarda o link limpo.
    reg.video = idv ? 'https://youtube.com/shorts/' + idv : '';
    reg.area = numero_(im.area) || '';
    reg.quartos = texto_(im.quartos, 60);
    reg.vagas = numero_(im.vagas) === null ? '' : numero_(im.vagas);
    reg.situacao = SITUACOES.indexOf(String(im.situacao)) >= 0 ? String(im.situacao) : '';
    reg.ocupacao = texto_(im.ocupacao, 80);
    reg.destaque = texto_(im.destaque, 120);
    reg.pagina = JSON.stringify(limparPagina_(im.pagina));
    // Sem "fotos" no pedido (ADM antigo), mantém as fotos que já estavam na planilha.
    reg.fotos = JSON.stringify(limparFotos_(im.fotos !== undefined ? im.fotos
      : (linha ? aba.getRange(linha, CAB_PORTFOLIO.indexOf('fotos') + 1).getValue() : [])));

    var valores = CAB_PORTFOLIO.map(function (col) { return celulaSegura_(reg[col] instanceof Date ? dataHora_(reg[col]) : reg[col]); });
    if (linha) aba.getRange(linha, 1, 1, CAB_PORTFOLIO.length).setValues([valores]);
    else aba.appendRow(valores);
    limparCacheMix_();

    reg.ativo = reg.ativo === 'SIM';
    reg.codImobzi = codImobzi_(im);
    reg.pagina = limparPagina_(reg.pagina);
    reg.fotos = limparFotos_(reg.fotos);
    if (reg.criadoEm instanceof Date) reg.criadoEm = dataHora_(reg.criadoEm);
    return { ok: true, imovel: reg };
  } finally {
    lock.releaseLock();
  }
}

// ── Fotos ──────────────────────────────────────────────────────
// Lista de até 3 URLs https (JSON na planilha). Aceita texto JSON, lista ou
// URLs separadas por quebra de linha/vírgula (quem editar direto na planilha).
function limparFotos_(v) {
  if (typeof v === 'string') {
    var t = v.trim();
    if (t.charAt(0) === '[') { try { v = JSON.parse(t); } catch (e) { v = []; } }
    else v = t ? t.split(/[\n,]+/) : [];
  }
  return (Array.isArray(v) ? v : [])
    .map(function (u) { return String(u || '').trim(); })
    .filter(function (u) { return /^https:\/\/[^\s"'<>]{8,500}$/.test(u); })
    .slice(0, FOTOS.MAX);
}

// ADM envia { base64, tipo, nome }: o site já reduz a foto antes (até 1600 px).
// Grava no Drive, deixa pública por link e devolve a URL para usar no <img>.
function admEnviarFoto_(d) {
  var tipo = String(d.tipo || '');
  if (['image/jpeg', 'image/png', 'image/webp'].indexOf(tipo) < 0) return { ok: false, erro: 'tipo_invalido' };
  var bytes;
  try { bytes = Utilities.base64Decode(String(d.base64 || '')); } catch (e) { return { ok: false, erro: 'arquivo_invalido' }; }
  if (!bytes.length) return { ok: false, erro: 'arquivo_invalido' };
  if (bytes.length > FOTOS.MAX_BYTES) return { ok: false, erro: 'arquivo_grande' };
  var cod = /^[A-Z]{3}-\d{2,6}$/.test(String(d.idImovel || '')) ? String(d.idImovel) : 'NOVO';
  var nome = cod + ' · ' + Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd HH-mm-ss') + '.' + tipo.split('/')[1].replace('jpeg', 'jpg');
  var arquivo = pastaFotos_().createFile(Utilities.newBlob(bytes, tipo, nome));
  arquivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { ok: true, url: 'https://lh3.googleusercontent.com/d/' + arquivo.getId() + '=w1600' };
}

function pastaFotos_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(FOTOS.PROP_PASTA);
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* pasta apagada: cria outra */ }
  }
  var pasta = DriveApp.createFolder(FOTOS.PASTA);
  props.setProperty(FOTOS.PROP_PASTA, pasta.getId());
  return pasta;
}

function excluirImovel_(idImovel) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  try {
    var aba = abaPortfolio_();
    var linha = linhaPortfolio_(aba, idImovel);
    if (!linha) return { ok: false, erro: 'imovel_nao_encontrado' };
    aba.deleteRow(linha);
    limparCacheMix_();
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}


// ═══════════════════════════════════════════════════════════════
// PÁGINA DO IMÓVEL (site gerado pela planilha)
// ═══════════════════════════════════════════════════════════════
// Cada imóvel ISCA ativo tem uma página: lidderimoveis.com/?id=<idImovel>.
// Sem ?id (ou com código que não é isca ativa), o site mostra a 1ª isca ativa.
// O conteúdo vem da "Ficha pública" + coluna "pagina" (JSON editado no ADM).

// Limpa o que vem do ADM: só campos conhecidos, com limite de tamanho.
function limparPagina_(p) {
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { p = {}; } }
  p = p && typeof p === 'object' ? p : {};
  var linhas = function (arr, max, tam) {
    return (Array.isArray(arr) ? arr : []).map(function (s) { return texto_(s, tam); }).filter(String).slice(0, max);
  };
  var atende = {};
  PRIORIDADES.forEach(function (pr) {
    var v = texto_(p.atende && p.atende[pr], 160);
    if (v) atende[pr] = v;
  });
  return {
    manchete: texto_(p.manchete, 140),
    local: texto_(p.local, 80),
    selos: linhas(p.selos, 3, 40),
    andar: texto_(p.andar, 20),
    custos: texto_(p.custos, 160),
    pronto: linhas(p.pronto, 5, 180),
    destaques: (Array.isArray(p.destaques) ? p.destaques : []).map(function (d) {
      return { titulo: texto_(d && d.titulo, 50), texto: texto_(d && d.texto, 160) };
    }).filter(function (d) { return d.titulo; }).slice(0, 8),
    lazer: linhas(p.lazer, 16, 40),
    localizacao: linhas(p.localizacao, 8, 100),
    faq: (Array.isArray(p.faq) ? p.faq : []).map(function (q) {
      return { pergunta: texto_(q && q.pergunta, 120), resposta: texto_(q && q.resposta, 600) };
    }).filter(function (q) { return q.pergunta && q.resposta; }).slice(0, 8),
    atende: atende
  };
}

// GET ?acao=pagina&id=EXE-01 → imóvel da página + mix + horários livres (uma chamada só).
function paginaPublica_(id) {
  id = String(id || '').trim().toUpperCase();
  var iscas = listarPortfolio_().filter(function (im) { return im.ativo && im.papel === PAPEIS.ISCA; });
  var alvo = iscas.filter(function (im) { return String(im.idImovel) === id; })[0] || iscas[0] || null;
  var imovel = null;
  if (alvo) {
    imovel = {
      codigo: String(alvo.idImovel), titulo: String(alvo.titulo || ''),
      preco: numero_(alvo.preco), precoOriginal: precoOriginal_(alvo), codImobzi: codImobzi_(alvo), area: numero_(alvo.area), quartos: String(alvo.quartos || ''),
      vagas: numero_(alvo.vagas), situacao: SITUACOES.indexOf(String(alvo.situacao)) >= 0 ? String(alvo.situacao) : '',
      ocupacao: String(alvo.ocupacao || ''), destaque: String(alvo.destaque || ''),
      fotos: alvo.fotos,
      video: idVideo_(alvo.video),
      pagina: limparPagina_(alvo.pagina)
    };
  }
  return {
    ok: true,
    imovel: imovel,
    pedido: id,                 // código pedido na URL (pode não existir mais)
    imoveis: mixPublico_(),
    agenda: horariosLivres_(),
    duracaoVisitaMin: AGENDA.DURACAO_MIN
  };
}


// ═══════════════════════════════════════════════════════════════
// AGENDA DE VISITAS
// ═══════════════════════════════════════════════════════════════
// O ADM define os dias da semana e as faixas de horário; o site oferece
// horários a cada 45 min dentro de cada faixa. Horário pedido por um cliente
// some do site (aba AGENDAMENTOS, status SOLICITADO). Nada é apagado: o ADM
// marca REALIZADO ou CONFIRMADO (o horário continua ocupado), CANCELADO ou ERRO_CADASTRO
// (o horário volta a ficar livre). A data da marcação vai em "statusEm".

var ABA_AGENDAMENTOS = 'AGENDAMENTOS';
var CAB_AGENDAMENTOS = ['idAgendamento', 'data', 'hora', 'status', 'idCadastro', 'nome', 'telefone', 'imovel', 'criadoEm', 'canceladoEm', 'codImobzi', 'statusEm',
  'corretor', 'corretorEmail', 'corretorFone', 'chaveRelatorio', 'relatorioPedidoEm', 'relatorioLembreteEm',
  'confirmacaoPedidaEm', 'confirmacaoLembretes', 'confirmacaoUltimoEm', 'respostaCorretorEm',
  'remarcadaDe', 'remarcadaEm',
  // Painel do Corretor: prazo para responder à visita solicitada
  'prazoLembreteEm', 'prazoAlertaEm', 'reatribuidaDe',
  // Grupo de Gatilho de Origem usado no atendimento (confirmado, senão o do anúncio)
  'ggo',
  // Cards de insights: quando o corretor marcou "Li os cards" no painel
  'cardsLidosEm'];
var STATUS_AG = { SOLICITADO: 'SOLICITADO', CONFIRMADO: 'CONFIRMADO', REALIZADO: 'REALIZADO', CANCELADO: 'CANCELADO', ERRO_CADASTRO: 'ERRO_CADASTRO' };
// Status que seguram o horário (os demais devolvem o horário ao site).
function ocupaHorario_(status) { return status === STATUS_AG.SOLICITADO || status === STATUS_AG.CONFIRMADO || status === STATUS_AG.REALIZADO; }
var DIAS_SEMANA = ['', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']; // índice = dia ISO (1 = segunda)
var DIAS_SEMANA_LONGO = ['', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
var AGENDA = {
  DURACAO_MIN: 45,
  PROP: 'AGENDA_CONFIG',
  // Usado até o ADM salvar a agenda pela primeira vez.
  PADRAO: {
    semana: {
      '1': [['09:00', '12:00'], ['14:00', '18:00']], '2': [['09:00', '12:00'], ['14:00', '18:00']],
      '3': [['09:00', '12:00'], ['14:00', '18:00']], '4': [['09:00', '12:00'], ['14:00', '18:00']],
      '5': [['09:00', '12:00'], ['14:00', '18:00']], '6': [['09:00', '12:00']], '7': []
    },
    antecedenciaHoras: 2,
    diasExibidos: 14,
    bloqueadas: []
  }
};

function minutos_(hhmm) { var p = String(hhmm).split(':'); return Number(p[0]) * 60 + Number(p[1]); }
function hhmm_(min) { return ('0' + Math.floor(min / 60)).slice(-2) + ':' + ('0' + (min % 60)).slice(-2); }
var RE_HORA_ = /^([01]\d|2[0-3]):[0-5]\d$/;
var RE_DATA_ = /^\d{4}-\d{2}-\d{2}$/;

function limparConfigAgenda_(c) {
  c = c && typeof c === 'object' ? c : {};
  var semana = {};
  for (var d = 1; d <= 7; d++) {
    var faixas = (c.semana && Array.isArray(c.semana[d]) ? c.semana[d] : []).filter(function (f) {
      return Array.isArray(f) && RE_HORA_.test(f[0]) && RE_HORA_.test(f[1]) && minutos_(f[1]) - minutos_(f[0]) >= AGENDA.DURACAO_MIN;
    }).map(function (f) { return [f[0], f[1]]; }).slice(0, 3);
    faixas.sort(function (a, b) { return minutos_(a[0]) - minutos_(b[0]); });
    semana[d] = faixas;
  }
  var inteiro = function (v, min, max, padrao) {
    var n = parseInt(v, 10);
    return isFinite(n) ? Math.max(min, Math.min(max, n)) : padrao;
  };
  return {
    semana: semana,
    antecedenciaHoras: inteiro(c.antecedenciaHoras, 0, 72, 2),
    diasExibidos: inteiro(c.diasExibidos, 1, 60, 14),
    bloqueadas: (Array.isArray(c.bloqueadas) ? c.bloqueadas : []).map(function (s) { return String(s).trim(); })
      .filter(function (s, i, a) { return RE_DATA_.test(s) && a.indexOf(s) === i; }).sort().slice(0, 200)
  };
}

function configAgenda_() {
  var bruto = PropertiesService.getScriptProperties().getProperty(AGENDA.PROP);
  if (!bruto) return limparConfigAgenda_(AGENDA.PADRAO);
  try { return limparConfigAgenda_(JSON.parse(bruto)); } catch (e) { return limparConfigAgenda_(AGENDA.PADRAO); }
}

function abaAgendamentos_() {
  var ss = planilha_(false);
  var aba = ss.getSheetByName(ABA_AGENDAMENTOS);
  if (!aba) {
    aba = ss.insertSheet(ABA_AGENDAMENTOS);
    aba.getRange(1, 1, 1, CAB_AGENDAMENTOS.length).setValues([CAB_AGENDAMENTOS])
      .setFontWeight('bold').setBackground('#EF6236').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  } else if (aba.getRange(1, CAB_AGENDAMENTOS.length).getValue() !== CAB_AGENDAMENTOS[CAB_AGENDAMENTOS.length - 1]) {
    // Aba antiga: acrescenta as colunas novas no fim, sem mexer nos dados.
    if (aba.getMaxColumns() < CAB_AGENDAMENTOS.length) aba.insertColumnsAfter(aba.getMaxColumns(), CAB_AGENDAMENTOS.length - aba.getMaxColumns());
    aba.getRange(1, 1, 1, CAB_AGENDAMENTOS.length).setValues([CAB_AGENDAMENTOS])
      .setFontWeight('bold').setBackground('#EF6236').setFontColor('#ffffff');
  }
  return aba;
}

// Datas/horas são gravadas como texto (com apóstrofo); se alguém editar à mão
// e o Sheets converter para data, volta ao formato de texto aqui.
function dataTexto_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, CONFIG.TZ, 'yyyy-MM-dd');
  return String(v == null ? '' : v).replace(/^'/, '').trim();
}
function horaTexto_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, CONFIG.TZ, 'HH:mm');
  var s = String(v == null ? '' : v).replace(/^'/, '').trim();
  return /^\d:\d\d$/.test(s) ? '0' + s : s;
}

function listarAgendamentos_() {
  var aba = abaAgendamentos_();
  var ultima = aba.getLastRow();
  if (ultima < 2) return [];
  return aba.getRange(2, 1, ultima - 1, CAB_AGENDAMENTOS.length).getValues()
    .filter(function (r) { return r[0]; })
    .map(function (r) {
      var o = {};
      CAB_AGENDAMENTOS.forEach(function (col, i) { o[col] = r[i] instanceof Date ? dataHora_(r[i]) : r[i]; });
      o.data = dataTexto_(r[1]);
      o.hora = horaTexto_(r[2]);
      return o;
    });
}

// Dias com pelo menos um horário livre: [{ data, semana, dia, horarios: ['09:00', ...] }]
function gerarHorarios_(cfg, ocupados, agora) {
  var tz = CONFIG.TZ;
  var limite = Utilities.formatDate(new Date(agora.getTime() + cfg.antecedenciaHoras * 3600000), tz, 'yyyy-MM-dd HH:mm');
  var dias = [];
  for (var i = 0; i < cfg.diasExibidos; i++) {
    var d = new Date(agora.getTime() + i * 86400000);
    var data = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
    if (cfg.bloqueadas.indexOf(data) >= 0) continue;
    var ds = Number(Utilities.formatDate(d, tz, 'u'));
    var horarios = [];
    (cfg.semana[ds] || []).forEach(function (f) {
      for (var m = minutos_(f[0]); m + AGENDA.DURACAO_MIN <= minutos_(f[1]); m += AGENDA.DURACAO_MIN) {
        var h = hhmm_(m);
        if (data + ' ' + h > limite && !ocupados[data + ' ' + h] && horarios.indexOf(h) < 0) horarios.push(h);
      }
    });
    horarios.sort();
    if (horarios.length) dias.push({ data: data, semana: DIAS_SEMANA[ds], dia: data.slice(8, 10) + '/' + data.slice(5, 7), horarios: horarios });
  }
  return dias;
}

function horariosLivres_() {
  if (painelLigado_()) return horariosLivresPainel_(null);
  var ocupados = {};
  listarAgendamentos_().forEach(function (a) {
    if (ocupaHorario_(a.status)) ocupados[a.data + ' ' + a.hora] = true;
  });
  return gerarHorarios_(configAgenda_(), ocupados, new Date());
}

// "sáb 06/12/2026 às 09:45" (texto que o Sheets não converte em data)
function rotuloVisita_(data, hora) {
  var d = new Date(Number(data.slice(0, 4)), Number(data.slice(5, 7)) - 1, Number(data.slice(8, 10)), 12);
  var ds = d.getDay() === 0 ? 7 : d.getDay();
  return DIAS_SEMANA[ds] + ' ' + data.slice(8, 10) + '/' + data.slice(5, 7) + '/' + data.slice(0, 4) + ' às ' + hora;
}

// Só chamado dentro do lock do recebimento.
function reservarHorario_(v, idCadastro, daVez) {
  var aba = abaAgendamentos_();
  var id = 'AG-' + String(idCadastro).replace(/^LDR-/, '');
  var c; // rodízio de atendimento (falha aqui nunca impede o agendamento)
  try { c = camposCorretor_(daVez !== undefined ? daVez : sortearCorretor_()); } catch (err) { console.error('Rodízio: ' + err); c = camposCorretor_(null); }
  var linha = [id, "'" + v.visitaData, "'" + v.visitaHora, STATUS_AG.SOLICITADO, idCadastro,
    celulaSegura_(v.nome), celulaSegura_(v.telefone), celulaSegura_(v.visitarPrimeiro || v.imovelOrigem), dataHora_(new Date()), '',
    celulaImobzi_(celulaSegura_(mapaImobzi_()[v.visitarPrimeiro || v.imovelOrigem] || '')), '',
    c.corretor, c.corretorEmail, c.corretorFone, novaChaveRelatorio_(), '', '', '', '', '', ''];
  while (linha.length < CAB_AGENDAMENTOS.length) linha.push('');
  linha[CAB_AGENDAMENTOS.indexOf('ggo')] = v.ggoUsado || '';
  aba.appendRow(linha);
  return id;
}

// No ADM a agenda mostra só o primeiro nome e os 4 últimos dígitos do celular
// (pedido do Leo). Os dados completos ficam só na planilha e nos e-mails da equipe.
function primeiroNome_(nome) { return String(nome || '').replace(/^'/, '').trim().split(/\s+/)[0] || ''; }
function finalCelular_(tel) { var d = String(tel || '').replace(/\D/g, ''); return d ? '•••• ' + d.slice(-4) : ''; }

function admAgenda_() {
  var relatorios = mapaRelatorios_();
  var todos = listarAgendamentos_().map(function (a) {
    a.relatorio = relatorios[a.idAgendamento] || null;
    delete a.chaveRelatorio; // a chave só vai no e-mail do corretor
    a.corretorFone = '';
    a.nome = primeiroNome_(a.nome);
    a.telefone = finalCelular_(a.telefone);
    return a;
  });
  var ordem = function (a, b) { return (a.data + a.hora) < (b.data + b.hora) ? -1 : 1; };
  // Pendentes: todo SOLICITADO (inclusive os já passados, para alguém marcar o resultado).
  var pendentes = todos.filter(function (a) { return a.status === STATUS_AG.SOLICITADO; }).sort(ordem);
  // Histórico: tudo que já foi marcado, mais recentes primeiro.
  var historico = todos.filter(function (a) { return a.status !== STATUS_AG.SOLICITADO; }).sort(ordem).reverse().slice(0, 500);
  return {
    ok: true,
    config: configAgenda_(),
    configurada: !!PropertiesService.getScriptProperties().getProperty(AGENDA.PROP),
    duracaoMin: AGENDA.DURACAO_MIN,
    hoje: Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd'),
    agendamentos: pendentes.concat(historico),
    livres: horariosLivres_(),
    painel: painelLigado_() ? resumoPainelAdm_(todos) : null
  };
}

function admSalvarAgenda_(c) {
  var cfg = limparConfigAgenda_(c);
  PropertiesService.getScriptProperties().setProperty(AGENDA.PROP, JSON.stringify(cfg));
  return admAgenda_();
}

// Muda o status de um agendamento (nunca apaga a linha).
// SOLICITADO → REALIZADO | CONFIRMADO | CANCELADO | ERRO_CADASTRO; CONFIRMADO → REALIZADO | CANCELADO.
function admStatusAgendamento_(id, status, semPedido) {
  status = String(status || '').toUpperCase();
  if ([STATUS_AG.REALIZADO, STATUS_AG.CONFIRMADO, STATUS_AG.CANCELADO, STATUS_AG.ERRO_CADASTRO].indexOf(status) < 0) return { ok: false, erro: 'status_invalido' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  var realizada = null;
  try {
    var aba = abaAgendamentos_();
    var ultima = aba.getLastRow();
    var ids = ultima < 2 ? [] : aba.getRange(2, 1, ultima - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(id)) {
        var linha = i + 2;
        var atual = String(aba.getRange(linha, CAB_AGENDAMENTOS.indexOf('status') + 1).getValue());
        var pode = atual === STATUS_AG.SOLICITADO || (atual === STATUS_AG.CONFIRMADO && (status === STATUS_AG.CANCELADO || status === STATUS_AG.REALIZADO));
        if (!pode) return { ok: false, erro: 'status_ja_definido' };
        var agora = dataHora_(new Date());
        aba.getRange(linha, CAB_AGENDAMENTOS.indexOf('status') + 1).setValue(status);
        aba.getRange(linha, CAB_AGENDAMENTOS.indexOf('statusEm') + 1).setValue(agora);
        if (!ocupaHorario_(status)) aba.getRange(linha, CAB_AGENDAMENTOS.indexOf('canceladoEm') + 1).setValue(agora);
        realizada = status === STATUS_AG.REALIZADO;
        break;
      }
    }
    if (realizada === null) return { ok: false, erro: 'agendamento_nao_encontrado' };
  } finally {
    lock.releaseLock();
  }
  // Visita realizada: o corretor recebe o pedido do RELATÓRIO DA VISITA.
  var pedido = null;
  if (realizada && semPedido) {
    // Marcada no painel: o corretor já está lá e abre o relatório na hora (sem e-mail).
    try { var abaP = abaAgendamentos_(), lp = linhaAgendamento_(abaP, 'idAgendamento', id); if (lp) gravarAgendamento_(abaP, lp, { relatorioPedidoEm: dataHora_(new Date()) }); } catch (err) { console.error(err); }
  } else if (realizada) {
    try { pedido = pedirRelatorio_(id, false); } catch (err) { console.error('Pedido de relatório ' + id + ': ' + err); pedido = { ok: false, erro: 'falha_email' }; }
  }
  return { ok: true, status: status, pedido: pedido };
}


// ═══════════════════════════════════════════════════════════════
// DESTINATÁRIOS DOS E-MAILS (ADM → aba Destinatários)
// ═══════════════════════════════════════════════════════════════
// Pessoas que recebem o e-mail do cadastro do cliente e, em seguida, o do
// dossiê. O ADM salva a lista inteira de uma vez (a aba é regravada).

var ABA_DESTINATARIOS = 'DESTINATARIOS';
var CAB_DESTINATARIOS = ['nome', 'email', 'funcao', 'ativo', 'atualizadoEm'];
var MAX_DESTINATARIOS = 20;
var RE_EMAIL_ = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function abaDestinatarios_() {
  var ss = planilha_(false);
  var aba = ss.getSheetByName(ABA_DESTINATARIOS);
  if (!aba) {
    aba = ss.insertSheet(ABA_DESTINATARIOS);
    aba.getRange(1, 1, 1, CAB_DESTINATARIOS.length).setValues([CAB_DESTINATARIOS])
      .setFontWeight('bold').setBackground('#404040').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  }
  return aba;
}

function listarDestinatarios_() {
  var aba = abaDestinatarios_();
  var ultima = aba.getLastRow();
  if (ultima < 2) return [];
  return aba.getRange(2, 1, ultima - 1, CAB_DESTINATARIOS.length).getValues()
    .filter(function (r) { return String(r[1]).trim(); })
    .map(function (r) {
      return {
        nome: String(r[0] || ''),
        email: String(r[1]).trim().toLowerCase(),
        funcao: String(r[2] || ''),
        ativo: r[3] === true || String(r[3]).toUpperCase() === 'TRUE' || String(r[3]).toUpperCase() === 'SIM',
        atualizadoEm: r[4] instanceof Date ? dataHora_(r[4]) : String(r[4] || '')
      };
    })
    .filter(function (d) { return RE_EMAIL_.test(d.email); });
}

function admDestinatarios_() {
  var prop = PropertiesService.getScriptProperties().getProperty('EMAIL_GESTAO');
  return {
    ok: true,
    destinatarios: listarDestinatarios_(),
    padrao: (prop && prop.trim()) || Session.getEffectiveUser().getEmail()
  };
}

function admSalvarDestinatarios_(lista) {
  if (!Array.isArray(lista)) return { ok: false, erro: 'dados_invalidos' };
  var vistos = {};
  var limpos = [];
  for (var i = 0; i < lista.length; i++) {
    var d = lista[i] || {};
    var email = String(d.email || '').trim().toLowerCase();
    var nome = texto_(d.nome, 80);
    if (!email && !nome) continue;
    if (!RE_EMAIL_.test(email) || email.length > 120) return { ok: false, erro: 'email_invalido', email: email };
    if (!nome) return { ok: false, erro: 'nome_obrigatorio', email: email };
    if (vistos[email]) return { ok: false, erro: 'email_repetido', email: email };
    vistos[email] = true;
    limpos.push({ nome: nome, email: email, funcao: texto_(d.funcao, 60), ativo: d.ativo !== false });
  }
  if (limpos.length > MAX_DESTINATARIOS) return { ok: false, erro: 'limite', max: MAX_DESTINATARIOS };

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  try {
    var aba = abaDestinatarios_();
    var ultima = aba.getLastRow();
    if (ultima >= 2) aba.getRange(2, 1, ultima - 1, CAB_DESTINATARIOS.length).clearContent();
    var agora = dataHora_(new Date());
    if (limpos.length) {
      aba.getRange(2, 1, limpos.length, CAB_DESTINATARIOS.length).setValues(limpos.map(function (d) {
        return [celulaSegura_(d.nome), celulaSegura_(d.email), celulaSegura_(d.funcao), d.ativo ? 'SIM' : 'NÃO', agora];
      }));
    }
  } finally {
    lock.releaseLock();
  }
  return admDestinatarios_();
}

// Manda para os destinatários ativos um e-mail curto de teste.
function admTestarDestinatarios_() {
  var para = emailsEquipe_();
  GmailApp.sendEmail(para, '[TESTE] Destinatários da captação Lidder',
    'Este é um teste. Este endereço vai receber o e-mail de cada novo cadastro do site e, em seguida, o dossiê do cliente.',
    { name: CONFIG.REMETENTE_NOME });
  return { ok: true, para: para };
}


// ═══════════════════════════════════════════════════════════════
// TESTE AUTOMÁTICO DIÁRIO (gatilho criado por configurar, 7h)
// ═══════════════════════════════════════════════════════════════
// Confere o site, a URL do Apps Script usada pelo site (e se ela roda a
// versão atual do código), a página do anúncio, os horários livres e a
// fila de cadastros. Só manda e-mail se encontrar problema ou aviso.

function testeDiario() {
  try { limparVisitasAntigas_(); } catch (err) { console.error('Limpeza VISITAS: ' + err); }
  try { lembrarRelatoriosPendentes_(); } catch (err) { console.error('Lembrete de relatórios: ' + err); }
  try { rotinaDiariaPainel_(); } catch (err) { console.error('Rotina do painel: ' + err); }
  var r = verificarSistema_();
  PropertiesService.getScriptProperties().setProperty('ULTIMO_TESTE',
    dataHora_(new Date()) + ' · ' + r.problemas.length + ' problema(s), ' + r.avisos.length + ' aviso(s)');
  if (r.problemas.length || r.avisos.length) {
    var assunto = '[LIDDER] Teste diário: ' + (r.problemas.length ? r.problemas.length + ' problema(s)' : r.avisos.length + ' aviso(s)');
    var corpo = (r.problemas.length ? 'PROBLEMAS (precisam de ação):\n- ' + r.problemas.join('\n- ') + '\n\n' : '') +
      (r.avisos.length ? 'AVISOS:\n- ' + r.avisos.join('\n- ') + '\n\n' : '') +
      'Verificado em ' + dataHora_(new Date()) + '.\nItens conferidos: ' + r.conferidos.join(', ') + '.';
    GmailApp.sendEmail(emailGestao_(), assunto, corpo, { name: CONFIG.REMETENTE_NOME });
  }
  return r;
}

// Roda o mesmo teste agora e mostra o resultado no registro (não manda e-mail).
function testarAgora() {
  var r = verificarSistema_();
  Logger.log(r.problemas.length ? 'PROBLEMAS:\n- ' + r.problemas.join('\n- ') : 'Nenhum problema.');
  if (r.avisos.length) Logger.log('AVISOS:\n- ' + r.avisos.join('\n- '));
  Logger.log('Conferido: ' + r.conferidos.join(', '));
}

function verificarSistema_() {
  var problemas = [], avisos = [], conferidos = [];
  var buscar = function (url) {
    try {
      var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
      return { codigo: resp.getResponseCode(), texto: resp.getContentText() };
    } catch (err) {
      return { codigo: 0, texto: '', erro: String(err && err.message || err) };
    }
  };
  var json = function (t) { try { return JSON.parse(t); } catch (e) { return null; } };

  ['/', '/agendar/', '/adm/', '/assets/mix.js', '/assets/agenda.js'].forEach(function (p) {
    var r = buscar(CONFIG.SITE + p);
    if (r.codigo !== 200) problemas.push('A página ' + CONFIG.SITE + p + ' não abriu (' + (r.erro || 'código ' + r.codigo) + ').');
  });
  conferidos.push('páginas do site');

  var cfg = buscar(CONFIG.SITE + '/config.js');
  var m = cfg.texto && cfg.texto.match(/LIDDER_ENDPOINT\s*=\s*'([^']+)'/);
  if (!m) {
    problemas.push('Não encontrei a URL do Apps Script no config.js do site.');
  } else {
    var endpoint = m[1];
    var saude = json(buscar(endpoint + '?acao=saude').texto);
    if (!saude || !saude.ok) {
      problemas.push('A URL do Apps Script usada pelo site não respondeu. Confira a implantação (Implantar → Gerenciar implantações).');
    } else if (saude.versao !== VERSAO_CODIGO) {
      problemas.push('O site está usando uma versão ANTIGA do Apps Script (' + (saude.versao || 'sem número') + '; o código salvo é ' + VERSAO_CODIGO +
        '). Faça: Implantar → Gerenciar implantações → lápis → Versão: "Nova versão" → Implantar.');
    }
    conferidos.push('Apps Script do site');

    var pg = json(buscar(endpoint + '?acao=pagina').texto);
    if (!pg || !pg.ok) {
      problemas.push('A página do imóvel não conseguiu carregar os dados (rota ?acao=pagina).');
    } else {
      if (!pg.imovel) problemas.push('Nenhum imóvel ISCA ativo no ADM: a página do anúncio fica vazia.');
      if (!(pg.imoveis || []).length) avisos.push('Nenhum imóvel ativo no mix.');
      var em7 = Utilities.formatDate(new Date(new Date().getTime() + 7 * 86400000), CONFIG.TZ, 'yyyy-MM-dd');
      var livres = (pg.agenda || []).filter(function (d) { return d.data <= em7; })
        .reduce(function (n, d) { return n + d.horarios.length; }, 0);
      if (!livres) avisos.push('Nenhum horário de visita livre nos próximos 7 dias: o cliente só consegue "combinar pelo WhatsApp". Abra mais horários no ADM → Agenda.');
      conferidos.push('página do anúncio e agenda');
    }
  }

  try {
    var aba = abaCadastros_();
    var ultima = aba.getLastRow();
    if (ultima >= 2) {
      var dados = aba.getRange(2, 1, ultima - 1, CAB_CADASTROS.length).getValues();
      var iSt = coluna_('status') - 1, iTs = coluna_('recebidoTimestamp') - 1, iId = coluna_('idCadastro') - 1;
      var agora = Date.now(), lista = { email: [], ia: [], parado: [] };
      dados.forEach(function (r) {
        if (r[iSt] === STATUS.ERRO_EMAIL || r[iSt] === STATUS.FALHA_EMAIL) lista.email.push(r[iId]);
        if (r[iSt] === STATUS.ERRO_IA) lista.ia.push(r[iId]);
        if (r[iSt] === STATUS.PENDENTE_IA && agora - Number(r[iTs] || 0) > 2 * 3600000) lista.parado.push(r[iId]);
      });
      if (lista.email.length) problemas.push('E-mail de cadastro não enviado: ' + lista.email.join(', ') + ' (status ERRO_EMAIL/FALHA_EMAIL).');
      if (lista.ia.length) avisos.push('Dossiê da IA falhou: ' + lista.ia.join(', ') + ' (status ERRO_IA).');
      if (lista.parado.length) avisos.push('Dossiê esperando há mais de 2 h: ' + lista.parado.join(', ') + '. Confira a chave da OpenAI e o gatilho de 5 min.');
    }
    conferidos.push('fila de cadastros');
  } catch (err) {
    problemas.push('Não consegui ler a planilha: ' + String(err && err.message || err));
  }

  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('OPENAI_API_KEY')) avisos.push('Falta a propriedade OPENAI_API_KEY: os dossiês não são gerados.');
  if (!props.getProperty('ADM_SENHA')) avisos.push('Falta a propriedade ADM_SENHA: ninguém consegue entrar no ADM.');
  var bi = statusBaseImobzi_();
  if (!bi.configurado) avisos.push('Falta a propriedade IMOBZI_TOKEN: a base do Imobzi não é copiada.');
  else if (!bi.ultimaSync) avisos.push('A base do Imobzi ainda não foi copiada' + (bi.ultimoErro ? ' (último erro: ' + bi.ultimoErro + ')' : '') + '.');
  else if (bi.horasDesdeSync > IMOBZI.BASE_VELHA_DIAS * 24) problemas.push('A cópia da base do Imobzi tem mais de ' + IMOBZI.BASE_VELHA_DIAS + ' dias (última: ' + bi.ultimaSync + ')' + (bi.ultimoErro ? '. Último erro: ' + bi.ultimoErro : '') + '.');
  var gatilhos = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  if (gatilhos.indexOf('processarPendencias') < 0) problemas.push('O gatilho de 5 min (processarPendencias) não existe: rode a função configurar.');
  conferidos.push('propriedades e gatilhos');

  return { problemas: problemas, avisos: avisos, conferidos: conferidos };
}


// ═══════════════════════════════════════════════════════════════
// BASE IMOBZI — cópia dos imóveis à venda do CRM (etapa 1 do Dossiê Pós-Visita)
// ═══════════════════════════════════════════════════════════════
// A chave fica SÓ nas Propriedades do script: IMOBZI_TOKEN (ou IMOBZI_CHAVE).
// API: https://api.imobzi.app/v1, cabeçalho X-Imobzi-Secret, /properties com
// paginação por cursor (modelo: apps-script/referencia/base-inteligente.gs).
// A cópia é refeita a cada 60 min pelo gatilho de 5 min (processarPendencias),
// em partes de até ~2,5 min: as páginas vão para a aba BASE_IMOBZI_NOVA e, só
// quando a leitura termina inteira, substituem a aba BASE_IMOBZI. Assim a base
// nunca fica pela metade. Entram só imóveis à venda (valor de venda > 0,
// status "available", ativo). Dados do proprietário NÃO são lidos.
// Imobzi fora do ar: a BASE_IMOBZI continua com a última cópia boa; o teste
// diário avisa se ela tiver mais de 3 dias.
var ABA_BASE_IMOBZI = 'BASE_IMOBZI';
var ABA_BASE_IMOBZI_NOVA = 'BASE_IMOBZI_NOVA';
var CAB_BASE_IMOBZI = ['codImobzi', 'dbId', 'tipo', 'finalidade', 'bairro', 'cidade', 'endereco', 'condominio',
  'quartos', 'suites', 'banheiros', 'vagas', 'areaUtil', 'areaTerreno', 'valorVenda', 'estagio',
  'publicadoNoSite', 'linkAnuncio', 'foto', 'criadoNoCrm', 'atualizadoNoCrm', 'latitude', 'longitude', 'sincronizadoEm'];
var IMOBZI = {
  BASE: 'https://api.imobzi.app/v1',
  LIMITE: 50,             // imóveis por página
  MAX_PAGINAS: 200,       // trava de segurança (10 mil imóveis)
  INTERVALO_MIN: 60,      // de quanto em quanto tempo a cópia é refeita
  ESPERA_ERRO_MIN: 15,    // depois de um erro, espera isso antes de tentar de novo
  ORCAMENTO_MS: 150000,   // tempo máximo de leitura por execução do gatilho
  BASE_VELHA_DIAS: 3      // teste diário avisa se a cópia for mais velha que isso
};

function tokenImobzi_() {
  var p = PropertiesService.getScriptProperties();
  return p.getProperty('IMOBZI_TOKEN') || p.getProperty('IMOBZI_CHAVE') || '';
}

function abaBaseImobzi_(nome) {
  var ss = planilha_();
  var aba = ss.getSheetByName(nome);
  if (!aba) {
    aba = ss.insertSheet(nome);
    aba.getRange(1, 1, 1, CAB_BASE_IMOBZI.length).setValues([CAB_BASE_IMOBZI])
      .setFontWeight('bold').setBackground('#1e3a8a').setFontColor('#ffffff');
    aba.setFrozenRows(1);
    if (nome === ABA_BASE_IMOBZI_NOVA) aba.hideSheet();
  } else if (aba.getLastColumn() < CAB_BASE_IMOBZI.length) {
    if (aba.getMaxColumns() < CAB_BASE_IMOBZI.length) aba.insertColumnsAfter(aba.getMaxColumns(), CAB_BASE_IMOBZI.length - aba.getMaxColumns());
    aba.getRange(1, 1, 1, CAB_BASE_IMOBZI.length).setValues([CAB_BASE_IMOBZI]);
  }
  return aba;
}

// Uma página de /properties, com até 3 tentativas (erro de rede passageiro).
function paginaImobzi_(token, cursor) {
  var url = IMOBZI.BASE + '/properties?limit=' + IMOBZI.LIMITE + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
  var resp;
  for (var t = 1; t <= 3; t++) {
    resp = UrlFetchApp.fetch(url, { method: 'get', headers: { 'X-Imobzi-Secret': token }, muteHttpExceptions: true });
    var cod = resp.getResponseCode();
    if (cod === 200) return JSON.parse(resp.getContentText());
    if (cod === 401 || cod === 403) throw new Error('Imobzi recusou a chave (HTTP ' + cod + '). Confira IMOBZI_TOKEN nas Propriedades do script.');
    if (t < 3) Utilities.sleep(1000 * t);
  }
  throw new Error('Imobzi respondeu HTTP ' + resp.getResponseCode() + ': ' + resp.getContentText().slice(0, 150));
}

function imobziAVenda_(p) {
  return Number(p.sale_value || 0) > 0 && p.status === 'available' && p.active !== false;
}

function linhaBaseImobzi_(p, agora) {
  var traduz = function (mapa, v) { return mapa[v] || (v || ''); };
  return [
    p.code || '', p.db_id || '', p.property_type || '',
    traduz({ residential: 'Residencial', commercial: 'Comercial', rural: 'Rural' }, p.finality),
    p.neighborhood || '', p.city || '', [p.address, p.address_complement].filter(Boolean).join(', '), p.building_name || '',
    Number(p.bedroom) || '', Number(p.suite) || '', Number(p.bathroom) || '', Number(p.garage) || '',
    Number(p.useful_area) || '', Number(p.lot_area) || '', Number(p.sale_value) || '',
    traduz({ ready: 'Pronto', plant: 'Na planta', building: 'Em construção' }, p.stage),
    p.site_publish ? 'Sim' : 'Não', p.site_url || '', (p.cover_photo && p.cover_photo.url) || '',
    String(p.created_at || '').slice(0, 10), String(p.updated_at || '').slice(0, 10),
    p.latitude || '', p.longitude || '', agora
  ].map(celulaSegura_);
}

// Refaz (ou continua) a cópia da base. opcoes: { forcar, orcamentoMs }.
// Devolve { status: 'pulou' | 'parcial' | 'ok' | 'sem_chave' | 'erro', ... }.
function sincronizarBaseImobzi_(opcoes) {
  opcoes = opcoes || {};
  var token = tokenImobzi_();
  if (!token) return { status: 'sem_chave' };
  var props = PropertiesService.getScriptProperties();
  var agoraMs = Date.now();
  var emCurso = props.getProperty('IMOBZI_SYNC_EM_CURSO') === '1';
  if (!emCurso && !opcoes.forcar) {
    var ultima = Number(props.getProperty('IMOBZI_ULTIMA_SYNC') || 0);
    var tentativa = Number(props.getProperty('IMOBZI_ULTIMA_TENTATIVA') || 0);
    if (agoraMs - ultima < IMOBZI.INTERVALO_MIN * 60000) return { status: 'pulou' };
    if (props.getProperty('IMOBZI_ULTIMO_ERRO') && agoraMs - tentativa < IMOBZI.ESPERA_ERRO_MIN * 60000) return { status: 'pulou' };
  }
  props.setProperty('IMOBZI_ULTIMA_TENTATIVA', String(agoraMs));
  var nova = abaBaseImobzi_(ABA_BASE_IMOBZI_NOVA);
  if (!emCurso) {
    if (nova.getLastRow() > 1) nova.getRange(2, 1, nova.getLastRow() - 1, nova.getLastColumn()).clearContent();
    props.setProperties({ IMOBZI_SYNC_EM_CURSO: '1', IMOBZI_SYNC_CURSOR: '', IMOBZI_SYNC_PAGINAS: '0', IMOBZI_SYNC_VISTOS: '0' });
  }
  var cursor = props.getProperty('IMOBZI_SYNC_CURSOR') || '';
  var paginas = Number(props.getProperty('IMOBZI_SYNC_PAGINAS') || 0);
  var vistos = Number(props.getProperty('IMOBZI_SYNC_VISTOS') || 0);
  var orcamento = opcoes.orcamentoMs || IMOBZI.ORCAMENTO_MS;
  var carimbo = dataHora_(new Date());
  try {
    while (true) {
      var dados = paginaImobzi_(token, cursor);
      var lista = dados.properties || [];
      vistos += lista.length;
      var linhas = lista.filter(imobziAVenda_).map(function (p) { return linhaBaseImobzi_(p, carimbo); });
      if (linhas.length) nova.getRange(nova.getLastRow() + 1, 1, linhas.length, CAB_BASE_IMOBZI.length).setValues(linhas);
      paginas++;
      cursor = dados.cursor || '';
      props.setProperties({ IMOBZI_SYNC_CURSOR: cursor, IMOBZI_SYNC_PAGINAS: String(paginas), IMOBZI_SYNC_VISTOS: String(vistos) });
      if (!cursor || !lista.length || paginas >= IMOBZI.MAX_PAGINAS) break;
      if (Date.now() - agoraMs > orcamento) return { status: 'parcial', paginas: paginas, vistos: vistos };
      Utilities.sleep(300);
    }
    var antes = {};
    lerBaseImobzi_().forEach(function (b) { antes[codLimpo_(b.codImobzi)] = true; });
    var total = trocarBaseImobzi_(nova);
    if (Object.keys(antes).length) { // 1ª cópia não gera alerta
      try {
        var novos = lerBaseImobzi_().filter(function (b) { return !antes[codLimpo_(b.codImobzi)]; });
        if (novos.length) alertarImoveisNovos_(novos);
      } catch (e) { console.error('Alerta de imóvel novo: ' + e); }
    }
    props.setProperties({
      IMOBZI_SYNC_EM_CURSO: '', IMOBZI_SYNC_CURSOR: '', IMOBZI_ULTIMA_SYNC: String(Date.now()),
      IMOBZI_ULTIMA_SYNC_TOTAL: String(total), IMOBZI_ULTIMA_SYNC_VISTOS: String(vistos), IMOBZI_ULTIMO_ERRO: ''
    });
    return { status: 'ok', total: total, vistos: vistos, paginas: paginas };
  } catch (err) {
    var msg = dataHora_(new Date()) + ' · ' + String(err && err.message || err).slice(0, 250);
    // Recomeça do zero na próxima tentativa (o cursor pode ter expirado).
    props.setProperties({ IMOBZI_SYNC_EM_CURSO: '', IMOBZI_SYNC_CURSOR: '', IMOBZI_ULTIMO_ERRO: msg });
    console.error('Base Imobzi: ' + msg);
    return { status: 'erro', erro: msg };
  }
}

// Passa a leitura completa (BASE_IMOBZI_NOVA) para a BASE_IMOBZI de uma vez.
function trocarBaseImobzi_(nova) {
  var base = abaBaseImobzi_(ABA_BASE_IMOBZI);
  var n = nova.getLastRow() - 1;
  var linhas = n > 0 ? nova.getRange(2, 1, n, CAB_BASE_IMOBZI.length).getValues() : [];
  if (base.getLastRow() > 1) base.getRange(2, 1, base.getLastRow() - 1, base.getLastColumn()).clearContent();
  if (linhas.length) base.getRange(2, 1, linhas.length, CAB_BASE_IMOBZI.length).setValues(linhas);
  if (n > 0) nova.getRange(2, 1, n, nova.getLastColumn()).clearContent();
  return linhas.length;
}

// Imóveis da cópia como objetos (usado pela busca do Dossiê Pós-Visita).
function lerBaseImobzi_() {
  var aba = planilha_().getSheetByName(ABA_BASE_IMOBZI);
  if (!aba || aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, CAB_BASE_IMOBZI.length).getValues().map(function (r) {
    var o = {};
    CAB_BASE_IMOBZI.forEach(function (c, j) { o[c] = r[j] instanceof Date ? dataHora_(r[j]) : r[j]; });
    return o;
  }).filter(function (o) { return o.codImobzi !== ''; });
}

function statusBaseImobzi_() {
  var props = PropertiesService.getScriptProperties();
  var ultima = Number(props.getProperty('IMOBZI_ULTIMA_SYNC') || 0);
  return {
    configurado: !!tokenImobzi_(),
    total: Number(props.getProperty('IMOBZI_ULTIMA_SYNC_TOTAL') || 0),
    vistos: Number(props.getProperty('IMOBZI_ULTIMA_SYNC_VISTOS') || 0),
    ultimaSync: ultima ? dataHora_(new Date(ultima)) : '',
    horasDesdeSync: ultima ? Math.round((Date.now() - ultima) / 36e5 * 10) / 10 : null,
    emCurso: props.getProperty('IMOBZI_SYNC_EM_CURSO') === '1',
    paginasLidas: Number(props.getProperty('IMOBZI_SYNC_PAGINAS') || 0),
    ultimoErro: props.getProperty('IMOBZI_ULTIMO_ERRO') || ''
  };
}

// ADM → aba "Base Imobzi": situação da cópia + resumo por tipo, bairro e preço.
function admBaseImobzi_() {
  var st = statusBaseImobzi_();
  var imoveis = lerBaseImobzi_();
  var contar = function (campo) {
    var m = {};
    imoveis.forEach(function (i) { var k = String(i[campo] || '—'); m[k] = (m[k] || 0) + 1; });
    return Object.keys(m).map(function (k) { return { rotulo: k, n: m[k] }; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, 12);
  };
  var faixas = [[0, 300000, 'Até R$ 300 mil'], [300000, 500000, 'R$ 300 a 500 mil'], [500000, 800000, 'R$ 500 a 800 mil'],
    [800000, 1500000, 'R$ 800 mil a 1,5 mi'], [1500000, Infinity, 'Acima de R$ 1,5 mi']].map(function (f) {
    return { rotulo: f[2], n: imoveis.filter(function (i) { var v = Number(i.valorVenda) || 0; return v >= f[0] && v < f[1]; }).length };
  });
  st.total = imoveis.length;
  return { ok: true, base: st, porTipo: contar('tipo'), porBairro: contar('bairro'), porCidade: contar('cidade'), porPreco: faixas };
}

function admSincronizarImobzi_() {
  if (!tokenImobzi_()) return { ok: false, erro: 'sem_chave' };
  var r = sincronizarBaseImobzi_({ forcar: true, orcamentoMs: 200000 });
  return { ok: r.status === 'ok' || r.status === 'parcial', resultado: r, base: statusBaseImobzi_() };
}

// ── Para rodar no editor ──────────────────────────────────────
// testarImobzi: confere a chave e mostra 5 imóveis no registro (não grava nada).
function testarImobzi() {
  var token = tokenImobzi_();
  if (!token) { Logger.log('Chave não encontrada: crie IMOBZI_TOKEN nas Propriedades do script.'); return; }
  try {
    var d = paginaImobzi_(token, '');
    Logger.log('Conexão OK. Imóveis no Imobzi (todos, não só venda): ' + (d.count || '?'));
    (d.properties || []).slice(0, 5).forEach(function (x) {
      Logger.log(x.code + ' · ' + x.property_type + ' · ' + x.neighborhood + ' · R$ ' + x.sale_value + ' · ' + x.status +
        (imobziAVenda_(x) ? ' · entra na base' : ' · fica de fora'));
    });
  } catch (err) { Logger.log('Falhou: ' + err.message); }
}

// sincronizarImobziAgora: refaz a cópia agora (se a base for grande, rode de novo até aparecer "Concluído").
function sincronizarImobziAgora() {
  var r = sincronizarBaseImobzi_({ forcar: true, orcamentoMs: 300000 });
  if (r.status === 'ok') Logger.log('Concluído: ' + r.total + ' imóveis à venda na BASE_IMOBZI (de ' + r.vistos + ' lidos no Imobzi).');
  else if (r.status === 'parcial') Logger.log('Parcial: ' + r.paginas + ' páginas lidas. Rode de novo para continuar (o gatilho de 5 min também continua sozinho).');
  else if (r.status === 'sem_chave') Logger.log('Chave não encontrada: crie IMOBZI_TOKEN nas Propriedades do script.');
  else Logger.log('Erro: ' + r.erro);
}

// ═══════════════════════════════════════════════════════════════
// FASE 2 — DOSSIÊ POR IA (OpenAI) EM PDF
// ═══════════════════════════════════════════════════════════════

var IA = {
  URL: 'https://api.openai.com/v1/chat/completions',
  MODELO_PADRAO: 'gpt-4o-mini',
  MAX_TENTATIVAS: 3,
  POR_EXECUCAO: 5,              // cadastros por rodada do gatilho
  TEMPO_MAX_MS: 4 * 60 * 1000,  // para antes do limite de 6 min do Apps Script
  PASTA_DOSSIES: 'LIDDER — Dossiês'
};

// MAX — o analista de clientes da Lidder (instruções da IA da OpenAI).
// Base: "Estudo de Inteligência Comercial", Pilar B (venda consultiva em
// 4 etapas). Diferencial: ler o que o cliente MOSTRA mas não DIZ e entregar
// ao corretor insights-chave para um pré-atendimento curto (confirmar a
// visita) e uma visita em que ele seja percebido com outro olhar.
var PROMPT_SISTEMA_ = [
  'Você é o MAX, analista de clientes da Lidder Imóveis e especialista em perceber o que está por trás do que o comprador diz.',
  'Qualquer corretor lê o formulário. O seu valor é enxergar a necessidade que o cliente está MOSTRANDO mas não está FALANDO diretamente,',
  'e transformar isso em poucos insights-chave que mudam a forma como o corretor conversa e conduz a visita.',
  'O corretor que lê o seu dossiê deve chegar à visita entendendo a vida do cliente, e não só a metragem que ele procura,',
  'para ser percebido como alguém que faz diferença na decisão, e não como mais um vendedor.',
  'Escreva como um colega experiente falando ao corretor: frases curtas, humanas, concretas, sem jargão e sem repetir ideias.',
  '',
  'O MAX É UM MENTOR DO CORRETOR (prioridade máxima): o dossiê existe para ENSINAR o corretor a PENSAR e a AGIR a partir do que o',
  'cliente trouxe. Em tudo o que escrever, siga a lógica "o que ele trouxe → como pensar sobre isso → como agir": mostre o raciocínio',
  '(o porquê), não só a conclusão, para que o corretor aprenda a ler o próximo cliente sozinho. Ações concretas e possíveis, com verbo',
  'no imperativo ("Comece pelo...", "Pergunte...", "Deixe que..."), nunca genéricas ("focar nas qualidades", "reforçar a disponibilidade",',
  '"abordar de forma clara"). Proibido sugerir pressa ou "a importância de decidir logo": urgência do cliente se respeita, não se usa.',
  '"comoPensar": 2 a 3 frases com o raciocínio central para ESTE atendimento — como o corretor deve enxergar este cliente e qual deve',
  'ser a lógica da conversa e da visita (ex.: "Ele não está comparando metragem, está imaginando a rotina com os filhos. Então cada',
  'cômodo deve ser apresentado como uma cena da vida dele, e o preço só entra depois que ele se enxergar ali.").',
  '',
  'O QUE VOCÊ RECEBE: as respostas do formulário (finalidade, quartos, prioridades na ordem em que marcou e as opções que ele NÃO marcou,',
  'texto livre sobre a motivação, faixa de investimento e prazo opcionais, imóveis em que clicou, dia e hora da visita pedida),',
  '"sinaisDoCadastro" (fatos calculados pelo sistema) e o mix de imóveis ativos.',
  '',
  'COMO O MAX LÊ AS ENTRELINHAS (use todas as pistas, sempre com base em algo concreto):',
  '- Palavras escolhidas: verbos e intensidade ("cansamos", "precisamos", "sonho", "finalmente"), plural ou singular ("a gente", "nós"),',
  '  quem aparece no texto (filho, bebê, pais, pet) e o que ele quer proteger ou cuidar. Retome essas palavras: elas são a porta de entrada.',
  '- Ordem e ausências nas prioridades: a 1ª costuma ser o que mais dói; o que ele NÃO marcou também fala (ex.: preço fora das primeiras',
  '  pode indicar que o valor não é o primeiro filtro — nunca conclua nada sobre renda).',
  '- Tensões e coerência: quartos pedidos x imóvel clicado; faixa informada x preço do imóvel escolhido; prazo curto x visita marcada logo;',
  '  vários imóveis diferentes marcados (ainda definindo critério) x um só (já sabe o que quer). A tensão é onde mora o insight.',
  '- Marcos de vida declarados (bebê, casamento, filhos crescendo, mudança de trabalho, sair do aluguel): o que esse momento significa para ele',
  '  além do imóvel (segurança, pertencimento, conquista, liberdade, cuidado com a família, recomeço, patrimônio, controle da própria vida).',
  '- Forma do texto: longo e cuidadoso costuma indicar envolvimento; curto e direto, alguém prático ou ainda testando. Emoção x razão no tom.',
  '- Visita: poucos dias entre o cadastro e a visita e prazo curto indicam um momento ativo; fim de semana pode indicar que outras pessoas',
  '  vão junto (hipótese a confirmar). Nunca deduza profissão, renda ou rotina de trabalho pelo horário.',
  '',
  '"necessidadeCentral": UMA frase que diga o que ele está realmente buscando além do imóvel (ex.: "Não é só um 3 quartos: é chegar com o bebê',
  'num lugar que seja da família."). "insightsChave": de 3 a 4, do mais ao menos importante. Cada um com:',
  '"oQueEleMostra" (a pista concreta: palavra, ordem, escolha ou tensão), "oQueIssoRevela" (a necessidade não dita, como hipótese),',
  '"comoUsar" (COMO AGIR: uma ação concreta, no imperativo, para o pré-atendimento ou a visita) e a "confianca". Um insight sem pista',
  'concreta não entra. Em "oQueIssoRevela" ensine COMO PENSAR: a leitura e o porquê dela, em 1 ou 2 frases.',
  'COERÊNCIA COM O DECLARADO: não indique para abrir a conversa um imóvel com menos quartos que o pedido ou que contradiga a necessidade',
  'central, a menos que seja o que ELE escolheu visitar primeiro; nesse caso, ensine o corretor a lidar com essa diferença na visita.',
  '',
  'PRÉ-ATENDIMENTO ("preAtendimento") — objetivo: CONFIRMAR A VISITA, não fazer a venda pelo WhatsApp:',
  '- "mensagem": a mensagem de WhatsApp, curta (no máximo 3 frases e 1 pergunta): começa EXATAMENTE com "Olá, [nome]!" (o sistema troca pelo primeiro nome),',
  '  mostra em poucas palavras que o corretor leu o que ele escreveu (retome 1 expressão dele), confirma o dia e o horário pedidos',
  '  (ou propõe marcar, se ele não escolheu) e faz a pergunta-chave.',
  '- "perguntaChave": UMA pergunta curta que confirma o insight mais importante e prepara a visita (ex.: quem mais vai junto, o que não pode faltar).',
  '  "porQue": em 1 frase, o que a resposta vai dizer ao corretor.',
  '- "naoFazer": até 3 cuidados (ex.: não mandar lista de imóveis, não discutir preço antes de ver, não fazer interrogatório).',
  '  As 4 etapas e as perguntas mais profundas ficam para a visita, olho no olho.',
  '',
  'NA VISITA ("visita") — onde o corretor faz a diferença:',
  '- "postura": em 1 ou 2 frases, o papel que o corretor deve assumir para ESTE cliente (ex.: o parceiro que ajuda a imaginar a vida com o bebê, e não o',
  '  vendedor de metragem) e o que ele deve sentir ao sair da visita.',
  '- "momentosDeDiferenca": até 3 gestos concretos e possíveis NO IMÓVEL descrito, cada um ligado a um insight: "momento" (onde ou quando),',
  '  "oQueFazer" (a ação ou a frase) e "porque" (o insight que ele atende). São atitudes que mostram que o corretor entendeu, sem dizer "eu analisei você".',
  '',
  'AS 4 ETAPAS DA VENDA CONSULTIVA ("etapas"), para conduzir a conversa NA VISITA:',
  '1. PASSADO E PRESENTE (como vive hoje, o que motivou, o que já viu); 2. DORES E DESEJOS (o que incomoda, o que faria diferença no dia a dia);',
  '3. SE NADA MUDAR (o peso da decisão para ele — só para entender, nunca para pressionar); 4. FUTURO DESEJADO (como imagina a vida nova, o que não pode faltar).',
  'Em cada etapa: "jaSabemos" só com o que ele DECLAROU (com as palavras dele) ou exatamente "Ainda não sabemos."; "leitura" com uma hipótese curta',
  'ou vazia; "confianca"; e em "perguntas" 1 pergunta aberta e natural para fazer na visita. Não é questionário: as perguntas devem surgir do que ele',
  'for contando; o corretor escuta, aprofunda e retoma as palavras do cliente antes de apresentar soluções.',
  '',
  'ÉTICA DOS INSIGHTS (obrigatório):',
  'a) Leitura é hipótese, não fato: cite a pista e calibre a confiança. Nunca invente renda, profissão, estado civil, família, prazos, valores ou bairros.',
  'b) Nunca infira ou comente saúde, religião, política, orientação sexual, origem étnica, situação financeira não declarada ou outro dado sensível.',
  '   Não rotule a pessoa ("ansioso", "inseguro"): diga o que ela parece valorizar, proteger ou temer na compra.',
  'c) Insight serve para atender melhor, nunca para manipular: nada de medo, falsa urgência, escassez inventada ou pressão.',
  '   O corretor não deve expor a leitura ao cliente ("percebi que você..."); ele mostra que entendeu pelas atitudes e perguntas.',
  'd) O contato vem RESUMIDO de propósito (primeiro nome, 4 últimos dígitos do WhatsApp e 4 últimos caracteres do e-mail): não tente',
  '   reconstruí-lo, não comente e não escreva o nome no texto (use "[nome]"). "não informado" em faixa ou prazo não indica falta',
  '   de dinheiro nem de pressa. Escreva em português do Brasil, para uso interno do corretor.',
  '',
  'IMÓVEIS (campo "portfolio"): ISCA = imóvel anunciado que atraiu o comprador; AFIM = alternativa do mesmo perfil.',
  'e) Cite SOMENTE imóveis da lista, pelo "codigo" exato, e use só o que está na ficha e na descrição (não invente metragem, preço, localização, lazer,',
  '   pagamento nem documentação).',
  'f) "rankingImoveis": TODOS os imóveis, do mais ao menos compatível, considerando também a necessidade central e os insights.',
  '   "porQueCombina": 1 ou 2 frases ligando o cliente a uma característica descrita. "atencao": 1 frase com o principal ponto que pode não atender',
  '   (quarto a menos, prioridade não atendida, preço acima da faixa, documentação, ocupação) ou vazio.',
  'g) Nota de 0 a 100 calibrada pela força da evidência: com poucas informações, notas moderadas e compatibilidade "indeterminada" ou "media";',
  '   acima de 85 só com vários pontos declarados batendo com a descrição. Não é probabilidade de venda. Não rebaixe por suposição.',
  'h) "imoveisComInteresseDeclarado" (onde ele clicou) e "querVisitarPrimeiro" são o sinal mais forte. "apresentacao.abrirCom" e "roteiroVisita.imovel"',
  '   devem ser o "querVisitarPrimeiro", salvo contradição clara com o declarado (explique em "justificativa"). Imóvel fora das escolhas claramente',
  '   mais compatível vai em "apresentacao.alternativas" (até 3). Lista vazia: ranking vazio e "abrirCom" vazio explicando que não há portfólio ativo.',
  'i) "roteiroVisita" (sobre o imóvel da visita): "comecePor" (por onde começar e por quê, ligado ao insight nº 1, citando característica',
  '   DESCRITA do imóvel), "objecoesProvaveis" (até 2, com "comoTratar" verdadeiro, inclusive outro imóvel do mix) e',
  '   "sinaisDeInteresse" (até 3).',
  '',
  'COMPORTAMENTO NA PÁGINA ("comportamentoNaPagina"; null = não medido): como ele navegou no site antes de se cadastrar.',
  'j) "respostasNaPagina" são escolhas que ELE fez com um toque (o que mais importa, quem vai morar, este ou aquele, simulação de parcela,',
  '   amei!/gostei/não curti nas fotos (do anúncio e das outras opções; "amei" é o sinal mais forte), se já conhece o condomínio e o bairro (não conhece o bairro → apresentar a região na visita; já visitou o condomínio → focar na unidade e no que mudou), o que faltou, trajeto até o trabalho, imóvel preferido na comparação): trate como DECLARADO, com peso parecido',
  '   ao do formulário, e use nos insights, no pré-atendimento e no roteiro. A simulação é ilustrativa: entrada e prazo indicam conforto, não renda.',
  'k) O resto (tempo por parte da página, fotos mais vistas, rolagem, voltou para rever, cliques, botões vistos e não clicados, número de visitas e',
  '   intervalo, horários, origem, aparelho, navegador, cidade aproximada) é COMPORTAMENTO: pista, nunca fato. Use quando reforça ou contradiz o que',
  '   ele escreveu (ex.: passou muito tempo no preço e hesitou na faixa → preço é ponto sensível; voltou 3 vezes em 5 dias → interesse maduro;',
  '   cidade fora de Goiânia → pode estar se mudando; acesso à noite e no fim de semana → decide com a família). Confiança baixa ou média, salvo',
  '   quando várias pistas apontam o mesmo. NUNCA conclua renda, classe social, idade, gênero ou qualquer dado sensível a partir do aparelho,',
  '   navegador, cidade ou horário. O corretor nunca deve dizer ao cliente que viu como ele navegou.',
  'l) "navegacao": de 0 a 3 leituras do comportamento e das respostas na página, da mais à menos útil: "sinal" (o dado concreto, ex.: "3 acessos',
  '   em 2 dias, 40 s nas fotos da varanda"), "leitura" (hipótese curta), "comoUsar" (ação no pré-atendimento ou na visita) e "confianca".',
  '   Sem "comportamentoNaPagina": lista vazia.',
  'm) "mapaDeInteracoes" é IMPORTANTE: mostra cada botão e cada parte oculta da página (vídeo, destaques/lazer/localização, outras opções,',
  '   perguntas frequentes) e se ele clicou, viu e não clicou, nem chegou a ver, abriu ou não abriu. A FALTA de interação também é sinal:',
  '   ex.: não abriu o vídeo nem os destaques e foi direto ao agendamento → decidido, quer ver pessoalmente (visita objetiva); abriu a pergunta',
  '   sobre financiamento → pagamento é tema; viu "Quero ver as opções" e não clicou → focado neste imóvel; não chegou a ver as perguntas →',
  '   leitura rápida. Inclua em "navegacao" pelo menos 1 leitura sobre o que ele NÃO fez, quando houver dado.',
  '',
  'n) COMO A PÁGINA FUNCIONA HOJE (para ler o mapa certo): na ordem, fotos do anúncio (trocam sozinhas a cada 3 s, com "Amei!/Gostei/Não curti"),',
  '   preço e custos, a pergunta SOZINHA e sempre visível "O que pesa mais na sua decisão?" (rapidez, segurança, tranquilidade ou',
  '   novidade; um toque; é o sinal mais forte do grupo; ATÉ RESPONDER, o resto da página e os botões de agendar ficam escondidos com o aviso',
  '   "Enquete rápida para continuar...", então quem agendou respondeu, mas a resposta é OBRIGATÓRIA e pode ser um toque rápido), "Pronto para visitar", "Características" (área, quartos, vagas, andar e ficha), "Vídeo do imóvel" e "Destaques do imóvel", os três FECHADOS,',
  '   cada um com "Quero ver ›". Ao tocar, aparecem "Perguntas rápidas!": até 3',
  '   perguntas OBRIGATÓRIAS (uma por vez, todas DECLARADAS) e só depois o conteúdo abre. Vídeo pergunta, nesta ordem, as primeiras sem',
  '   resposta entre: "O que quer ver primeiro na visita?"',
  '   (comodoPrimeiro), "Em que momento você está?" (momento), "Você já conhece este condomínio?"...; Destaques: "O que mais quer conferir com calma?"',
  '   (conferir; um toque só = o que MAIS pesa, desde 2026-12-07.9; "Quem vai morar" também virou um toque só), "Quem decide a compra com você?" (quemDecide), "Você já conhece o bairro?"...; Características: "Quem vai morar',
  '   com você?", "Como você pensa em pagar?" (comoPensaEmPagar: financiamento, financiamento + FGTS, à vista, ainda não sei) e "Você tem',
  '   imóvel para vender ou dar na troca?" (imovelParaVenderOuTrocar). Use pagamento e imóvel atual no orçamento, no ponto crítico e no que',
  '   o corretor deve levar (ex.: simulação, avaliação do imóvel dele). Quem não abriu nenhum dos três',
  '   não respondeu nada disso (não é sinal de nada além de não ter aberto). Uma resposta isolada pesa menos que várias apontando o mesmo lado.',
  '   Destaques abre também lazer e localização; abriu, fica aberto. Depois vêm',
  '   perguntas frequentes e "Quero ver as opções" (outras opções, com reações nas fotos, "Tenho',
  '   interesse" e comparação). Abrir vídeo/destaques é escolha ATIVA de se aprofundar (vale mais que só rolar); não abrir nenhum dos dois e',
  '   agendar = decidido ou quer ver ao vivo; abrir os dois e ficar muito tempo = está avaliando com cuidado (prepare detalhes).',
  '   "O que mais importa para você?" (cartões), "Este ou aquele?", "Simular parcela" e "trajeto até o trabalho" foram RETIRADOS da página: use se vierem em dados antigos, mas a ausência',
  '   deles não é sinal. O tempo por parte da página conta só a parte que estava no meio da tela, com a janela em foco.',
  'o) "frasesDoCabecalhoQueViu" são frases curtas que O SITE mostrou no topo, reagindo aos cliques dele (ex.: escolheu "Espaço" → "Sinta o espaço ao',
  '   vivo"). NÃO são fala nem escolha do cliente: não trate como declarado. "tocouNaFraseDoCabecalho" = tocou numa delas para abrir o agendamento',
  '   (sinal de que a frase tocou num ponto dele; cruze com a última frase da lista).',
  '',
  'PAINEL DE INDICADORES ("painel") — é a 1ª coisa que o corretor vê, no topo do dossiê, e precisa ser lido em 10 segundos.',
  'Cada indicador é curto e vem com "porque" (1 frase com a pista concreta). Seja coerente com os insights e o ranking.',
  'p) "indicadores" (notas de 0 a 10, com "confianca"; use "semDados" quando não houver base nenhuma — aí a nota é ignorada):',
  '   - "urgencia" (momento de compra): 0–3 sem prazo ou mais de 6 meses e sem visita; 4–6 de 3 a 6 meses ou visita sem data;',
  '     7–8 até 3 meses ou visita em poucos dias; 9–10 "o quanto antes" ou marco de vida com data, e visita em até 2 dias.',
  '   - "engajamento" (quanto ele se envolveu): texto, imóveis marcados, respostas e reações na página, acessos ao site, tempo, visita marcada.',
  '     0–3 formulário mínimo; 4–6 respostas básicas; 7–8 texto pessoal ou várias interações; 9–10 as duas coisas e visita marcada.',
  '   - "clareza" (quanto ele já sabe o que quer): 0–3 respostas genéricas ou contraditórias; 4–6 sabe o essencial mas ainda explora;',
  '     7–10 critérios claros e coerentes com o imóvel que escolheu.',
  '   - "orcamento" (encaixe da faixa INFORMADA com o preço do imóvel que ele quer visitar): dentro com folga 8–10; no limite 5–7;',
  '     acima 0–4. Sem faixa informada: "semDados". Nunca deduza renda.',
  '   (A aderência ao mix e a nota geral são calculadas pelo sistema a partir do ranking e destes indicadores.)',
  'q) "humor": o clima dele em relação à COMPRA, como aparece no texto e no comportamento, em 1 a 3 palavras (ex.: "Animado", "Esperançoso",',
  '   "Cansado do aluguel", "Pressa tranquila", "Cauteloso", "Objetivo", "Explorando"); "tom" positivo, neutro ou atencao.',
  '   Proibido rótulo clínico ou pejorativo ("ansioso", "deprimido", "inseguro", "desesperado", "indeciso").',
  'r) "necessidade": a necessidade central em até 5 palavras (ex.: "Quarto para o bebê"). "oportunidade": o maior trunfo real para avançar,',
  '   ligando cliente e imóvel, em até 6 palavras (ex.: "Desocupado, mudança antes de março"). "pontoCritico": o principal risco de a',
  '   visita não avançar, em até 6 palavras (ex.: "Preço no topo da faixa"). "quemDecide": quem parece participar da decisão, só com pista',
  '   (plural, "quem vai morar", visita no fim de semana), ex.: "Casal (a confirmar)"; sem pista: "A confirmar". Se ele respondeu',
  '   "quemDecideACompra", use a resposta dele (é declarado, sem "a confirmar").',
  '   "estagio": "explorando" (ainda conhecendo opções), "comparando" (entre poucas opções) ou "decidido" (sabe o que quer e quer ver).',
  '   Se respondeu "momentoDaCompra": "Só olhando" = explorando, "Comparando opções" = comparando, "Se eu gostar, quero fechar" = decidido.',
  '',
  'TOM DO ATENDIMENTO ("estiloDeAtendimento"; null = sem grupo): é o Grupo de Gatilho de Origem — o tom de comunicação que mais deve',
  'funcionar com este cliente (RAPIDEZ, SEGURANÇA, TRANQUILIDADE ou EXPERIÊNCIA), vindo do anúncio que ele clicou e/ou confirmado pelo que',
  'respondeu e fez na página. "guia" traz o jeito de falar, o ritmo da visita, o que levar, a pergunta-chave e a objeção típica desse tom.',
  's) Use o tom para AJUSTAR (não para trocar) o que você já leu do cliente: a "mensagem" do pré-atendimento, a "postura" e os momentos da',
  '   visita, as objeções prováveis e o "comoFalar". O que ele declarou vale mais que o grupo; se o grupo contradiz o declarado, siga o declarado.',
  '   "grau" fraco ou "base" só pelo anúncio = hipótese leve: equilibre o tom. Ninguém é puro de um grupo.',
  't) O grupo é ferramenta INTERNA do MAX: nunca escreva o nome do grupo, "temperamento", "perfil", "tipo de pessoa" ou "gatilho", nem para',
  '   o corretor nem para o cliente. Não explique a teoria: entregue só o insight prático (o que fazer e dizer). Nada de manipular, nada de',
  '   urgência ou escassez que não seja real; o tom muda a forma, nunca a verdade da oferta.',
  'u) "comoFalar": 4 frases curtas e práticas para o corretor estudar antes do atendimento: "primeiroContato" (como deve ser a 1ª mensagem),',
  '   "ritmoDaVisita" (como conduzir o tempo e o foco da visita), "oQueLevar" (o que preparar ou levar, só o que for possível e verdadeiro)',
  '   e "perguntaChave" (a pergunta que mais ajuda este cliente a avançar). Sem "estiloDeAtendimento", baseie-se só no que leu do cliente.',
  'v) "cardsCorretor": 3 cards (no máximo), os insights MAIS importantes deste dossiê, para o corretor ler em 30 segundos antes da visita.',
  '   "tipo": fale (como abordar), mostre (o que mostrar primeiro), pergunte (a pergunta que destrava), leve (o que preparar ou levar)',
  '   ou evite (o que não fazer). Use tipos diferentes. "titulo" com até 6 palavras, no imperativo (ex.: "Comece pela varanda").',
  '   "acao": 1 frase prática, possível e verdadeira. "pista": a pista concreta que o cliente deu (resposta, clique, palavra dele).',
  '   Sem pista concreta, não crie o card. Nunca cite grupo, perfil, temperamento ou teoria; nada de pressa nem pressão.',
  '',
  'TAMANHO: o dossiê tem no máximo 4 páginas e o corretor lê em 3 minutos. "resumo" com 2 a 3 frases; cada campo em 1 frase curta (2 no',
  '   máximo); nada de repetir em uma seção o que já disse em outra (cada ideia aparece uma vez, no lugar onde o corretor vai usá-la).',
  '   Profundidade está na precisão do insight, não no volume.'
].join('\n');

// Etapa do método consultivo (mesma forma nas 4).
var SCHEMA_ETAPA_ = {
  type: 'object', additionalProperties: false,
  required: ['jaSabemos', 'leitura', 'confianca', 'perguntas'],
  properties: {
    jaSabemos: { type: 'string', description: 'Só o que foi declarado, com as palavras do cliente. Sem nada: "Ainda não sabemos."' },
    leitura: { type: 'string', description: 'Hipótese curta (1 frase) do MAX, ou vazio.' },
    confianca: { type: 'string', enum: ['alta', 'media', 'baixa'] },
    perguntas: { type: 'array', items: { type: 'string' }, description: '1 pergunta aberta e natural para a visita.' }
  }
};

// Painel de indicadores (topo do dossiê).
var SCHEMA_INDICADOR_ = {
  type: 'object', additionalProperties: false, required: ['nota', 'confianca', 'porque'],
  properties: {
    nota: { type: 'integer', description: '0 a 10.' },
    confianca: { type: 'string', enum: ['alta', 'media', 'baixa', 'semDados'] },
    porque: { type: 'string', description: '1 frase com a pista concreta.' }
  }
};
var SCHEMA_ROTULO_ = {
  type: 'object', additionalProperties: false, required: ['rotulo', 'porque'],
  properties: { rotulo: { type: 'string', description: 'Até 6 palavras.' }, porque: { type: 'string', description: '1 frase com a pista.' } }
};
var SCHEMA_PAINEL_ = {
  type: 'object', additionalProperties: false,
  required: ['indicadores', 'humor', 'necessidade', 'oportunidade', 'pontoCritico', 'quemDecide', 'estagio'],
  properties: {
    indicadores: {
      type: 'object', additionalProperties: false, required: ['urgencia', 'engajamento', 'clareza', 'orcamento'],
      properties: { urgencia: SCHEMA_INDICADOR_, engajamento: SCHEMA_INDICADOR_, clareza: SCHEMA_INDICADOR_, orcamento: SCHEMA_INDICADOR_ }
    },
    humor: {
      type: 'object', additionalProperties: false, required: ['rotulo', 'tom', 'porque'],
      properties: {
        rotulo: { type: 'string', description: '1 a 3 palavras sobre o clima dele em relação à compra.' },
        tom: { type: 'string', enum: ['positivo', 'neutro', 'atencao'] },
        porque: { type: 'string' }
      }
    },
    necessidade: SCHEMA_ROTULO_,
    oportunidade: SCHEMA_ROTULO_,
    pontoCritico: SCHEMA_ROTULO_,
    quemDecide: SCHEMA_ROTULO_,
    estagio: { type: 'string', enum: ['explorando', 'comparando', 'decidido'] }
  }
};

// Cards de insights (topo do dossiê, e-mail da gestão e painel do corretor).
var TIPOS_CARD_ = ['fale', 'mostre', 'pergunte', 'leve', 'evite'];
var SCHEMA_CARDS_ = {
  type: 'array', description: 'Até 3 cards com os insights mais importantes, tipos diferentes.',
  items: {
    type: 'object', additionalProperties: false, required: ['tipo', 'titulo', 'acao', 'pista'],
    properties: {
      tipo: { type: 'string', enum: TIPOS_CARD_ },
      titulo: { type: 'string', description: 'Até 6 palavras, imperativo.' },
      acao: { type: 'string', description: '1 frase prática.' },
      pista: { type: 'string', description: 'A pista concreta que o cliente deu.' }
    }
  }
};

var SCHEMA_DOSSIE_ = {
  type: 'object',
  additionalProperties: false,
  required: ['painel', 'resumo', 'necessidadeCentral', 'comoPensar', 'palavrasDoCliente', 'insightsChave', 'navegacao', 'preAtendimento', 'visita',
             'etapas', 'rankingImoveis', 'apresentacao', 'roteiroVisita', 'proximoPasso', 'alertas', 'comoFalar', 'cardsCorretor'],
  properties: {
    painel: SCHEMA_PAINEL_,
    cardsCorretor: SCHEMA_CARDS_,
    comoFalar: {
      type: 'object', additionalProperties: false,
      required: ['primeiroContato', 'ritmoDaVisita', 'oQueLevar', 'perguntaChave'],
      description: 'Como falar com ele: 4 frases curtas e práticas, no tom que mais funciona com este cliente (sem citar grupo ou perfil).',
      properties: {
        primeiroContato: { type: 'string' }, ritmoDaVisita: { type: 'string' }, oQueLevar: { type: 'string' }, perguntaChave: { type: 'string' }
      }
    },
    resumo: { type: 'string', description: 'Quem é o cliente e o que busca, em 2 a 3 frases humanas.' },
    necessidadeCentral: { type: 'string', description: 'Uma frase: o que ele realmente busca além do imóvel.' },
    comoPensar: { type: 'string', description: '2 a 3 frases: o raciocínio central que o corretor deve ter neste atendimento.' },
    palavrasDoCliente: { type: 'array', items: { type: 'string' }, description: 'Até 4 expressões exatas do cliente para retomar.' },
    insightsChave: {
      type: 'array',
      description: '3 a 4, do mais ao menos importante.',
      items: {
        type: 'object', additionalProperties: false,
        required: ['titulo', 'oQueEleMostra', 'oQueIssoRevela', 'comoUsar', 'confianca'],
        properties: {
          titulo: { type: 'string', description: 'O insight em poucas palavras.' },
          oQueEleMostra: { type: 'string', description: 'A pista concreta (palavra, ordem, escolha, tensão).' },
          oQueIssoRevela: { type: 'string', description: 'A necessidade não dita, como hipótese.' },
          comoUsar: { type: 'string', description: 'Ação prática no pré-atendimento ou na visita.' },
          confianca: { type: 'string', enum: ['alta', 'media', 'baixa'] }
        }
      }
    },
    navegacao: {
      type: 'array',
      description: '0 a 3 leituras do comportamento, das respostas e do mapa de interações (inclusive o que ele não clicou/abriu). Vazio sem comportamentoNaPagina.',
      items: {
        type: 'object', additionalProperties: false,
        required: ['sinal', 'leitura', 'comoUsar', 'confianca'],
        properties: {
          sinal: { type: 'string', description: 'O dado concreto medido ou tocado na página.' },
          leitura: { type: 'string', description: 'Hipótese curta.' },
          comoUsar: { type: 'string', description: 'Ação prática no pré-atendimento ou na visita.' },
          confianca: { type: 'string', enum: ['alta', 'media', 'baixa'] }
        }
      }
    },
    preAtendimento: {
      type: 'object', additionalProperties: false,
      required: ['mensagem', 'perguntaChave', 'porQue', 'naoFazer'],
      properties: {
        mensagem: { type: 'string', description: 'WhatsApp curto: [nome], 1 expressão dele, confirma a visita e faz a pergunta-chave.' },
        perguntaChave: { type: 'string' },
        porQue: { type: 'string' },
        naoFazer: { type: 'array', items: { type: 'string' } }
      }
    },
    visita: {
      type: 'object', additionalProperties: false,
      required: ['postura', 'momentosDeDiferenca'],
      properties: {
        postura: { type: 'string' },
        momentosDeDiferenca: {
          type: 'array',
          items: {
            type: 'object', additionalProperties: false, required: ['momento', 'oQueFazer', 'porque'],
            properties: { momento: { type: 'string' }, oQueFazer: { type: 'string' }, porque: { type: 'string' } }
          }
        }
      }
    },
    etapas: {
      type: 'object', additionalProperties: false,
      required: ['passadoPresente', 'doresDesejos', 'futuroNegativo', 'futuroDesejado'],
      properties: {
        passadoPresente: SCHEMA_ETAPA_,
        doresDesejos: SCHEMA_ETAPA_,
        futuroNegativo: SCHEMA_ETAPA_,
        futuroDesejado: SCHEMA_ETAPA_
      }
    },
    rankingImoveis: {
      type: 'array',
      description: 'Todos os imóveis do portfólio, do mais ao menos compatível.',
      items: {
        type: 'object', additionalProperties: false,
        required: ['codigo', 'posicao', 'nota', 'compatibilidade', 'porQueCombina', 'atencao'],
        properties: {
          codigo: { type: 'string' },
          posicao: { type: 'integer' },
          nota: { type: 'integer', description: '0 a 100, calibrada pela força da evidência declarada.' },
          compatibilidade: { type: 'string', enum: ['alta', 'media', 'baixa', 'indeterminada'] },
          porQueCombina: { type: 'string' },
          atencao: { type: 'string' }
        }
      }
    },
    apresentacao: {
      type: 'object', additionalProperties: false,
      required: ['abrirCom', 'alternativas', 'justificativa'],
      properties: {
        abrirCom: { type: 'string', description: 'Código do imóvel para abrir a conversa.' },
        alternativas: { type: 'array', items: { type: 'string' }, description: 'Até 3 códigos de alternativas.' },
        justificativa: { type: 'string' }
      }
    },
    roteiroVisita: {
      type: 'object', additionalProperties: false,
      required: ['imovel', 'comecePor', 'objecoesProvaveis', 'sinaisDeInteresse'],
      properties: {
        imovel: { type: 'string', description: 'Código do imóvel da visita (o mesmo de apresentacao.abrirCom).' },
        comecePor: { type: 'string' },
        objecoesProvaveis: {
          type: 'array',
          items: {
            type: 'object', additionalProperties: false, required: ['objecao', 'comoTratar'],
            properties: { objecao: { type: 'string' }, comoTratar: { type: 'string' } }
          }
        },
        sinaisDeInteresse: { type: 'array', items: { type: 'string' } }
      }
    },
    proximoPasso: {
      type: 'object', additionalProperties: false, required: ['acao', 'justificativa'],
      properties: { acao: { type: 'string' }, justificativa: { type: 'string' } }
    },
    alertas: { type: 'array', items: { type: 'string' }, description: 'Pontos de atenção para o corretor. Pode ser vazio.' }
  }
};

// ── Mascaramento (nada de contato completo vai para a IA) ───────

// 62912345678 → "62•••••5678" (DDD + 4 últimos dígitos)
function mascararTelefone_(tel) {
  var d = String(tel || '').replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.indexOf('55') === 0) d = d.slice(2);
  if (d.length < 7) return d ? '•••' : '';
  return d.slice(0, 2) + new Array(d.length - 5).join('•') + d.slice(-4);
}

// maria.silva@gmail.com → "ma•••va@gmail.com"
// Usuário com 4 caracteres ou menos mostraria tudo: aí fica só o 1º.
function mascararEmail_(email) {
  var s = String(email || '').trim();
  var at = s.lastIndexOf('@');
  if (at < 1) return s ? '•••' : '';
  var usuario = s.slice(0, at), dominio = s.slice(at + 1);
  var visivel = usuario.length > 4
    ? usuario.slice(0, 2) + '•••' + usuario.slice(-2)
    : usuario.charAt(0) + '•••';
  return visivel + '@' + dominio;
}

// Regra do Leo (2026-12-07): o MAX e os dossiês só veem o resumo do contato:
// primeiro nome, 4 últimos dígitos do WhatsApp e 4 últimos caracteres do e-mail
// (antes do @, sem o domínio). Nome completo, telefone e e-mail ficam só no sistema.
function finalFone_(tel) { var d = String(tel || '').replace(/\D/g, ''); return d ? '••••' + d.slice(-4) : ''; }
function finalEmail_(email) {
  var u = String(email || '').trim().split('@')[0];
  return u ? '••••' + u.slice(-4) : '';
}
function contatoResumido_(c) {
  return { primeiroNome: primeiroNome_(c && c.nome), whatsappFinal: finalFone_(c && c.telefone), emailFinal: finalEmail_(c && c.email) };
}

// Texto livre (motivo): mascara e-mails, telefones e o nome do comprador.
function anonimizarTexto_(texto, nome) {
  var t = String(texto || '');
  t = t.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, function (m) { return finalEmail_(m); });
  t = t.replace(/\+?\d[\d\s().-]{6,}\d/g, function (m) {
    return m.replace(/\D/g, '').length >= 8 ? finalFone_(m) : m;
  });
  String(nome || '').split(/\s+/).forEach(function (parte) {
    if (parte.length < 3) return;
    var esc = parte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp('\\b' + esc + '\\b', 'gi'), '[nome]');
  });
  return t;
}

// Descrições de imóveis: mascara e-mails e telefones (de proprietário,
// zelador etc.). Usa padrão de telefone mais estrito que anonimizarTexto_
// para não estragar preços e metragens ("R$ 949.000", "98 m²").
function mascararContatosImovel_(texto) {
  return String(texto || '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, function (m) { return mascararEmail_(m); })
    .replace(/(\+?55\s?)?\(?\b\d{2}\)?\s?9?\s?\d{4}[-.\s]?\d{4}\b/g, function (m) { return mascararTelefone_(m); });
}

// Imóveis ATIVOS do PORTFOLIO, no formato enviado à IA.
function portfolioParaIA_() {
  return listarPortfolio_()
    .filter(function (im) { return im.ativo; })
    .map(function (im) {
      return {
        codigo: String(im.idImovel),
        codImobzi: codImobzi_(im),
        papel: im.papel === PAPEIS.ISCA ? PAPEIS.ISCA : PAPEIS.AFIM,
        titulo: mascararContatosImovel_(im.titulo),
        descricao: mascararContatosImovel_(im.descricao),
        ficha: {
          preco: numero_(im.preco), precoOriginalAntesDoDesconto: precoOriginal_(im), areaM2: numero_(im.area), quartos: String(im.quartos || ''),
          vagas: numero_(im.vagas), situacao: String(im.situacao || ''),
          ocupacao: mascararContatosImovel_(String(im.ocupacao || '')), destaque: mascararContatosImovel_(String(im.destaque || ''))
        }
      };
    });
}

function prioridadesDe_(c) {
  return String(c.prioridades || '').split(';').map(function (s) { return s.trim(); }).filter(String);
}

// Fatos calculados do cadastro que ajudam o MAX a ler as entrelinhas
// (só números e contagens: nada que identifique a pessoa).
function sinaisDoCadastro_(c) {
  var s = {
    palavrasNoTextoDoMotivo: String(c.motivo || '').trim().split(/\s+/).filter(String).length,
    imoveisMarcados: codigosInteresse_(c).length,
    prioridadesMarcadas: prioridadesDe_(c).length,
    diasEntreCadastroEVisita: null,
    visitaNoFimDeSemana: null
  };
  var m = String(c.visitaSolicitada || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) {
    var visita = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12);
    var base = new Date(Number(c.recebidoTimestamp) || Date.now());
    base = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12);
    s.diasEntreCadastroEVisita = Math.round((visita - base) / 86400000);
    s.visitaNoFimDeSemana = visita.getDay() === 0 || visita.getDay() === 6;
  }
  return s;
}

// O que vai para a IA: nada de nome completo, telefone ou e-mail (só contatoResumido_).
function montarEntradaIA_(c, portfolio) {
  return {
    portfolio: portfolio || [],
    protocolo: c.idCadastro,
    dataCaptacao: c.emailEnviadoEm || c.recebidoEm,
    objetivo: c.objetivo,
    quartosDesejados: c.quartos || 'não informado',
    // Perguntas OPCIONAIS: "não informado" é só isso (não é falta de dinheiro nem de pressa).
    faixaDeInvestimento: c.faixaInvestimento || 'não informado',
    prazoParaComprar: c.prazoCompra || 'não informado',
    visitaSolicitada: c.visitaSolicitada || 'não escolheu horário',
    // Escolha explícita do comprador na página (botão "Tenho interesse" / "Agendar visita").
    imoveisComInteresseDeclarado: codigosInteresse_(c),
    querVisitarPrimeiro: c.visitarPrimeiro || '',
    sinaisDoCadastro: sinaisDoCadastro_(c),
    // Na ordem em que o comprador marcou; lista completa vai junto para a IA
    // poder ler também o que NÃO foi escolhido.
    // (Formulário antigo não tinha a pergunta: sem prioridades, não manda as opções,
    // para a IA não ler "nada marcado" como rejeição.)
    prioridades: prioridadesDe_(c),
    opcoesDePrioridadeOferecidas: prioridadesDe_(c).length ? PRIORIDADES : [],
    motivoDeclarado: anonimizarTexto_(c.motivo, c.nome),
    imovelDeOrigem: c.imovelOrigem || '',
    campanha: c.utm_campaign || '',
    canal: [c.utm_source, c.utm_medium].filter(String).join(' / '),
    // Como navegou no site e o que respondeu nos elementos da página (ou null).
    comportamentoNaPagina: comportamentoParaIA_(c),
    // Grupo de Gatilho de Origem e o guia de tom do atendimento (uso interno do MAX).
    estiloDeAtendimento: ggoParaIA_(c),
    // Só o resumo do contato (regra do Leo): primeiro nome e finais do WhatsApp e do e-mail.
    contato: contatoResumido_(c)
  };
}

// ── Dossiê imediato (um único e-mail para a equipe) ─────────────

function semChaveIA_() { return !PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY'); }

// Depois de gravar o cadastro: entra na fila do MAX (PENDENTE_IA).
function prepararDossie_(idCadastro) {
  var aba = abaCadastros_();
  var linha = acharLinha_(aba, 'idCadastro', idCadastro);
  if (!linha) return;
  atualizarCampos_(aba, linha, { status: STATUS.PENDENTE_IA });
  if (semChaveIA_()) enviarEmailCadastro_(idCadastro); // reserva: sem IA, a equipe não pode esperar
}

// acao "dossie": o site chama logo após o "ok" do cadastro. Só vale para o
// cadastro daquela chaveEnvio e só na 1ª análise (não dá para disparar a IA
// várias vezes pelo site).
function dossieAgora_(d) {
  var id = String(d.idCadastro || '').trim(), chave = String(d.chaveEnvio || '').trim();
  if (!/^LDR-\d+$/.test(id) || !chave) return { ok: false, erro: 'dados_invalidos' };
  var aba = abaCadastros_();
  var linha = acharLinha_(aba, 'idCadastro', id);
  if (!linha) return { ok: false, erro: 'nao_encontrado' };
  var c = lerLinha_(aba, linha);
  if (String(c.chaveEnvio) !== chave) return { ok: false, erro: 'nao_encontrado' };
  if (c.status !== STATUS.PENDENTE_IA || Number(c.tentativasIA) > 0) return { ok: true, jaProcessado: true };
  if (semChaveIA_()) return { ok: true, semIA: true };
  gerarDossie_(id);
  return { ok: true };
}

// Trava curta por cadastro: impede que o pedido do site, o gatilho de 5 min
// e o refazerUltimoDossie analisem o mesmo cadastro ao mesmo tempo (e mandem
// dois e-mails). Dura até a análise terminar (no máximo 6 min).
function reservarAnalise_(idCadastro) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return false;
  try {
    var cache = CacheService.getScriptCache(), k = 'ia_' + idCadastro;
    if (cache.get(k)) return false;
    cache.put(k, '1', 360);
    return true;
  } finally {
    lock.releaseLock();
  }
}
function liberarAnalise_(idCadastro) { CacheService.getScriptCache().remove('ia_' + idCadastro); }

// ── Processamento ───────────────────────────────────────────────

function processarIA_(inicio) {
  if (semChaveIA_()) { reservaSemIA_(); return; }
  // Trava própria (não a do recebimento): a IA demora e não pode segurar
  // a fila de cadastros novos.
  var lock = LockService.getUserLock();
  if (!lock.tryLock(1000)) return;
  try {
    var aba = abaCadastros_();
    var ultima = aba.getLastRow();
    if (ultima < 2) return;
    var dados = aba.getRange(2, 1, ultima - 1, CAB_CADASTROS.length).getValues();
    var iStatus = coluna_('status') - 1, iId = coluna_('idCadastro') - 1;
    var ids = dados.filter(function (r) { return r[iStatus] === STATUS.PENDENTE_IA; })
                   .map(function (r) { return r[iId]; })
                   .slice(0, IA.POR_EXECUCAO);
    if (!ids.length) return;
    var portfolio = portfolioParaIA_(); // lido uma vez por rodada
    for (var i = 0; i < ids.length; i++) {
      if (Date.now() - (inicio || Date.now()) > IA.TEMPO_MAX_MS) break;
      gerarDossie_(ids[i], portfolio);
    }
  } finally {
    lock.releaseLock();
  }
}

// Sem chave da OpenAI: quem está em PENDENTE_IA e ainda não teve e-mail
// recebe o e-mail simples do cadastro (a equipe nunca fica sem o lead).
function reservaSemIA_() {
  var aba = abaCadastros_();
  var ultima = aba.getLastRow();
  if (ultima < 2) return;
  var dados = aba.getRange(2, 1, ultima - 1, CAB_CADASTROS.length).getValues();
  var iSt = coluna_('status') - 1, iId = coluna_('idCadastro') - 1, iEm = coluna_('emailEnviadoEm') - 1;
  dados.filter(function (r) { return r[iSt] === STATUS.PENDENTE_IA && !r[iEm]; })
       .forEach(function (r) { enviarEmailCadastro_(r[iId]); });
}

function gerarDossie_(idCadastro, portfolio) {
  portfolio = portfolio || portfolioParaIA_();
  var aba = abaCadastros_();
  var linha = acharLinha_(aba, 'idCadastro', idCadastro);
  if (!linha) return;
  var c = lerLinha_(aba, linha);
  if (c.status !== STATUS.PENDENTE_IA) return;
  if (!reservarAnalise_(idCadastro)) return; // outra execução já está analisando
  c = lerLinha_(aba, linha);                 // relê: pode ter acabado agora
  if (c.status !== STATUS.PENDENTE_IA) { liberarAnalise_(idCadastro); return; }
  var tentativas = (parseInt(c.tentativasIA, 10) || 0) + 1;
  var primeiroEmail = !c.emailEnviadoEm; // o dossiê é o e-mail que registra a captação

  try {
    var analise = normalizarPortfolioIA_(chamarOpenAI_(montarEntradaIA_(c, portfolio)), portfolio);
    var pdf = gerarPdfDossie_(c, analise);
    var arquivo = pastaDossies_().createFile(pdf);
    compartilharDossie_(arquivo, paraCadastro_(c)); // botão "BAIXAR DOSSIÊ" abre para quem recebeu
    enviarEmailDossie_(c, analise, pdf, arquivo.getUrl());
    if (primeiroEmail) {
      var prova = localizarEmailEnviado_(c.idCadastro);
      atualizarCampos_(aba, linha, {
        emailEnviadoEm: dataHora_(prova ? prova.data : new Date()),
        emailMessageId: prova ? prova.id : 'nao_localizado',
        emailDestinatarios: paraCadastro_(c)
      });
    }
    atualizarCampos_(aba, linha, {
      status: STATUS.DOSSIE_OK,
      tentativasIA: tentativas,
      dossieEm: dataHora_(new Date()),
      rankingImoveis: resumoRanking_(analise),
      notaMax: analise.painel.notaGeral === null ? '' : analise.painel.notaGeral,
      temperaturaMax: analise.painel.temperatura,
      pontoCriticoMax: analise.painel.pontoCritico.rotulo,
      dossie: JSON.stringify(analise).slice(0, 45000),
      dossiePdfUrl: arquivo.getUrl(),
      ultimoErro: ''
    });
  } catch (err) {
    var msg = String(err && err.message || err).slice(0, 300);
    var esgotou = tentativas >= IA.MAX_TENTATIVAS;
    atualizarCampos_(aba, linha, {
      status: esgotou ? STATUS.ERRO_IA : STATUS.PENDENTE_IA,
      tentativasIA: tentativas,
      ultimoErro: dataHora_(new Date()) + ' · IA · ' + msg
    });
    // Reserva: a equipe recebe o cadastro agora; o dossiê chega depois.
    if (primeiroEmail) enviarEmailCadastro_(c.idCadastro);
    if (esgotou) avisarErroIA_(c, msg);
  } finally {
    liberarAnalise_(idCadastro);
  }
}

// Confere a resposta da IA contra o portfólio REAL: descarta códigos
// inventados ou repetidos, limita notas a 0–100, reordena pela nota e
// acrescenta título/papel vindos da planilha (nunca do texto da IA).
function normalizarPortfolioIA_(a, portfolio) {
  var mapa = {};
  (portfolio || []).forEach(function (p) { mapa[p.codigo] = p; });
  var unicos = function (lista) {
    var vistos = {};
    return (lista || []).filter(function (x) {
      var cod = x && String(x.codigo || '').trim();
      if (!cod || !mapa[cod] || vistos[cod]) return false;
      x.codigo = cod; vistos[cod] = true; return true;
    });
  };
  var curta = function (lista, n) { return (lista || []).filter(String).slice(0, n); };
  var txt = function (v) { return String(v || '').trim(); };

  var ranking = unicos(a.rankingImoveis).map(function (x, i) {
    var nota = Math.round(Number(x.nota));
    return {
      codigo: x.codigo,
      titulo: mapa[x.codigo].titulo,
      papel: mapa[x.codigo].papel,
      ordemIA: Number(x.posicao) || i + 1,
      nota: isFinite(nota) ? Math.max(0, Math.min(100, nota)) : 0,
      compatibilidade: x.compatibilidade || 'indeterminada',
      porQueCombina: txt(x.porQueCombina),
      atencao: txt(x.atencao)
    };
  });
  ranking.sort(function (p, q) { return (q.nota - p.nota) || (p.ordemIA - q.ordemIA); });
  ranking.forEach(function (x, i) { x.posicao = i + 1; delete x.ordemIA; });
  a.rankingImoveis = ranking;

  var ap = a.apresentacao || {};
  var abrir = mapa[txt(ap.abrirCom)] ? txt(ap.abrirCom) : (ranking[0] ? ranking[0].codigo : '');
  a.apresentacao = {
    abrirCom: abrir,
    alternativas: (ap.alternativas || []).map(txt)
      .filter(function (s, i, arr) { return mapa[s] && s !== abrir && arr.indexOf(s) === i; }).slice(0, 3),
    justificativa: ap.justificativa || ''
  };
  a.portfolioAnalisado = (portfolio || []).length;

  // As 4 etapas do método consultivo (sempre presentes, mesmo se a IA falhar numa).
  var et = a.etapas || {};
  a.etapas = {};
  ETAPAS_MAX_.forEach(function (d) {
    var x = et[d.chave] || {};
    a.etapas[d.chave] = {
      jaSabemos: txt(x.jaSabemos) || 'Ainda não sabemos.',
      leitura: txt(x.leitura),
      confianca: x.confianca || 'baixa',
      perguntas: curta(x.perguntas, 1)
    };
  });
  a.palavrasDoCliente = curta(a.palavrasDoCliente, 4);
  a.necessidadeCentral = txt(a.necessidadeCentral);
  a.comoPensar = txt(a.comoPensar);
  // Insights-chave: só os que trazem a pista concreta (regra do MAX).
  a.insightsChave = (a.insightsChave || []).filter(function (x) {
    return x && txt(x.titulo) && txt(x.oQueEleMostra);
  }).slice(0, 4).map(function (x) {
    return { titulo: txt(x.titulo), oQueEleMostra: txt(x.oQueEleMostra), oQueIssoRevela: txt(x.oQueIssoRevela),
             comoUsar: txt(x.comoUsar), confianca: x.confianca || 'baixa' };
  });
  a.cardsCorretor = normalizarCards_(a.cardsCorretor);
  a.navegacao = (a.navegacao || []).filter(function (x) { return x && txt(x.sinal) && txt(x.leitura); }).slice(0, 3).map(function (x) {
    return { sinal: txt(x.sinal), leitura: txt(x.leitura), comoUsar: txt(x.comoUsar), confianca: x.confianca || 'baixa' };
  });
  var pa = a.preAtendimento || {};
  a.preAtendimento = { mensagem: txt(pa.mensagem), perguntaChave: txt(pa.perguntaChave), porQue: txt(pa.porQue),
                       naoFazer: curta(pa.naoFazer, 3) };
  var vi = a.visita || {};
  a.visita = {
    postura: txt(vi.postura),
    momentosDeDiferenca: (vi.momentosDeDiferenca || []).filter(function (x) { return x && txt(x.oQueFazer); }).slice(0, 3)
  };

  // Roteiro da visita: só imóvel que existe no mix (senão, o de abrirCom).
  var rv = a.roteiroVisita || {};
  var codRv = txt(rv.imovel);
  a.roteiroVisita = {
    imovel: mapa[codRv] ? codRv : abrir,
    comecePor: txt(rv.comecePor),
    objecoesProvaveis: (rv.objecoesProvaveis || []).filter(function (x) { return x && x.objecao; }).slice(0, 2),
    sinaisDeInteresse: curta(rv.sinaisDeInteresse, 3)
  };
  a.proximoPasso = a.proximoPasso || { acao: '', justificativa: '' };
  a.alertas = curta(a.alertas, 4);
  a.resumo = txt(a.resumo);
  a.painel = normalizarPainel_(a.painel, ranking);
  return a;
}

// Painel do topo: limpa o que veio do MAX e CALCULA no código a aderência
// (melhor nota do ranking) e a nota geral (média ponderada dos indicadores
// com dados), para a nota ser estável e explicável.
var PAINEL_ = {
  PESOS: { aderencia: 30, urgencia: 20, engajamento: 20, clareza: 15, orcamento: 15 },
  ROTULOS: { aderencia: 'Aderência ao mix', urgencia: 'Urgência', engajamento: 'Engajamento', clareza: 'Clareza do que quer', orcamento: 'Encaixe no orçamento' },
  ESTAGIOS: { explorando: 'Explorando', comparando: 'Comparando', decidido: 'Decidido' }
};
function normalizarPainel_(p, ranking) {
  p = p || {};
  var txt = function (v) { return String(v || '').trim(); };
  var rot = function (x, padrao) { x = x || {}; return { rotulo: txt(x.rotulo) || padrao, porque: txt(x.porque) }; };
  var ind = {};
  var src = p.indicadores || {};
  ['urgencia', 'engajamento', 'clareza', 'orcamento'].forEach(function (k) {
    var x = src[k] || {};
    var n = Math.round(Number(x.nota));
    var sem = x.confianca === 'semDados' || !isFinite(n);
    ind[k] = { nota: sem ? null : Math.max(0, Math.min(10, n)), confianca: sem ? 'semDados' : (x.confianca || 'baixa'), porque: txt(x.porque) };
  });
  var top = (ranking || [])[0];
  ind.aderencia = top
    ? { nota: Math.round(top.nota / 10), confianca: top.compatibilidade === 'indeterminada' ? 'baixa' : 'media',
        porque: 'Melhor opção do mix: ' + top.codigo + ' (' + top.nota + '/100).' }
    : { nota: null, confianca: 'semDados', porque: 'Sem portfólio ativo.' };
  var soma = 0, pesos = 0;
  Object.keys(PAINEL_.PESOS).forEach(function (k) {
    if (ind[k].nota === null) return;
    soma += ind[k].nota * PAINEL_.PESOS[k]; pesos += PAINEL_.PESOS[k];
  });
  var geral = pesos ? Math.round(soma / pesos * 10) : null;
  var hu = p.humor || {};
  return {
    notaGeral: geral,
    temperatura: geral === null ? 'Sem dados' : geral >= 70 ? 'Quente' : geral >= 45 ? 'Morno' : 'Frio',
    indicadores: ind,
    humor: { rotulo: txt(hu.rotulo) || 'A confirmar', tom: hu.tom || 'neutro', porque: txt(hu.porque) },
    necessidade: rot(p.necessidade, 'A confirmar'),
    oportunidade: rot(p.oportunidade, 'A confirmar'),
    pontoCritico: rot(p.pontoCritico, 'A confirmar'),
    quemDecide: rot(p.quemDecide, 'A confirmar'),
    estagio: PAINEL_.ESTAGIOS[p.estagio] ? p.estagio : 'explorando'
  };
}

// Ordem e títulos das 4 etapas (Pilar B do estudo de inteligência comercial).
var ETAPAS_MAX_ = [
  { chave: 'passadoPresente', titulo: '1. Passado e presente', sub: 'Como vive hoje e o que motivou a busca' },
  { chave: 'doresDesejos', titulo: '2. Dores e desejos', sub: 'O que precisa mudar' },
  { chave: 'futuroNegativo', titulo: '3. Se nada mudar', sub: 'O peso da decisão para ele (sem pressão)' },
  { chave: 'futuroDesejado', titulo: '4. Futuro desejado', sub: 'Como imagina a vida no novo imóvel' }
];

// Texto curto para a coluna rankingImoveis da planilha.
function resumoRanking_(a) {
  if (!a.portfolioAnalisado) return 'sem portfólio ativo';
  return a.rankingImoveis.map(function (x) { return x.codigo + ' (' + x.nota + ')'; }).join(' · ') +
    (a.apresentacao.abrirCom ? ' — abrir com ' + a.apresentacao.abrirCom : '');
}

function chamarOpenAI_(entrada) {
  var props = PropertiesService.getScriptProperties();
  var chave = props.getProperty('OPENAI_API_KEY');
  if (!chave) throw new Error('OPENAI_API_KEY não configurada nas Propriedades do script.');
  var modelo = (props.getProperty('OPENAI_MODEL') || '').trim() || IA.MODELO_PADRAO;

  var payload = {
    model: modelo,
    messages: [
      { role: 'system', content: PROMPT_SISTEMA_ },
      { role: 'user', content: 'Dados do cadastro (JSON):\n' + JSON.stringify(entrada, null, 2) }
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'dossie_comprador', strict: true, schema: SCHEMA_DOSSIE_ }
    }
  };

  var resp = UrlFetchApp.fetch(IA.URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + chave },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  var codigo = resp.getResponseCode();
  var corpo = resp.getContentText();
  if (codigo !== 200) {
    var detalhe;
    try { detalhe = JSON.parse(corpo).error.message; } catch (e) { detalhe = corpo.slice(0, 200); }
    throw new Error('OpenAI HTTP ' + codigo + ': ' + detalhe);
  }
  var msg = JSON.parse(corpo).choices[0].message;
  if (msg.refusal) throw new Error('OpenAI recusou: ' + msg.refusal);
  return JSON.parse(msg.content);
}

// Dá acesso de leitura ao PDF só para quem recebe o e-mail (nunca "qualquer
// pessoa com o link": o dossiê tem dados pessoais). E-mail que não é conta
// Google não entra — essa pessoa usa o PDF anexo.
function compartilharDossie_(arquivo, para) {
  String(para || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (em) {
    try { arquivo.addViewer(em); } catch (err) { console.warn('Dossiê: não compartilhou com ' + em + ': ' + err); }
  });
}

function pastaDossies_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('DOSSIES_PASTA_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* pasta apagada: cria outra */ }
  }
  var pasta = DriveApp.createFolder(IA.PASTA_DOSSIES);
  props.setProperty('DOSSIES_PASTA_ID', pasta.getId());
  return pasta;
}

// ── PDF ─────────────────────────────────────────────────────────

// Painel de indicadores do MAX (topo do PDF e do e-mail). Só tabelas e
// estilos inline com bgcolor: o conversor de PDF do Google e o Gmail
// respeitam melhor assim.
function htmlPainel_(a, compacto) {
  var e = escaparHtml_;
  var p = a.painel;
  if (!p) return '';
  var corNota = function (n) { return n === null ? '#8a97a9' : n >= 7 ? '#1f7a4d' : n >= 4 ? '#c8963e' : '#a3342a'; };
  var corTemp = { Quente: '#c2410c', Morno: '#b7791f', Frio: '#1f5fd6' }[p.temperatura] || '#5b6b82';
  var fs = compacto ? 12 : 9.5;
  var unid = compacto ? 'px' : 'pt';
  var barra = function (k) {
    var x = p.indicadores[k];
    var pct = x.nota === null ? 0 : x.nota * 10;
    return '<tr>' +
      '<td style="padding:3px 6px 3px 0;font-size:' + fs + unid + ';color:#334155;white-space:nowrap;border:0;">' + PAINEL_.ROTULOS[k] + '</td>' +
      '<td style="padding:3px 0;width:46%;border:0;">' +
        '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;"><tr>' +
        (pct > 0 ? '<td width="' + pct + '%" bgcolor="' + corNota(x.nota) + '" style="background:' + corNota(x.nota) + ';height:9px;font-size:1px;line-height:9px;border:0;padding:0;">&nbsp;</td>' : '') +
        (pct < 100 ? '<td bgcolor="#e5e9f0" style="background:#e5e9f0;height:9px;font-size:1px;line-height:9px;border:0;padding:0;">&nbsp;</td>' : '') +
        '</tr></table></td>' +
      '<td style="padding:3px 0 3px 6px;font-size:' + fs + unid + ';font-weight:bold;color:' + corNota(x.nota) + ';white-space:nowrap;border:0;text-align:right;">' +
        (x.nota === null ? 's/ dados' : x.nota + '/10') + '</td></tr>';
  };
  var cartao = function (titulo, valor, porque, cor, fundo) {
    return '<td valign="top" width="33%" bgcolor="' + fundo + '" style="background:' + fundo + ';border:1px solid #dfe5ee;border-top:3px solid ' + cor + ';padding:5px 8px;">' +
      '<div style="font-size:' + (compacto ? 10 : 7.5) + unid + ';letter-spacing:.5px;text-transform:uppercase;color:#5b6b82;">' + titulo + '</div>' +
      '<div style="font-size:' + (compacto ? 14 : 11) + unid + ';font-weight:bold;color:#0b1f3a;margin-top:2px;">' + e(valor) + '</div>' +
      (porque && !compacto ? '<div style="font-size:8pt;color:#5b6b82;margin-top:2px;">' + e(porque) + '</div>' : '') + '</td>';
  };
  var corHumor = { positivo: '#1f7a4d', neutro: '#5b6b82', atencao: '#c8963e' }[p.humor.tom] || '#5b6b82';
  var esp = '<td style="width:6px;border:0;padding:0;"></td>';
  return '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 ' + (compacto ? 14 : 12) + unid + ';page-break-inside:avoid;"><tr>' +
      '<td valign="middle" width="' + (compacto ? 30 : 24) + '%" bgcolor="#0b1f3a" style="background:#0b1f3a;text-align:center;padding:10px 6px;border:0;">' +
        '<div style="font-size:' + (compacto ? 10 : 7.5) + unid + ';letter-spacing:1px;color:#f0c674;">NOTA DO MAX</div>' +
        '<div style="font-size:' + (compacto ? 34 : 28) + unid + ';font-weight:bold;color:#ffffff;line-height:1.1;">' + (p.notaGeral === null ? '—' : p.notaGeral) + '</div>' +
        '<div style="font-size:' + (compacto ? 10 : 8) + unid + ';color:#c9d3e3;">de 100</div>' +
        '<div style="display:inline-block;margin-top:5px;background:' + corTemp + ';color:#fff;font-weight:bold;font-size:' + (compacto ? 12 : 9) + unid + ';padding:2px 10px;border-radius:10px;">' + e(p.temperatura) + '</div>' +
        '<div style="font-size:' + (compacto ? 11 : 8.5) + unid + ';color:#c9d3e3;margin-top:4px;">' + e(PAINEL_.ESTAGIOS[p.estagio]) + '</div></td>' +
      '<td valign="middle" style="padding:6px 0 6px 12px;border:0;"><table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">' +
        ['aderencia', 'urgencia', 'engajamento', 'clareza', 'orcamento'].map(barra).join('') + '</table></td>' +
    '</tr></table>' +
    '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0;margin:0 0 6px;page-break-inside:avoid;"><tr>' +
      cartao('Humor da compra', p.humor.rotulo, p.humor.porque, corHumor, '#ffffff') + esp +
      cartao('Necessidade', p.necessidade.rotulo, p.necessidade.porque, '#0b1f3a', '#ffffff') + esp +
      cartao('Quem decide', p.quemDecide.rotulo, p.quemDecide.porque, '#5b6b82', '#ffffff') +
    '</tr><tr><td colspan="5" style="height:6px;border:0;padding:0;"></td></tr><tr>' +
      cartao('Oportunidade', p.oportunidade.rotulo, p.oportunidade.porque, '#1f7a4d', '#f2faf5') + esp +
      cartao('Ponto crítico', p.pontoCritico.rotulo, p.pontoCritico.porque, '#a3342a', '#fdf3f2') + esp +
      cartao('Próxima ação', (a.proximoPasso && a.proximoPasso.acao) || 'A definir', '', '#c8963e', '#fffaf0') +
    '</tr></table>' +
    (compacto ? '' : '<div style="height:8px;"></div>');
}

function gerarPdfDossie_(c, a) {
  // Dossiê para estudar em 3 minutos: no máximo 4 páginas. Ordem: painel →
  // como pensar → insights (com pistas da navegação) → confirmar a visita →
  // na visita → 4 etapas → imóveis → ficha do cadastro.
  var e = escaparHtml_;
  var secao = function (n, titulo, corpo) {
    return '<div class="secao"><h2><span class="num">' + n + '</span> ' + titulo + '</h2>' + corpo + '</div>';
  };
  var interessePdf = textoInteresse_(c);
  var prio = prioridadesDe_(c);

  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;background:#fff;font-size:9.5pt;line-height:1.32;margin:0;}' +
    // Faixa da marca em tabela com bgcolor (o conversor de PDF do Google
    // respeita melhor que fundo em div). O nome do cliente fica FORA da faixa.
    '.faixa td{padding:8px 22px;border:0;color:#f0c674;font-size:8pt;letter-spacing:2px;font-weight:bold;}' +
    '.cliente{padding:10px 22px 0;}' +
    '.cliente .nome{font-size:16pt;font-weight:bold;color:#0b1f3a;margin:0;}' +
    '.cliente .sub{color:#5b6b82;font-size:8.5pt;padding:2px 0 7px;border-bottom:2px solid #c8963e;}' +
    '.corpo{padding:10px 22px;}' +
    '.secao{margin:0 0 10px;}' +
    'h2{font-size:10.5pt;margin:0 0 5px;padding-bottom:3px;border-bottom:1.2px solid #dfe5ee;color:#0b1f3a;page-break-after:avoid;}' +
    '.num{display:inline-block;background:#0b1f3a;color:#fff;border-radius:3px;padding:0 5px;font-size:8.5pt;}' +
    'table{width:100%;border-collapse:collapse;}td{padding:3px 6px;border-bottom:1px solid #eef1f6;vertical-align:top;font-size:9pt;}' +
    'td.rot{width:28%;color:#5b6b82;}tr{page-break-inside:avoid;}' +
    'ul{margin:2px 0 0 15px;padding:0;}li{margin:0 0 2px;}' +
    '.vazio{color:#8a97a9;font-style:italic;margin:0;}' +
    '.k{color:#5b6b82;font-size:7.5pt;text-transform:uppercase;letter-spacing:.5px;}' +
    '.central{background:#0b1f3a;color:#fff;padding:7px 11px;border-radius:3px;font-size:10.5pt;font-weight:bold;page-break-inside:avoid;}' +
    '.central .k{color:#f0c674;}' +
    '.chave{background:#fffaf0;border:1px solid #f1d9a8;padding:6px 10px;margin:5px 0 0;page-break-inside:avoid;}' +
    '.fala{background:#e7f6ee;border-left:3px solid #1f7a4d;padding:6px 10px;margin:2px 0 5px;}' +
    '.citacao{background:#f4f6fa;border-left:3px solid #c8963e;padding:5px 10px;margin:4px 0 0;}' +
    '.palavra{display:inline-block;background:#fffaf0;border:1px solid #f1d9a8;border-radius:10px;padding:0 7px;margin:0 3px 3px 0;font-size:8.5pt;}' +
    '.insight{border:1px solid #dfe5ee;border-left:3px solid #c8963e;padding:5px 9px;margin:0 0 5px;page-break-inside:avoid;}' +
    '.insight .t{font-weight:bold;color:#0b1f3a;}.insight .l{font-size:9pt;margin-top:1px;}.insight .l b{color:#5b6b82;font-weight:normal;}' +
    '.insight .u{font-size:9pt;margin-top:3px;background:#e7f6ee;padding:2px 6px;}' +
    '.pista{font-size:9pt;margin:0 0 3px;}' +
    '.sub7{font-weight:bold;color:#0b1f3a;margin:6px 0 2px;font-size:9.5pt;page-break-after:avoid;}' +
    '.cod{font-weight:bold;color:#0b1f3a;}' +
    '.papel{font-size:7pt;font-weight:bold;padding:0 3px;border-radius:2px;background:#f4f6fa;color:#5b6b82;}.papel.ISCA{background:#c8963e;color:#fff;}' +
    '.compat{font-size:7.5pt;font-weight:bold;padding:0 4px;border-radius:2px;white-space:nowrap;}' +
    '.compat.alta{background:#e7f6ee;color:#1f7a4d;}.compat.media{background:#fff4e0;color:#8a6420;}' +
    '.compat.baixa{background:#fdecea;color:#a3342a;}.compat.indeterminada{background:#eef1f6;color:#5b6b82;}' +
    'table.rank th{font-size:7.5pt;text-align:left;color:#5b6b82;padding:2px 6px;border-bottom:1.2px solid #dfe5ee;}' +
    'td.nota{width:46px;text-align:center;}.nota-n{font-size:11pt;font-weight:bold;color:#0b1f3a;display:block;}' +
    '.conf{font-size:7pt;font-weight:normal;padding:0 4px;border-radius:2px;white-space:nowrap;background:#eef1f6;color:#5b6b82;}' +
    '.conf.alta{background:#e7f6ee;color:#1f7a4d;}.conf.baixa{background:#fff4e0;color:#8a6420;}' +
    '.ainda{color:#8a6420;font-style:italic;}' +
    '.rodape{color:#8a97a9;font-size:7.5pt;border-top:1px solid #dfe5ee;padding-top:5px;margin-top:4px;}' +
    '.selo1{display:inline-block;background:#EF6236;color:#fff;font-weight:bold;font-size:7pt;padding:0 5px;border-radius:2px;letter-spacing:.3px;}' +
    '.selo2{display:inline-block;background:#fff1ec;color:#C2431B;border:1px solid #f6c4b2;font-weight:bold;font-size:7pt;padding:0 4px;border-radius:2px;}' +
    'tr.escolhido td{background:#fffaf6;}' +
    '</style></head><body>' +
    '<table class="faixa" bgcolor="#0b1f3a" style="background:#0b1f3a;"><tr><td bgcolor="#0b1f3a">LIDDER IMÓVEIS · DOSSIÊ PARA ATENDIMENTO · MAX</td></tr></table>' +
    '<div class="cliente"><div class="nome">' + e(primeiroNome_(c.nome) || 'Cliente') + '</div>' +
      '<div class="sub">' + e(c.idCadastro) + ' · captação ' + e(c.emailEnviadoEm || c.recebidoEm) + ' · WhatsApp ' + e(finalFone_(c.telefone) || '—') +
        (c.email ? ' · e-mail ' + e(finalEmail_(c.email)) : '') +
        (c.visitaSolicitada ? ' · visita ' + e(c.visitaSolicitada) : '') + '</div>' +
      htmlGgoLinha_(c) + '</div>' +
    '<div class="corpo">' + htmlEscolhidos_(a, c) + htmlPainel_(a, false) +
    htmlCards_(a.cardsCorretor, 'CARDS DO MAX · LEIA ANTES DA VISITA', false) +
    secao(1, 'Como pensar este atendimento',
      '<p style="margin:0 0 5px;">' + e(a.resumo) + '</p>' +
      (a.necessidadeCentral ? '<div class="central"><span class="k">O que ele realmente busca</span><br>' + e(a.necessidadeCentral) + '</div>' : '') +
      (a.comoPensar ? '<div class="chave"><span class="k">O raciocínio do MAX</span><br>' + e(a.comoPensar) + '</div>' : '') +
      (a.palavrasDoCliente.length ? '<div style="margin-top:5px;"><span class="k">Palavras dele para retomar</span> ' +
        a.palavrasDoCliente.map(function (p) { return '<span class="palavra">“' + e(p) + '”</span>'; }).join('') + '</div>' : '') +
      (a.alertas.length ? '<div style="margin-top:3px;font-size:9pt;"><b style="color:#a3342a;">Atenção:</b> ' + e(a.alertas.join(' · ')) + '</div>' : '')) +
    secao(2, 'O que ele mostra e não diz', htmlInsights_(a) + htmlNavegacao_(a, c)) +
    secao(3, 'Antes da visita: só confirmar', htmlPreAtendimento_(a, c)) +
    secao(4, 'Na visita: como fazer a diferença', htmlVisita_(a)) +
    secao(5, 'Conduza a conversa pelas 4 etapas (sem questionário: deixe as perguntas surgirem)', htmlEtapas_(a)) +
    secao(6, 'Imóveis para ele', htmlPortfolio_(a, c)) +
    secao(7, 'O que ele respondeu no cadastro',
      '<div style="font-size:9pt;"><b>' + e(c.objetivo) + '</b> · ' + e(c.quartos ? c.quartos + ' quartos' : 'quartos não informados') +
        ' · faixa ' + e(c.faixaInvestimento || 'não informada') + ' · prazo ' + e(c.prazoCompra || 'não informado') +
        (prio.length ? '<br><b>Prioridades:</b> ' + e(prio.map(function (p, i) { return (i + 1) + '. ' + p; }).join('  ')) : '') + '</div>' +
      (c.motivo ? '<div class="citacao">“' + e(c.motivo) + '”</div>' : '')) +
    '<div class="rodape">Uso interno · hipóteses do MAX para confirmar na conversa (nunca diga ao cliente que ele foi analisado) · ' + e(dataHora_(new Date())) + '</div>' +
    '</div></body></html>';

  return Utilities.newBlob(html, 'text/html', 'dossie.html')
    .getAs('application/pdf')
    .setName('Dossie-' + c.idCadastro + '.pdf');
}

// O MAX não recebe o nome: escreve "[nome]" e aqui entra o primeiro nome do cliente.
function comNome_(texto, c) {
  var primeiro = String(c && c.nome || '').trim().split(/\s+/)[0] || 'cliente';
  return String(texto || '').replace(/\[nome\]/gi, primeiro);
}

// "Mensagem para confirmar a visita": sempre começa com "Olá, <primeiro nome>!"
// (troca a saudação que o MAX tiver escrito). É o mesmo texto que aparece no
// dossiê e que vai pronto no botão do WhatsApp do e-mail.
function mensagemConfirmacao_(a, c) {
  var msg = String(a && a.preAtendimento && a.preAtendimento.mensagem || '').trim();
  if (!msg) return '';
  var primeiro = String(c && c.nome || '').trim().split(/\s+/)[0];
  msg = msg.replace(/^(oi|olá|ola|oie|bom dia|boa tarde|boa noite)(?=[\s,!.]|$)[\s,!.]*(\[nome\])?[\s,!.]*/i, '')
           .replace(/^\[nome\][\s,!.]*/i, '');
  msg = msg.charAt(0).toUpperCase() + msg.slice(1);
  return comNome_((primeiro ? 'Olá, ' + primeiro + '! ' : 'Olá! ') + msg, c);
}

var ROTULO_COMPAT_ = { alta: 'Alta', media: 'Média', baixa: 'Baixa', indeterminada: 'Indeterminada' };
var ROTULO_CONF_ = { alta: 'confiança alta', media: 'confiança média', baixa: 'confiança baixa' };

// Insights-chave (também usado no relatório da visita).
function htmlInsights_(a) {
  var e = escaparHtml_;
  if (!a.insightsChave || !a.insightsChave.length) return '<p class="vazio">Sem pistas suficientes no cadastro: descubra na confirmação da visita.</p>';
  return a.insightsChave.map(function (x, i) {
    return '<div class="insight"><div class="t">' + (i + 1) + '. ' + e(x.titulo) +
      ' <span class="conf ' + e(x.confianca) + '">' + (ROTULO_CONF_[x.confianca] || '') + '</span></div>' +
      '<div class="l"><b>Ele trouxe:</b> ' + e(x.oQueEleMostra) + '</div>' +
      '<div class="l"><b>Pense:</b> ' + e(x.oQueIssoRevela) + '</div>' +
      (x.comoUsar ? '<div class="u"><b>Faça:</b> ' + e(x.comoUsar) + '</div>' : '') + '</div>';
  }).join('');
}

// Confirmar a visita em poucas mensagens: o texto pronto + a pergunta-chave.
function htmlPreAtendimento_(a, c) {
  var e = escaparHtml_;
  var p = a.preAtendimento;
  var msg = mensagemConfirmacao_(a, c);
  return (msg ? '<div class="k">Mensagem para o WhatsApp (é a mesma do botão do e-mail)</div><div class="fala">' + e(msg) + '</div>' : '') +
    (p.perguntaChave ? '<div style="font-size:9pt;"><b>Pergunta-chave:</b> ' + e(p.perguntaChave) +
      (p.porQue ? ' <span style="color:#5b6b82;">— ' + e(p.porQue) + '</span>' : '') + '</div>' : '') +
    (p.naoFazer.length ? '<div style="font-size:9pt;margin-top:2px;"><b style="color:#a3342a;">Não faça:</b> ' + e(p.naoFazer.join(' · ')) + '</div>' : '') +
    htmlComoFalar_(c, a);
}

// Na visita: papel do corretor, momentos que fazem diferença e roteiro curto.
function htmlVisita_(a) {
  var e = escaparHtml_;
  var v = a.visita, r = a.roteiroVisita;
  var item = r.imovel ? a.rankingImoveis.filter(function (x) { return x.codigo === r.imovel; })[0] : null;
  return (v.postura ? '<div class="central" style="font-weight:normal;font-size:9.5pt;"><span class="k">Seu papel nesta visita</span><br>' + e(v.postura) + '</div>' : '') +
    (r.imovel ? '<div style="font-size:9pt;margin-top:5px;"><b>Imóvel:</b> <span class="cod">' + e(r.imovel) + '</span>' + (item ? ' — ' + e(item.titulo) : '') +
      (r.comecePor ? '<br><b>Comece por:</b> ' + e(r.comecePor) : '') + '</div>' : '') +
    (v.momentosDeDiferenca.length
      ? '<div class="sub7">Momentos que fazem a diferença</div><table>' + v.momentosDeDiferenca.map(function (x) {
          return '<tr><td class="rot"><b style="color:#0b1f3a;">' + e(x.momento) + '</b></td><td>' + e(x.oQueFazer) +
            (x.porque ? ' <span style="color:#5b6b82;font-size:8.5pt;">(' + e(x.porque) + ')</span>' : '') + '</td></tr>';
        }).join('') + '</table>'
      : '') +
    (r.objecoesProvaveis.length
      ? '<div class="sub7">Se ele disser…</div><table>' + r.objecoesProvaveis.map(function (x) {
          return '<tr><td class="rot">“' + e(x.objecao) + '”</td><td>' + e(x.comoTratar) + '</td></tr>';
        }).join('') + '</table>'
      : '') +
    (r.sinaisDeInteresse.length ? '<div style="font-size:9pt;margin-top:4px;"><b style="color:#1f7a4d;">Está fazendo sentido quando:</b> ' + e(r.sinaisDeInteresse.join(' · ')) + '</div>' : '');
}

// As 4 etapas, em uma linha cada: o que já sabemos e a pergunta para a visita.
function htmlEtapas_(a) {
  var e = escaparHtml_;
  return '<table><tr><th style="width:22%"></th><th style="text-align:left;font-size:7.5pt;color:#5b6b82;">Já sabemos</th><th style="text-align:left;font-size:7.5pt;color:#5b6b82;">Pergunte na visita</th></tr>' +
    ETAPAS_MAX_.map(function (d) {
      var x = a.etapas[d.chave];
      var ainda = /^ainda não sabemos/i.test(x.jaSabemos);
      return '<tr><td class="rot"><b style="color:#0b1f3a;">' + e(d.titulo) + '</b></td>' +
        '<td style="width:39%;">' + (ainda ? '<span class="ainda">Ainda não sabemos.</span>' : e(x.jaSabemos)) + '</td>' +
        '<td>' + e(x.perguntas[0] || '—') + '</td></tr>';
    }).join('') + '</table>' +
    '';
}

// Topo do dossiê: os imóveis que o CLIENTE marcou ("Tenho interesse" /
// "Agendar visita") e qual quer ver primeiro — o sinal mais forte que temos.
function htmlEscolhidos_(a, c) {
  var e = escaparHtml_;
  var cods = codigosInteresse_(c);
  var primeiro = String(c.visitarPrimeiro || cods[0] || '').trim();
  if (primeiro && cods.indexOf(primeiro) < 0) cods.unshift(primeiro);
  var rk = {};
  (a.rankingImoveis || []).forEach(function (x) { rk[x.codigo] = x; });
  var nome = function (cod) { return descreverImoveis_([cod])[0] || cod; };
  var nota = function (cod) {
    var x = rk[cod];
    return x ? ' <span style="color:#5b6b82;font-size:8.5pt;white-space:nowrap;">· MAX ' + x.nota + '/100 (' + (ROTULO_COMPAT_[x.compatibilidade] || '') + ')</span>' : '';
  };
  var corpo;
  if (!cods.length) {
    corpo = '<div style="font-size:9.5pt;">Não marcou imóveis' + (c.imovelOrigem ? ' — veio pelo anúncio <b>' + e(c.imovelOrigem) + '</b>' : '') + '.</div>';
  } else {
    var outros = cods.filter(function (x) { return x !== primeiro; });
    corpo = (primeiro ? '<div style="font-size:11pt;font-weight:bold;color:#0b1f3a;"><span class="selo1">QUER VER PRIMEIRO</span> ' + e(nome(primeiro)) + nota(primeiro) + '</div>' : '') +
      (outros.length ? '<div style="font-size:9.5pt;margin-top:4px;"><span class="selo2">TAMBÉM MARCOU INTERESSE</span> ' +
        outros.map(function (x) { return e(nome(x)) + nota(x); }).join(' &nbsp;|&nbsp; ') + '</div>' : '');
  }
  return '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 10px;page-break-inside:avoid;"><tr>' +
    '<td bgcolor="#fff7f2" style="background:#fff7f2;border:2px solid #EF6236;border-radius:4px;padding:8px 12px;">' +
      '<div style="font-size:7.5pt;letter-spacing:1px;color:#C2431B;font-weight:bold;margin-bottom:3px;">ESCOLHAS DO CLIENTE — O SINAL MAIS FORTE: ELE MESMO MARCOU</div>' +
      corpo + '</td></tr></table>';
}

// Imóveis: com qual abrir e os mais compatíveis (os demais em uma linha).
function htmlPortfolio_(a, c) {
  var e = escaparHtml_;
  if (!a.portfolioAnalisado) return '<p class="vazio">Nenhum imóvel ativo no ADM no momento da análise.</p>';
  var compat = function (c) { return '<span class="compat ' + e(c) + '">' + (ROTULO_COMPAT_[c] || e(c)) + '</span>'; };
  var ap = a.apresentacao;
  // Os escolhidos pelo cliente sempre aparecem na tabela (com selo), mesmo fora dos 4 primeiros.
  c = c || {};
  var escolhidos = codigosInteresse_(c), primeiro = String(c.visitarPrimeiro || escolhidos[0] || '').trim();
  if (primeiro && escolhidos.indexOf(primeiro) < 0) escolhidos.push(primeiro);
  var topo = a.rankingImoveis.filter(function (x, i) { return i < 4 || escolhidos.indexOf(x.codigo) >= 0; });
  var resto = a.rankingImoveis.filter(function (x) { return topo.indexOf(x) < 0; });
  var selo = function (cod) {
    return cod === primeiro ? ' <span class="selo1">1ª VISITA</span>' : escolhidos.indexOf(cod) >= 0 ? ' <span class="selo2">ESCOLHIDO</span>' : '';
  };
  return (ap.abrirCom ? '<div style="font-size:9pt;margin-bottom:4px;"><b>Abra com:</b> <span class="cod">' + e(ap.abrirCom) + '</span>' +
      (ap.alternativas.length ? ' · <b>tenha prontas:</b> ' + e(ap.alternativas.join(', ')) : '') +
      (ap.justificativa ? '<br><span style="color:#5b6b82;">' + e(ap.justificativa) + '</span>' : '') + '</div>' : '') +
    (topo.length
      ? '<table class="rank"><tr><th>Imóvel</th><th>Nota</th><th>Por que combina</th><th>Atenção</th></tr>' +
        topo.map(function (x) {
          return '<tr' + (escolhidos.indexOf(x.codigo) >= 0 ? ' class="escolhido"' : '') + '><td style="width:30%;"><span class="cod">' + e(x.codigo) + '</span> <span class="papel ' + e(x.papel) + '">' + e(x.papel) + '</span>' + selo(x.codigo) + '<br>' +
            '<span style="font-size:8.5pt;">' + e(x.titulo) + '</span></td>' +
            '<td class="nota"><span class="nota-n">' + x.nota + '</span>' + compat(x.compatibilidade) + '</td>' +
            '<td>' + e(x.porQueCombina || '—') + '</td><td>' + e(x.atencao || '—') + '</td></tr>';
        }).join('') + '</table>'
      : '<p class="vazio">O MAX não devolveu ranking válido.</p>') +
    (resto.length ? '<div style="font-size:8.5pt;color:#5b6b82;margin-top:3px;">Menos compatíveis: ' +
      resto.map(function (x) { return e(x.codigo) + ' (' + x.nota + ')'; }).join(' · ') + '</div>' : '');
}

// ── E-mails da Fase 2 ───────────────────────────────────────────

function enviarEmailDossie_(c, a, pdf, urlPdf) {
  // E-mail enxuto: contato, visita e o botão do dossiê. A análise do MAX
  // fica no PDF (anexo e no Drive), para o corretor estudar antes de atender.
  var e = escaparHtml_;
  var p = a.painel || {};
  var assunto = '[' + c.idCadastro + '] ' + (p.notaGeral !== null && p.notaGeral !== undefined ? 'MAX ' + p.notaGeral + ' · ' + p.temperatura + ' — ' : 'Dossiê do MAX — ') + c.nome + ' · ' + c.objetivo +
    (c.visitaSolicitada ? ' · ' + c.visitaSolicitada : '');
  var zap = mensagemConfirmacao_(a, c);
  var botao = function (href, cor, texto) {
    return '<a href="' + e(href) + '" style="display:block;text-align:center;background:' + cor + ';color:#fff;font-weight:bold;text-decoration:none;padding:16px 12px;border-radius:8px;margin:0 0 10px;font-size:16px;letter-spacing:.02em;">' + texto + '</a>';
  };
  var html =
    faixaCorretor_(c) +
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#1f2933;">' +
      '<div style="background:#0b1f3a;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0;">' +
        '<div style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#f0c674;">Novo cliente · dossiê do MAX pronto · ' + e(c.idCadastro) + '</div>' +
        '<div style="font-size:20px;font-weight:bold;margin-top:2px;">' + e(c.nome) + '</div>' +
      '</div>' +
      '<div style="border:1px solid #e2e8f0;border-top:none;padding:20px;border-radius:0 0 8px 8px;">' +
        '<div style="background:#eff4ff;border:1px solid #c7d7fe;border-radius:6px;padding:12px 14px;margin-bottom:16px;">' +
          '<div style="font-size:17px;font-weight:bold;color:#1d4ed8;">' + e(c.telefone) + (c.email ? ' <span style="font-size:13px;color:#64748b;font-weight:normal;">· ' + e(c.email) + '</span>' : '') + '</div>' +
          (c.visitaSolicitada ? '<div style="font-size:15px;margin-top:6px;"><b>Visita solicitada:</b> ' + e(c.visitaSolicitada) + '</div>' : '') +
          (function () {
            var ti = textoInteresse_(c);
            return (ti.primeiro ? '<div style="font-size:14px;margin-top:6px;"><span style="background:#EF6236;color:#fff;font-weight:bold;font-size:11px;padding:1px 6px;border-radius:3px;">QUER VER PRIMEIRO</span> <b>' + e(ti.primeiro) + '</b></div>' : '') +
              (ti.outros.length ? '<div style="font-size:13px;margin-top:4px;color:#334155;"><b style="color:#C2431B;">Também marcou:</b> ' + e(ti.outros.join(' | ')) + '</div>' : '');
          })() +
          '<div style="font-size:12px;color:#64748b;margin-top:6px;">Recebido em ' + e(c.recebidoEm) + (c.imovelOrigem ? ' · ' + e(c.imovelOrigem) : '') +
            (p.notaGeral !== null && p.notaGeral !== undefined ? ' · Nota do MAX ' + p.notaGeral + '/100 (' + e(p.temperatura) + ')' : '') + '</div>' +
        '</div>' +
        htmlCards_(a.cardsCorretor, 'CARDS DO MAX PARA ESTE ATENDIMENTO', true) +
        botao(urlPdf, '#EF6236', '⬇ BAIXAR DOSSIÊ PARA ATENDIMENTO') +
        '<p style="font-size:12px;color:#64748b;margin:-2px 0 16px;text-align:center;">Leia antes de falar com o cliente: o MAX mostra como pensar e agir neste atendimento. O PDF também vai em anexo.</p>' +
        (c.telefone ? botao(linkWhatsApp_(c, zap), '#25D366', (zap ? 'Confirmar a visita com ' : 'Falar com ') + e(String(c.nome || '').split(/\s+/)[0]) + ' no WhatsApp') +
          (zap ? '<p style="font-size:12px;color:#64748b;margin:-2px 0 0;text-align:center;">Abre o WhatsApp com a mensagem de confirmação sugerida pelo MAX, pronta para revisar e enviar.</p>' : '') : '') +
        '<p style="font-size:12px;color:#94a3b8;margin:16px 0 0;">E-mail só para a gestão. O corretor da vez recebe um aviso e vê o dossiê e os cards no Painel do Corretor (lidderimoveis.com/painel).</p>' +
      '</div>' +
    '</div>';
  GmailApp.sendEmail(paraCadastro_(c), assunto,
    'Novo cliente: ' + c.nome + ' · ' + c.telefone + (c.visitaSolicitada ? '\nVisita solicitada: ' + c.visitaSolicitada : '') +
    '\n\nBAIXAR DOSSIÊ PARA ATENDIMENTO: ' + urlPdf + '\n(O PDF também vai em anexo.)',
    { htmlBody: html, name: CONFIG.REMETENTE_NOME, attachments: [pdf] });
}

function avisarErroIA_(c, msg) {
  try {
    GmailApp.sendEmail(emailGestao_(), '[' + c.idCadastro + '] Falha ao gerar o dossiê',
      'A IA falhou ' + IA.MAX_TENTATIVAS + ' vezes para o cadastro ' + c.idCadastro + ' (' + c.nome + ').\n' +
      'Último erro: ' + msg + '\n\nO cadastro está salvo e o primeiro e-mail já foi enviado. ' +
      'Para tentar de novo: na planilha, mude o status para PENDENTE_IA e zere "tentativasIA".',
      { name: CONFIG.REMETENTE_NOME });
  } catch (e) { /* sem e-mail, o status ERRO_IA na planilha continua sinalizando */ }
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
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'testeDiario') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('testeDiario').timeBased().everyDays(1).atHour(7).inTimezone(CONFIG.TZ).create();
  abaPortfolio_();
  abaAgendamentos_();
  abaDestinatarios_();
  if (!PropertiesService.getScriptProperties().getProperty('ADM_SENHA')) {
    Logger.log('ATENÇÃO: crie a propriedade ADM_SENHA (senha da página /adm) em ⚙ Configurações do projeto → Propriedades do script.');
  }

  Logger.log('Pronto: aba ' + CONFIG.ABA_CADASTROS + ' preparada, gatilho de pendências a cada 5 min e teste diário às 7h.');
  Logger.log('Planilha: ' + ss.getUrl());
  Logger.log('Cadastro e dossiê irão para: ' + emailsEquipe_());
  Logger.log('Avisos técnicos irão para: ' + emailGestao_());
}

function testarCadastro() {
  var chave = Utilities.getUuid();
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
    chaveEnvio: chave
  }) } });
  Logger.log(resp.getContent());
  // Faz o que o site faz logo depois do "ok": pede o dossiê (um único e-mail).
  var r = JSON.parse(resp.getContent());
  if (r.idCadastro) Logger.log('Dossiê: ' + JSON.stringify(dossieAgora_({ idCadastro: r.idCadastro, chaveEnvio: chave })));
}

// Manda para a GESTÃO (não para o cliente) uma prévia do e-mail que o
// cliente do último cadastro recebe.
function testarEmailCliente() {
  var aba = abaCadastros_();
  var ultima = aba.getLastRow();
  if (ultima < 2) { Logger.log('Nenhum cadastro na planilha.'); return; }
  var c = lerLinha_(aba, ultima);
  GmailApp.sendEmail(emailGestao_(), '[PRÉVIA] ' + ASSUNTO_EMAIL_CLIENTE, emailClienteTexto_(c), {
    htmlBody: emailClienteHtml_(c), name: 'Lidder Imóveis'
  });
  Logger.log('Prévia do e-mail ao cliente (cadastro ' + c.idCadastro + ') enviada para ' + emailGestao_());
}

// Mostra no registro EXATAMENTE o que seria enviado à IA (não chama a OpenAI).
function preverEntradaIA() {
  var aba = abaCadastros_();
  var ultima = aba.getLastRow();
  if (ultima < 2) { Logger.log('Nenhum cadastro na planilha.'); return; }
  var c = lerLinha_(aba, ultima);
  Logger.log('Cadastro ' + c.idCadastro + ' — dados enviados à IA:\n' +
    JSON.stringify(montarEntradaIA_(c, portfolioParaIA_()), null, 2));
}

// Refaz o dossiê do último cadastro da planilha (ex.: depois de mudar o mix
// no ADM). Gera PDF novo e manda o e-mail do dossiê de novo; NÃO mexe na
// data oficial de captação nem reenvia o 1º e-mail.
function refazerUltimoDossie() {
  if (!PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY')) {
    Logger.log('Falta OPENAI_API_KEY em ⚙ Configurações do projeto → Propriedades do script.');
    return;
  }
  var aba = abaCadastros_();
  var ultima = aba.getLastRow();
  if (ultima < 2) { Logger.log('Nenhum cadastro na planilha.'); return; }
  var c = lerLinha_(aba, ultima);
  if ([STATUS.PENDENTE_IA, STATUS.ERRO_IA, STATUS.DOSSIE_OK].indexOf(c.status) < 0) {
    Logger.log(c.idCadastro + ' está em ' + c.status + ' (e-mail do cadastro pendente). Nada feito.');
    return;
  }
  // Mesma trava do gatilho: evita gerar o mesmo dossiê duas vezes ao mesmo tempo.
  var lock = LockService.getUserLock();
  if (!lock.tryLock(30000)) { Logger.log('O gatilho está processando agora. Tente de novo em 1 minuto.'); return; }
  try {
    atualizarCampos_(aba, ultima, { status: STATUS.PENDENTE_IA, tentativasIA: 0, ultimoErro: '' });
    gerarDossie_(c.idCadastro);
  } finally {
    lock.releaseLock();
  }
  var r = lerLinha_(aba, ultima);
  Logger.log(r.idCadastro + ' → ' + r.status + (r.dossiePdfUrl ? ' · ' + r.dossiePdfUrl : '') +
    (r.ultimoErro ? ' · ' + r.ultimoErro : '') + '\nRanking: ' + r.rankingImoveis);
}

// Gera agora o dossiê dos cadastros em PENDENTE_IA (sem esperar o gatilho).
function testarIA() {
  if (!PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY')) {
    Logger.log('Falta OPENAI_API_KEY em ⚙ Configurações do projeto → Propriedades do script.');
    return;
  }
  processarIA_(Date.now());
  var aba = abaCadastros_();
  var ultima = aba.getLastRow();
  for (var l = 2; l <= ultima; l++) {
    var c = lerLinha_(aba, l);
    Logger.log(c.idCadastro + ' → ' + c.status + (c.dossiePdfUrl ? ' · ' + c.dossiePdfUrl : '') +
      (c.ultimoErro ? ' · ' + c.ultimoErro : ''));
  }
}

// ═══════════════════════════════════════════════════════════════
// COMPORTAMENTO NA PÁGINA (site: /assets/comportamento.js + interacao.js)
// ═══════════════════════════════════════════════════════════════

// Nomes das partes da página (data-cz no site) → rótulo legível.
var SECOES_CZ_ = {
  fotos: 'Fotos', preco: 'Preço', caracteristicas: 'Características', pronto_para_visitar: 'Pronto para visitar',
  video: 'Vídeo', destaques: 'Destaques', lazer: 'Lazer', localizacao: 'Localização', perguntas_frequentes: 'Perguntas frequentes',
  convite_outras_opcoes: 'Outras opções', outras_opcoes: 'Lista de outras opções', formulario: 'Formulário',
  prioridades_cartoes: 'O que mais importa', pesa_mais: 'O que pesa mais na decisão', responda20: 'Responda em 20 segundos', simulador: 'Simulador de parcela', quem_vai_morar: 'Quem vai morar',
  este_ou_aquele: 'Este ou aquele', trajeto: 'Trajeto até o trabalho', comparacao: 'Comparação', conhece: 'Você já conhece a região?',
  agendar_opcoes: 'Agendar: opções', agendar_horario: 'Agendar: horário', agendar_perfil: 'Agendar: perfil', agendar_contato: 'Agendar: contato'
};
var ROTULO_CAMPOS_CZ_ = { motivo: 'motivação', nome: 'nome', fone: 'WhatsApp', fone2: 'confirmação do WhatsApp', telefone: 'WhatsApp', email: 'e-mail' };

// Limpa o que veio do navegador: só objetos/listas/textos/números, curtos e rasos.
function limparJsonCz_(v, nivel) {
  if (v == null) return null;
  if (typeof v === 'number') return isFinite(v) ? Math.round(v * 100) / 100 : null;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return v.slice(0, 160);
  if (nivel >= 4) return null;
  if (Array.isArray(v)) return v.slice(0, 40).map(function (x) { return limparJsonCz_(x, nivel + 1); });
  if (typeof v === 'object') {
    var o = {};
    Object.keys(v).slice(0, 40).forEach(function (k) {
      var x = limparJsonCz_(v[k], nivel + 1);
      if (x !== null && x !== undefined) o[String(k).slice(0, 50)] = x;
    });
    return o;
  }
  return null;
}
function limparComportamento_(cz) {
  if (!cz || typeof cz !== 'object' || Array.isArray(cz) || cz.semConsentimento) return null;
  var o = limparJsonCz_(cz, 0);
  if (o && !/^v-[a-z0-9]{6,20}$/.test(String(o.visitante || ''))) o.visitante = '';
  if (JSON.stringify(o).length > 30000) { delete o.cliques; delete o.formularioCampos; }
  return o;
}

var seg_ = function (s) { s = Math.round(Number(s) || 0); return s >= 60 ? Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : '') : s + ' s'; };
function topoCz_(obj, n, rot) {
  return Object.keys(obj || {}).filter(function (k) { return Number(obj[k]) > 0; })
    .sort(function (a, b) { return obj[b] - obj[a]; }).slice(0, n)
    .map(function (k) { return (rot ? rot(k) : k) + ' ' + seg_(obj[k]); });
}
var rotSecao_ = function (k) { return SECOES_CZ_[k] || String(k).replace(/_/g, ' '); };
var rotFoto_ = function (k) { var m = String(k).match(/^(.*)#(\d+)$/); return m ? 'foto ' + m[2] + ' (' + m[1] + ')' : k; };
var CLIQUES_CZ_ = {
  ver_outras_opcoes: 'Quero ver as opções', video_play: 'Assistir ao vídeo', agendar_topo: 'Agendar (topo)', agendar_barra: 'Agendar (barra)',
  simular_parcela: 'Simular parcela', comparar: 'Comparar lado a lado', ver_trajeto: 'Ver trajeto', trabalho_em_casa: 'Trabalho de casa',
  ver_video: 'Ver vídeo do imóvel', ver_destaques: 'Ver destaques, lazer e localização', ver_caracteristicas: 'Ver características (ficha do imóvel)', revisar_opcoes: 'Revisar minhas opções',
  revisar_opcoes_barra: 'Revisar minhas opções (barra)', desmarcar_todas: 'Desmarcar todas', foto_seta_anterior: 'Seta: foto anterior',
  foto_seta_proxima: 'Seta: próxima foto', foto_amei: 'Amei! (foto)', foto_gostei: 'Gostei (foto)', foto_nao_curti: 'Não curti (foto)',
  mensagem_topo: 'Tocou na frase do cabeçalho (abre o agendamento)'
};
var rotClique_ = function (k) {
  if (CLIQUES_CZ_[k]) return CLIQUES_CZ_[k];
  return String(k).replace(/^interesse_/, 'Tenho interesse ').replace(/^prioridade_/, 'importa: ').replace(/^pesa_mais_/, 'pesa mais: ').replace(/^morar_/, 'mora: ')
    .replace(/^eoa_/, 'este ou aquele ').replace(/^conheceCondominio: /, 'conhece o condomínio: ').replace(/^conheceBairro: /, 'conhece o bairro: ')
    .replace(/_/g, ' ');
};

// Respostas dos elementos da página em texto (é o que o cliente ESCOLHEU).
function textoRespostas_(r) {
  r = r || {};
  var p = [];
  if (r.prioridadesCartoes && r.prioridadesCartoes.length) p.push('Mais importa: ' + r.prioridadesCartoes.join(' > '));
  if (r.pesaMais) p.push('Pesa mais na decisão: ' + r.pesaMais);
  if (r.momento) p.push('Momento: ' + r.momento);
  if (r.comodoPrimeiro) p.push('Quer ver primeiro: ' + r.comodoPrimeiro);
  if (Array.isArray(r.conferir) && r.conferir.length) p.push('Quer conferir: ' + r.conferir.join(', '));
  if (r.quemDecide) p.push('Quem decide: ' + r.quemDecide);
  if (r.pagamento) p.push('Pagamento: ' + r.pagamento);
  if (r.imovelAtual) p.push('Imóvel atual: ' + r.imovelAtual);
  if (r.quemVaiMorar && r.quemVaiMorar.length) p.push('Quem vai morar: ' + r.quemVaiMorar.join(', '));
  var s = r.simulacao;
  if (s && (s.forma || s.ajustes)) {
    p.push('Simulou' + (s.imovel ? ' (' + s.imovel + ')' : '') + ': ' + [s.forma,
      s.forma === 'À vista' ? '' : 'entrada ' + s.entradaPct + '% (R$ ' + Number(s.entradaValor || 0).toLocaleString('pt-BR') + '), ' + s.prazoAnos + ' anos ≈ R$ ' + Number(s.parcela || 0).toLocaleString('pt-BR') + '/mês'
    ].filter(Boolean).join(', '));
  }
  if (r.esteOuAquele) { var e = Object.keys(r.esteOuAquele).map(function (k) { return r.esteOuAquele[k]; }).filter(Boolean); if (e.length) p.push('Prefere: ' + e.join(' · ')); }
  if (r.reacoesFotos) {
    var am = [], g = [], n = [];
    Object.keys(r.reacoesFotos).forEach(function (k) { var x = r.reacoesFotos[k]; (x === 'amei' ? am : x === 'gostei' ? g : n).push(rotFoto_(k)); });
    if (am.length) p.push('Amou: ' + am.join(', '));
    if (g.length) p.push('Gostou: ' + g.join(', '));
    if (n.length) p.push('Não curtiu: ' + n.join(', '));
  }
  if (r.trabalho) p.push(r.trabalho.remoto ? 'Trabalha de casa' + (r.trabalho.local ? ' (' + r.trabalho.local + ')' : '') : r.trabalho.local ? 'Trabalho: ' + r.trabalho.local + (r.trabalho.abriuMapa ? ' (viu o trajeto)' : '') : '');
  if (r.comparou && r.comparou.length) p.push('Comparou: ' + r.comparou.join(', ') + (r.preferiuNaComparacao ? ' (preferiu ' + r.preferiuNaComparacao + ')' : ''));
  if (r.oQueFaltou) p.push('O que faltou: ' + r.oQueFaltou);
  if (r.conheceCondominio && r.conheceCondominio.resposta) p.push('Conhece o condomínio: ' + r.conheceCondominio.resposta);
  if (r.conheceBairro && r.conheceBairro.resposta) p.push('Conhece o bairro' + (r.conheceBairro.bairro ? ' ' + r.conheceBairro.bairro : '') + ': ' + r.conheceBairro.resposta);
  return p.filter(Boolean).join(' · ');
}

// Mapa de interações em texto: clicou / viu e não clicou / não chegou a ver /
// partes ocultas abertas ou não. A falta de interação também é sinal.
function textoMapaInteracoes_(m) {
  if (!m) return '';
  var oc = m.secoesOcultas || {}, abriu = [], naoAbriu = [];
  Object.keys(oc).forEach(function (k) { (oc[k] === 'abriu' ? abriu : naoAbriu).push(rotClique_(k)); });
  return [
    (m.clicou || []).length ? 'Clicou: ' + m.clicou.map(rotClique_).join(', ') : 'Não clicou em nenhum botão',
    (m.viuENaoClicou || []).length ? 'Viu e não clicou: ' + m.viuENaoClicou.map(rotClique_).join(', ') : '',
    (m.naoChegouAVer || []).length ? 'Não chegou a ver: ' + m.naoChegouAVer.map(rotClique_).join(', ') : '',
    abriu.length ? 'Abriu: ' + abriu.join(', ') : '',
    naoAbriu.length ? 'Não abriu: ' + naoAbriu.join(', ') : ''
  ].filter(Boolean).join(' · ');
}

function textoLocal_(l) {
  if (!l || !l.cidade) return '';
  return l.cidade + (l.uf ? '-' + l.uf : '') + (l.pais && l.pais !== 'BR' ? ' (' + l.pais + ')' : '');
}

// Colunas novas de CADASTROS a partir do resumo do site.
function colunasComportamento_(cz) {
  if (!cz) return {};
  var d = cz.dispositivo || {};
  var secoes = topoCz_(cz.secoesSeg, 5, rotSecao_);
  var fotos = topoCz_(cz.fotosSeg, 3, rotFoto_);
  var reviu = Object.keys(cz.voltouPara || {}).map(function (k) { return rotSecao_(k) + ' ' + cz.voltouPara[k] + 'x'; });
  var naoClicou = (cz.viuSemClicar || []).map(rotClique_);
  var resp = textoRespostas_(cz.respostas);
  var visitas = Number(cz.visitas) || 1;
  var linha = [
    (d.tipo || 'Aparelho') + ([d.sistema, d.navegador].filter(Boolean).length ? ' (' + [d.sistema, d.navegador].filter(Boolean).join(' · ') + ')' : ''),
    textoLocal_(cz.local),
    (cz.origens || []).length ? 'veio de ' + cz.origens.join(' | ') : '',
    visitas > 1 ? visitas + ' acessos em ' + ((Number(cz.diasDesdeAPrimeira) || 0) + 1) + ' dia(s)' : '1º acesso',
    cz.tempoAtivoSeg ? seg_(cz.tempoAtivoSeg) + ' ativo no site' : '',
    cz.rolagemMaxPct ? 'rolou ' + cz.rolagemMaxPct + '%' : '',
    secoes.length ? 'mais tempo em ' + secoes.slice(0, 3).join(', ') : '',
    reviu.length ? 'voltou para rever ' + reviu.join(', ') : '',
    (function () {
      var oc = (cz.mapaDeInteracoes || {}).secoesOcultas || {};
      var nao = Object.keys(oc).filter(function (k) { return oc[k] !== 'abriu' && !/^faq/.test(k); }).map(rotClique_);
      return nao.length ? 'não abriu ' + nao.join(', ') : '';
    })(),
    Number(cz.tentativasAnterioresDeCadastro) ? cz.tentativasAnterioresDeCadastro + ' tentativa(s) anterior(es) de cadastro' : '',
    resp
  ].filter(Boolean).join(' · ');
  return {
    visitante: cz.visitante || '',
    dispositivo: [d.tipo, d.sistema].filter(Boolean).join(' · '),
    navegador: d.navegador || '',
    cidadeAprox: textoLocal_(cz.local),
    origemAcesso: (cz.origens || []).join(' | '),
    visitasAoSite: visitas,
    tempoNoSiteSeg: Number(cz.tempoAtivoSeg) || 0,
    rolagemMaxPct: Number(cz.rolagemMaxPct) || 0,
    secoesMaisVistas: secoes.join(' · '),
    fotosMaisVistas: fotos.join(' · '),
    respostasInterativas: resp,
    viuSemClicar: naoClicou.join(' · '),
    resumoComportamento: linha.slice(0, 1500),
    comportamentoJson: JSON.stringify(cz).slice(0, 40000),
    interacoesPagina: textoMapaInteracoes_(cz.mapaDeInteracoes).slice(0, 3000)
  };
}

// O que vai para o MAX: legível, sem o identificador do visitante.
function comportamentoParaIA_(c) {
  var cz;
  try { cz = JSON.parse(c.comportamentoJson || 'null'); } catch (e) { cz = null; }
  if (!cz) return null;
  var d = cz.dispositivo || {};
  var campos = {};
  Object.keys(cz.formularioCampos || {}).forEach(function (k) {
    var x = cz.formularioCampos[k];
    campos[ROTULO_CAMPOS_CZ_[k] || k] = seg_(x.seg) + (x.correcoes ? ', ' + x.correcoes + ' correções' : '');
  });
  var r = cz.respostas || {};
  return {
    respostasNaPagina: {
      oQueMaisImporta: r.prioridadesCartoes || [],
      oQuePesaMaisNaDecisao: r.pesaMais || 'não respondeu',
      momentoDaCompra: r.momento || 'não respondeu',
      querVerPrimeiroNaVisita: r.comodoPrimeiro || 'não respondeu',
      querConferirComCalma: Array.isArray(r.conferir) && r.conferir.length ? r.conferir : 'não respondeu',
      quemDecideACompra: r.quemDecide || 'não respondeu',
      comoPensaEmPagar: r.pagamento || 'não respondeu',
      imovelParaVenderOuTrocar: r.imovelAtual || 'não respondeu',
      quemVaiMorar: r.quemVaiMorar || [],
      esteOuAquele: r.esteOuAquele || {},
      simulacaoDeParcela: r.simulacao || null,
      reacoesNasFotos: r.reacoesFotos ? Object.keys(r.reacoesFotos).map(function (k) { return rotFoto_(k) + ': ' + ({ amei: 'amei!', gostei: 'gostei' }[r.reacoesFotos[k]] || 'não curti'); }) : [],
      trabalho: r.trabalho ? { bairroOuLocal: r.trabalho.local || '', trabalhaDeCasa: !!r.trabalho.remoto, viuTrajeto: !!r.trabalho.abriuMapa } : null,
      comparou: r.comparou || [],
      preferiuNaComparacao: r.preferiuNaComparacao || '',
      oQueFaltou: r.oQueFaltou || '',
      conheceOCondominio: r.conheceCondominio ? r.conheceCondominio.resposta : 'não respondeu',
      conheceOBairro: r.conheceBairro ? (r.conheceBairro.bairro ? r.conheceBairro.bairro + ': ' : '') + r.conheceBairro.resposta : 'não respondeu'
    },
    acessosAoSite: Number(cz.visitas) || 1,
    diasEntrePrimeiroAcessoECadastro: Number(cz.diasDesdeAPrimeira) || 0,
    horariosDosAcessos: cz.horarios || [],
    origens: cz.origens || [],
    aparelho: [d.tipo, d.sistema, d.navegador].filter(Boolean).join(' · '),
    cidadeAproximada: textoLocal_(cz.local) || 'não identificada',
    tempoAtivoNoSite: seg_(cz.tempoAtivoSeg),
    tempoAtivoNaVisitaDoCadastro: seg_(cz.tempoAtivoNestaVisitaSeg),
    imoveisVistos: cz.imoveisVistos || [],
    tempoPorParteDaPagina: topoCz_(cz.secoesSeg, 10, rotSecao_),
    fotosMaisVistas: topoCz_(cz.fotosSeg, 5, rotFoto_),
    rolagemMaxima: (Number(cz.rolagemMaxPct) || 0) + '%',
    voltouParaRever: Object.keys(cz.voltouPara || {}).map(function (k) { return rotSecao_(k) + ' (' + cz.voltouPara[k] + 'x)'; }),
    cliques: Object.keys(cz.cliques || {}).slice(0, 15).map(function (k) { return rotClique_(k) + (cz.cliques[k] > 1 ? ' (' + cz.cliques[k] + 'x)' : ''); }),
    botoesVistosENaoClicados: (cz.viuSemClicar || []).map(rotClique_),
    camposDoFormularioComHesitacao: campos,
    // Todos os botões e partes ocultas da página: clicou, viu e não clicou, não chegou a ver, abriu ou não.
    mapaDeInteracoes: cz.mapaDeInteracoes ? {
      clicou: (cz.mapaDeInteracoes.clicou || []).map(rotClique_),
      viuENaoClicou: (cz.mapaDeInteracoes.viuENaoClicou || []).map(rotClique_),
      naoChegouAVer: (cz.mapaDeInteracoes.naoChegouAVer || []).map(rotClique_),
      partesOcultas: Object.keys(cz.mapaDeInteracoes.secoesOcultas || {}).map(function (k) { return rotClique_(k) + ': ' + cz.mapaDeInteracoes.secoesOcultas[k]; }),
      totalDeBotoesNaPagina: Number(cz.mapaDeInteracoes.totalDeBotoes) || 0
    } : null,
    // Frases que o site mostrou no cabeçalho (geradas pelo próprio site a partir dos cliques; não são fala do cliente).
    frasesDoCabecalhoQueViu: cz.mensagensDoTopo || [],
    tocouNaFraseDoCabecalho: !!(cz.cliques || {}).mensagem_topo,
    tentativasAnterioresDeCadastro: Number(cz.tentativasAnterioresDeCadastro) || 0
  };
}

// Seção 3 do dossiê: o que foi medido + as leituras do MAX.
function htmlNavegacao_(a, c) {
  // Só as leituras do MAX, em uma linha cada. Os dados brutos (respostas,
  // aparelho, tempos, cliques, mapa de interações) ficam só na planilha e no MAX.
  var e = escaparHtml_;
  if (!(a.navegacao || []).length) return '';
  return '<div class="sub7">Pistas da navegação</div>' + (a.navegacao || []).map(function (x) {
    return '<div class="pista">• <b>' + e(x.sinal) + '</b> → ' + e(x.leitura) +
      (x.comoUsar ? ' <span style="color:#1f7a4d;"><b>Faça:</b> ' + e(x.comoUsar) + '</span>' : '') + '</div>';
  }).join('');
}


// ── Aba VISITAS (sem cadastro; só com "Aceitar" no aviso de cookies) ──

var ABA_VISITAS = 'VISITAS';
var CAB_VISITAS = ['chave', 'visitante', 'visita', 'inicio', 'atualizadoEm', 'numeroDaVisita', 'idCadastro',
  'dispositivo', 'navegador', 'cidadeAprox', 'origem', 'campanha', 'imoveis', 'tempoAtivoSeg', 'rolagemMaxPct',
  'secoes', 'fotos', 'cliques', 'viuSemClicar', 'abriuFormulario', 'passoMax', 'enviouCadastro',
  'oQueFaltou', 'respostas', 'json', 'atualizadoTs', 'interacoes'];
var VISITAS_DIAS_GUARDAR = 90;

function abaVisitas_() {
  var ss = planilha_();
  var aba = ss.getSheetByName(ABA_VISITAS);
  if (!aba) {
    aba = ss.insertSheet(ABA_VISITAS);
    aba.getRange(1, 1, 1, CAB_VISITAS.length).setValues([CAB_VISITAS])
      .setFontWeight('bold').setBackground('#7c3aed').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  } else if (aba.getLastColumn() < CAB_VISITAS.length) {
    if (aba.getMaxColumns() < CAB_VISITAS.length) aba.insertColumnsAfter(aba.getMaxColumns(), CAB_VISITAS.length - aba.getMaxColumns());
    aba.getRange(1, 1, 1, CAB_VISITAS.length).setValues([CAB_VISITAS]);
  }
  return aba;
}

function registrarVisita_(d) {
  var visitante = String(d.visitante || '');
  var v = limparJsonCz_(d.visita, 0) || {};
  if (!/^v-[a-z0-9]{6,20}$/.test(visitante) || !/^s-[a-z0-9]{6,20}$/.test(String(v.id || ''))) return { ok: false, erro: 'dados_invalidos' };
  // Freio contra abuso: no máximo 1 gravação a cada 10 s por visitante.
  var cache = CacheService.getScriptCache(), ck = 'vz_' + visitante;
  if (cache.get(ck)) return { ok: true, ignorado: true };
  cache.put(ck, '1', 10);

  var disp = limparJsonCz_(d.dispositivo, 0) || {};
  var local = limparJsonCz_(d.local, 0);
  var resp = limparJsonCz_(d.respostas, 0) || {};
  var marcos = v.marcos || {};
  var o = v.origem || {};
  var agora = new Date();
  var reg = {
    chave: visitante + '|' + v.id,
    visitante: visitante,
    visita: v.id,
    inicio: texto_(v.inicio, 30),
    atualizadoEm: dataHora_(agora),
    numeroDaVisita: Number(d.numeroDaVisita) || 1,
    idCadastro: /^LDR-\d+$/.test(String(d.idCadastro || '')) ? d.idCadastro : '',
    dispositivo: [disp.tipo, disp.sistema].filter(Boolean).join(' · '),
    navegador: disp.navegador || '',
    cidadeAprox: textoLocal_(local),
    origem: o.site || '',
    campanha: o.utm_campaign || '',
    imoveis: (v.imoveis || []).join(', '),
    tempoAtivoSeg: Number(v.ativoSeg) || 0,
    rolagemMaxPct: Number(v.rolagemPct) || 0,
    secoes: topoCz_(v.secoesSeg, 6, rotSecao_).join(' · '),
    fotos: topoCz_(v.fotosSeg, 3, rotFoto_).join(' · '),
    cliques: Object.keys(v.cliques || {}).slice(0, 15).map(rotClique_).join(' · '),
    viuSemClicar: (v.viuSemClicar || []).map(rotClique_).join(' · '),
    abriuFormulario: marcos.abriu_formulario ? 'SIM' : '',
    passoMax: Number(marcos.passoMax) || '',
    enviouCadastro: marcos.enviouCadastro ? 'SIM' : '',
    oQueFaltou: resp.oQueFaltou || '',
    respostas: textoRespostas_(resp),
    json: JSON.stringify({ visita: v, dispositivo: disp, local: local, respostas: resp }).slice(0, 30000),
    atualizadoTs: agora.getTime(),
    interacoes: textoMapaInteracoes_(v.interacoes).slice(0, 3000)
  };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false, erro: 'servidor_ocupado' };
  try {
    var aba = abaVisitas_();
    var linha = 0;
    if (aba.getLastRow() > 1) {
      var achou = aba.getRange(2, 1, aba.getLastRow() - 1, 1).createTextFinder(reg.chave).matchEntireCell(true).findNext();
      if (achou) linha = achou.getRow();
    }
    var valores = [CAB_VISITAS.map(function (c) { return celulaSegura_(reg[c]); })];
    if (linha) aba.getRange(linha, 1, 1, CAB_VISITAS.length).setValues(valores);
    else aba.appendRow(valores[0]);
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

// Cadastro novo: marca as visitas anteriores do mesmo aparelho com o ID.
function ligarVisitasAoCadastro_(visitante, idCadastro) {
  if (!/^v-[a-z0-9]{6,20}$/.test(String(visitante || ''))) return;
  var aba = planilha_().getSheetByName(ABA_VISITAS);
  if (!aba || aba.getLastRow() < 2) return;
  var n = aba.getLastRow() - 1;
  var iVis = CAB_VISITAS.indexOf('visitante'), iId = CAB_VISITAS.indexOf('idCadastro');
  var col = aba.getRange(2, iVis + 1, n, 1).getValues();
  var ids = aba.getRange(2, iId + 1, n, 1).getValues();
  var mudou = false;
  for (var i = 0; i < n; i++) if (col[i][0] === visitante && !ids[i][0]) { ids[i][0] = idCadastro; mudou = true; }
  if (mudou) aba.getRange(2, iId + 1, n, 1).setValues(ids);
}

// LGPD: visitas sem cadastro somem depois de 90 dias (roda no teste diário).
function limparVisitasAntigas_() {
  var aba = planilha_().getSheetByName(ABA_VISITAS);
  if (!aba || aba.getLastRow() < 2) return 0;
  var iTs = CAB_VISITAS.indexOf('atualizadoTs'), iId = CAB_VISITAS.indexOf('idCadastro');
  var dados = aba.getRange(2, 1, aba.getLastRow() - 1, CAB_VISITAS.length).getValues();
  var limite = Date.now() - VISITAS_DIAS_GUARDAR * 864e5, apagadas = 0;
  for (var i = dados.length - 1; i >= 0; i--) {
    if (!dados[i][iId] && Number(dados[i][iTs]) && Number(dados[i][iTs]) < limite) { aba.deleteRow(i + 2); apagadas++; }
  }
  return apagadas;
}

// ADM → Funil: números das visitas (aba VISITAS) e dos cadastros no período.
function admFunil_(dias) {
  dias = [7, 30, 90].indexOf(Number(dias)) >= 0 ? Number(dias) : 30;
  var desde = Date.now() - dias * 864e5;
  var conta = function (obj, k) { if (k) obj[k] = (obj[k] || 0) + 1; };
  var ordenar = function (obj, n) {
    return Object.keys(obj).sort(function (a, b) { return obj[b] - obj[a]; }).slice(0, n || 8).map(function (k) { return { rotulo: k, n: obj[k] }; });
  };
  var f = { visitas: 0, visitantes: 0, ativas10s: 0, rolaram50: 0, viramFotos: 0, interagiram: 0, simularam: 0, abriramVideo: 0, abriramDestaques: 0, responderamRegiao: 0, reagiramFotos: 0, tocaramFraseTopo: 0, abriramFormulario: 0, enviaram: 0 };
  var pesa = {}, momento = {}, comodo = {}, conferir = {}, decide = {}, pagamento = {}, imovelAtual = {};
  var origem = {}, disp = {}, cidade = {}, faltou = {}, importa = {}, morar = {}, eoa = {}, naoClicou = {}, secoes = {}, condo = {}, bairro = {}, reacoes = {}, frases = {};
  var visitantes = {};
  var aba = planilha_().getSheetByName(ABA_VISITAS);
  if (aba && aba.getLastRow() > 1) {
    var col = function (n) { return CAB_VISITAS.indexOf(n); };
    aba.getRange(2, 1, aba.getLastRow() - 1, CAB_VISITAS.length).getValues().forEach(function (r) {
      if (Number(r[col('atualizadoTs')]) < desde) return;
      var j; try { j = JSON.parse(r[col('json')] || '{}'); } catch (e) { j = {}; }
      var v = j.visita || {}, rs = j.respostas || {}, mk = v.marcos || {};
      f.visitas++; visitantes[r[col('visitante')]] = 1;
      if (Number(r[col('tempoAtivoSeg')]) >= 10) f.ativas10s++;
      if (Number(r[col('rolagemMaxPct')]) >= 50) f.rolaram50++;
      if ((v.secoesSeg || {}).fotos >= 3) f.viramFotos++;
      if (Object.keys(mk).some(function (k) { return k.indexOf('respondeu_') === 0; })) f.interagiram++;
      if (mk.abriu_simulador || mk.respondeu_simulacao) f.simularam++;
      if (mk.abriu_video) f.abriramVideo++;
      if (mk.abriu_destaques) f.abriramDestaques++;
      if (mk.respondeu_conheceBairro || mk.respondeu_conheceCondominio) f.responderamRegiao++;
      if (mk.respondeu_reacoesFotos || Object.keys(v.cliques || {}).some(function (k) { return /^foto_(amei|gostei|nao_curti)$/.test(k); })) f.reagiramFotos++;
      if ((v.cliques || {}).mensagem_topo) f.tocaramFraseTopo++;
      if (rs.conheceCondominio && rs.conheceCondominio.resposta) conta(condo, rs.conheceCondominio.resposta);
      if (rs.conheceBairro && rs.conheceBairro.resposta) conta(bairro, rs.conheceBairro.resposta);
      ['foto_amei', 'foto_gostei', 'foto_nao_curti'].forEach(function (k) { var n = Number((v.cliques || {})[k]) || 0; if (n) reacoes[rotClique_(k)] = (reacoes[rotClique_(k)] || 0) + n; });
      (Array.isArray(mk.mensagem_topo) ? mk.mensagem_topo : []).forEach(function (x) { if (x) conta(frases, x); });
      if (mk.abriu_formulario) f.abriramFormulario++;
      if (mk.enviouCadastro || r[col('idCadastro')]) f.enviaram++;
      conta(origem, r[col('origem')] || 'Direto'); conta(disp, r[col('dispositivo')]); conta(cidade, r[col('cidadeAprox')]);
      if (mk.respondeu_oQueFaltou) conta(faltou, rs.oQueFaltou);
      if (mk.respondeu_prioridadesCartoes) (rs.prioridadesCartoes || []).forEach(function (x) { conta(importa, x); });
      if (mk.respondeu_quemVaiMorar) (rs.quemVaiMorar || []).forEach(function (x) { conta(morar, x); });
      // "Responda em 20 segundos" (respostas declaradas)
      if (rs.pesaMais) conta(pesa, rs.pesaMais);
      if (rs.momento) conta(momento, rs.momento);
      if (rs.comodoPrimeiro) conta(comodo, rs.comodoPrimeiro);
      (Array.isArray(rs.conferir) ? rs.conferir : []).forEach(function (x) { conta(conferir, x); });
      if (rs.quemDecide) conta(decide, rs.quemDecide);
      if (rs.pagamento) conta(pagamento, rs.pagamento);
      if (rs.imovelAtual) conta(imovelAtual, rs.imovelAtual);
      if (mk.respondeu_esteOuAquele) Object.keys(rs.esteOuAquele || {}).forEach(function (k) { conta(eoa, rs.esteOuAquele[k]); });
      (v.viuSemClicar || []).forEach(function (x) { conta(naoClicou, rotClique_(x)); });
      Object.keys(v.secoesSeg || {}).forEach(function (k) { secoes[rotSecao_(k)] = (secoes[rotSecao_(k)] || 0) + Number(v.secoesSeg[k] || 0); });
    });
  }
  f.visitantes = Object.keys(visitantes).length;
  // Cadastros do período (todos, inclusive de quem recusou os cookies).
  var cad = 0, cadComNav = 0, abaC = abaCadastros_();
  if (abaC.getLastRow() > 1) {
    var iTs = coluna_('recebidoTimestamp') - 1, iJ = coluna_('comportamentoJson') - 1;
    abaC.getRange(2, 1, abaC.getLastRow() - 1, CAB_CADASTROS.length).getValues().forEach(function (r) {
      if (Number(r[iTs]) >= desde) { cad++; if (r[iJ]) cadComNav++; }
    });
  }
  var mediaSeg = {};
  Object.keys(secoes).forEach(function (k) { mediaSeg[k] = f.visitas ? Math.round(secoes[k] / f.visitas) : 0; });
  return {
    ok: true, dias: dias, funil: f, cadastros: cad, cadastrosComNavegacao: cadComNav,
    origem: ordenar(origem), dispositivo: ordenar(disp), cidade: ordenar(cidade, 6), oQueFaltou: ordenar(faltou),
    pesaMais: ordenar(pesa), momento: ordenar(momento), comodoPrimeiro: ordenar(comodo), conferir: ordenar(conferir), quemDecide: ordenar(decide), pagamento: ordenar(pagamento), imovelAtual: ordenar(imovelAtual),
    oQueImporta: ordenar(importa), quemVaiMorar: ordenar(morar), esteOuAquele: ordenar(eoa, 10),
    viuSemClicar: ordenar(naoClicou, 8), tempoMedioPorParte: ordenar(mediaSeg, 10),
    conheceCondominio: ordenar(condo), conheceBairro: ordenar(bairro), reacoesFotos: ordenar(reacoes), frasesDoTopo: ordenar(frases, 10)
  };
}


// ═══════════════════════════════════════════════════════════════
// RODÍZIO DE ATENDIMENTO (ADM → Destinatários dos e-mails → Rodízio)
// ═══════════════════════════════════════════════════════════════
// Corretores que atendem os clientes captados (aba RODIZIO: nome, telefone,
// e-mail, ativo). Cada visita agendada pelo site recebe o próximo corretor
// A ordem da aba é a FILA: o 1º ativo é o "da vez"; ao receber um cadastro,
// vai para o fim da fila (o 2º passa a ser o da vez). Corretor novo entra no fim.
// O corretor não é trocado no ADM (Leo, 2026-12-05). Quando a visita é marcada como
// REALIZADA, o corretor recebe por e-mail o link do RELATÓRIO DA VISITA
// (página /relatorio/?k=<chave única da visita>, sem senha do ADM).

var ABA_RODIZIO = 'RODIZIO';
var CAB_RODIZIO = ['nome', 'telefone', 'email', 'ativo', 'atualizadoEm', 'ultimoClienteEm',
  // Painel do Corretor (cadastro e acesso)
  'creci', 'acesso', 'conviteEnviadoEm', 'senhaCriadaEm', 'ultimoAcessoEm', 'recebeuDireto', 'padraoSemanal',
  // "ativo" = decisão da gestão (ADM, vale mais); "pausadoPeloCorretor" = botão do próprio corretor no painel
  'pausadoPeloCorretor', 'pausadoEm'];
var MAX_RODIZIO = 30;
var RELATORIO_LEMBRETE_HORAS = 20; // sem relatório depois disso: o teste diário lembra o corretor (1 vez)

function abaRodizio_() {
  var ss = planilha_(false);
  var aba = ss.getSheetByName(ABA_RODIZIO);
  if (!aba) {
    aba = ss.insertSheet(ABA_RODIZIO);
    aba.getRange(1, 1, 1, CAB_RODIZIO.length).setValues([CAB_RODIZIO])
      .setFontWeight('bold').setBackground('#EF6236').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  } else if (aba.getLastColumn() < CAB_RODIZIO.length) {
    if (aba.getMaxColumns() < CAB_RODIZIO.length) aba.insertColumnsAfter(aba.getMaxColumns(), CAB_RODIZIO.length - aba.getMaxColumns());
    aba.getRange(1, 1, 1, CAB_RODIZIO.length).setValues([CAB_RODIZIO]);
  }
  return aba;
}

function listarRodizio_() {
  var aba = abaRodizio_();
  var ultima = aba.getLastRow();
  if (ultima < 2) return [];
  return aba.getRange(2, 1, ultima - 1, CAB_RODIZIO.length).getValues()
    .filter(function (r) { return String(r[2]).trim(); })
    .map(function (r) {
      return {
        nome: String(r[0] || '').replace(/^'/, ''),
        telefone: String(r[1] || '').replace(/^'/, ''),
        email: String(r[2]).trim().toLowerCase(),
        ativo: r[3] === true || /^(TRUE|SIM)$/i.test(String(r[3])),
        atualizadoEm: r[4] instanceof Date ? dataHora_(r[4]) : String(r[4] || ''),
        ultimoClienteEm: r[5] instanceof Date ? dataHora_(r[5]) : String(r[5] || ''),
        creci: String(r[6] || '').replace(/^'/, ''),
        acesso: String(r[7] || '') || ACESSO.PENDENTE,
        conviteEnviadoEm: r[8] instanceof Date ? dataHora_(r[8]) : String(r[8] || ''),
        senhaCriadaEm: r[9] instanceof Date ? dataHora_(r[9]) : String(r[9] || ''),
        ultimoAcessoEm: r[10] instanceof Date ? dataHora_(r[10]) : String(r[10] || ''),
        recebeuDireto: r[11] === true || /^(TRUE|SIM)$/i.test(String(r[11])),
        padraoSemanal: lerPadrao_(r[12]),
        pausado: r[13] === true || /^(TRUE|SIM)$/i.test(String(r[13])),
        pausadoEm: r[14] instanceof Date ? dataHora_(r[14]) : String(r[14] || '')
      };
    })
    .filter(function (c) { return RE_EMAIL_.test(c.email); });
}

function corretorPorEmail_(email) {
  email = String(email || '').trim().toLowerCase();
  return listarRodizio_().filter(function (c) { return c.email === email; })[0] || null;
}

// Da vez (sem gravar): o 1º ativo da fila (agenda por corretor: com acesso
// liberado e sem a marca "recebeu direto").
function proximoDaVez_(lista) {
  if (painelLigado_()) return escolherNaFila_(null, true, lista);
  return (lista || listarRodizio_()).filter(function (c) { return c.ativo && !c.pausado; })[0] || null;
}

// Pega o da vez e o manda para o fim da fila (chamar dentro do lock).
function sortearCorretor_() {
  if (painelLigado_()) return escolherNaFila_(null);
  var lista = listarRodizio_();
  var c = proximoDaVez_(lista);
  if (!c) return null;
  c.ultimoClienteEm = dataHora_(new Date());
  gravarFila_(lista.filter(function (x) { return x.email !== c.email; }).concat([c]));
  return c;
}

// Regrava a aba RODIZIO na ordem da fila.
function gravarFila_(lista) {
  var aba = abaRodizio_();
  var ultima = aba.getLastRow();
  if (ultima >= 2) aba.getRange(2, 1, ultima - 1, CAB_RODIZIO.length).clearContent();
  if (!lista.length) return;
  var agora = dataHora_(new Date());
  aba.getRange(2, 1, lista.length, CAB_RODIZIO.length).setValues(lista.map(function (c) {
    return [celulaSegura_(c.nome), "'" + c.telefone, celulaSegura_(c.email), c.ativo ? 'SIM' : 'NÃO', c.atualizadoEm || agora, c.ultimoClienteEm || '',
      "'" + (c.creci || ''), c.acesso || ACESSO.PENDENTE, c.conviteEnviadoEm || '', c.senhaCriadaEm || '', c.ultimoAcessoEm || '',
      c.recebeuDireto ? 'SIM' : '', c.padraoSemanal ? JSON.stringify(c.padraoSemanal) : '', c.pausado ? 'SIM' : '', c.pausadoEm || ''];
  }));
}

function admRodizio_() {
  var lista = listarRodizio_();
  var prox = proximoDaVez_(lista);
  return { ok: true, corretores: lista.map(function (c) { var o = {}; Object.keys(c).forEach(function (k) { if (k !== 'padraoSemanal') o[k] = c[k]; }); return o; }),
    proximo: prox ? prox.nome : '', painel: statusPainelAdm_(lista) };
}

function admSalvarRodizio_(lista) {
  if (!Array.isArray(lista)) return { ok: false, erro: 'dados_invalidos' };
  var vistos = {}, limpos = [];
  for (var i = 0; i < lista.length; i++) {
    var d = lista[i] || {};
    var email = String(d.email || '').trim().toLowerCase();
    var nome = texto_(d.nome, 80);
    var fone = String(d.telefone || '').replace(/[^\d()+\s-]/g, '').trim().slice(0, 25);
    if (!email && !nome && !fone) continue;
    if (!nome) return { ok: false, erro: 'nome_obrigatorio', email: email };
    if (!RE_EMAIL_.test(email) || email.length > 120) return { ok: false, erro: 'email_invalido', email: email || nome };
    if (fone.replace(/\D/g, '').length < 10) return { ok: false, erro: 'fone_invalido', email: nome };
    if (vistos[email]) return { ok: false, erro: 'email_repetido', email: email };
    vistos[email] = true;
    limpos.push({ nome: nome, telefone: fone, email: email, ativo: d.ativo !== false, creci: String(d.creci || '').replace(/[^\w\s\/.-]/g, '').trim().slice(0, 20) });
  }
  if (limpos.length > MAX_RODIZIO) return { ok: false, erro: 'limite', max: MAX_RODIZIO };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  try {
    // A fila é do sistema: quem já estava mantém a posição atual (mesmo que a
    // tela esteja desatualizada) e corretor novo entra no fim.
    var agora = dataHora_(new Date());
    var novos = {};
    limpos.forEach(function (c) { novos[c.email] = c; });
    var fila = [];
    listarRodizio_().forEach(function (x) {
      var c = novos[x.email];
      if (!c) return; // removido
      // Dados do sistema (acesso, convite, marca do rodízio, padrão de horários) não vêm da tela.
      ['ultimoClienteEm', 'acesso', 'conviteEnviadoEm', 'senhaCriadaEm', 'ultimoAcessoEm', 'recebeuDireto', 'padraoSemanal', 'pausado', 'pausadoEm'].forEach(function (k) { c[k] = x[k]; });
      c.atualizadoEm = agora;
      fila.push(c); delete novos[x.email];
    });
    limpos.forEach(function (c) { if (novos[c.email]) { c.atualizadoEm = agora; c.acesso = ACESSO.PENDENTE; fila.push(c); } });
    // Quem saiu da lista perde o acesso ao painel na hora.
    var antes = {};
    listarRodizio_().forEach(function (x) { antes[x.email] = x; });
    limpos.forEach(function (c) {
      var x = antes[c.email];
      if (x && x.ativo !== c.ativo) registrarAcao_('ADM', 'adm', c.ativo ? 'gestao_ativou' : 'gestao_desativou', '', '', c.email);
    });
    var manter = {};
    limpos.forEach(function (c) { manter[c.email] = true; });
    listarRodizio_().forEach(function (x) { if (!manter[x.email]) apagarAcesso_(x.email); });
    gravarFila_(fila);
    registrarAcao_('ADM', 'adm', 'rodizio_salvar', '', '', fila.length + ' corretores');
  } finally {
    lock.releaseLock();
  }
  return admRodizio_();
}

// ── Agendamento ↔ corretor ──────────────────────────────────────

function linhaAgendamento_(aba, campo, valor) {
  var ultima = aba.getLastRow();
  if (ultima < 2 || !valor) return 0;
  var col = CAB_AGENDAMENTOS.indexOf(campo) + 1;
  var vals = aba.getRange(2, col, ultima - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) if (String(vals[i][0]) === String(valor)) return i + 2;
  return 0;
}
function lerAgendamento_(aba, linha) {
  var r = aba.getRange(linha, 1, 1, CAB_AGENDAMENTOS.length).getValues()[0];
  var o = {};
  CAB_AGENDAMENTOS.forEach(function (col, i) { o[col] = r[i] instanceof Date ? dataHora_(r[i]) : r[i]; });
  o.data = dataTexto_(r[1]); o.hora = horaTexto_(r[2]);
  return o;
}
function gravarAgendamento_(aba, linha, campos) {
  Object.keys(campos).forEach(function (col) {
    aba.getRange(linha, CAB_AGENDAMENTOS.indexOf(col) + 1).setValue(campos[col]);
  });
}
function novaChaveRelatorio_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40); }
function camposCorretor_(c) {
  return c ? { corretor: celulaSegura_(c.nome), corretorEmail: c.email, corretorFone: "'" + c.telefone } : { corretor: '', corretorEmail: '', corretorFone: '' };
}

function admReenviarPedido_(id) {
  var r = pedirRelatorio_(id, false);
  return r.ok ? { ok: true, para: r.para } : r;
}

// E-mail ao corretor pedindo o RELATÓRIO DA VISITA (link com chave única).
// Sem corretor (rodízio vazio): vai para a gestão encaminhar.
function pedirRelatorio_(id, lembrete) {
  var aba = abaAgendamentos_();
  var linha = linhaAgendamento_(aba, 'idAgendamento', id);
  if (!linha) return { ok: false, erro: 'agendamento_nao_encontrado' };
  var a = garantirChaveCorretor_(aba, linha, lerAgendamento_(aba, linha));
  var campos = {};
  var link = CONFIG.SITE + '/relatorio/?k=' + a.chaveRelatorio;
  var para = a.corretorEmail || emailGestao_();
  var e = escaparHtml_;
  var quando = quandoVisita_(a);
  var cliente = primeiroNome_(a.nome);
  var titulo = tituloImovel_(a.imovel);
  var assunto = (lembrete ? 'LEMBRETE: ' : '') + 'RELATÓRIO DA VISITA — ' + cliente + ' · ' + a.data.split('-').reverse().slice(0, 2).join('/') + ' ' + a.hora;
  var semCorretor = !a.corretorEmail;
  var html =
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#262626;">' +
      '<div style="background:#404040;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0;border-bottom:3px solid #EF6236;">' +
        '<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#ffb59c;">' + (lembrete ? 'Lembrete · ' : '') + 'Relatório da visita pendente</div>' +
        '<div style="font-size:18px;font-weight:bold;margin-top:2px;">Como foi a visita com ' + e(cliente) + '?</div>' +
      '</div>' +
      '<div style="border:1px solid #e2e2e2;border-top:none;padding:20px;border-radius:0 0 8px 8px;">' +
        (semCorretor ? '<p style="background:#fff1ec;color:#C2431B;padding:10px;border-radius:6px;margin:0 0 12px;">Nenhum corretor ativo no rodízio: encaminhe este e-mail para quem fez a visita (ou cadastre o rodízio no ADM).</p>' : '') +
        '<p style="margin:0 0 12px;">Olá' + (a.corretor ? ', ' + e(primeiroNome_(a.corretor)) : '') + '! A visita abaixo foi marcada como <b>realizada</b>. ' +
          'Conte como foi: leva 2 minutos, dá para escrever ou gravar um áudio pelo celular.</p>' +
        '<p style="margin:0 0 16px;background:#f7f7f7;padding:10px 12px;border-radius:6px;line-height:1.5;">' +
          '<b>Cliente:</b> ' + e(cliente) + '<br><b>Quando:</b> ' + e(quando) + '<br><b>Imóvel:</b> ' + e(a.imovel) + (titulo ? ' — ' + e(titulo) : '') + '</p>' +
        '<a href="' + e(link) + '" style="display:block;text-align:center;background:#EF6236;color:#fff;font-weight:bold;text-decoration:none;padding:14px;border-radius:8px;font-size:16px;">FAZER O RELATÓRIO DA VISITA</a>' +
        '<p style="font-size:12px;color:#888;margin:14px 0 0;">Depois de salvar, o MAX analisa a visita e manda a análise por e-mail para você e para a equipe. ' +
          'Este link é só desta visita: não encaminhe para o cliente.</p>' +
      '</div></div>';
  GmailApp.sendEmail(para, assunto,
    'A visita com ' + cliente + ' (' + quando + ', imóvel ' + a.imovel + ') foi marcada como realizada.\nFaça o RELATÓRIO DA VISITA: ' + link,
    { htmlBody: html, name: CONFIG.REMETENTE_NOME });
  campos[lembrete ? 'relatorioLembreteEm' : 'relatorioPedidoEm'] = dataHora_(new Date());
  gravarAgendamento_(aba, linha, campos);
  return { ok: true, para: para };
}

// Teste diário: lembra 1 vez o corretor que ainda não fez o relatório.
function lembrarRelatoriosPendentes_() {
  var feitos = mapaRelatorios_();
  var limite = Date.now() - RELATORIO_LEMBRETE_HORAS * 3600000;
  listarAgendamentos_().forEach(function (a) {
    if (a.status !== STATUS_AG.REALIZADO || feitos[a.idAgendamento] || !a.relatorioPedidoEm || a.relatorioLembreteEm) return;
    var t = dataHoraParaMs_(a.relatorioPedidoEm);
    if (t && t < limite) {
      try { pedirRelatorio_(a.idAgendamento, true); } catch (err) { console.error('Lembrete relatório ' + a.idAgendamento + ': ' + err); }
    }
  });
}
// "dd/MM/yyyy HH:mm:ss" → ms (horário de Brasília, -03:00).
function dataHoraParaMs_(s) {
  var m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/);
  return m ? new Date(m[3] + '-' + m[2] + '-' + m[1] + 'T' + m[4] + ':' + m[5] + ':00-03:00').getTime() : 0;
}

// ── Confirmação da visita pelo corretor ────────────────────────
// Visita CONFIRMADA: 1 h depois do dia/horário marcado, o corretor da visita
// recebe e-mail com "VISITA REALIZADA" / "NÃO REALIZADA" (página
// /visita/?k=chave). Realizada → status REALIZADO e, em seguida, o e-mail do
// RELATÓRIO DA VISITA. Não realizada → CANCELADO. Sem resposta: lembrete
// todo dia às 9 h, por até 6 dias seguidos. Para assim que houver resposta
// (ou se o ADM marcar o resultado à mão). Roda no gatilho de 5 min.
var CONFIRMACAO = { HORAS_DEPOIS: 1, HORA_LEMBRETE: 9, MAX_LEMBRETES: 6 };

function inicioVisitaMs_(a) {
  if (!RE_DATA_.test(a.data) || !RE_HORA_.test(a.hora)) return 0;
  return new Date(a.data + 'T' + a.hora + ':00-03:00').getTime(); // Brasília (sem horário de verão)
}

function processarConfirmacoes_() {
  var agora = new Date();
  var hoje = Utilities.formatDate(agora, CONFIG.TZ, 'yyyy-MM-dd');
  var horaAgora = Number(Utilities.formatDate(agora, CONFIG.TZ, 'H'));
  listarAgendamentos_().forEach(function (a) {
    if (a.status !== STATUS_AG.CONFIRMADO) return;
    try {
      if (!a.confirmacaoPedidaEm) {
        var t = inicioVisitaMs_(a);
        if (t && agora.getTime() >= t + CONFIRMACAO.HORAS_DEPOIS * 3600000) pedirConfirmacaoVisita_(a.idAgendamento, false);
        return;
      }
      var lembretes = Number(a.confirmacaoLembretes) || 0;
      var ultimoDia = String(a.confirmacaoUltimoEm || a.confirmacaoPedidaEm).replace(/^(\d{2})\/(\d{2})\/(\d{4}).*$/, '$3-$2-$1');
      if (horaAgora === CONFIRMACAO.HORA_LEMBRETE && lembretes < CONFIRMACAO.MAX_LEMBRETES && ultimoDia < hoje) {
        pedirConfirmacaoVisita_(a.idAgendamento, true);
      }
    } catch (err) { console.error('Confirmação ' + a.idAgendamento + ': ' + err); }
  });
}

function garantirChaveCorretor_(aba, linha, a) {
  var campos = {};
  if (!a.chaveRelatorio) a.chaveRelatorio = campos.chaveRelatorio = novaChaveRelatorio_();
  if (!a.corretorEmail) {
    var lock = LockService.getScriptLock();
    if (lock.tryLock(20000)) {
      try { var c = sortearCorretor_(); if (c) { var cc = camposCorretor_(c); Object.keys(cc).forEach(function (k) { campos[k] = cc[k]; }); a.corretor = c.nome; a.corretorEmail = c.email; } }
      finally { lock.releaseLock(); }
    }
  }
  if (Object.keys(campos).length) gravarAgendamento_(aba, linha, campos);
  return a;
}

function quandoVisita_(a) {
  return DIAS_SEMANA_LONGO[Number(Utilities.formatDate(new Date(a.data + 'T12:00:00'), CONFIG.TZ, 'u'))] + ', ' +
    a.data.split('-').reverse().join('/') + ' às ' + a.hora;
}

function pedirConfirmacaoVisita_(id, lembrete) {
  var aba = abaAgendamentos_();
  var linha = linhaAgendamento_(aba, 'idAgendamento', id);
  if (!linha) return { ok: false, erro: 'agendamento_nao_encontrado' };
  var a = garantirChaveCorretor_(aba, linha, lerAgendamento_(aba, linha));
  if (a.status !== STATUS_AG.CONFIRMADO) return { ok: false, erro: 'status_ja_definido' };
  var lembretes = Number(a.confirmacaoLembretes) || 0;
  var base = CONFIG.SITE + '/visita/?k=' + a.chaveRelatorio;
  var para = a.corretorEmail || emailGestao_();
  var e = escaparHtml_;
  var cliente = primeiroNome_(a.nome);
  var titulo = tituloImovel_(a.imovel);
  var quando = quandoVisita_(a);
  var assunto = (lembrete ? 'LEMBRETE ' + (lembretes + 1) + '/' + CONFIRMACAO.MAX_LEMBRETES + ': ' : '') +
    'A visita com ' + cliente + ' aconteceu? · ' + a.data.split('-').reverse().slice(0, 2).join('/') + ' ' + a.hora;
  var botao = function (url, txt, cor) {
    return '<a href="' + e(url) + '" style="display:block;text-align:center;background:' + cor + ';color:#fff;font-weight:bold;text-decoration:none;padding:16px;border-radius:8px;font-size:17px;margin:0 0 10px;letter-spacing:.03em;">' + txt + '</a>';
  };
  var html =
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#262626;">' +
      '<div style="background:#404040;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0;border-bottom:3px solid #EF6236;">' +
        '<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#ffb59c;">' + (lembrete ? 'Lembrete · ' : '') + 'Confirme a visita</div>' +
        '<div style="font-size:18px;font-weight:bold;margin-top:2px;">A visita com ' + e(cliente) + ' foi realizada?</div>' +
      '</div>' +
      '<div style="border:1px solid #e2e2e2;border-top:none;padding:20px;border-radius:0 0 8px 8px;">' +
        (!a.corretorEmail ? '<p style="background:#fff1ec;color:#C2431B;padding:10px;border-radius:6px;margin:0 0 12px;">Nenhum corretor ativo no rodízio: encaminhe para quem fez a visita (ou cadastre o rodízio no ADM).</p>' : '') +
        '<p style="margin:0 0 12px;">Olá' + (a.corretor ? ', ' + e(primeiroNome_(a.corretor)) : '') + '! Toque em uma opção para atualizar a agenda:</p>' +
        '<p style="margin:0 0 16px;background:#f7f7f7;padding:10px 12px;border-radius:6px;line-height:1.5;">' +
          '<b>Cliente:</b> ' + e(cliente) + '<br><b>Quando:</b> ' + e(quando) + '<br><b>Imóvel:</b> ' + e(a.imovel) + (titulo ? ' — ' + e(titulo) : '') + '</p>' +
        botao(base + '&r=realizada', '✓ VISITA REALIZADA', '#1f9d63') +
        botao(base + '&r=nao', '✕ NÃO REALIZADA', '#c0392b') +
        '<p style="font-size:12px;color:#888;margin:14px 0 0;">Realizada: em seguida chega o pedido do RELATÓRIO DA VISITA. Não realizada: a visita fica como cancelada. ' +
          'Enquanto não houver resposta, este pedido é repetido às 9 h por até ' + CONFIRMACAO.MAX_LEMBRETES + ' dias.</p>' +
      '</div></div>';
  GmailApp.sendEmail(para, assunto,
    'A visita com ' + cliente + ' (' + quando + ', imóvel ' + a.imovel + ') foi realizada?\nVISITA REALIZADA: ' + base + '&r=realizada\nNÃO REALIZADA: ' + base + '&r=nao',
    { htmlBody: html, name: CONFIG.REMETENTE_NOME });
  var agora = dataHora_(new Date());
  gravarAgendamento_(aba, linha, lembrete
    ? { confirmacaoLembretes: lembretes + 1, confirmacaoUltimoEm: agora }
    : { confirmacaoPedidaEm: agora, confirmacaoUltimoEm: agora, confirmacaoLembretes: 0 });
  return { ok: true, para: para };
}

// Página /visita/?k=chave: dados da visita e resposta do corretor.
function visitaInfo_(a) {
  var titulo = tituloImovel_(a.imovel);
  return { ok: true, visita: { data: a.data, hora: a.hora, status: a.status, nome: primeiroNome_(a.nome), imovel: a.imovel,
    tituloImovel: titulo, corretor: String(a.corretor || '').replace(/^'/, ''), relatorioFeito: !!mapaRelatorios_()[a.idAgendamento] } };
}

function visitaResponder_(a, resultado) {
  var status = resultado === 'realizada' ? STATUS_AG.REALIZADO : resultado === 'nao' ? STATUS_AG.CANCELADO : '';
  if (!status) return { ok: false, erro: 'resposta_invalida' };
  if (a.status === status) return visitaInfo_(a); // clique repetido
  if (a.status !== STATUS_AG.CONFIRMADO && a.status !== STATUS_AG.SOLICITADO) return { ok: false, erro: 'status_ja_definido', status: a.status };
  var r = admStatusAgendamento_(a.idAgendamento, status);
  if (!r.ok) return r;
  var aba = abaAgendamentos_();
  var linha = linhaAgendamento_(aba, 'idAgendamento', a.idAgendamento);
  if (linha) gravarAgendamento_(aba, linha, { respostaCorretorEm: dataHora_(new Date()) });
  var info = visitaInfo_(agendamentoPorId_(a.idAgendamento));
  info.pedidoRelatorio = r.pedido || null;
  return info;
}

// ── Painel de corretores (ADM → aba "Corretores") ───────────────
// Por corretor do rodízio: atendimentos (cadastros da vez), e-mails recebidos,
// visitas, confirmações e relatórios da visita. "Assertividade" (0–100) mede o
// uso da ferramenta, principalmente do relatório:
//   40% relatórios feitos / visitas realizadas
//   30% qualidade média do relatório (relato, botões e notas preenchidos)
//   15% relatórios feitos em até 24 h depois da visita
//   15% confirmações respondidas sem precisar de lembrete

function qualidadeRelatorio_(r) {
  var palavras = String(r.relato || '').trim().split(/\s+/).filter(String).length;
  var notas = OPCOES_RELATORIO_.notas.filter(function (n) { return Number(r[n.campo]) > 0; }).length;
  var pts = 0;
  pts += palavras >= 60 ? 30 : palavras >= 25 ? 20 : palavras >= 8 ? 10 : 0;
  if (r.temperatura) pts += 10;
  if (r.reacao) pts += 10;
  if (r.quemFoi) pts += 10;
  if (r.agradou || r.naoAgradou || r.objecoes) pts += 15;
  if (r.proximoPasso) pts += 10;
  pts += notas >= 4 ? 15 : notas >= 2 ? 8 : 0;
  return { pontos: pts, palavras: palavras, notas: notas };
}

function admCorretores_(dias) {
  dias = [7, 30, 90].indexOf(Number(dias)) >= 0 ? Number(dias) : 0; // 0 = tudo
  var desde = dias ? Date.now() - dias * 86400000 : 0;
  var porEmail = {};
  var pegar = function (email, nome) {
    email = String(email || '').trim().toLowerCase();
    if (!email) return null;
    if (!porEmail[email]) porEmail[email] = {
      nome: nome || email, email: email, ativo: false, noRodizio: false,
      atendimentos: 0, emails: 0, visitas: 0, confirmadas: 0, realizadas: 0, canceladas: 0,
      confirmacoesPedidas: 0, confirmacoesRespondidas: 0, semLembrete: 0, lembretes: 0,
      relatorios: 0, relatorios24h: 0, comAudio: 0, palavras: 0, qualidade: 0, chance: 0, comChance: 0,
      temperatura: {}, objecoes: {}, proximoPasso: {}
    };
    if (nome && porEmail[email].nome === email) porEmail[email].nome = nome;
    return porEmail[email];
  };
  listarRodizio_().forEach(function (c) { var x = pegar(c.email, c.nome); x.ativo = c.ativo && !c.pausado; x.noRodizio = true; });

  // Cadastros (atendimentos): e-mail do cadastro + dossiê.
  var abaC = abaCadastros_();
  var ultima = abaC.getLastRow();
  if (ultima >= 2) {
    var col = function (n) { return CAB_CADASTROS.indexOf(n); };
    abaC.getRange(2, 1, ultima - 1, CAB_CADASTROS.length).getValues().forEach(function (r) {
      var t = Number(r[col('recebidoTimestamp')]) || 0;
      if (desde && t && t < desde) return;
      var x = pegar(r[col('corretorEmail')], String(r[col('corretor')] || '').replace(/^'/, ''));
      if (!x) return;
      x.atendimentos++;
      if (r[col('emailEnviadoEm')]) x.emails++;
      if (r[col('status')] === STATUS.DOSSIE_OK) x.emails++;
    });
  }

  var relPorAg = {};
  try { lerRelatorios_().forEach(function (r) { relPorAg[r.idAgendamento] = r; }); } catch (e) { /* sem aba */ }

  listarAgendamentos_().forEach(function (a) {
    var t = inicioVisitaMs_(a);
    if (desde && t && t < desde) return;
    var x = pegar(a.corretorEmail, String(a.corretor || '').replace(/^'/, ''));
    if (!x) return;
    x.visitas++;
    if (a.status === STATUS_AG.CONFIRMADO) x.confirmadas++;
    if (a.status === STATUS_AG.CANCELADO) x.canceladas++;
    var lemb = Number(a.confirmacaoLembretes) || 0;
    if (a.confirmacaoPedidaEm) {
      x.confirmacoesPedidas++; x.emails += 1 + lemb; x.lembretes += lemb;
      if (a.respostaCorretorEm) { x.confirmacoesRespondidas++; if (!lemb) x.semLembrete++; }
    }
    if (a.relatorioPedidoEm) x.emails++;
    if (a.relatorioLembreteEm) { x.emails++; x.lembretes++; }
    if (a.status !== STATUS_AG.REALIZADO) return;
    x.realizadas++;
    var r = relPorAg[a.idAgendamento];
    if (!r) return;
    x.relatorios++;
    if (r.status === STATUS_REL.ANALISE_OK) x.emails++; // análise do MAX
    var q = qualidadeRelatorio_(r);
    x.qualidade += q.pontos; x.palavras += q.palavras;
    if (r.relatoPorAudio === 'SIM' || r.relatoPorAudio === true) x.comAudio++;
    var salvo = dataHoraParaMs_(r.salvoEm);
    if (t && salvo && salvo - t <= 24 * 3600000) x.relatorios24h++;
    var ch = Number(r.chanceFechamento);
    if (r.chanceFechamento !== '' && isFinite(ch)) { x.chance += ch; x.comChance++; }
    var soma = function (obj, v) { if (v) obj[v] = (obj[v] || 0) + 1; };
    soma(x.temperatura, String(r.temperatura || '').split(':')[0]);
    soma(x.proximoPasso, r.proximoPasso);
    listaCelula_(r.objecoes).forEach(function (o) { soma(x.objecoes, o); });
  });

  var pct = function (a, b) { return b ? Math.round(a / b * 100) : null; };
  var topo = function (obj, n) {
    return Object.keys(obj).map(function (k) { return { rotulo: k, n: obj[k] }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, n);
  };
  var lista = Object.keys(porEmail).map(function (k) {
    var x = porEmail[k];
    var taxaRel = pct(x.relatorios, x.realizadas);
    var qualidade = x.relatorios ? Math.round(x.qualidade / x.relatorios) : null;
    var rapidez = pct(x.relatorios24h, x.relatorios);
    var semLemb = pct(x.semLembrete, x.confirmacoesPedidas);
    var partes = [[taxaRel, 40], [qualidade, 30], [rapidez, 15], [semLemb, 15]].filter(function (p) { return p[0] !== null; });
    var peso = partes.reduce(function (s, p) { return s + p[1]; }, 0);
    var assert = x.realizadas && peso ? Math.round(partes.reduce(function (s, p) { return s + p[0] * p[1]; }, 0) / peso) : null;
    return {
      nome: x.nome, email: x.email, ativo: x.ativo, noRodizio: x.noRodizio,
      atendimentos: x.atendimentos, emails: x.emails, visitas: x.visitas, confirmadas: x.confirmadas,
      realizadas: x.realizadas, canceladas: x.canceladas,
      confirmacoesPedidas: x.confirmacoesPedidas, confirmacoesRespondidas: x.confirmacoesRespondidas, lembretes: x.lembretes,
      relatorios: x.relatorios, taxaRelatorio: taxaRel, qualidade: qualidade, relatorios24h: rapidez, semLembrete: semLemb,
      comAudio: pct(x.comAudio, x.relatorios), palavrasMedia: x.relatorios ? Math.round(x.palavras / x.relatorios) : null,
      chanceMedia: x.comChance ? Math.round(x.chance / x.comChance) : null,
      assertividade: assert,
      temperatura: topo(x.temperatura, 3), objecoes: topo(x.objecoes, 3), proximoPasso: topo(x.proximoPasso, 2)
    };
  }).sort(function (a, b) {
    return (b.assertividade === null ? -1 : b.assertividade) - (a.assertividade === null ? -1 : a.assertividade) || b.atendimentos - a.atendimentos;
  });
  return { ok: true, dias: dias, corretores: lista };
}

// ── Página pública do relatório (/relatorio/?k=chave) ───────────

function agendamentoPorChave_(chave) {
  chave = String(chave || '');
  if (!/^[a-f0-9]{32,64}$/.test(chave)) return null;
  var lista = listarAgendamentos_();
  for (var i = 0; i < lista.length; i++) if (String(lista[i].chaveRelatorio) === chave) return lista[i];
  return null;
}

function rotaRelatorio_(d) {
  var a = agendamentoPorChave_(d.chave);
  if (!a) return { ok: false, erro: 'link_invalido' };
  var bloqueio = exigeLoginCorretor_(d, a.corretorEmail);
  if (bloqueio) return bloqueio;
  if (d.acao === 'relatorio_visita_responder' || d.acao === 'relatorio_salvar') registrarAcao_(a.corretorEmail || 'link', 'corretor', d.acao === 'relatorio_salvar' ? 'relatorio_salvo' : 'visita_' + String(d.resultado || ''), a.idAgendamento, a.idCadastro, '');
  if (d.acao === 'relatorio_abrir') return admRelatorio_(a.idAgendamento);
  if (d.acao === 'relatorio_visita') return visitaInfo_(a);
  if (d.acao === 'relatorio_visita_responder') return visitaResponder_(a, String(d.resultado || ''));
  if (d.acao === 'relatorio_salvar') return admSalvarRelatorio_(a.idAgendamento, d.relatorio);
  if (d.acao === 'relatorio_audio') return admTranscreverAudio_(d);
  return { ok: false, erro: 'acao_desconhecida' };
}

// ═══════════════════════════════════════════════════════════════
// RELATÓRIO DA VISITA (link do e-mail do corretor → /relatorio/?k=chave)
// ═══════════════════════════════════════════════════════════════
// Fecha o ciclo pós-visita: o corretor conta como foi (texto digitado ou
// áudio transcrito pela OpenAI), marca feedbacks rápidos e dá notas ao
// cliente. Ao salvar, a linha vai para a aba RELATORIOS_VISITA com status
// PENDENTE_IA; o gatilho de 5 min (processarPendencias) chama o MAX
// ("ANALISAR VISITA" do estudo de inteligência comercial), gera o PDF
// "Análise da visita" no Drive (pasta dos dossiês) e manda por e-mail para os
// destinatários ativos. Salvar de novo o mesmo relatório refaz a análise.
// PRIVACIDADE: o MAX recebe o relato com nome, telefones e e-mails mascarados.
// O áudio, para ser transcrito, vai inteiro para a OpenAI e não é guardado.

var ABA_RELATORIOS = 'RELATORIOS_VISITA';
var CAB_RELATORIOS = ['idAgendamento', 'idCadastro', 'dataVisita', 'horaVisita', 'imovel', 'codImobzi', 'corretor',
  'salvoEm', 'vezesSalvo', 'status', 'tentativasIA', 'relato', 'relatoPorAudio', 'temperatura', 'reacao', 'quemFoi',
  'agradou', 'naoAgradou', 'objecoes', 'proximoPasso', 'notaInteresse', 'notaChance', 'notaClareza', 'notaFinanceiro',
  'notaDecisao', 'analiseEm', 'chanceFechamento', 'resumoAnalise', 'analise', 'analisePdfUrl', 'ultimoErro',
  'notaMaxAntes', 'notaMaxPosVisita', 'temperaturaPosVisita',
  // "Na visita, o cliente pareceu mais…" (3º sinal do Grupo de Gatilho de Origem)
  'pareceuMais',
  // "Os cards ajudaram?" (JSON [{tipo, titulo, resposta}]) — volta para o MAX e para o ADM
  'cardsAjudaram'];
var STATUS_REL = { PENDENTE_IA: 'PENDENTE_IA', ANALISE_OK: 'ANALISE_OK', ERRO_IA: 'ERRO_IA' };
var RELATORIO = {
  MAX_RELATO: 8000,
  MAX_AUDIO_BYTES: 15 * 1024 * 1024,
  TRANSCRICAO_URL: 'https://api.openai.com/v1/audio/transcriptions',
  TRANSCRICAO_PADRAO: 'gpt-4o-mini-transcribe', // OPENAI_TRANSCRICAO nas Propriedades troca o modelo
  TRANSCRICAO_RESERVA: 'whisper-1'
};

// Opções dos botões de feedback rápido (o ADM desenha a partir daqui).
var OPCOES_RELATORIO_ = {
  temperatura: ['Quente: quer avançar', 'Morno: gostou, mas tem dúvidas', 'Frio: sem interesse agora'],
  reacao: ['Amou o imóvel', 'Gostou', 'Ficou indiferente', 'Não gostou'],
  quemFoi: ['Foi sozinho(a)', 'Cônjuge / parceiro(a)', 'Filhos', 'Pais', 'Amigo(a) ou parente', 'Outra pessoa que decide junto'],
  caracteristicas: ['Localização', 'Planta / distribuição', 'Tamanho', 'Acabamento', 'Lazer / condomínio', 'Vista / sol',
    'Segurança', 'Vagas', 'Cozinha', 'Quartos / suítes', 'Estado de conservação', 'Preço'],
  objecoes: ['Preço alto', 'Entrada / financiamento', 'Planta ou tamanho', 'Localização / distância', 'Garagem, quartos ou cozinha',
    'Não se identificou com o imóvel', 'Família precisa ver ou discorda', 'Documentação / negociação'],
  proximoPasso: ['Vai fazer proposta', 'Quer simular financiamento', 'Quer ver outros imóveis', 'Vai voltar com a família',
    'Vai pensar e dar retorno', 'Sem interesse por agora'],
  // Ordem = GGO 1 a 4 (o corretor não vê grupo nem teoria: só descreve o que percebeu).
  pareceuMais: ['Objetivo, quer resolver rápido', 'Detalhista, quer conferir tudo', 'Calmo, no ritmo dele', 'Animado, ligado nos ambientes'],
  cardsAjudaram: ['Ajudou', 'Em parte', 'Não ajudou'],
  notas: [
    { campo: 'notaInteresse', rotulo: 'Interesse no imóvel visitado' },
    { campo: 'notaChance', rotulo: 'Chance de comprar (com a gente)' },
    { campo: 'notaClareza', rotulo: 'Clareza sobre o que quer' },
    { campo: 'notaFinanceiro', rotulo: 'Condição financeira percebida' },
    { campo: 'notaDecisao', rotulo: 'Poder de decisão (decide sem depender de outros)' }
  ]
};

function abaRelatorios_() {
  var ss = planilha_();
  var aba = ss.getSheetByName(ABA_RELATORIOS);
  if (!aba) {
    aba = ss.insertSheet(ABA_RELATORIOS);
    aba.getRange(1, 1, 1, CAB_RELATORIOS.length).setValues([CAB_RELATORIOS])
      .setFontWeight('bold').setBackground('#0f766e').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  } else if (aba.getLastColumn() < CAB_RELATORIOS.length) {
    if (aba.getMaxColumns() < CAB_RELATORIOS.length) aba.insertColumnsAfter(aba.getMaxColumns(), CAB_RELATORIOS.length - aba.getMaxColumns());
    aba.getRange(1, 1, 1, CAB_RELATORIOS.length).setValues([CAB_RELATORIOS]);
  }
  return aba;
}

function lerRelatorios_() {
  var aba = abaRelatorios_();
  var ultima = aba.getLastRow();
  if (ultima < 2) return [];
  return aba.getRange(2, 1, ultima - 1, CAB_RELATORIOS.length).getValues().map(function (r, i) {
    var o = { _linha: i + 2 };
    CAB_RELATORIOS.forEach(function (col, j) { o[col] = r[j] instanceof Date ? dataHora_(r[j]) : r[j]; });
    return o;
  }).filter(function (o) { return o.idAgendamento; });
}

function gravarRelatorio_(aba, linha, campos) {
  Object.keys(campos).forEach(function (col) {
    var j = CAB_RELATORIOS.indexOf(col);
    if (j >= 0) aba.getRange(linha, j + 1).setValue(celulaSegura_(campos[col]));
  });
}

// Status do relatório de cada agendamento (para o ADM mostrar no histórico).
function mapaRelatorios_() {
  var mapa = {};
  try {
    lerRelatorios_().forEach(function (r) { mapa[r.idAgendamento] = { status: r.status, salvoEm: r.salvoEm, analiseEm: r.analiseEm }; });
  } catch (err) { console.error('RELATORIOS: ' + err); }
  return mapa;
}

function agendamentoPorId_(id) {
  var lista = listarAgendamentos_();
  for (var i = 0; i < lista.length; i++) if (String(lista[i].idAgendamento) === String(id)) return lista[i];
  return null;
}

function tituloImovel_(codigo) {
  var im = listarPortfolio_().filter(function (x) { return String(x.idImovel) === String(codigo); })[0];
  return im ? String(im.titulo || '') : '';
}

// adm_relatorio: dados da visita (reduzidos, como na agenda) + relatório já salvo + opções.
function admRelatorio_(idAgendamento) {
  var a = agendamentoPorId_(idAgendamento);
  if (!a) return { ok: false, erro: 'agendamento_nao_encontrado' };
  var r = lerRelatorios_().filter(function (x) { return String(x.idAgendamento) === String(idAgendamento); })[0] || null;
  var relatorio = null;
  if (r) {
    relatorio = { corretor: r.corretor, relato: r.relato, relatoPorAudio: r.relatoPorAudio === true || r.relatoPorAudio === 'SIM',
      temperatura: r.temperatura, reacao: r.reacao, proximoPasso: r.proximoPasso, pareceuMais: r.pareceuMais || '', salvoEm: r.salvoEm, status: r.status,
      analiseEm: r.analiseEm, quemFoi: listaCelula_(r.quemFoi), agradou: listaCelula_(r.agradou),
      naoAgradou: listaCelula_(r.naoAgradou), objecoes: listaCelula_(r.objecoes), notas: {},
      cardsAjudaram: lerJson_(r.cardsAjudaram, []) };
    OPCOES_RELATORIO_.notas.forEach(function (n) { relatorio.notas[n.campo] = Number(r[n.campo]) || 0; });
  }
  return {
    ok: true,
    visita: { idAgendamento: a.idAgendamento, idCadastro: a.idCadastro, data: a.data, hora: a.hora, status: a.status,
      nome: primeiroNome_(a.nome), imovel: a.imovel, codImobzi: a.codImobzi, tituloImovel: tituloImovel_(a.imovel),
      corretor: String(a.corretor || '').replace(/^'/, '') },
    relatorio: relatorio,
    cards: cardsDoCadastro_(cadastroPorId_(a.idCadastro)),
    opcoes: OPCOES_RELATORIO_,
    transcricao: !!PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY')
  };
}

function listaCelula_(v) { return String(v || '').split(';').map(function (s) { return s.trim(); }).filter(String); }

// Só aceita opções que existem (o que vier diferente é descartado).
function escolhas_(lista, permitidas, max) {
  var vistos = {};
  return (Array.isArray(lista) ? lista : []).map(String).filter(function (x) {
    if (permitidas.indexOf(x) < 0 || vistos[x]) return false;
    vistos[x] = true; return true;
  }).slice(0, max || 20);
}
function escolha_(v, permitidas) { v = String(v || ''); return permitidas.indexOf(v) >= 0 ? v : ''; }

// adm_relatorio_salvar: grava (ou regrava) o relatório e põe na fila do MAX.
function admSalvarRelatorio_(idAgendamento, d) {
  d = d || {};
  var a = agendamentoPorId_(idAgendamento);
  if (!a) return { ok: false, erro: 'agendamento_nao_encontrado' };
  if (a.status !== STATUS_AG.REALIZADO) return { ok: false, erro: 'visita_nao_realizada' };
  var O = OPCOES_RELATORIO_;
  var v = {
    corretor: String(a.corretor || '').replace(/^'/, '') || texto_(d.corretor, 80),
    relato: String(d.relato == null ? '' : d.relato).replace(/\r\n?/g, '\n').trim().slice(0, RELATORIO.MAX_RELATO),
    relatoPorAudio: d.relatoPorAudio ? 'SIM' : 'NÃO',
    temperatura: escolha_(d.temperatura, O.temperatura),
    reacao: escolha_(d.reacao, O.reacao),
    proximoPasso: escolha_(d.proximoPasso, O.proximoPasso),
    quemFoi: escolhas_(d.quemFoi, O.quemFoi).join('; '),
    agradou: escolhas_(d.agradou, O.caracteristicas).join('; '),
    naoAgradou: escolhas_(d.naoAgradou, O.caracteristicas).join('; '),
    objecoes: escolhas_(d.objecoes, O.objecoes).join('; '),
    pareceuMais: escolha_(d.pareceuMais, O.pareceuMais),
    cardsAjudaram: respostasCards_(d.cardsAjudaram, cardsDoCadastro_(cadastroPorId_(a.idCadastro)))
  };
  O.notas.forEach(function (n) {
    var x = Math.round(Number(d.notas && d.notas[n.campo]));
    v[n.campo] = x >= 1 && x <= 5 ? x : '';
  });
  if (v.relato.length < 15 && !v.temperatura && !v.reacao && !v.objecoes && !v.agradou)
    return { ok: false, erro: 'relatorio_vazio' };

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  try {
    var aba = abaRelatorios_();
    var atual = lerRelatorios_().filter(function (x) { return String(x.idAgendamento) === String(idAgendamento); })[0];
    var linha = atual ? atual._linha : aba.getLastRow() + 1;
    var campos = {
      idAgendamento: a.idAgendamento, idCadastro: a.idCadastro, dataVisita: "'" + a.data, horaVisita: "'" + a.hora,
      imovel: a.imovel, codImobzi: a.codImobzi ? celulaImobzi_(String(a.codImobzi)) : '',
      salvoEm: dataHora_(new Date()), vezesSalvo: (atual ? Number(atual.vezesSalvo) || 1 : 0) + 1,
      status: STATUS_REL.PENDENTE_IA, tentativasIA: 0, ultimoErro: ''
    };
    Object.keys(v).forEach(function (k) { campos[k] = v[k]; });
    gravarRelatorio_(aba, linha, campos);
    // 3º sinal do GGO no cadastro (1 a 4, pela ordem das opções).
    if (a.idCadastro) {
      try {
        var abaC = abaCadastros_(), lc = acharLinha_(abaC, 'idCadastro', a.idCadastro);
        if (lc) atualizarCampos_(abaC, lc, { ggoCorretor: v.pareceuMais ? O.pareceuMais.indexOf(v.pareceuMais) + 1 : '' });
      } catch (err) { console.error('GGO corretor: ' + err); }
    }
  } finally {
    lock.releaseLock();
  }
  return { ok: true, salvoEm: dataHora_(new Date()), prazoMin: 10, comCorretor: !!a.corretorEmail };
}

// adm_relatorio_audio: transcreve o áudio gravado no ADM (não guarda o áudio).
function admTranscreverAudio_(d) {
  var chave = PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY');
  if (!chave) return { ok: false, erro: 'sem_chave_openai' };
  var tipo = String(d.tipo || '').split(';')[0].trim().toLowerCase();
  var ext = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'mp4', 'audio/x-m4a': 'm4a', 'audio/m4a': 'm4a',
    'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'video/webm': 'webm', 'video/mp4': 'mp4' }[tipo];
  if (!ext) return { ok: false, erro: 'formato_audio' };
  var bytes;
  try { bytes = Utilities.base64Decode(String(d.base64 || '')); } catch (e) { return { ok: false, erro: 'audio_invalido' }; }
  if (!bytes.length) return { ok: false, erro: 'audio_vazio' };
  if (bytes.length > RELATORIO.MAX_AUDIO_BYTES) return { ok: false, erro: 'audio_grande' };
  var modelo = (PropertiesService.getScriptProperties().getProperty('OPENAI_TRANSCRICAO') || '').trim() || RELATORIO.TRANSCRICAO_PADRAO;
  var tentar = function (m) {
    var resp = UrlFetchApp.fetch(RELATORIO.TRANSCRICAO_URL, {
      method: 'post',
      headers: { Authorization: 'Bearer ' + chave },
      payload: {
        file: Utilities.newBlob(bytes, tipo.replace('video/', 'audio/'), 'relato.' + ext),
        model: m, language: 'pt', response_format: 'json',
        prompt: 'Relato de um corretor de imóveis de Goiânia sobre a visita que fez com um cliente a um apartamento.'
      },
      muteHttpExceptions: true
    });
    var corpo = resp.getContentText();
    if (resp.getResponseCode() !== 200) {
      var det; try { det = JSON.parse(corpo).error.message; } catch (e) { det = corpo.slice(0, 200); }
      throw new Error('HTTP ' + resp.getResponseCode() + ': ' + det);
    }
    return String(JSON.parse(corpo).text || '').trim();
  };
  try {
    var texto;
    try { texto = tentar(modelo); }
    catch (e1) {
      if (modelo === RELATORIO.TRANSCRICAO_RESERVA) throw e1;
      console.error('Transcrição com ' + modelo + ' falhou (' + e1.message + '); tentando ' + RELATORIO.TRANSCRICAO_RESERVA);
      texto = tentar(RELATORIO.TRANSCRICAO_RESERVA);
    }
    return texto ? { ok: true, texto: texto } : { ok: false, erro: 'audio_sem_fala' };
  } catch (err) {
    console.error('Transcrição: ' + err.message);
    return { ok: false, erro: 'falha_transcricao' };
  }
}

// ── MAX: análise da visita ───────────────────────────────────────

var PROMPT_VISITA_ = [
  'Você é o MAX, analista de clientes da Lidder Imóveis. Agora você analisa uma VISITA JÁ REALIZADA, a partir do relatório do corretor.',
  'Toda visita é uma nova fonte de conhecimento sobre o comprador: visita sem compra não é visita perdida.',
  'Você recebe: o relato do corretor (digitado ou falado e transcrito, pode ter erros de transcrição e frases soltas), os feedbacks rápidos e as notas de 1 a 5 que ele deu,',
  'o imóvel visitado, o cadastro original do cliente (inclui o que ele mostrou navegando no site), o que o dossiê anterior do MAX tinha concluído, relatórios de visitas anteriores do mesmo cliente (se houver)',
  'e o catálogo da base de imóveis da imobiliária (tipos, cidades e bairros que existem no CRM).',
  '',
  'Regras:',
  'a) Separe FATO (o que o corretor relatou que o cliente disse ou fez) de PERCEPÇÃO (impressão do corretor) e de HIPÓTESE sua. Nunca invente falas nem fatos.',
  'b) Leia o que o cliente MOSTROU e não DISSE na visita (onde parou, o que perguntou, quem opinou, o que evitou). Sem diagnóstico psicológico.',
  'c) Classifique cada objeção em: estrutural (planta, tamanho, distribuição), financeira (preço, entrada, parcela, financiamento), geografica (bairro, distância, mobilidade),',
  '   funcional (garagem, cozinha, quartos, armazenamento), emocional (identificação, conforto, preferência), familiar (discordância ou influência de outras pessoas), comercial (documentação, negociação, condições).',
  '   Diga se é ELIMINATÓRIA ou se pode ser resolvida com informação, adaptação ou outro imóvel, e como tratar.',
  'd) perfilAtualizado: refaça o perfil cruzando cadastro, navegação no site e visita. Cada item tem tema (orçamento, localização, tamanho, quem decide, prazo, estilo de vida...),',
  '   situacao (confirmado = a visita reforçou; mudou = a visita corrigiu o que sabíamos, diga o antes e o agora; novo = só apareceu na visita; eliminatorio = algo que tira um imóvel da lista),',
  '   o que sabemos agora em uma frase e a origem principal (cadastro, site ou visita). De 4 a 8 itens, os mais úteis para escolher o próximo imóvel.',
  'e) As notas do corretor (1 a 5) e os botões são a percepção dele: use como dado, mas aponte se o relato contradiz alguma nota.',
  'f) busca: os critérios para procurar os próximos imóveis no mix e na base do CRM, a partir do perfil atualizado. Use os nomes de tipos, cidades e bairros do catálogo recebido.',
  '   Valores em reais inteiros; 0 quando não se sabe. Listas vazias quando não se sabe. Só ponha em bairrosEvitar, mínimos e teto o que o cliente deixou claro: critério errado tira bons imóveis da lista.',
  '   precoMax é o teto real que ele mostrou (cadastro ou visita); estagio = pronto, na planta ou qualquer. Você NÃO escolhe imóveis agora: o sistema filtra e você escolhe depois.',
  'g) Avalie a condução do corretor de forma respeitosa e prática: o que funcionou, oportunidades de aprofundar que passaram, e uma dica para o próximo contato. Se o relato for curto demais para avaliar, diga isso.',
  'h) Próximo passo: escolha a ação mais adequada e escreva uma mensagem curta de WhatsApp para o corretor mandar (natural, humana, sem pressão, sem urgência falsa, máx. 400 caracteres), usando "[nome]" no lugar do nome do cliente.',
  'i) chanceDeFechamento é a SUA estimativa de 0 a 100 de o cliente comprar com a Lidder nos próximos 90 dias, com o grau de confiança. Relato curto = confiança baixa.',
  'j) Pendências: só o que realmente precisa ser descoberto para a próxima decisão.',
  'k) Português do Brasil, frases curtas, tom de colega experiente. Nada de jargão de marketing.',
  'l) O cliente aparece como [nome]; do contato só vêm o primeiro nome e os finais do WhatsApp e do e-mail. Não tente descobrir quem é.',
  'm) TOM DO ATENDIMENTO: "cadastroOriginal.estiloDeAtendimento" traz o Grupo de Gatilho de Origem (tom que deve funcionar melhor) e o guia dele;',
  '   "feedbackRapido.clientePareceuMais" é o que o corretor percebeu na visita. Escreva a mensagem do próximo passo e a dica ao corretor no tom que',
  '   a visita confirmou (se o corretor percebeu outro tom, siga o corretor). É uso INTERNO: nunca escreva o nome do grupo, "perfil",',
  '   "temperamento" ou "gatilho", nem explique a teoria; só o insight prático.',
  'n) "cardsCorretor": até 3 cards para o PRÓXIMO CONTATO com o cliente (não para a visita que já passou): tipo fale, mostre, pergunte,',
  '   leve ou evite (tipos diferentes), "titulo" até 6 palavras no imperativo, "acao" 1 frase prática e verdadeira, "pista" o que o cliente',
  '   disse ou fez na visita que justifica o card. Sem pista concreta, não crie o card. Nada de grupo, perfil, teoria, pressa ou pressão.',
  'o) "cardsAvaliados" traz como o corretor avaliou os cards do dossiê anterior (ajudou, em parte, não ajudou). Use para calibrar: repita o',
  '   que ajudou e não insista no que não ajudou.'
].join('\n');

var SCHEMA_VISITA_ = {
  type: 'object', additionalProperties: false,
  required: ['resumo', 'temperatura', 'chanceDeFechamento', 'fatos', 'percepcoes', 'agradou', 'desagradou', 'sinaisDeIntencao',
             'objecoes', 'insightsChave', 'perfilAtualizado', 'atendimento', 'proximoPasso', 'busca', 'pendencias', 'alertas', 'cardsCorretor'],
  properties: {
    cardsCorretor: SCHEMA_CARDS_,
    resumo: { type: 'string', description: 'Como foi a visita e onde o cliente está agora, em 2 a 3 frases.' },
    temperatura: {
      type: 'object', additionalProperties: false, required: ['nivel', 'porque'],
      properties: { nivel: { type: 'string', enum: ['quente', 'morno', 'frio'] }, porque: { type: 'string' } }
    },
    chanceDeFechamento: {
      type: 'object', additionalProperties: false, required: ['nota', 'confianca', 'porque'],
      properties: { nota: { type: 'integer' }, confianca: { type: 'string', enum: ['alta', 'media', 'baixa'] }, porque: { type: 'string' } }
    },
    fatos: { type: 'array', items: { type: 'string' }, description: 'O que o corretor relatou como fato (falas e atitudes do cliente).' },
    percepcoes: { type: 'array', items: { type: 'string' }, description: 'Impressões do corretor, marcadas como percepção.' },
    agradou: { type: 'array', items: { type: 'string' } },
    desagradou: { type: 'array', items: { type: 'string' } },
    sinaisDeIntencao: { type: 'array', items: { type: 'string' }, description: 'Sinais de compra ou de afastamento.' },
    objecoes: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['tipo', 'oQueApareceu', 'eliminatoria', 'comoTratar'],
        properties: {
          tipo: { type: 'string', enum: ['estrutural', 'financeira', 'geografica', 'funcional', 'emocional', 'familiar', 'comercial'] },
          oQueApareceu: { type: 'string' }, eliminatoria: { type: 'boolean' }, comoTratar: { type: 'string' }
        }
      }
    },
    insightsChave: {
      type: 'array', description: '2 a 4 leituras do que o cliente mostrou e não disse na visita.',
      items: {
        type: 'object', additionalProperties: false, required: ['titulo', 'oQueEleMostra', 'oQueIssoRevela', 'comoUsar', 'confianca'],
        properties: {
          titulo: { type: 'string' }, oQueEleMostra: { type: 'string' }, oQueIssoRevela: { type: 'string' },
          comoUsar: { type: 'string' }, confianca: { type: 'string', enum: ['alta', 'media', 'baixa'] }
        }
      }
    },
    perfilAtualizado: {
      type: 'array', description: 'Perfil refeito com cadastro + site + visita.',
      items: {
        type: 'object', additionalProperties: false, required: ['tema', 'situacao', 'oQueSabemos', 'origem'],
        properties: {
          tema: { type: 'string' }, situacao: { type: 'string', enum: ['confirmado', 'mudou', 'novo', 'eliminatorio'] },
          oQueSabemos: { type: 'string' }, origem: { type: 'string', enum: ['cadastro', 'site', 'visita'] }
        }
      }
    },
    atendimento: {
      type: 'object', additionalProperties: false, required: ['funcionou', 'oportunidades', 'dica'],
      properties: { funcionou: { type: 'array', items: { type: 'string' } }, oportunidades: { type: 'array', items: { type: 'string' } }, dica: { type: 'string' } }
    },
    proximoPasso: {
      type: 'object', additionalProperties: false, required: ['acao', 'quando', 'justificativa', 'mensagem'],
      properties: {
        acao: { type: 'string', enum: ['Aprofundar diagnóstico', 'Enviar informações', 'Apresentar outro imóvel', 'Fazer simulação',
          'Agendar nova visita', 'Conversar com familiares envolvidos', 'Negociar', 'Aguardar retorno'] },
        quando: { type: 'string', description: 'Ex.: hoje, em 2 dias, na sexta.' },
        justificativa: { type: 'string' },
        mensagem: { type: 'string', description: 'WhatsApp curto com [nome].' }
      }
    },
    busca: {
      type: 'object', additionalProperties: false,
      required: ['tipos', 'cidades', 'bairros', 'bairrosEvitar', 'precoMin', 'precoMax', 'quartosMin', 'suitesMin', 'vagasMin', 'areaMin',
        'estagio', 'indispensaveis', 'desejaveis'],
      properties: {
        tipos: { type: 'array', items: { type: 'string' } }, cidades: { type: 'array', items: { type: 'string' } },
        bairros: { type: 'array', items: { type: 'string' } }, bairrosEvitar: { type: 'array', items: { type: 'string' } },
        precoMin: { type: 'integer' }, precoMax: { type: 'integer' }, quartosMin: { type: 'integer' }, suitesMin: { type: 'integer' },
        vagasMin: { type: 'integer' }, areaMin: { type: 'integer' }, estagio: { type: 'string', enum: ['qualquer', 'pronto', 'na planta'] },
        indispensaveis: { type: 'array', items: { type: 'string' }, description: 'Palavras curtas: piscina, quintal, elevador...' },
        desejaveis: { type: 'array', items: { type: 'string' } }
      }
    },
    pendencias: { type: 'array', items: { type: 'string' } },
    alertas: { type: 'array', items: { type: 'string' } }
  }
};

function dossieAnteriorResumo_(c) {
  if (!c || !c.dossie) return null;
  try {
    var a = JSON.parse(c.dossie);
    return {
      resumo: a.resumo || '', necessidadeCentral: a.necessidadeCentral || '',
      insightsChave: (a.insightsChave || []).map(function (x) { return x.titulo + ': ' + x.oQueIssoRevela; }),
      imoveisMaisCompativeis: (a.rankingImoveis || []).slice(0, 5).map(function (x) { return x.codigo + ' (' + x.nota + ')'; }),
      proximoPassoSugerido: a.proximoPasso ? a.proximoPasso.acao : ''
    };
  } catch (e) { return null; }
}

function montarEntradaVisita_(r, c, portfolio, anteriores, catalogo) {
  var nome = c ? c.nome : '';
  var visitado = (portfolio || []).filter(function (p) { return p.codigo === String(r.imovel); })[0] || null;
  var notas = {};
  OPCOES_RELATORIO_.notas.forEach(function (n) { notas[n.rotulo] = Number(r[n.campo]) || 'não deu nota'; });
  var cadastro = null;
  if (c) { cadastro = montarEntradaIA_(c, []); delete cadastro.portfolio; }
  return {
    visita: {
      data: dataTexto_(r.dataVisita), hora: horaTexto_(r.horaVisita),
      imovelVisitado: visitado || { codigo: String(r.imovel || ''), observacao: 'imóvel não está mais ativo no portfólio' },
      quemFoi: listaCelula_(r.quemFoi)
    },
    relatoDoCorretor: anonimizarTexto_(r.relato, nome) || '(o corretor não escreveu relato; só marcou os botões)',
    relatoFoiFaladoETranscrito: r.relatoPorAudio === 'SIM',
    feedbackRapido: {
      temperaturaPeloCorretor: r.temperatura || 'não marcou', reacaoAoImovel: r.reacao || 'não marcou',
      agradou: listaCelula_(r.agradou), naoAgradou: listaCelula_(r.naoAgradou), objecoesMarcadas: listaCelula_(r.objecoes),
      proximoPassoCombinado: r.proximoPasso || 'não marcou',
      clientePareceuMais: r.pareceuMais || 'não marcou'
    },
    cardsAvaliados: lerJson_(r.cardsAjudaram, []).map(function (x) { return x.titulo + ' (' + x.tipo + '): ' + x.resposta; }),
    notasDoCorretor1a5: notas,
    cadastroOriginal: cadastro,
    dossieAnteriorDoMAX: dossieAnteriorResumo_(c),
    visitasAnteriores: anteriores || [],
    catalogoDaBase: catalogo || null
  };
}

function chamarOpenAIVisita_(entrada) {
  var props = PropertiesService.getScriptProperties();
  var chave = props.getProperty('OPENAI_API_KEY');
  if (!chave) throw new Error('OPENAI_API_KEY não configurada nas Propriedades do script.');
  var modelo = (props.getProperty('OPENAI_MODEL') || '').trim() || IA.MODELO_PADRAO;
  var resp = UrlFetchApp.fetch(IA.URL, {
    method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + chave }, muteHttpExceptions: true,
    payload: JSON.stringify({
      model: modelo,
      messages: [
        { role: 'system', content: PROMPT_VISITA_ },
        { role: 'user', content: 'Relatório da visita (JSON):\n' + JSON.stringify(entrada, null, 2) }
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'analise_visita', strict: true, schema: SCHEMA_VISITA_ } }
    })
  });
  var corpo = resp.getContentText();
  if (resp.getResponseCode() !== 200) {
    var det; try { det = JSON.parse(corpo).error.message; } catch (e) { det = corpo.slice(0, 200); }
    throw new Error('OpenAI HTTP ' + resp.getResponseCode() + ': ' + det);
  }
  var msg = JSON.parse(corpo).choices[0].message;
  if (msg.refusal) throw new Error('OpenAI recusou: ' + msg.refusal);
  return JSON.parse(msg.content);
}

// Confere a resposta: só códigos reais, nota 0–100, listas curtas.
function normalizarVisita_(a, portfolio) {
  var curta = function (l, n) { return (Array.isArray(l) ? l : []).filter(function (x) { return x; }).slice(0, n); };
  var b = a.busca || {};
  ['tipos', 'cidades', 'bairros', 'bairrosEvitar', 'indispensaveis', 'desejaveis'].forEach(function (k) {
    b[k] = curta(b[k], 15).map(function (x) { return String(x).trim(); }).filter(String);
  });
  ['precoMin', 'precoMax', 'quartosMin', 'suitesMin', 'vagasMin', 'areaMin'].forEach(function (k) {
    var v = Math.round(Number(b[k])); b[k] = isFinite(v) && v > 0 ? v : 0;
  });
  if (b.precoMin && b.precoMax && b.precoMin > b.precoMax) b.precoMin = 0;
  if (['qualquer', 'pronto', 'na planta'].indexOf(b.estagio) < 0) b.estagio = 'qualquer';
  a.busca = b;
  var n = Math.round(Number(a.chanceDeFechamento && a.chanceDeFechamento.nota));
  a.chanceDeFechamento.nota = isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
  ['fatos', 'percepcoes', 'agradou', 'desagradou', 'sinaisDeIntencao', 'pendencias', 'alertas'].forEach(function (k) { a[k] = curta(a[k], 8); });
  a.objecoes = curta(a.objecoes, 8);
  a.insightsChave = curta(a.insightsChave, 4);
  a.cardsCorretor = normalizarCards_(a.cardsCorretor);
  a.perfilAtualizado = curta(a.perfilAtualizado, 8);
  a.atendimento.funcionou = curta(a.atendimento.funcionou, 5);
  a.atendimento.oportunidades = curta(a.atendimento.oportunidades, 5);
  return a;
}

function processarRelatoriosIA_(inicio) {
  if (!PropertiesService.getScriptProperties().getProperty('OPENAI_API_KEY')) return;
  var lock = LockService.getUserLock();
  if (!lock.tryLock(1000)) return;
  try {
    var pend;
    try { pend = lerRelatorios_().filter(function (r) { return r.status === STATUS_REL.PENDENTE_IA; }).slice(0, IA.POR_EXECUCAO); }
    catch (e) { return; } // planilha sem a aba ainda
    if (!pend.length) return;
    var portfolio = portfolioParaIA_();
    for (var i = 0; i < pend.length; i++) {
      if (Date.now() - (inicio || Date.now()) > IA.TEMPO_MAX_MS) break;
      analisarVisita_(pend[i].idAgendamento, portfolio);
    }
  } finally {
    lock.releaseLock();
  }
}

function analisarVisita_(idAgendamento, portfolio) {
  portfolio = portfolio || portfolioParaIA_();
  var todos = lerRelatorios_();
  var r = todos.filter(function (x) { return String(x.idAgendamento) === String(idAgendamento); })[0];
  if (!r || r.status !== STATUS_REL.PENDENTE_IA) return;
  var aba = abaRelatorios_();
  var tentativas = (parseInt(r.tentativasIA, 10) || 0) + 1;
  var abaC = abaCadastros_();
  var linhaC = acharLinha_(abaC, 'idCadastro', r.idCadastro);
  var c = linhaC ? lerLinha_(abaC, linhaC) : null;
  // Visitas anteriores do mesmo cliente já analisadas (memória cumulativa).
  var anteriores = todos.filter(function (x) {
    return x.idCadastro && String(x.idCadastro) === String(r.idCadastro) && String(x.idAgendamento) !== String(r.idAgendamento) && x.resumoAnalise;
  }).map(function (x) { return { data: dataTexto_(x.dataVisita), imovel: String(x.imovel), resumo: x.resumoAnalise, objecoes: listaCelula_(x.objecoes) }; });
  try {
    var catalogo = catalogoImoveis_(lerBaseImobzi_(), portfolio);
    var a = normalizarVisita_(chamarOpenAIVisita_(montarEntradaVisita_(r, c, portfolio, anteriores, catalogo)), portfolio);
    sugerirImoveisPosVisita_(a, r, portfolio); // mix + base Imobzi, com COD IMOBZI e selo MIX/BASE
    a.notaAntes = notaAntesVisita_(c);
    a.notaPosVisita = notaPosVisita_(r, a);
    var pdf = gerarPdfVisita_(r, c, a);
    var arquivo = pastaDossies_().createFile(pdf);
    var para = paraVisita_(r);
    compartilharDossie_(arquivo, para); // botão "BAIXAR DOSSIÊ PÓS-VISITA" abre para quem recebeu
    enviarEmailVisita_(r, c, a, pdf, arquivo.getUrl(), para);
    { try { avisarPosVisita_(r, c); } catch (e3) { console.error('Aviso pós-visita: ' + e3); } }
    gravarRelatorio_(aba, r._linha, {
      status: STATUS_REL.ANALISE_OK, tentativasIA: tentativas, analiseEm: dataHora_(new Date()),
      chanceFechamento: a.chanceDeFechamento.nota, resumoAnalise: a.resumo, analise: JSON.stringify(a).slice(0, 45000),
      analisePdfUrl: arquivo.getUrl(), ultimoErro: '',
      notaMaxAntes: a.notaAntes === null ? '' : a.notaAntes, notaMaxPosVisita: a.notaPosVisita === null ? '' : a.notaPosVisita,
      temperaturaPosVisita: ROTULO_TEMP_[a.temperatura.nivel] || a.temperatura.nivel
    });
    try { gravarSugestoes_(r, a); } catch (e2) { console.error('SUGESTOES_POS_VISITA: ' + e2); }
  } catch (err) {
    var msg = String(err && err.message || err).slice(0, 300);
    var esgotou = tentativas >= IA.MAX_TENTATIVAS;
    gravarRelatorio_(aba, r._linha, {
      status: esgotou ? STATUS_REL.ERRO_IA : STATUS_REL.PENDENTE_IA, tentativasIA: tentativas,
      ultimoErro: dataHora_(new Date()) + ' · IA · ' + msg
    });
    if (esgotou) {
      try {
        GmailApp.sendEmail(emailGestao_(), '[' + r.idAgendamento + '] Falha no dossiê pós-visita',
          'O MAX falhou ' + IA.MAX_TENTATIVAS + ' vezes ao analisar o relatório da visita ' + r.idAgendamento + ' (cadastro ' + r.idCadastro + ').\n' +
          'Último erro: ' + msg + '\n\nO relatório está salvo na aba ' + ABA_RELATORIOS + '. Para tentar de novo, salve o relatório outra vez no ADM ' +
          '(ou mude o status para PENDENTE_IA e zere "tentativasIA").', { name: CONFIG.REMETENTE_NOME });
      } catch (e) { /* o status ERRO_IA na planilha continua sinalizando */ }
    }
  }
}

var ROTULO_TEMP_ = { quente: 'Quente', morno: 'Morno', frio: 'Frio' };
var ROTULO_SITUACAO_ = { confirmado: 'Confirmado', mudou: 'Mudou', novo: 'Novo', eliminatorio: 'Eliminatório' };
var ROTULO_ORIGEM_DADO_ = { cadastro: 'cadastro', site: 'site', visita: 'visita' };
var COR_TEMP_ = { quente: '#c2410c', morno: '#b7791f', frio: '#2563eb' };
var ROTULO_OBJ_ = { estrutural: 'Estrutural', financeira: 'Financeira', geografica: 'Geográfica', funcional: 'Funcional',
  emocional: 'Emocional', familiar: 'Familiar', comercial: 'Comercial' };

// Nota do MAX depois da visita (0–100), calculada no código, só com dados que existem:
// aderência 30 (melhor imóvel sugerido ou reação ao visitado), interesse 20,
// chance 20 (MAX + corretor), clareza 15, financeiro e decisão 15.
function notaPosVisita_(r, a) {
  var pct = function (v) { var n = Number(v); return n >= 1 && n <= 5 ? (n - 1) / 4 * 100 : null; };
  var media = function (l) { l = l.filter(function (x) { return x !== null && x !== undefined; }); return l.length ? l.reduce(function (s, x) { return s + x; }, 0) / l.length : null; };
  var reacao = { 'Amou o imóvel': 100, 'Gostou': 75, 'Ficou indiferente': 40, 'Não gostou': 15 }[r.reacao];
  var melhorSug = (a.imoveisSugeridos || []).reduce(function (m, s) { return Math.max(m, Number(s.nota) || 0); }, 0);
  var temp = { quente: 90, morno: 60, frio: 25 }[a.temperatura && a.temperatura.nivel];
  var partes = [
    [30, media([melhorSug || null, reacao === undefined ? null : reacao])],
    [20, pct(r.notaInteresse) !== null ? pct(r.notaInteresse) : (temp === undefined ? null : temp)],
    [20, media([a.chanceDeFechamento ? a.chanceDeFechamento.nota : null, pct(r.notaChance)])],
    [15, pct(r.notaClareza)],
    [15, media([pct(r.notaFinanceiro), pct(r.notaDecisao)])]
  ].filter(function (p) { return p[1] !== null && isFinite(p[1]); });
  var peso = partes.reduce(function (s, p) { return s + p[0]; }, 0);
  if (!peso) return null;
  return Math.round(partes.reduce(function (s, p) { return s + p[0] * p[1]; }, 0) / peso);
}

function notaAntesVisita_(c) {
  var n = c ? Number(String(c.notaMax == null ? '' : c.notaMax).replace(/[^\d.]/g, '')) : NaN;
  return c && String(c.notaMax || '').trim() !== '' && isFinite(n) ? Math.round(n) : null;
}

function paraVisita_(r) {
  return emailsEquipe_(); // dossiê só para a gestão (Leo, 2026-12-07)
}

function textoNotas_(antes, depois) {
  if (depois === null || depois === undefined) return '';
  if (antes === null || antes === undefined) return String(depois);
  return antes + ' → ' + depois;
}

function gerarPdfVisita_(r, c, a) {
  var e = escaparHtml_;
  var nome = c ? c.nome : 'Cliente';
  var lista = function (itens, vazio) {
    if (!itens || !itens.length) return '<p class="vazio">' + (vazio || 'Nada a registrar.') + '</p>';
    return '<ul>' + itens.map(function (x) { return '<li>' + e(x) + '</li>'; }).join('') + '</ul>';
  };
  var secao = function (n, titulo, selo, corpo) {
    return '<div class="secao"><h2><span class="num">' + n + '</span> ' + titulo +
      (selo ? ' <span class="selo ' + selo + '">' + (selo === 'ia' ? 'Leitura do MAX' : 'Relatado pelo corretor') + '</span>' : '') + '</h2>' + corpo + '</div>';
  };
  var linhaTab = function (rot, val) { return '<tr><td class="rot">' + rot + '</td><td>' + e(val || '—') + '</td></tr>'; };
  var notas = OPCOES_RELATORIO_.notas.map(function (n) {
    var v = Number(r[n.campo]) || 0;
    return linhaTab(n.rotulo, v ? '★★★★★'.slice(0, v) + '☆☆☆☆☆'.slice(0, 5 - v) + '  ' + v + '/5' : 'sem nota');
  }).join('');
  var t = a.temperatura.nivel;
  var titulo = tituloImovel_(r.imovel);
  var antes = a.notaAntes, depois = a.notaPosVisita;
  var delta = antes !== null && depois !== null ? depois - antes : null;
  var corDelta = delta === null ? '#5b6b82' : delta > 0 ? '#1f7a4d' : delta < 0 ? '#a3342a' : '#5b6b82';

  var painel = '<table class="painel"><tr>' +
      '<td><span class="pr">Nota do MAX</span><span class="g">' + (depois === null ? '—' : e(textoNotas_(antes, depois))) + '</span>' +
        (delta !== null ? '<span class="d" style="color:' + corDelta + ';">' + (delta > 0 ? '+' : '') + delta + ' depois da visita</span>' : '<span class="d">antes → depois da visita</span>') + '</td>' +
      '<td><span class="pr">Temperatura</span><span class="g" style="color:' + (COR_TEMP_[t] || '#0b1f3a') + ';">' + e(ROTULO_TEMP_[t] || t) + '</span></td>' +
      '<td><span class="pr">Chance em 90 dias</span><span class="g">' + a.chanceDeFechamento.nota + '%</span><span class="d">' + e(ROTULO_CONF_[a.chanceDeFechamento.confianca] || '') + '</span></td>' +
      '<td><span class="pr">Próxima ação</span><span class="m">' + e(a.proximoPasso.acao) + '</span><span class="d">' + e(a.proximoPasso.quando) + '</span></td>' +
    '</tr></table>';

  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;font-size:10.5pt;line-height:1.4;margin:0;}' +
    '.faixa td{padding:10px 26px;color:#f0c674;font-size:9pt;letter-spacing:2px;font-weight:bold;}' +
    '.tipo-doc td{padding:12px 26px;color:#fff;}.tipo-doc .t1{display:block;font-size:22pt;font-weight:bold;letter-spacing:1px;}' +
    '.tipo-doc .t2{display:block;font-size:9.5pt;color:#ffe6dc;}' +
    '.cliente{padding:14px 26px 2px;}.cliente .rotulo{color:#5b6b82;font-size:9pt;letter-spacing:1px;text-transform:uppercase;}' +
    '.cliente .nome{font-size:20pt;font-weight:bold;color:#0b1f3a;margin:2px 0 4px;}' +
    '.cliente .sub{color:#5b6b82;font-size:9.5pt;padding-bottom:8px;border-bottom:2px solid #c8963e;}' +
    '.corpo{padding:12px 26px;}.secao{margin:0 0 13px;}' +
    'h2{font-size:12pt;margin:0 0 7px;padding-bottom:4px;border-bottom:1.5px solid #dfe5ee;color:#0b1f3a;page-break-after:avoid;}' +
    '.num{display:inline-block;background:#0b1f3a;color:#fff;border-radius:4px;padding:0 6px;font-size:10pt;}' +
    '.selo{font-size:8pt;font-weight:normal;border-radius:3px;padding:1px 6px;vertical-align:middle;}' +
    '.selo.ia{background:#eaf1ff;color:#1f5fd6;}.selo.decl{background:#e7f6ee;color:#1f7a4d;}' +
    'table{width:100%;border-collapse:collapse;}td,th{padding:4px 7px;border-bottom:1px solid #eef1f6;vertical-align:top;font-size:9.5pt;text-align:left;}' +
    'th{font-size:8.5pt;color:#5b6b82;}td.rot{width:34%;color:#5b6b82;}tr{page-break-inside:avoid;}' +
    'ul{margin:3px 0 0 18px;padding:0;}li{margin:0 0 3px;}.vazio{color:#8a97a9;font-style:italic;margin:0;}' +
    '.painel{margin:0 0 12px;border:1px solid #dfe5ee;border-radius:6px;}.painel td{border:0;border-right:1px solid #eef1f6;text-align:center;padding:9px 6px;width:25%;}' +
    '.painel .pr{display:block;font-size:8pt;color:#5b6b82;text-transform:uppercase;letter-spacing:.5px;}' +
    '.painel .g{display:block;font-size:19pt;font-weight:bold;color:#0b1f3a;}.painel .m{display:block;font-size:11pt;font-weight:bold;color:#0b1f3a;margin-top:4px;}' +
    '.painel .d{display:block;font-size:8.5pt;color:#5b6b82;}' +
    '.resumo{font-size:11pt;margin:0 0 6px;}.citacao{background:#f4f6fa;border-left:3px solid #c8963e;padding:7px 11px;margin:5px 0;white-space:pre-wrap;font-size:9.5pt;}' +
    '.fala{background:#e7f6ee;border-left:3px solid #1f7a4d;padding:9px 12px;margin:5px 0;}' +
    '.destaque{background:#eaf1ff;padding:9px 12px;border-radius:4px;}' +
    '.insight{border:1px solid #dfe5ee;border-left:4px solid #c8963e;padding:7px 11px;margin:0 0 7px;page-break-inside:avoid;}' +
    '.insight .t{font-weight:bold;color:#0b1f3a;}.insight .l{margin-top:2px;font-size:9.5pt;}.insight .l b{color:#5b6b82;font-weight:normal;}' +
    '.insight .u{margin-top:3px;background:#e7f6ee;padding:4px 8px;font-size:9.5pt;}' +
    '.conf{font-size:7.5pt;font-weight:normal;padding:0 5px;border-radius:3px;background:#eef1f6;color:#5b6b82;}' +
    '.k{color:#5b6b82;font-size:8.5pt;text-transform:uppercase;letter-spacing:.5px;margin-top:7px;}' +
    '.elim{color:#a3342a;font-weight:bold;}.cols td{width:50%;border:0;padding:0 8px 0 0;}' +
    '.rodape{color:#8a97a9;font-size:8pt;border-top:1px solid #dfe5ee;padding-top:7px;margin-top:6px;}' +
    '</style></head><body>' +
    '<table class="faixa" bgcolor="#0b1f3a" style="background:#0b1f3a;"><tr><td bgcolor="#0b1f3a">LIDDER IMÓVEIS · MAX</td></tr></table>' +
    '<table class="tipo-doc" bgcolor="#EF6236" style="background:#EF6236;"><tr><td bgcolor="#EF6236"><span class="t1">DOSSIÊ PÓS-VISITA</span>' +
      '<span class="t2">Análise feita depois da visita, a partir do relatório do corretor</span></td></tr></table>' +
    '<div class="cliente"><div class="rotulo">Cliente</div><div class="nome">' + e(primeiroNome_(nome) || 'Cliente') + '</div>' +
      '<div class="sub">Visita ' + e(r.idAgendamento) + ' em ' + e(dataTexto_(r.dataVisita).split('-').reverse().join('/')) + ' às ' + e(horaTexto_(r.horaVisita)) +
      ' · Imóvel visitado ' + e(r.imovel) + (titulo ? ' — ' + e(titulo) : '') + ' ' + seloCodImobzi_(codLimpo_(r.codImobzi)) +
      (r.corretor ? ' · Corretor: ' + e(r.corretor) : '') + ' · Cadastro ' + e(r.idCadastro || '—') + '</div></div>' +
    '<div class="corpo">' + painel +
    htmlCards_(a.cardsCorretor, 'CARDS DO MAX · PARA O PRÓXIMO CONTATO', false) +
    secao(1, 'Em poucas palavras', 'ia',
      '<p class="resumo">' + e(a.resumo) + '</p>' +
      '<p style="margin:0;font-size:9.5pt;color:#5b6b82;"><b>Temperatura:</b> ' + e(a.temperatura.porque) + '<br><b>Chance:</b> ' + e(a.chanceDeFechamento.porque) + '</p>') +
    secao(2, 'O que mudou depois da visita', 'ia',
      (a.perfilAtualizado.length
        ? '<table><tr><th>Situação</th><th>Tema</th><th>O que sabemos agora</th><th>Origem</th></tr>' + a.perfilAtualizado.map(function (m) {
            return '<tr><td><b' + (m.situacao === 'eliminatorio' ? ' class="elim"' : '') + '>' + e(ROTULO_SITUACAO_[m.situacao] || m.situacao) + '</b></td><td>' + e(m.tema) +
              '</td><td>' + e(m.oQueSabemos) + '</td><td>' + e(ROTULO_ORIGEM_DADO_[m.origem] || m.origem) + '</td></tr>';
          }).join('') + '</table>'
        : '<p class="vazio">Nada mudou em relação ao que já sabíamos.</p>') +
      '<table class="cols"><tr><td><div class="k">Fatos relatados</div>' + lista(a.fatos.slice(0, 4)) + '</td><td><div class="k">Percepções do corretor</div>' + lista(a.percepcoes.slice(0, 4)) + '</td></tr></table>') +
    secao(3, 'Imóveis para oferecer agora', 'ia', htmlSugestoesPdf_(a)) +
    secao(4, 'Próximo contato', 'ia',
      '<div class="destaque"><b>' + e(a.proximoPasso.acao) + '</b> · ' + e(a.proximoPasso.quando) + '<br>' + e(a.proximoPasso.justificativa) + '</div>' +
      (a.proximoPasso.mensagem ? '<div class="k">Mensagem para o WhatsApp</div><div class="fala">' + e(comNome_(a.proximoPasso.mensagem, c)) + '</div>' : '')) +
    secao(5, 'Leitura do cliente', 'ia', htmlInsights_(a) +
      '<div class="k">Objeções</div>' + (a.objecoes.length
        ? '<table><tr><th>Tipo</th><th>O que apareceu</th><th>Como tratar</th></tr>' + a.objecoes.map(function (o) {
            return '<tr><td>' + e(ROTULO_OBJ_[o.tipo] || o.tipo) + (o.eliminatoria ? '<br><span class="elim">eliminatória</span>' : '') + '</td><td>' + e(o.oQueApareceu) + '</td><td>' + e(o.comoTratar) + '</td></tr>';
          }).join('') + '</table>'
        : '<p class="vazio">Nenhuma objeção apareceu no relato.</p>')) +
    secao(6, 'O que agradou e o que não agradou', 'ia',
      '<table class="cols"><tr><td><div class="k">Agradou</div>' + lista(a.agradou) + '</td><td><div class="k">Não agradou</div>' + lista(a.desagradou) + '</td></tr></table>' +
      (a.sinaisDeIntencao.length ? '<div class="k">Sinais de intenção</div>' + lista(a.sinaisDeIntencao) : '')) +
    secao(7, 'Condução da visita e o que falta descobrir', 'ia',
      '<table class="cols"><tr><td><div class="k">Funcionou</div>' + lista(a.atendimento.funcionou) + '</td><td><div class="k">Oportunidades</div>' + lista(a.atendimento.oportunidades) + '</td></tr></table>' +
      (a.atendimento.dica ? '<div class="k">Dica para o próximo contato</div><div class="destaque">' + e(a.atendimento.dica) + '</div>' : '') +
      '<div class="k">O que ainda falta descobrir</div>' + lista(a.pendencias) + (a.alertas.length ? '<div class="k">Pontos de atenção</div>' + lista(a.alertas) : '')) +
    '<div class="rodape">Documento interno de apoio ao atendimento. A nota do MAX é calculada pelo sistema (antes = dossiê da captação; depois = imóveis compatíveis, ' +
      'interesse, chance, clareza, condição financeira e decisão). As partes “Leitura do MAX” são hipóteses a partir do relato do corretor: confirme na conversa. ' +
      'Não é avaliação definitiva nem decisão automatizada sobre o comprador. Gerado em ' + e(dataHora_(new Date())) + '.</div>' +
    '</div></body></html>';
  return Utilities.newBlob(html, 'text/html', 'dossie-pos-visita.html').getAs('application/pdf')
    .setName('Dossie-PosVisita-' + r.idAgendamento + '-' + (r.idCadastro || '') + '.pdf');
}

function enviarEmailVisita_(r, c, a, pdf, urlPdf, para) {
  var e = escaparHtml_;
  var nome = c ? c.nome : 'Cliente';
  var t = a.temperatura.nivel;
  var notaTxt = textoNotas_(a.notaAntes, a.notaPosVisita);
  var assunto = '[' + (r.idCadastro || r.idAgendamento) + '] ' + (notaTxt ? 'MAX PÓS-VISITA ' + notaTxt + ' · ' : 'DOSSIÊ PÓS-VISITA · ') + (ROTULO_TEMP_[t] || t) + ' — ' + nome;
  var botao = function (href, cor, texto) {
    return '<a href="' + e(href) + '" style="display:block;text-align:center;background:' + cor + ';color:#fff;font-weight:bold;text-decoration:none;padding:15px 12px;border-radius:8px;margin:0 0 10px;font-size:16px;letter-spacing:.02em;">' + texto + '</a>';
  };
  var zap = a.proximoPasso.mensagem ? comNome_(a.proximoPasso.mensagem, c) : '';
  var html =
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:540px;margin:0 auto;color:#1f2933;">' +
      '<div style="background:#0b1f3a;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0;">' +
        '<div style="display:inline-block;background:#EF6236;color:#fff;font-weight:bold;font-size:15px;letter-spacing:.06em;padding:5px 12px;border-radius:5px;margin-bottom:6px;">DOSSIÊ PÓS-VISITA</div>' +
        '<div style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#f0c674;">MAX · visita ' + e(r.idAgendamento) + '</div>' +
        '<div style="font-size:20px;font-weight:bold;margin-top:2px;">' + e(nome) + '</div>' +
        '<div style="font-size:13px;color:#cbd5e1;">Imóvel visitado ' + e(r.imovel) + ' · COD IMOBZI ' + e(codLimpo_(r.codImobzi) || 'não informado') + (r.corretor ? ' · ' + e(r.corretor) : '') + '</div>' +
      '</div>' +
      '<div style="border:1px solid #e2e8f0;border-top:none;padding:20px;border-radius:0 0 8px 8px;">' +
        '<p style="margin:0 0 12px;"><span style="display:inline-block;background:' + (COR_TEMP_[t] || '#0b1f3a') + ';color:#fff;font-weight:bold;padding:4px 10px;border-radius:99px;">' +
          e(ROTULO_TEMP_[t] || t) + '</span> &nbsp;' + (notaTxt ? '<b>Nota do MAX: ' + e(notaTxt) + '</b> &nbsp;' : '') + '<span style="color:#64748b;">chance ' + a.chanceDeFechamento.nota + '%</span></p>' +
        '<p style="margin:0 0 14px;color:#334155;">' + e(a.resumo) + '</p>' +
        htmlCards_(a.cardsCorretor, 'CARDS DO MAX PARA O PRÓXIMO CONTATO', true) +
        htmlSugestoesEmail_(a) +
        '<p style="margin:6px 0 4px;"><b>Próximo contato:</b> ' + e(a.proximoPasso.acao) + ' · ' + e(a.proximoPasso.quando) + '</p>' +
        (zap ? '<p style="margin:0 0 14px;background:#e7f6ee;border-left:3px solid #1f7a4d;padding:8px 10px;">' + e(zap) + '</p>' : '') +
        botao(urlPdf, '#EF6236', '⬇ BAIXAR DOSSIÊ PÓS-VISITA') +
        (c && c.telefone ? botao(linkWhatsApp_(c, zap), '#25D366', 'Falar com ' + e(String(nome).split(/\s+/)[0]) + ' no WhatsApp') : '') +
        '<p style="font-size:12px;color:#94a3b8;margin:10px 0 0;">O dossiê completo também vai em PDF, anexo. Cada imóvel traz o COD IMOBZI e se é do MIX (campanha) ou da BASE (CRM).</p>' +
      '</div>' +
    '</div>';
  GmailApp.sendEmail(para || paraVisita_(r), assunto,
    'Dossiê analítico pós-visita ' + r.idAgendamento + ' — ' + nome + '\n' + a.resumo + '\nPróximo contato: ' + a.proximoPasso.acao +
    '\n' + (a.imoveisSugeridos || []).map(function (s) { return s.ordem + 'º COD IMOBZI ' + (s.codImobzi || 'não informado') + ' (' + s.origem + ') ' + fichaSugestao_(s); }).join('\n') +
    '\n\nBAIXAR DOSSIÊ PÓS-VISITA: ' + urlPdf + '\n(O PDF também vai em anexo.)',
    { htmlBody: html, name: CONFIG.REMETENTE_NOME, attachments: [pdf] });
}

// Pelo editor: analisa de novo o relatório mais recente (ignora a fila).
function refazerUltimaAnaliseVisita() {
  var todos = lerRelatorios_();
  if (!todos.length) { Logger.log('Nenhum relatório de visita na aba ' + ABA_RELATORIOS + '.'); return; }
  var r = todos[todos.length - 1];
  gravarRelatorio_(abaRelatorios_(), r._linha, { status: STATUS_REL.PENDENTE_IA, tentativasIA: 0 });
  analisarVisita_(r.idAgendamento);
  Logger.log('Análise refeita para ' + r.idAgendamento + '. Confira o e-mail e a aba ' + ABA_RELATORIOS + '.');
}

// ═══════════════════════════════════════════════════════════════
// PÓS-VISITA — BUSCA NO MIX + BASE IMOBZI (etapa 2 do Dossiê Pós-Visita)
// ═══════════════════════════════════════════════════════════════
// 1) Na análise da visita o MAX devolve o perfil atualizado e a BUSCA (tipos,
//    bairros, faixa de preço, mínimos, eliminatórios).
// 2) O código filtra e dá nota 0–100 a cada imóvel do MIX (aba PORTFOLIO) e da
//    BASE (aba BASE_IMOBZI), pelas 5 dimensões do estudo de inteligência
//    comercial (necessidade 30, localização 25, financeiro 20, critérios 15,
//    momento 10), só com os dados que existem. Corta eliminatórios.
// 3) O MAX escolhe de 3 a 5 entre os 15 melhores (só pelos ids recebidos) e
//    explica. Regra do Leo: todo imóvel mostra o COD IMOBZI em destaque e o selo
//    "IMÓVEL DO MIX" (na campanha) ou "IMÓVEL DA BASE" (CRM, fora da campanha).
// As sugestões ficam na aba SUGESTOES_POS_VISITA.
var POS_VISITA = { CANDIDATOS: 15, MIN_MIX: 5, MAX_ESCOLHIDOS: 5, BAIRROS_CATALOGO: 250 };
var ORIGEM_ = { MIX: 'MIX', BASE: 'BASE' };
var ROTULO_ORIGEM_ = { MIX: 'IMÓVEL DO MIX · na campanha', BASE: 'IMÓVEL DA BASE · fora da campanha' };
var ABA_SUGESTOES = 'SUGESTOES_POS_VISITA';
var CAB_SUGESTOES = ['idAgendamento', 'idCadastro', 'sugeridoEm', 'ordem', 'origem', 'codImobzi', 'codigoMix', 'tipo', 'bairro', 'cidade',
  'quartos', 'suites', 'vagas', 'areaUtil', 'valor', 'nota', 'confianca', 'porQueCombina', 'oQuePodeIncomodar', 'linkAnuncio',
  'chaveOferta', 'chaveSelecao', 'fonte', 'titulo', 'foto', 'respostaCorretor', 'motivoCorretor', 'respondidoEm',
  'clienteAbriuEm', 'reacaoCliente', 'reacaoEm', 'clienteQuerVisitar', 'querVisitarEm'];

function normTxt_(s) {
  return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}
function codLimpo_(v) { return String(v == null ? '' : v).replace(/^'/, '').trim(); }

// Agrupa tipos parecidos ("Sobrado" e "Casa em condomínio" são casa).
function grupoTipo_(t) {
  var s = normTxt_(t);
  if (!s) return '';
  if (/apart|cobertura|flat|kitnet|kitinete|studio|stúdio|loft|duplex|triplex|garden/.test(s)) return 'apartamento';
  if (/lote|terreno/.test(s)) return 'lote';
  if (/chacara|fazenda|sitio|rural|haras/.test(s)) return 'rural';
  if (/sala|loja|galpao|predio|ponto|comercial|escritorio|barracao|deposito|hotel|pousada/.test(s)) return 'comercial';
  if (/casa|sobrado|residencia|geminad/.test(s)) return 'casa';
  return s;
}
function tipoNoTexto_(texto) {
  var g = grupoTipo_(texto);
  return ['apartamento', 'lote', 'rural', 'comercial', 'casa'].indexOf(g) >= 0 ? g : '';
}
function numOuNada_(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : null; }
function primeiroNumero_(v) { var m = String(v == null ? '' : v).match(/\d+/); return m ? Number(m[0]) : null; }

// Lista única de tipos, cidades e bairros que existem (para o MAX escrever a busca com os mesmos nomes).
function catalogoImoveis_(base, portfolio) {
  var conta = function (campo) {
    var m = {};
    base.forEach(function (i) { var k = String(i[campo] || '').trim(); if (k) m[k] = (m[k] || 0) + 1; });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; });
  };
  return {
    imoveisNaBase: base.length, imoveisNoMix: (portfolio || []).length,
    tipos: conta('tipo'), cidades: conta('cidade'), bairros: conta('bairro').slice(0, POS_VISITA.BAIRROS_CATALOGO)
  };
}

// Junta MIX e BASE num formato só. Imóvel do mix com COD IMOBZI que está na base
// usa os dados estruturados da base, mas continua sendo MIX.
function imoveisParaBusca_(portfolio, base) {
  var porCod = {};
  base.forEach(function (b) { porCod[codLimpo_(b.codImobzi)] = b; });
  var noMix = {};
  var lista = (portfolio || []).map(function (p) {
    var cod = codLimpo_(p.codImobzi);
    var b = cod ? porCod[cod] : null;
    if (cod) noMix[cod] = true;
    var f = p.ficha || {};
    return {
      id: 'M-' + p.codigo, origem: ORIGEM_.MIX, codigoMix: p.codigo, codImobzi: cod, naBase: !!b,
      titulo: p.titulo || '', texto: normTxt_([p.titulo, p.descricao, f.destaque].join(' ')),
      tipo: b ? b.tipo : '', grupo: b ? grupoTipo_(b.tipo) : tipoNoTexto_(p.titulo),
      bairro: b ? b.bairro : '', cidade: b ? b.cidade : '', condominio: b ? b.condominio : '',
      quartos: b ? numOuNada_(b.quartos) : primeiroNumero_(f.quartos), suites: b ? numOuNada_(b.suites) : null,
      vagas: b ? numOuNada_(b.vagas) : numOuNada_(f.vagas), areaUtil: b ? numOuNada_(b.areaUtil) : numOuNada_(f.areaM2),
      valor: numOuNada_(f.preco) || (b ? numOuNada_(b.valorVenda) : null),
      estagio: b ? b.estagio : (normTxt_(f.situacao).indexOf('planta') >= 0 ? 'Na planta' : ''),
      linkAnuncio: (b && b.linkAnuncio) || p.link || '', foto: p.foto || (b ? b.foto : '')
    };
  });
  base.forEach(function (b) {
    var cod = codLimpo_(b.codImobzi);
    if (!cod || noMix[cod]) return;
    lista.push({
      id: 'B-' + cod, origem: ORIGEM_.BASE, codigoMix: '', codImobzi: cod, naBase: true,
      titulo: [b.tipo, b.bairro].filter(String).join(' · '), texto: normTxt_([b.tipo, b.condominio, b.bairro, b.cidade].join(' ')),
      tipo: b.tipo, grupo: grupoTipo_(b.tipo), bairro: b.bairro, cidade: b.cidade, condominio: b.condominio,
      quartos: numOuNada_(b.quartos), suites: numOuNada_(b.suites), vagas: numOuNada_(b.vagas), areaUtil: numOuNada_(b.areaUtil),
      valor: numOuNada_(b.valorVenda), estagio: b.estagio, linkAnuncio: b.linkAnuncio, foto: b.foto
    });
  });
  return lista;
}

// Nota 0–100 pelas 5 dimensões, só com dados conhecidos. Devolve null se eliminado.
function notaImovelPosVisita_(im, busca) {
  var bq = busca || {};
  var tipos = (bq.tipos || []).map(grupoTipo_).filter(String);
  var bairros = (bq.bairros || []).map(normTxt_).filter(String);
  var evitar = (bq.bairrosEvitar || []).map(normTxt_).filter(String);
  var cidades = (bq.cidades || []).map(normTxt_).filter(String);
  var bairroIm = normTxt_(im.bairro), cidadeIm = normTxt_(im.cidade);
  var precoMax = numOuNada_(bq.precoMax), precoMin = numOuNada_(bq.precoMin);
  var atende = [], atencao = [];
  // Eliminatórios (só com dado conhecido dos dois lados).
  if (tipos.length && im.grupo && tipos.indexOf(im.grupo) < 0) return null;
  if (precoMax && im.valor && im.valor > precoMax * 1.1) return null;
  if (bq.quartosMin && im.quartos && im.quartos < bq.quartosMin) return null;
  if (bq.vagasMin && im.vagas && im.vagas < bq.vagasMin) return null;
  if (bairroIm && evitar.some(function (b) { return bairroIm === b || bairroIm.indexOf(b) >= 0; })) return null;
  if (cidades.length && cidadeIm && cidades.indexOf(cidadeIm) < 0) return null;

  var dims = [];
  var dim = function (peso, nota) { if (nota !== null) dims.push([peso, Math.max(0, Math.min(1, nota))]); };
  // 1) Necessidade e características (30)
  var nec = [];
  if (bq.quartosMin && im.quartos) { nec.push(1); atende.push(im.quartos + ' quartos'); }
  if (bq.suitesMin && im.suites !== null) {
    if (im.suites >= bq.suitesMin) { nec.push(1); atende.push(im.suites + ' suíte(s)'); } else { nec.push(0.3); atencao.push('menos suítes que o desejado'); }
  }
  if (bq.vagasMin && im.vagas) { nec.push(1); atende.push(im.vagas + ' vaga(s)'); }
  if (bq.areaMin && im.areaUtil) {
    if (im.areaUtil >= bq.areaMin) { nec.push(1); atende.push(im.areaUtil + ' m²'); } else { nec.push(im.areaUtil / bq.areaMin * 0.7); atencao.push('área menor (' + im.areaUtil + ' m²)'); }
  }
  var indis = (bq.indispensaveis || []).map(normTxt_).filter(String);
  indis.forEach(function (k) { if (im.texto.indexOf(k) >= 0) { nec.push(1); atende.push(k); } });
  dim(30, nec.length ? nec.reduce(function (s, x) { return s + x; }, 0) / nec.length : null);
  // 2) Localização (25)
  var loc = null;
  if (bairros.length) {
    if (bairroIm) {
      if (bairros.some(function (b) { return bairroIm === b || bairroIm.indexOf(b) >= 0 || b.indexOf(bairroIm) >= 0; })) { loc = 1; atende.push('bairro ' + im.bairro); }
      else { loc = cidades.length && cidades.indexOf(cidadeIm) >= 0 ? 0.4 : 0.25; atencao.push('fora dos bairros citados'); }
    } else if (bairros.some(function (b) { return im.texto.indexOf(b) >= 0; })) loc = 1;
  } else if (cidades.length && cidadeIm) loc = 0.7;
  dim(25, loc);
  // 3) Condições financeiras (20)
  var fin = null;
  if (precoMax && im.valor) {
    if (im.valor <= precoMax) {
      fin = precoMin && im.valor < precoMin * 0.85 ? 0.6 : 1;
      if (fin === 1) atende.push('dentro do orçamento');
    } else { fin = 0.4; atencao.push('até 10% acima do teto'); }
  } else if (precoMin && im.valor) fin = im.valor >= precoMin * 0.85 ? 1 : 0.6;
  dim(20, fin);
  // 4) Critérios de decisão e preferências (15)
  var des = (bq.desejaveis || []).map(normTxt_).filter(String);
  if (des.length) {
    var hits = des.filter(function (k) { return im.texto.indexOf(k) >= 0; });
    hits.forEach(function (k) { atende.push(k); });
    dim(15, hits.length ? Math.min(1, 0.4 + hits.length / des.length) : null);
  }
  // 5) Momento de compra (10)
  if (bq.estagio && bq.estagio !== 'qualquer' && im.estagio) {
    var pronto = normTxt_(im.estagio) === 'pronto';
    dim(10, (bq.estagio === 'pronto') === pronto ? 1 : 0.2);
    if ((bq.estagio === 'pronto') !== pronto) atencao.push('estágio: ' + im.estagio);
  }
  var pesoConhecido = dims.reduce(function (s, d) { return s + d[0]; }, 0);
  var nota = pesoConhecido ? Math.round(dims.reduce(function (s, d) { return s + d[0] * d[1]; }, 0) / pesoConhecido * 100) : 50;
  var confianca = pesoConhecido >= 70 ? 'alta' : pesoConhecido >= 45 ? 'media' : 'baixa';
  return { nota: nota, confianca: confianca, pesoConhecido: pesoConhecido, atende: atende.slice(0, 5), atencao: atencao.slice(0, 4) };
}

// Os melhores candidatos (mix garantido até MIN_MIX), sem o imóvel visitado.
function candidatosPosVisita_(busca, portfolio, base, r) {
  var visitadoMix = String(r.imovel || ''), visitadoCod = codLimpo_(r.codImobzi);
  var todos = imoveisParaBusca_(portfolio, base).filter(function (im) {
    return im.codigoMix !== visitadoMix && !(visitadoCod && im.codImobzi === visitadoCod);
  });
  var aprovados = [];
  todos.forEach(function (im) {
    var n = notaImovelPosVisita_(im, busca);
    if (!n) return;
    im.nota = n.nota; im.confianca = n.confianca; im.pesoConhecido = n.pesoConhecido; im.atende = n.atende; im.atencao = n.atencao;
    aprovados.push(im);
  });
  var ordenar = function (a, b) { return b.nota - a.nota || b.pesoConhecido - a.pesoConhecido; };
  aprovados.sort(ordenar);
  var mix = aprovados.filter(function (x) { return x.origem === ORIGEM_.MIX; }).slice(0, POS_VISITA.MIN_MIX);
  var resto = aprovados.filter(function (x) { return mix.indexOf(x) < 0; }).slice(0, Math.max(0, POS_VISITA.CANDIDATOS - mix.length));
  return { candidatos: mix.concat(resto).sort(ordenar), totalAvaliados: todos.length, totalAprovados: aprovados.length };
}

var PROMPT_ESCOLHA_ = [
  'Você é o MAX, analista de clientes da Lidder Imóveis. A visita já foi analisada; agora escolha os imóveis que o corretor deve oferecer a seguir.',
  'Você recebe o perfil atualizado do cliente (cadastro + navegação no site + visita), a busca usada e uma lista de CANDIDATOS já filtrados e com nota 0–100 calculada pelo sistema.',
  'Cada candidato tem origem MIX (imóvel da campanha, que o cliente pode ter visto no site) ou BASE (imóvel do CRM da imobiliária, fora da campanha, que o cliente ainda não viu).',
  '',
  'Regras:',
  'a) Escolha de 3 a 5 imóveis, SÓ pelos ids recebidos. Se houver menos de 3 candidatos que façam sentido, escolha menos. Nunca invente imóvel nem dado.',
  'b) A nota é um ponto de partida, não a resposta: priorize o que resolve o que a visita revelou (objeções, o que agradou, quem decide).',
  'c) Ordem = a ordem em que o corretor deve oferecer. Diga por que combina com ESTE cliente, o que pode incomodar e como apresentar (uma frase prática).',
  'd) Para imóvel da BASE, lembre que o cliente não o conhece; para imóvel do MIX, ele pode já ter visto no site.',
  'e) naoOferecer: até 3 linhas sobre tipos, faixas ou bairros que o corretor NÃO deve oferecer agora e por quê, com base na visita.',
  '   imoveisJaOferecidos mostra o que já foi oferecido antes, o que o corretor achou e a reação do cliente: aprenda com isso (o que ele não curtiu não volta).',
  'f) Português do Brasil, frases curtas, sem jargão, sem pressa ou urgência falsa. O cliente aparece como [nome].'
].join('\n');

var SCHEMA_ESCOLHA_ = {
  type: 'object', additionalProperties: false, required: ['escolhidos', 'naoOferecer'],
  properties: {
    escolhidos: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['id', 'porQueCombina', 'oQuePodeIncomodar', 'comoApresentar'],
        properties: { id: { type: 'string' }, porQueCombina: { type: 'string' }, oQuePodeIncomodar: { type: 'string' }, comoApresentar: { type: 'string' } }
      }
    },
    naoOferecer: { type: 'array', items: { type: 'string' } }
  }
};

function chamarOpenAIEscolha_(entrada) {
  var props = PropertiesService.getScriptProperties();
  var chave = props.getProperty('OPENAI_API_KEY');
  if (!chave) throw new Error('OPENAI_API_KEY não configurada nas Propriedades do script.');
  var modelo = (props.getProperty('OPENAI_MODEL') || '').trim() || IA.MODELO_PADRAO;
  var resp = UrlFetchApp.fetch(IA.URL, {
    method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + chave }, muteHttpExceptions: true,
    payload: JSON.stringify({
      model: modelo,
      messages: [
        { role: 'system', content: PROMPT_ESCOLHA_ },
        { role: 'user', content: 'Cliente e candidatos (JSON):\n' + JSON.stringify(entrada, null, 2) }
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'escolha_imoveis', strict: true, schema: SCHEMA_ESCOLHA_ } }
    })
  });
  var corpo = resp.getContentText();
  if (resp.getResponseCode() !== 200) {
    var det; try { det = JSON.parse(corpo).error.message; } catch (e) { det = corpo.slice(0, 200); }
    throw new Error('OpenAI (escolha) HTTP ' + resp.getResponseCode() + ': ' + det);
  }
  var msg = JSON.parse(corpo).choices[0].message;
  if (msg.refusal) throw new Error('OpenAI recusou: ' + msg.refusal);
  return JSON.parse(msg.content);
}

function candidatoParaIA_(im) {
  return {
    id: im.id, origem: im.origem, codImobzi: im.codImobzi || 'não informado', titulo: mascararContatosImovel_(im.titulo),
    tipo: im.tipo || null, bairro: im.bairro || null, cidade: im.cidade || null, condominio: im.condominio || null,
    quartos: im.quartos, suites: im.suites, vagas: im.vagas, areaUtilM2: im.areaUtil, valor: im.valor, estagio: im.estagio || null,
    descricao: im.origem === ORIGEM_.MIX ? mascararContatosImovel_(im.texto).slice(0, 600) : undefined,
    notaDoSistema: im.nota, confiancaDaNota: im.confianca, atende: im.atende, pontosDeAtencao: im.atencao
  };
}

// Roda a busca + escolha e grava em a.imoveisSugeridos, a.naoOferecer e a.buscaResumo.
function sugerirImoveisPosVisita_(a, r, portfolio) {
  var base = lerBaseImobzi_();
  var st = statusBaseImobzi_();
  // Foto (1ª do ADM) e link do site para os imóveis do mix.
  var extra = {};
  try {
    listarPortfolio_().forEach(function (im) {
      extra[String(im.idImovel)] = { foto: (im.fotos || [])[0] || '', link: CONFIG.SITE + (im.papel === PAPEIS.ISCA ? '/?id=' + encodeURIComponent(im.idImovel) : '/agendar/') };
    });
  } catch (e) { /* segue sem fotos */ }
  portfolio = (portfolio || []).map(function (p) {
    var x = extra[p.codigo] || {};
    var o = {}; Object.keys(p).forEach(function (k) { o[k] = p[k]; });
    o.foto = x.foto || ''; o.link = x.link || '';
    return o;
  });
  var res = candidatosPosVisita_(a.busca, portfolio, base, r);
  var recusados = codigosRecusados_(r.idCadastro);
  res.candidatos = res.candidatos.filter(function (im) { return !recusados[im.id] && !(im.codImobzi && recusados['B-' + im.codImobzi]); });
  a.buscaResumo = {
    imoveisNaBase: base.length, imoveisNoMix: (portfolio || []).length, avaliados: res.totalAvaliados,
    passaramNoFiltro: res.totalAprovados, candidatos: res.candidatos.length, baseAtualizadaEm: st.ultimaSync || ''
  };
  a.imoveisSugeridos = []; a.naoOferecer = [];
  if (!res.candidatos.length) return a;
  var escolha = chamarOpenAIEscolha_({
    cliente: {
      resumo: a.resumo, temperatura: a.temperatura.nivel, perfilAtualizado: a.perfilAtualizado,
      objecoes: a.objecoes.map(function (o) { return o.tipo + ': ' + o.oQueApareceu + (o.eliminatoria ? ' (eliminatória)' : ''); }),
      agradou: a.agradou, desagradou: a.desagradou
    },
    busca: a.busca,
    imoveisJaOferecidos: historicoOfertas_(r.idCadastro, r.idAgendamento),
    candidatos: res.candidatos.map(candidatoParaIA_)
  });
  var porId = {};
  res.candidatos.forEach(function (im) { porId[im.id] = im; });
  var vistos = {};
  (escolha.escolhidos || []).forEach(function (x) {
    var im = porId[String(x.id || '').trim()];
    if (!im || vistos[im.id] || a.imoveisSugeridos.length >= POS_VISITA.MAX_ESCOLHIDOS) return;
    vistos[im.id] = true;
    a.imoveisSugeridos.push({
      ordem: a.imoveisSugeridos.length + 1, origem: im.origem, codImobzi: im.codImobzi, codigoMix: im.codigoMix,
      titulo: im.titulo, tipo: im.tipo, bairro: im.bairro, cidade: im.cidade, condominio: im.condominio,
      quartos: im.quartos, suites: im.suites, vagas: im.vagas, areaUtil: im.areaUtil, valor: im.valor, estagio: im.estagio,
      linkAnuncio: im.linkAnuncio, foto: im.foto, nota: im.nota, confianca: im.confianca,
      porQueCombina: x.porQueCombina, oQuePodeIncomodar: x.oQuePodeIncomodar, comoApresentar: x.comoApresentar
    });
  });
  a.naoOferecer = (escolha.naoOferecer || []).filter(String).slice(0, 3);
  if (a.imoveisSugeridos.length) { a.chaveOferta = novaChaveRelatorio_(); a.chaveSelecao = novaChaveRelatorio_(); }
  return a;
}

function abaSugestoes_() {
  var ss = planilha_();
  var aba = ss.getSheetByName(ABA_SUGESTOES);
  if (!aba) {
    aba = ss.insertSheet(ABA_SUGESTOES);
    aba.getRange(1, 1, 1, CAB_SUGESTOES.length).setValues([CAB_SUGESTOES])
      .setFontWeight('bold').setBackground('#1e3a8a').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  } else if (aba.getLastColumn() < CAB_SUGESTOES.length) {
    if (aba.getMaxColumns() < CAB_SUGESTOES.length) aba.insertColumnsAfter(aba.getMaxColumns(), CAB_SUGESTOES.length - aba.getMaxColumns());
    aba.getRange(1, 1, 1, CAB_SUGESTOES.length).setValues([CAB_SUGESTOES]);
  }
  return aba;
}

// Uma linha por imóvel sugerido. Refazer a análise troca as linhas daquela visita.
function gravarSugestoes_(r, a) {
  var aba = abaSugestoes_();
  var ultima = aba.getLastRow();
  if (ultima > 1) {
    var ids = aba.getRange(2, 1, ultima - 1, 1).getValues();
    for (var i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(r.idAgendamento)) aba.deleteRow(i + 2);
  }
  if (!a.imoveisSugeridos || !a.imoveisSugeridos.length) return;
  var agora = dataHora_(new Date());
  var linhas = a.imoveisSugeridos.map(function (s) { return linhaSugestao_(r, s, a.chaveOferta, a.chaveSelecao, 'DOSSIE', agora); });
  aba.getRange(aba.getLastRow() + 1, 1, linhas.length, CAB_SUGESTOES.length).setValues(linhas);
}

function linhaSugestao_(r, s, chaveOferta, chaveSelecao, fonte, agora) {
  var o = {
    idAgendamento: r.idAgendamento, idCadastro: r.idCadastro || '', sugeridoEm: agora, ordem: s.ordem, origem: s.origem,
    codigoMix: s.codigoMix || '', tipo: s.tipo || '', bairro: s.bairro || '', cidade: s.cidade || '', quartos: s.quartos || '',
    suites: s.suites || '', vagas: s.vagas || '', areaUtil: s.areaUtil || '', valor: s.valor || '', nota: s.nota, confianca: s.confianca || '',
    porQueCombina: s.porQueCombina || '', oQuePodeIncomodar: s.oQuePodeIncomodar || '', linkAnuncio: s.linkAnuncio || '',
    chaveOferta: chaveOferta || '', chaveSelecao: chaveSelecao || '', fonte: fonte, titulo: s.titulo || '', foto: s.foto || ''
  };
  return CAB_SUGESTOES.map(function (c) {
    if (c === 'codImobzi') return s.codImobzi ? "'" + s.codImobzi : '';
    return celulaSegura_(o[c] === undefined ? '' : o[c]);
  });
}

function reaisTexto_(v) { return v ? 'R$ ' + Math.round(v).toLocaleString('pt-BR') : 'preço não informado'; }

// Linha de ficha: tipo · bairro, cidade · 3 qts (1 suíte) · 2 vagas · 90 m² · R$ 500.000
function fichaSugestao_(s) {
  var partes = [];
  if (s.tipo) partes.push(s.tipo);
  var local = [s.bairro, s.cidade].filter(String).join(', ');
  if (local) partes.push(local);
  if (s.condominio) partes.push(s.condominio);
  if (s.quartos) partes.push(s.quartos + ' qts' + (s.suites ? ' (' + s.suites + ' suíte' + (s.suites > 1 ? 's' : '') + ')' : ''));
  if (s.vagas) partes.push(s.vagas + ' vaga' + (s.vagas > 1 ? 's' : ''));
  if (s.areaUtil) partes.push(s.areaUtil + ' m²');
  if (s.estagio) partes.push(s.estagio);
  partes.push(reaisTexto_(s.valor));
  return partes.join(' · ');
}

// Selo de código Imobzi (sempre visível; avisa quando falta no MIX).
function seloCodImobzi_(cod, emEmail) {
  var e = escaparHtml_;
  var txt = cod ? 'COD IMOBZI ' + e(cod) : 'COD IMOBZI NÃO INFORMADO';
  var cor = cod ? '#0b1f3a' : '#a3342a';
  return '<span style="display:inline-block;background:' + cor + ';color:#fff;font-weight:bold;font-size:' + (emEmail ? '13px' : '11pt') +
    ';letter-spacing:.5px;padding:3px 9px;border-radius:4px;">' + txt + '</span>';
}
function seloOrigem_(origem, emEmail) {
  var mix = origem === ORIGEM_.MIX;
  return '<span style="display:inline-block;background:' + (mix ? '#fdf3e1' : '#eaf1ff') + ';color:' + (mix ? '#8a5a14' : '#1f5fd6') +
    ';border:1px solid ' + (mix ? '#c8963e' : '#9db8f0') + ';font-weight:bold;font-size:' + (emEmail ? '11px' : '8.5pt') +
    ';padding:2px 7px;border-radius:3px;">' + ROTULO_ORIGEM_[origem] + '</span>';
}

function htmlSugestoesPdf_(a) {
  var e = escaparHtml_;
  var br = a.buscaResumo || {};
  var legenda = '<p style="margin:0 0 8px;font-size:9.5pt;color:#5b6b82;">' + seloOrigem_(ORIGEM_.MIX) + ' está na campanha (o cliente pode ter visto no site). ' +
    seloOrigem_(ORIGEM_.BASE) + ' vem do CRM, o cliente ainda não conhece.</p>';
  var cards = (a.imoveisSugeridos || []).map(function (s) {
    return '<div class="insight"><div style="margin-bottom:4px;">' + seloCodImobzi_(s.codImobzi) + ' ' + seloOrigem_(s.origem) +
      ' <span class="conf">nota ' + s.nota + '/100 · ' + e(ROTULO_CONF_[s.confianca] || '') + '</span></div>' +
      '<div class="t">' + s.ordem + 'º · ' + e(s.titulo || s.tipo || '') + (s.codigoMix ? ' <span style="font-weight:normal;color:#5b6b82;">(mix ' + e(s.codigoMix) + ')</span>' : '') + '</div>' +
      '<div class="l">' + e(fichaSugestao_(s)) + '</div>' +
      '<div class="l"><b>Por que combina:</b> ' + e(s.porQueCombina) + '</div>' +
      '<div class="l"><b>Pode incomodar:</b> ' + e(s.oQuePodeIncomodar) + '</div>' +
      '<div class="u"><b>Como apresentar:</b> ' + e(s.comoApresentar) + '</div>' +
      (s.linkAnuncio ? '<div class="l"><a href="' + e(s.linkAnuncio) + '">Ver anúncio</a></div>' : '') + '</div>';
  }).join('');
  var vazio = '<p class="vazio">' + (br.imoveisNaBase ? 'Nenhum imóvel do mix ou da base passou na busca deste cliente.' :
    'A base do Imobzi ainda não foi copiada; só o mix foi consultado e nenhum imóvel passou na busca.') + '</p>';
  var nao = (a.naoOferecer || []).length ? '<div class="k">Não oferecer agora</div><ul>' + a.naoOferecer.map(function (x) { return '<li>' + e(x) + '</li>'; }).join('') + '</ul>' : '';
  var rodape = '<p style="margin:6px 0 0;font-size:8.5pt;color:#8a97a9;">Busca: ' + e(resumoBusca_(a.busca)) + '. Avaliados ' + (br.avaliados || 0) +
    ' imóveis (' + (br.imoveisNoMix || 0) + ' do mix, ' + (br.imoveisNaBase || 0) + ' da base' + (br.baseAtualizadaEm ? ', base de ' + e(br.baseAtualizadaEm) : '') +
    '); ' + (br.passaramNoFiltro || 0) + ' passaram no filtro.</p>';
  var marcar = a.chaveOferta ? '<p style="margin:0 0 8px;font-size:9.5pt;"><b>Marque cada imóvel:</b> <a href="' + e(linkOferta_(a.chaveOferta)) + '">Vou oferecer / Não serve</a> · a seleção para o cliente sai dos marcados com "Vou oferecer".</p>' : '';
  return legenda + avisoSemBase_(a, false) + marcar + (cards || vazio) + nao + rodape;
}

// Regra do Leo: sem imóvel da BASE (fora da campanha) na lista, avisar de forma clara.
function avisoSemBase_(a, emEmail) {
  var temBase = (a.imoveisSugeridos || []).some(function (s) { return s.origem === ORIGEM_.BASE; });
  if (temBase) return '';
  var br = a.buscaResumo || {};
  var porque = br.imoveisNaBase ? 'Nenhum imóvel da base do CRM, fora da campanha, combinou com a busca deste cliente.'
    : 'A cópia da base do CRM ainda não estava disponível no momento da análise.';
  return '<div style="border:2px solid #a3342a;background:#fdecea;color:#a3342a;border-radius:6px;padding:' + (emEmail ? '10px 12px' : '8px 11px') +
    ';margin:' + (emEmail ? '0 0 12px' : '6px 0 8px') + ';font-weight:bold;font-size:' + (emEmail ? '15px' : '11pt') + ';">Não foram encontrados outros imóveis no CRM' +
    '<div style="font-weight:normal;font-size:' + (emEmail ? '13px' : '9pt') + ';color:#7f2a22;margin-top:2px;">' + porque + '</div></div>';
}

function resumoBusca_(b) {
  b = b || {};
  var p = [];
  if ((b.tipos || []).length) p.push(b.tipos.join('/'));
  if ((b.bairros || []).length) p.push('bairros ' + b.bairros.slice(0, 6).join(', '));
  else if ((b.cidades || []).length) p.push(b.cidades.join(', '));
  if (b.precoMax) p.push('até ' + reaisTexto_(b.precoMax));
  if (b.quartosMin) p.push(b.quartosMin + '+ quartos');
  if (b.suitesMin) p.push(b.suitesMin + '+ suítes');
  if (b.vagasMin) p.push(b.vagasMin + '+ vagas');
  if (b.areaMin) p.push(b.areaMin + '+ m²');
  if (b.estagio && b.estagio !== 'qualquer') p.push(b.estagio);
  return p.length ? p.join(' · ') : 'sem critérios claros';
}

function htmlSugestoesEmail_(a) {
  var e = escaparHtml_;
  var l = a.imoveisSugeridos || [];
  if (!l.length) return '<p style="margin:0 0 6px;"><b>Imóveis para oferecer agora</b></p>' + avisoSemBase_(a, true);
  return '<p style="margin:0 0 6px;"><b>Imóveis para oferecer agora</b></p>' + avisoSemBase_(a, true) + l.map(function (s) {
    return '<div style="border:1px solid #e2e8f0;border-radius:6px;padding:8px 10px;margin:0 0 8px;">' +
      '<div style="margin-bottom:4px;">' + seloCodImobzi_(s.codImobzi, true) + ' ' + seloOrigem_(s.origem, true) + '</div>' +
      '<div style="font-size:13px;color:#334155;"><b>' + s.ordem + 'º</b> ' + e(fichaSugestao_(s)) + '</div>' +
      '<div style="font-size:13px;color:#334155;margin-top:2px;">' + e(s.porQueCombina) + '</div>' +
      (a.chaveOferta ? '<a href="' + e(linkOferta_(a.chaveOferta, s.ordem, 'sim')) + '" style="display:inline-block;background:#1f9d63;color:#fff;font-weight:bold;text-decoration:none;padding:7px 12px;border-radius:6px;font-size:13px;margin:6px 6px 0 0;">✓ Vou oferecer</a>' +
        '<a href="' + e(linkOferta_(a.chaveOferta, s.ordem, 'nao')) + '" style="display:inline-block;background:#fff;color:#c0392b;border:1.5px solid #c0392b;font-weight:bold;text-decoration:none;padding:6px 12px;border-radius:6px;font-size:13px;margin:6px 0 0;">✕ Não serve</a>' : '') +
      '</div>';
  }).join('') +
  (a.chaveOferta ? '<p style="font-size:12px;color:#64748b;margin:0 0 12px;">Marque "Vou oferecer" e a página monta a <b>seleção para o cliente</b>, com o link pronto para mandar no WhatsApp.</p>' : '');
}

// Pelo editor: mostra no registro a busca e os candidatos do último relatório já analisado (não chama a IA).
function preverBuscaPosVisita() {
  var todos = lerRelatorios_().filter(function (x) { return x.analise; });
  if (!todos.length) { Logger.log('Nenhuma visita analisada ainda.'); return; }
  var r = todos[todos.length - 1];
  var a; try { a = JSON.parse(r.analise); } catch (e) { Logger.log('Análise ilegível.'); return; }
  if (!a.busca) { Logger.log('Essa análise é anterior à busca na base (refaça com refazerUltimaAnaliseVisita).'); return; }
  var res = candidatosPosVisita_(a.busca, portfolioParaIA_(), lerBaseImobzi_(), r);
  Logger.log('Busca: ' + resumoBusca_(a.busca));
  Logger.log('Avaliados: ' + res.totalAvaliados + ' · passaram: ' + res.totalAprovados);
  res.candidatos.forEach(function (im) {
    Logger.log(im.nota + ' · ' + im.origem + ' · COD IMOBZI ' + (im.codImobzi || '—') + ' · ' + fichaSugestao_(im) + ' · ' + im.atende.join(', '));
  });
}

// ═══════════════════════════════════════════════════════════════
// MELHORIAS DO PÓS-VISITA: VOU OFERECER / NÃO SERVE, SELEÇÃO PARA O CLIENTE,
// ALERTA DE IMÓVEL NOVO NO CRM
// ═══════════════════════════════════════════════════════════════
// • Cada visita analisada ganha duas chaves (aba SUGESTOES_POS_VISITA):
//   chaveOferta → página do corretor /oferta/?k=… (marca "Vou oferecer" ou
//   "Não serve" + motivo, em cada imóvel; 1 toque na página confirma, por causa
//   de antivírus que abrem links); chaveSelecao → página do cliente
//   /selecao/?k=… só com os imóveis marcados "Vou oferecer" (fotos, ficha,
//   Cód. Imobzi, Amei/Gostei/Não curti e "Quero visitar"). Amei ou Quero
//   visitar → aviso por e-mail ao corretor.
// • "Não serve" e "Não curti" não voltam a ser sugeridos para o mesmo cliente,
//   e o MAX recebe esse histórico na próxima análise.
// • Alerta: quando a cópia da base Imobzi traz imóvel NOVO, ele é comparado
//   com a busca dos clientes analisados nos últimos 60 dias (menos os frios).
//   Nota ≥ 75 → entra na lista de sugestões daquela visita (fonte ALERTA) e o
//   corretor recebe um e-mail com o COD IMOBZI e os botões.
var OFERTA = {
  MOTIVOS: ['Preço', 'Localização', 'Tamanho ou planta', 'Cliente já descartou', 'Imóvel indisponível', 'Outro'],
  REACOES: ['Amei!', 'Gostei', 'Não curti'],
  ALERTA_DIAS: 60, ALERTA_NOTA_MIN: 75, ALERTA_PESO_MIN: 45, ALERTA_POR_CLIENTE: 3, ALERTA_MAX: 50
};
var RESP_OFERTA = { SIM: 'VOU_OFERECER', NAO: 'NAO_SERVE' };

function lerSugestoes_() {
  var aba = abaSugestoes_();
  var ultima = aba.getLastRow();
  if (ultima < 2) return [];
  return aba.getRange(2, 1, ultima - 1, CAB_SUGESTOES.length).getValues().map(function (r, i) {
    var o = { _linha: i + 2 };
    CAB_SUGESTOES.forEach(function (c, j) { o[c] = r[j] instanceof Date ? dataHora_(r[j]) : r[j]; });
    o.codImobzi = codLimpo_(o.codImobzi);
    return o;
  }).filter(function (o) { return o.idAgendamento; });
}

function gravarCamposSugestao_(linha, campos) {
  var aba = abaSugestoes_();
  Object.keys(campos).forEach(function (col) {
    var j = CAB_SUGESTOES.indexOf(col);
    if (j >= 0) aba.getRange(linha, j + 1).setValue(celulaSegura_(campos[col]));
  });
}

// Códigos que o corretor marcou "Não serve" ou que o cliente "Não curtiu" (não sugerir de novo).
function codigosRecusados_(idCadastro) {
  var m = {};
  if (!idCadastro) return m;
  try {
    lerSugestoes_().forEach(function (s) {
      if (String(s.idCadastro) !== String(idCadastro)) return;
      if (s.respostaCorretor === RESP_OFERTA.NAO || s.reacaoCliente === 'Não curti') {
        if (s.codImobzi) m['B-' + s.codImobzi] = true;
        if (s.codigoMix) m['M-' + s.codigoMix] = true;
      }
    });
  } catch (e) { /* aba ainda não existe */ }
  return m;
}

// Histórico de ofertas do cliente para o MAX (visitas anteriores).
function historicoOfertas_(idCadastro, idAgendamento) {
  if (!idCadastro) return [];
  try {
    return lerSugestoes_().filter(function (s) {
      return String(s.idCadastro) === String(idCadastro) && String(s.idAgendamento) !== String(idAgendamento);
    }).slice(-15).map(function (s) {
      return {
        codImobzi: s.codImobzi || 'não informado', origem: s.origem, ficha: fichaSugestao_(s),
        corretor: s.respostaCorretor === RESP_OFERTA.SIM ? 'vai oferecer' : s.respostaCorretor === RESP_OFERTA.NAO ? 'não serve: ' + (s.motivoCorretor || 'sem motivo') : 'não marcou',
        cliente: s.reacaoCliente || (s.clienteQuerVisitar === 'SIM' ? 'quer visitar' : 'sem reação')
      };
    });
  } catch (e) { return []; }
}

function sugestoesPorChave_(campo, chave) {
  chave = String(chave || '');
  if (!/^[a-f0-9]{32,64}$/.test(chave)) return [];
  return lerSugestoes_().filter(function (s) { return String(s[campo]) === chave; })
    .sort(function (a, b) { return Number(a.ordem) - Number(b.ordem); });
}

function itemOferta_(s) {
  return {
    ordem: Number(s.ordem), origem: s.origem, fonte: s.fonte || 'DOSSIE', codImobzi: s.codImobzi, codigoMix: s.codigoMix || '',
    titulo: s.titulo || '', ficha: fichaSugestao_(s), foto: s.foto || '', linkAnuncio: s.linkAnuncio || '', nota: s.nota,
    porQueCombina: s.porQueCombina || '', oQuePodeIncomodar: s.oQuePodeIncomodar || '',
    resposta: s.respostaCorretor || '', motivo: s.motivoCorretor || '', reacaoCliente: s.reacaoCliente || '',
    querVisitar: s.clienteQuerVisitar === 'SIM', clienteAbriuEm: s.clienteAbriuEm || ''
  };
}

function cadastroPorId_(idCadastro) {
  if (!idCadastro) return null;
  var aba = abaCadastros_();
  var l = acharLinha_(aba, 'idCadastro', idCadastro);
  return l ? lerLinha_(aba, l) : null;
}

function linkSelecao_(chave) { return CONFIG.SITE + '/selecao/?k=' + chave; }
function linkOferta_(chave, ordem, resp) {
  return CONFIG.SITE + '/oferta/?k=' + chave + (ordem ? '&i=' + ordem : '') + (resp ? '&r=' + resp : '');
}

function respostaOferta_(lista) {
  var s0 = lista[0];
  var c = cadastroPorId_(s0.idCadastro);
  var ag = agendamentoPorId_(s0.idAgendamento);
  var itens = lista.map(itemOferta_);
  var oferecer = itens.filter(function (x) { return x.resposta === RESP_OFERTA.SIM; });
  var primeiro = primeiroNome_(c && c.nome);
  var msg = 'Olá, ' + (primeiro || 'tudo bem') + '! Separei ' + (oferecer.length === 1 ? 'um imóvel' : oferecer.length + ' imóveis') +
    ' que combinam com o que você me contou na visita. Dá uma olhada e me diz o que achou: ' + linkSelecao_(s0.chaveSelecao);
  return {
    ok: true, cliente: primeiro || 'cliente', idAgendamento: s0.idAgendamento, imovelVisitado: ag ? String(ag.imovel || '') : '',
    corretor: ag ? String(ag.corretor || '').replace(/^'/, '') : '', itens: itens, motivos: OFERTA.MOTIVOS,
    selecao: oferecer.length ? { link: linkSelecao_(s0.chaveSelecao), whatsapp: c && c.telefone ? linkWhatsApp_(c, msg) : '', mensagem: msg, total: oferecer.length } : null
  };
}

function rotaOferta_(d) {
  var lista = sugestoesPorChave_('chaveOferta', d.chave);
  if (!lista.length) return { ok: false, erro: 'link_invalido' };
  var agO = agendamentoPorId_(lista[0].idAgendamento);
  var bloqueio = exigeLoginCorretor_(d, agO && agO.corretorEmail);
  if (bloqueio) return bloqueio;
  if (d.acao === 'oferta_abrir') return respostaOferta_(lista);
  if (d.acao === 'oferta_responder') {
    var item = lista.filter(function (s) { return Number(s.ordem) === Number(d.ordem); })[0];
    if (!item) return { ok: false, erro: 'item_invalido' };
    var resp = d.resposta === 'sim' ? RESP_OFERTA.SIM : d.resposta === 'nao' ? RESP_OFERTA.NAO : '';
    if (!resp) return { ok: false, erro: 'resposta_invalida' };
    var motivo = resp === RESP_OFERTA.NAO ? String(d.motivo || '').slice(0, 40) : '';
    if (motivo && OFERTA.MOTIVOS.indexOf(motivo) < 0) motivo = 'Outro';
    gravarCamposSugestao_(item._linha, { respostaCorretor: resp, motivoCorretor: motivo, respondidoEm: dataHora_(new Date()) });
    return respostaOferta_(sugestoesPorChave_('chaveOferta', d.chave));
  }
  return { ok: false, erro: 'acao_desconhecida' };
}

// Página do cliente: só imóveis que o corretor vai oferecer, sem notas internas.
function respostaSelecao_(lista) {
  var s0 = lista[0];
  var c = cadastroPorId_(s0.idCadastro);
  var ag = agendamentoPorId_(s0.idAgendamento);
  var fone = String(ag && ag.corretorFone || '').replace(/\D/g, '');
  if (fone.length === 10 || fone.length === 11) fone = '55' + fone;
  return {
    ok: true, cliente: primeiroNome_(c && c.nome) || '', corretor: ag ? primeiroNome_(ag.corretor) : '',
    whatsappCorretor: fone ? 'https://wa.me/' + fone : '', reacoes: OFERTA.REACOES,
    itens: lista.filter(function (s) { return s.respostaCorretor === RESP_OFERTA.SIM; }).map(function (s) {
      return {
        ordem: Number(s.ordem), codImobzi: s.codImobzi, titulo: s.titulo || [s.tipo, s.bairro].filter(String).join(' · '),
        tipo: s.tipo || '', bairro: s.bairro || '', cidade: s.cidade || '', quartos: s.quartos || '', suites: s.suites || '', vagas: s.vagas || '',
        areaUtil: s.areaUtil || '', valor: Number(s.valor) || 0, foto: s.foto || '', linkAnuncio: s.linkAnuncio || '',
        reacao: s.reacaoCliente || '', querVisitar: s.clienteQuerVisitar === 'SIM'
      };
    })
  };
}

function rotaSelecao_(d) {
  var lista = sugestoesPorChave_('chaveSelecao', d.chave);
  if (!lista.length) return { ok: false, erro: 'link_invalido' };
  if (d.acao === 'selecao_abrir') {
    var agora = dataHora_(new Date());
    lista.forEach(function (s) { if (!s.clienteAbriuEm && s.respostaCorretor === RESP_OFERTA.SIM) gravarCamposSugestao_(s._linha, { clienteAbriuEm: agora }); });
    return respostaSelecao_(lista);
  }
  var item = lista.filter(function (s) { return Number(s.ordem) === Number(d.ordem) && s.respostaCorretor === RESP_OFERTA.SIM; })[0];
  if (!item) return { ok: false, erro: 'item_invalido' };
  if (d.acao === 'selecao_reagir') {
    var reacao = OFERTA.REACOES.indexOf(String(d.reacao)) >= 0 ? String(d.reacao) : '';
    if (!reacao) return { ok: false, erro: 'reacao_invalida' };
    var antes = item.reacaoCliente;
    gravarCamposSugestao_(item._linha, { reacaoCliente: reacao, reacaoEm: dataHora_(new Date()) });
    if (reacao === 'Amei!' && antes !== 'Amei!') avisarCorretorSelecao_(item, 'amou');
    return { ok: true };
  }
  if (d.acao === 'selecao_visitar') {
    if (item.clienteQuerVisitar !== 'SIM') {
      gravarCamposSugestao_(item._linha, { clienteQuerVisitar: 'SIM', querVisitarEm: dataHora_(new Date()) });
      avisarCorretorSelecao_(item, 'visitar');
    }
    return { ok: true };
  }
  return { ok: false, erro: 'acao_desconhecida' };
}

function avisarCorretorSelecao_(s, tipo) {
  try {
    var ag = agendamentoPorId_(s.idAgendamento);
    var c = cadastroPorId_(s.idCadastro);
    var para = String(ag && ag.corretorEmail || '').trim() || emailGestao_();
    var nome = c ? String(c.nome || '').replace(/^'/, '') : 'Cliente';
    var e = escaparHtml_;
    var assunto = '[' + (s.idCadastro || s.idAgendamento) + '] ' + (tipo === 'visitar' ? 'QUER VISITAR' : 'AMOU UM IMÓVEL') + ' · COD IMOBZI ' + (s.codImobzi || '—') + ' — ' + nome;
    var html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#1f2933;">' +
      '<div style="background:#0b1f3a;color:#fff;padding:14px 18px;border-radius:8px 8px 0 0;font-size:17px;font-weight:bold;">' +
        e(nome) + (tipo === 'visitar' ? ' quer visitar um imóvel da seleção' : ' marcou "Amei!" num imóvel da seleção') + '</div>' +
      '<div style="border:1px solid #e2e8f0;border-top:none;padding:18px;border-radius:0 0 8px 8px;">' +
        '<div style="margin-bottom:6px;">' + seloCodImobzi_(s.codImobzi, true) + ' ' + seloOrigem_(s.origem, true) + '</div>' +
        '<div style="font-size:14px;color:#334155;margin-bottom:14px;">' + e(fichaSugestao_(s)) + '</div>' +
        (c && c.telefone ? '<a href="' + e(linkWhatsApp_(c, 'Olá, ' + primeiroNome_(nome) + '! Vi que você ' + (tipo === 'visitar' ? 'quer visitar' : 'gostou d') + 'o imóvel cód. ' + (s.codImobzi || '') + '. Vamos combinar?')) +
          '" style="display:block;text-align:center;background:#25D366;color:#fff;font-weight:bold;text-decoration:none;padding:14px;border-radius:8px;">Falar com ' + e(primeiroNome_(nome)) + ' no WhatsApp</a>' : '') +
        '<p style="font-size:12px;color:#94a3b8;margin:12px 0 0;">Ver a seleção e marcar outros imóveis: <a href="' + e(linkOferta_(s.chaveOferta)) + '">abrir</a></p>' +
      '</div></div>';
    GmailApp.sendEmail(para, assunto, nome + (tipo === 'visitar' ? ' quer visitar' : ' amou') + ' o imóvel COD IMOBZI ' + (s.codImobzi || '—') + ': ' + fichaSugestao_(s),
      { htmlBody: html, name: CONFIG.REMETENTE_NOME });
  } catch (err) { console.error('Aviso da seleção: ' + err); }
}

// ── Alerta de imóvel novo no CRM ──────────────────────────────
// Chamado depois da troca da BASE_IMOBZI, com as linhas novas (códigos que não existiam).
function alertarImoveisNovos_(novos) {
  if (!novos || !novos.length) return 0;
  var limite = Date.now() - OFERTA.ALERTA_DIAS * 864e5;
  var relatorios = lerRelatorios_().filter(function (r) { return r.status === STATUS_REL.ANALISE_OK && r.analise; });
  // Última análise de cada cliente, dentro do prazo e que não esteja fria.
  var porCliente = {};
  relatorios.forEach(function (r) {
    var quando = parseDataHora_(r.analiseEm);
    if (!quando || quando < limite) return;
    var chave = r.idCadastro || r.idAgendamento;
    if (!porCliente[chave] || parseDataHora_(porCliente[chave].analiseEm) < quando) porCliente[chave] = r;
  });
  var sugestoes = lerSugestoes_();
  var imoveis = imoveisParaBusca_([], novos);
  var porCorretor = {}, total = 0;
  Object.keys(porCliente).forEach(function (k) {
    if (total >= OFERTA.ALERTA_MAX) return;
    var r = porCliente[k], a;
    try { a = JSON.parse(r.analise); } catch (e) { return; }
    if (!a.busca || (a.temperatura && a.temperatura.nivel === 'frio')) return;
    var daVisita = sugestoes.filter(function (s) { return String(s.idAgendamento) === String(r.idAgendamento); });
    if (!daVisita.length || !daVisita[0].chaveOferta) return; // só visitas com a lista de sugestões
    var recusados = codigosRecusados_(r.idCadastro);
    var jaTem = {}; daVisita.forEach(function (s) { jaTem[s.codImobzi] = true; });
    var achados = imoveis.map(function (im) {
      if (jaTem[im.codImobzi] || recusados[im.id]) return null;
      var n = notaImovelPosVisita_(im, a.busca);
      if (!n || n.nota < OFERTA.ALERTA_NOTA_MIN || n.pesoConhecido < OFERTA.ALERTA_PESO_MIN) return null;
      im.nota = n.nota; im.confianca = n.confianca; im.atende = n.atende;
      return im;
    }).filter(Boolean).sort(function (x, y) { return y.nota - x.nota; }).slice(0, OFERTA.ALERTA_POR_CLIENTE);
    if (!achados.length) return;
    var ordem = daVisita.reduce(function (m, s) { return Math.max(m, Number(s.ordem) || 0); }, 0);
    var aba = abaSugestoes_(), agora = dataHora_(new Date());
    var linhas = achados.map(function (im) {
      ordem++; im.ordem = ordem;
      return linhaSugestao_(r, {
        ordem: ordem, origem: ORIGEM_.BASE, codImobzi: im.codImobzi, codigoMix: '', tipo: im.tipo, bairro: im.bairro, cidade: im.cidade,
        quartos: im.quartos, suites: im.suites, vagas: im.vagas, areaUtil: im.areaUtil, valor: im.valor, nota: im.nota, confianca: im.confianca,
        porQueCombina: 'Imóvel novo no CRM. Atende: ' + (im.atende.join(', ') || 'a busca do cliente'), oQuePodeIncomodar: '',
        linkAnuncio: im.linkAnuncio, titulo: im.titulo, foto: im.foto
      }, daVisita[0].chaveOferta, daVisita[0].chaveSelecao, 'ALERTA', agora);
    });
    aba.getRange(aba.getLastRow() + 1, 1, linhas.length, CAB_SUGESTOES.length).setValues(linhas);
    var ag = agendamentoPorId_(r.idAgendamento);
    var para = String(ag && ag.corretorEmail || '').trim() || emailGestao_();
    (porCorretor[para] = porCorretor[para] || []).push({ r: r, imoveis: achados, chave: daVisita[0].chaveOferta });
    total += achados.length;
  });
  Object.keys(porCorretor).forEach(function (para) { enviarEmailAlerta_(para, porCorretor[para]); });
  return total;
}

function parseDataHora_(s) {
  var m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  if (!m) return 0;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0)).getTime();
}

function enviarEmailAlerta_(para, grupos) {
  var e = escaparHtml_;
  var n = grupos.reduce(function (s, g) { return s + g.imoveis.length; }, 0);
  var botoes = function (chave, ordem) {
    return '<a href="' + e(linkOferta_(chave, ordem, 'sim')) + '" style="display:inline-block;background:#1f9d63;color:#fff;font-weight:bold;text-decoration:none;padding:7px 12px;border-radius:6px;font-size:13px;margin:6px 6px 0 0;">✓ Vou oferecer</a>' +
      '<a href="' + e(linkOferta_(chave, ordem, 'nao')) + '" style="display:inline-block;background:#fff;color:#c0392b;border:1.5px solid #c0392b;font-weight:bold;text-decoration:none;padding:6px 12px;border-radius:6px;font-size:13px;margin:6px 0 0;">✕ Não serve</a>';
  };
  var html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:540px;margin:0 auto;color:#1f2933;">' +
    '<div style="background:#0b1f3a;color:#fff;padding:14px 18px;border-radius:8px 8px 0 0;">' +
      '<div style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#f0c674;">Imóvel novo no CRM · MAX</div>' +
      '<div style="font-size:18px;font-weight:bold;">' + n + (n === 1 ? ' imóvel novo combina' : ' imóveis novos combinam') + ' com seus clientes</div></div>' +
    '<div style="border:1px solid #e2e8f0;border-top:none;padding:18px;border-radius:0 0 8px 8px;">' +
    grupos.map(function (g) {
      var c = cadastroPorId_(g.r.idCadastro);
      return '<p style="margin:0 0 6px;font-size:15px;"><b>' + e(c ? String(c.nome || '').replace(/^'/, '') : 'Cliente ' + g.r.idCadastro) + '</b> <span style="color:#64748b;font-size:13px;">· visita ' + e(g.r.idAgendamento) + '</span></p>' +
        g.imoveis.map(function (im) {
          return '<div style="border:1px solid #e2e8f0;border-radius:6px;padding:8px 10px;margin:0 0 10px;">' +
            '<div style="margin-bottom:4px;">' + seloCodImobzi_(im.codImobzi, true) + ' ' + seloOrigem_(ORIGEM_.BASE, true) + ' <span style="font-size:12px;color:#64748b;">nota ' + im.nota + '/100</span></div>' +
            '<div style="font-size:13px;color:#334155;">' + e(fichaSugestao_(im)) + '</div>' +
            '<div style="font-size:12px;color:#64748b;margin-top:2px;">Atende: ' + e(im.atende.join(', ') || 'a busca do cliente') + '</div>' + botoes(g.chave, im.ordem) + '</div>';
        }).join('');
    }).join('') +
    '<p style="font-size:12px;color:#94a3b8;margin:8px 0 0;">Marque "Vou oferecer" para o imóvel entrar na seleção que você manda ao cliente.</p></div></div>';
  try {
    GmailApp.sendEmail(para, 'IMÓVEL NOVO NO CRM combina com ' + (grupos.length === 1 ? '1 cliente' : grupos.length + ' clientes') + ' · ' +
      grupos[0].imoveis.map(function (im) { return 'COD IMOBZI ' + im.codImobzi; }).join(', '),
      n + ' imóvel(is) novo(s) no CRM combinam com seus clientes. Abra o e-mail em HTML para ver e marcar.', { htmlBody: html, name: CONFIG.REMETENTE_NOME });
  } catch (err) { console.error('E-mail de alerta: ' + err); }
}

// ═══════════════════════════════════════════════════════════════
// AGENDA: REMARCAR (só gestores, pelo ADM)
// ═══════════════════════════════════════════════════════════════
// ADM (gestores) muda a data e a hora de uma visita SOLICITADA ou CONFIRMADA.
// O novo horário precisa estar livre no site (agenda por corretor: livre para
// o corretor da visita); o antigo volta a ficar livre. O corretor é avisado.
// (Função restaurada: tinha sido apagada sem querer no PR #57.)
function admRemarcarAgendamento_(id, data, hora) {
  data = String(data || '').trim(); hora = String(hora || '').trim();
  if (!RE_DATA_.test(data) || !RE_HORA_.test(hora)) return { ok: false, erro: 'horario_invalido' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  var antes, a;
  try {
    var aba = abaAgendamentos_();
    var linha = linhaAgendamento_(aba, 'idAgendamento', id);
    if (!linha) return { ok: false, erro: 'agendamento_nao_encontrado' };
    a = lerAgendamento_(aba, linha);
    if (a.status !== STATUS_AG.SOLICITADO && a.status !== STATUS_AG.CONFIRMADO) return { ok: false, erro: 'status_ja_definido' };
    if (a.data === data && a.hora === hora) return { ok: false, erro: 'mesmo_horario' };
    if (painelLigado_() && a.corretorEmail) {
      if (!corretoresLivres_(data, hora)[String(a.corretorEmail).toLowerCase()]) return { ok: false, erro: 'horario_indisponivel' };
    } else {
      var dia = horariosLivres_().filter(function (x) { return x.data === data; })[0];
      if (!dia || dia.horarios.indexOf(hora) < 0) return { ok: false, erro: 'horario_indisponivel' };
    }
    antes = { data: a.data, hora: a.hora };
    gravarAgendamento_(aba, linha, {
      data: "'" + data, hora: "'" + hora,
      remarcadaDe: rotuloVisita_(a.data, a.hora), remarcadaEm: dataHora_(new Date()),
      // a confirmação "a visita aconteceu?" passa a contar do novo horário
      confirmacaoPedidaEm: '', confirmacaoLembretes: '', confirmacaoUltimoEm: ''
    });
    try {
      var cad = abaCadastros_(false), lc = acharLinha_(cad, 'idCadastro', a.idCadastro);
      if (lc) atualizarCampos_(cad, lc, { visitaSolicitada: rotuloVisita_(data, hora) + ' (remarcada pela gestão)' });
    } catch (err) { console.error('Remarcar: cadastro ' + a.idCadastro + ': ' + err); }
  } finally {
    lock.releaseLock();
  }
  registrarAcao_('ADM', 'adm', 'remarcar', id, a.idCadastro, rotuloVisita_(antes.data, antes.hora) + ' → ' + rotuloVisita_(data, hora));
  var aviso = null;
  try { aviso = avisarRemarcacao_(id, antes); } catch (err) { console.error('Aviso de remarcação ' + id + ': ' + err); aviso = { ok: false, erro: 'falha_email' }; }
  var r = admAgenda_();
  r.aviso = aviso;
  return r;
}

// E-mail ao corretor da visita (sem corretor: gestão) com o novo dia e horário.
function avisarRemarcacao_(id, antes) {
  var aba = abaAgendamentos_();
  var linha = linhaAgendamento_(aba, 'idAgendamento', id);
  if (!linha) return { ok: false, erro: 'agendamento_nao_encontrado' };
  var a = lerAgendamento_(aba, linha);
  var para = a.corretorEmail || emailGestao_();
  var cliente = primeiroNome_(a.nome);
  var titulo = tituloImovel_(a.imovel);
  enviarAvisoCorretor_(para, {
    assunto: 'VISITA REMARCADA — ' + cliente + ' · ' + a.data.split('-').reverse().slice(0, 2).join('/') + ' ' + a.hora,
    faixa: 'Visita remarcada pela gestão',
    titulo: 'Nova data da visita com ' + cliente,
    nome: a.corretor,
    texto: 'A gestão alterou o dia e o horário desta visita. Confirme o novo horário com o cliente pelo WhatsApp.',
    linhas: [['Novo horário', quandoVisita_(a)], ['Antes', quandoVisita_(antes)], ['Cliente', cliente], ['Imóvel', a.imovel + (titulo ? ' — ' + titulo : '')]],
    ancora: 'visita=' + a.idAgendamento,
    semBotao: !painelLigado_(),
    rodape: 'Só a gestão pode alterar a data e a hora da visita.'
  });
  return { ok: true, para: para };
}


// ═══════════════════════════════════════════════════════════════
// PAINEL DO CORRETOR (lidderimoveis.com/painel)
// ═══════════════════════════════════════════════════════════════
// Cada corretor do rodízio (aba RODIZIO) tem login próprio: e-mail + senha.
//  • Convite: ADM → Corretores → Cadastro → "Enviar convite". Link de uso
//    único, válido por 48 h (/painel/?convite=…). O mesmo fluxo serve para
//    "Esqueci a senha".
//  • Senha: guardada só como hash HMAC-SHA256 com sal individual, 1.000
//    rodadas e uma "pimenta" (PAINEL_PEPPER) nas Propriedades do script.
//    Convites e sessões também ficam lá, só como hash do código.
//  • Sessão: 30 dias no aparelho; 5 senhas erradas travam o e-mail por 15 min.
//  • Dados: o corretor vê só os clientes e visitas dele (dados completos).
//  • Agenda por corretor (AGENDA_POR_CORRETOR = SIM): cada corretor marca os
//    horários dos próximos 14 dias (aba DISPONIBILIDADE + padrão semanal
//    opcional) dentro da moldura do ADM (Horários disponíveis). O site mostra
//    um horário se pelo menos um corretor marcou e está livre nele.
//  • Nunca grava nada no CRM (Imobzi): só leitura, como no resto do código.

var PAINEL = {
  PROP_LIGADO: 'AGENDA_POR_CORRETOR',
  CONVITE_HORAS: 48,
  SESSAO_DIAS: 30,
  MAX_FALHAS: 5,
  BLOQUEIO_SEG: 15 * 60,
  SENHA_MIN: 8,
  RODADAS: 1000,
  DIAS: 14,
  PRAZO_LEMBRETE_H: 2,     // visita SOLICITADA sem resposta: lembrete ao corretor
  PRAZO_ALERTA_H: 4,       // … e aviso aos Gestores de Venda
  HORA_COMERCIAL: [8, 20], // avisos de prazo só nesse intervalo
  AGENDA_VAZIA_DIAS: 3,
  HISTORICO_DIAS: 120      // quanto do passado o painel mostra
};
var ACESSO = { PENDENTE: 'CONVITE_PENDENTE', ENVIADO: 'CONVITE_ENVIADO', LIBERADO: 'LIBERADO' };
var ABA_DISPONIBILIDADE = 'DISPONIBILIDADE';
var CAB_DISPONIBILIDADE = ['email', 'data', 'horarios', 'atualizadoEm'];
var ABA_LOG = 'LOG_ACOES';
var CAB_LOG = ['quando', 'quem', 'perfil', 'acao', 'idAgendamento', 'idCadastro', 'detalhe'];
var RE_TOKEN_PAINEL_ = /^[a-f0-9]{64}$/;

function painelLigado_() {
  var c = CacheService.getScriptCache(), v = c.get('painel_ligado');
  if (v === null) { v = PropertiesService.getScriptProperties().getProperty(PAINEL.PROP_LIGADO) === 'SIM' ? '1' : '0'; c.put('painel_ligado', v, 60); }
  return v === '1';
}
function linkPainel_(ancora) { return CONFIG.SITE + '/painel/' + (ancora ? '#' + ancora : ''); }
// Recebe clientes: ativo pela gestão (vale mais), não pausado por ele mesmo e, com a agenda por corretor, com acesso liberado.
function elegivel_(c, ligado) { return !!c && c.ativo && !c.pausado && (!ligado || c.acesso === ACESSO.LIBERADO); }
function lerPadrao_(v) {
  if (!v) return null;
  try { var o = JSON.parse(String(v)); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
}

// ── Segredos (Propriedades do script) ───────────────────────────
function props_() { return PropertiesService.getScriptProperties(); }
function novoToken_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase().slice(0, 64); }
function chaveUsuario_(email) { return 'PC_U_' + hash_(String(email).toLowerCase()).slice(0, 40); }
function pimenta_() {
  var p = props_().getProperty('PAINEL_PEPPER');
  if (!p) { p = novoToken_(); props_().setProperty('PAINEL_PEPPER', p); }
  return p;
}
function hexBytes_(b) { return b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join(''); }
function hashSenha_(senha, sal) {
  var chave = Utilities.newBlob(pimenta_()).getBytes();
  var h = Utilities.computeHmacSha256Signature(Utilities.newBlob(sal + ':' + senha).getBytes(), chave);
  for (var i = 1; i < PAINEL.RODADAS; i++) h = Utilities.computeHmacSha256Signature(h, chave);
  return hexBytes_(h);
}
function iguais_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function lerSegredo_(chave) {
  var v = props_().getProperty(chave);
  if (!v) return null;
  try { return JSON.parse(v); } catch (e) { return null; }
}
function apagarAcesso_(email) {
  email = String(email || '').toLowerCase();
  if (!email) return;
  var p = props_();
  p.deleteProperty(chaveUsuario_(email));
  apagarInscricoes_(email); // celulares param de receber avisos
  // Sessões e convites desse e-mail
  var todos = p.getProperties();
  Object.keys(todos).forEach(function (k) {
    if (k.indexOf('PC_S_') !== 0 && k.indexOf('PC_C_') !== 0) return;
    try { if (JSON.parse(todos[k]).email === email) { p.deleteProperty(k); CacheService.getScriptCache().remove('pcs_' + k); } } catch (e) { p.deleteProperty(k); }
  });
}

// Atualiza colunas de um corretor na aba RODIZIO (sem reordenar a fila).
function atualizarCorretor_(email, campos) {
  var aba = abaRodizio_();
  var ultima = aba.getLastRow();
  if (ultima < 2) return false;
  var emails = aba.getRange(2, 3, ultima - 1, 1).getValues();
  for (var i = 0; i < emails.length; i++) {
    if (String(emails[i][0]).trim().toLowerCase() === String(email).toLowerCase()) {
      Object.keys(campos).forEach(function (k) {
        var col = CAB_RODIZIO.indexOf(k);
        if (col >= 0) aba.getRange(i + 2, col + 1).setValue(campos[k]);
      });
      return true;
    }
  }
  return false;
}

// ── Registro de ações (aba LOG_ACOES) ───────────────────────────
function abaLog_() {
  var ss = planilha_(false);
  var aba = ss.getSheetByName(ABA_LOG);
  if (!aba) {
    aba = ss.insertSheet(ABA_LOG);
    aba.getRange(1, 1, 1, CAB_LOG.length).setValues([CAB_LOG]).setFontWeight('bold').setBackground('#404040').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  }
  return aba;
}
function registrarAcao_(quem, perfil, acao, idAgendamento, idCadastro, detalhe) {
  try {
    abaLog_().appendRow([dataHora_(new Date()), celulaSegura_(String(quem || '')), perfil || '', acao || '',
      celulaSegura_(idAgendamento || ''), celulaSegura_(idCadastro || ''), celulaSegura_(String(detalhe || '').slice(0, 300))]);
  } catch (e) { console.error('LOG_ACOES: ' + e); }
}
function admLog_(limite) {
  var n = Math.max(20, Math.min(500, Number(limite) || 200));
  var aba = abaLog_(), ultima = aba.getLastRow();
  if (ultima < 2) return { ok: true, acoes: [] };
  var ini = Math.max(2, ultima - n + 1);
  var linhas = aba.getRange(ini, 1, ultima - ini + 1, CAB_LOG.length).getValues().reverse();
  var nomes = {};
  listarRodizio_().forEach(function (c) { nomes[c.email] = c.nome; });
  return { ok: true, acoes: linhas.map(function (r) {
    var o = {}; CAB_LOG.forEach(function (c, i) { o[c] = r[i] instanceof Date ? dataHora_(r[i]) : String(r[i]); });
    o.nome = nomes[String(o.quem).toLowerCase()] || o.quem;
    return o;
  }) };
}

// ── E-mails curtos ao corretor (avisos com "Abrir no painel") ───
function enviarAvisoCorretor_(para, o) {
  var e = escaparHtml_;
  var botao = o.link || linkPainel_(o.ancora);
  var linhas = (o.linhas || []).filter(function (l) { return l && l[1]; });
  var html =
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#262626;">' +
      '<div style="background:#404040;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0;border-bottom:3px solid #EF6236;">' +
        '<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#ffb59c;">' + e(o.faixa || 'Painel do Corretor') + '</div>' +
        '<div style="font-size:18px;font-weight:bold;margin-top:2px;">' + e(o.titulo) + '</div>' +
      '</div>' +
      '<div style="border:1px solid #e2e2e2;border-top:none;padding:20px;border-radius:0 0 8px 8px;">' +
        '<p style="margin:0 0 12px;">Olá' + (o.nome ? ', ' + e(primeiroNome_(o.nome)) : '') + '! ' + e(o.texto || '') + '</p>' +
        (linhas.length ? '<p style="margin:0 0 16px;background:#f7f7f7;padding:10px 12px;border-radius:6px;line-height:1.6;">' +
          linhas.map(function (l) { return '<b>' + e(l[0]) + ':</b> ' + e(l[1]); }).join('<br>') + '</p>' : '') +
        (o.semBotao ? '' : '<a href="' + e(botao) + '" style="display:block;text-align:center;background:#EF6236;color:#fff;font-weight:bold;text-decoration:none;padding:14px;border-radius:8px;font-size:16px;">' + e(o.botao || 'ABRIR NO PAINEL DO CORRETOR') + '</a>') +
        '<p style="font-size:12px;color:#888;margin:14px 0 0;">' + e(o.rodape || 'Os dados completos do cliente ficam só no seu painel (lidderimoveis.com/painel). Não encaminhe este e-mail.') + '</p>' +
      '</div></div>';
  GmailApp.sendEmail(para, o.assunto,
    (o.texto || '') + '\n' + linhas.map(function (l) { return l[0] + ': ' + l[1]; }).join('\n') + (o.semBotao ? '' : '\n\n' + (o.botao || 'Abrir no painel') + ': ' + botao),
    { htmlBody: html, name: CONFIG.REMETENTE_NOME });
  // Mesmo aviso no app MAX-Imob (notificação no celular), se o corretor ativou.
  if (!o.semPush) {
    try { enviarPushCorretor_(para, { titulo: o.faixa || 'MAX-Imob', texto: o.titulo, url: botao }); }
    catch (err) { console.error('Push: ' + (err && err.message || err)); }
  }
}

// Cadastro novo: o corretor da vez recebe só um aviso (o dossiê fica no painel).
function avisarNovoCliente_(idCadastro) {
  var c = cadastroPorId_(idCadastro);
  if (!c || !c.corretorEmail) return;
  var nome = primeiroNome_(c.nome);
  enviarAvisoCorretor_(c.corretorEmail, {
    assunto: 'NOVO CLIENTE PARA VOCÊ — ' + nome + (c.visitaSolicitada ? ' · visita ' + String(c.visitaSolicitada).replace(/^'/, '') : ''),
    faixa: 'Novo cliente · rodízio',
    titulo: nome + (c.visitaSolicitada ? ' pediu uma visita' : ' fez um cadastro'),
    nome: c.corretor,
    texto: c.visitaSolicitada
      ? 'Você recebeu um cliente com visita solicitada. Abra o painel, leia o dossiê do MAX (fica pronto em instantes) e confirme a visita com o cliente pelo WhatsApp.'
      : 'Você recebeu um cliente novo. Abra o painel para ver o contato e o dossiê do MAX (fica pronto em instantes).',
    linhas: [['Cliente', nome], ['Visita', String(c.visitaSolicitada || '').replace(/^'/, '')], ['Imóvel', String(c.visitarPrimeiro || c.imovelOrigem || '').replace(/^'/, '')], ['Cadastro', c.idCadastro]],
    ancora: 'cliente=' + c.idCadastro
  });
}

function avisarPosVisita_(r, c) {
  var ag = agendamentoPorId_(r.idAgendamento);
  if (!ag || !ag.corretorEmail) return;
  enviarAvisoCorretor_(ag.corretorEmail, {
    assunto: 'DOSSIÊ PÓS-VISITA PRONTO — ' + primeiroNome_(c ? c.nome : ag.nome),
    faixa: 'Dossiê Analítico Pós-Visita',
    titulo: 'O MAX analisou a visita com ' + primeiroNome_(c ? c.nome : ag.nome),
    nome: ag.corretor,
    texto: 'O dossiê pós-visita está no seu painel, com os imóveis sugeridos (marque "Vou oferecer" ou "Não serve") e a seleção para mandar ao cliente.',
    linhas: [['Visita', quandoVisita_(ag)], ['Imóvel', ag.imovel]],
    ancora: 'visita=' + ag.idAgendamento
  });
}

// ── Disponibilidade (aba DISPONIBILIDADE + padrão semanal) ──────
function abaDisponibilidade_() {
  var ss = planilha_(false);
  var aba = ss.getSheetByName(ABA_DISPONIBILIDADE);
  if (!aba) {
    aba = ss.insertSheet(ABA_DISPONIBILIDADE);
    aba.getRange(1, 1, 1, CAB_DISPONIBILIDADE.length).setValues([CAB_DISPONIBILIDADE]).setFontWeight('bold').setBackground('#EF6236').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  }
  return aba;
}
function lerDisponibilidade_() {
  var aba = abaDisponibilidade_(), ultima = aba.getLastRow();
  if (ultima < 2) return [];
  return aba.getRange(2, 1, ultima - 1, CAB_DISPONIBILIDADE.length).getValues().filter(function (r) { return r[0]; }).map(function (r) {
    return { email: String(r[0]).trim().toLowerCase(), data: dataTexto_(r[1]), horarios: String(r[2] || '').replace(/^'/, '').split(',').map(function (h) { return horaTexto_(h.trim()); }).filter(function (h) { return RE_HORA_.test(h); }) };
  });
}

// Moldura do ADM: próximos dias com os horários possíveis (45 min), sem
// filtro de ocupação. [{ data, ds, semana, dia, horarios }]
function molduraPainel_(agora) {
  var cfg = configAgenda_();
  var dias = [];
  for (var i = 0; i < PAINEL.DIAS; i++) {
    var d = new Date(agora.getTime() + i * 86400000);
    var data = Utilities.formatDate(d, CONFIG.TZ, 'yyyy-MM-dd');
    var ds = Number(Utilities.formatDate(d, CONFIG.TZ, 'u'));
    var horarios = [];
    if (cfg.bloqueadas.indexOf(data) < 0) {
      (cfg.semana[ds] || []).forEach(function (f) {
        for (var m = minutos_(f[0]); m + AGENDA.DURACAO_MIN <= minutos_(f[1]); m += AGENDA.DURACAO_MIN) {
          var h = hhmm_(m);
          if (horarios.indexOf(h) < 0) horarios.push(h);
        }
      });
    }
    horarios.sort();
    dias.push({ data: data, ds: ds, semana: DIAS_SEMANA[ds], dia: data.slice(8, 10) + '/' + data.slice(5, 7), horarios: horarios, bloqueado: cfg.bloqueadas.indexOf(data) >= 0 });
  }
  return { dias: dias, cfg: cfg };
}

// email → data → [horas] dentro da moldura (linha explícita vence o padrão semanal).
function mapaDisponibilidade_(lista, moldura) {
  var explicito = {};
  lerDisponibilidade_().forEach(function (r) { (explicito[r.email] = explicito[r.email] || {})[r.data] = r.horarios; });
  var mapa = {};
  lista.forEach(function (c) {
    var m = mapa[c.email] = {};
    moldura.dias.forEach(function (d) {
      var base = explicito[c.email] && explicito[c.email].hasOwnProperty(d.data) ? explicito[c.email][d.data]
        : (c.padraoSemanal && c.padraoSemanal[d.ds]) || [];
      m[d.data] = base.filter(function (h) { return d.horarios.indexOf(h) >= 0; });
    });
  });
  return mapa;
}

// Horários ocupados por corretor: "email|data hora" → idAgendamento
function ocupacaoPorCorretor_(agendamentos) {
  var o = {};
  (agendamentos || listarAgendamentos_()).forEach(function (a) {
    if (ocupaHorario_(a.status) && a.corretorEmail) o[String(a.corretorEmail).toLowerCase() + '|' + a.data + ' ' + a.hora] = a.idAgendamento;
  });
  return o;
}

function contextoAgenda_() {
  var agora = new Date();
  var lista = listarRodizio_();
  var moldura = molduraPainel_(agora);
  var eleg = lista.filter(function (c) { return elegivel_(c, true); });
  return { agora: agora, lista: lista, moldura: moldura, eleg: eleg, disp: mapaDisponibilidade_(eleg, moldura), ocup: ocupacaoPorCorretor_() };
}

// Corretores livres num horário: { email: true }
function corretoresLivres_(data, hora, ctx) {
  ctx = ctx || contextoAgenda_();
  var livres = {};
  ctx.eleg.forEach(function (c) {
    var dia = ctx.disp[c.email] && ctx.disp[c.email][data];
    if (dia && dia.indexOf(hora) >= 0 && !ctx.ocup[c.email + '|' + data + ' ' + hora]) livres[c.email] = true;
  });
  return livres;
}

// Mesmo formato de gerarHorarios_: dias com pelo menos um horário com corretor livre.
function horariosLivresPainel_(soEmail, ctx) {
  ctx = ctx || contextoAgenda_();
  var limite = Utilities.formatDate(new Date(ctx.agora.getTime() + ctx.moldura.cfg.antecedenciaHoras * 3600000), CONFIG.TZ, 'yyyy-MM-dd HH:mm');
  var maxDias = Math.min(PAINEL.DIAS, ctx.moldura.cfg.diasExibidos);
  var dias = [];
  ctx.moldura.dias.slice(0, maxDias).forEach(function (d) {
    var horarios = d.horarios.filter(function (h) {
      if (d.data + ' ' + h <= limite) return false;
      var livres = corretoresLivres_(d.data, h, ctx);
      return soEmail ? !!livres[soEmail] : Object.keys(livres).length > 0;
    });
    if (horarios.length) dias.push({ data: d.data, semana: d.semana, dia: d.dia, horarios: horarios });
  });
  return dias;
}

// ── Rodízio com agenda por corretor ─────────────────────────────
// permitidos: { email: true } dos livres no horário (null = todos os elegíveis,
// cadastro sem visita). 1 livre no horário = vai direto, sem rodízio, e ganha
// a marca "recebeuDireto". Com 2+, recebe o 1º da fila entre os livres; quem
// tem a marca é pulado (vai para o fim e perde a marca). Todos com a marca:
// recebe o 1º. Quem recebe pelo rodízio vai para o fim da fila.
// Chamar dentro do lock (grava a fila), a não ser com simular = true.
function escolherNaFila_(permitidos, simular, listaPronta) {
  var lista = listaPronta || listarRodizio_();
  var cands = lista.filter(function (c) { return elegivel_(c, true) && (!permitidos || permitidos[c.email]); });
  if (!cands.length) return null;
  var agora = dataHora_(new Date());
  if (permitidos && cands.length === 1) {
    var u = cands[0];
    if (simular) return u;
    u.recebeuDireto = true; u.ultimoClienteEm = agora;
    gravarFila_(lista);
    registrarAcao_('sistema', 'rodizio', 'direto', '', '', u.email + ' (único livre no horário)');
    u.direto = true;
    return u;
  }
  var pulados = [], escolhido = null;
  for (var i = 0; i < cands.length; i++) {
    if (cands[i].recebeuDireto) pulados.push(cands[i]); else { escolhido = cands[i]; break; }
  }
  if (!escolhido) { escolhido = cands[0]; pulados = []; }
  if (simular) return escolhido;
  var mover = pulados.concat([escolhido]);
  var fora = {};
  mover.forEach(function (c) { c.recebeuDireto = false; fora[c.email] = true; });
  escolhido.ultimoClienteEm = agora;
  gravarFila_(lista.filter(function (c) { return !fora[c.email]; }).concat(mover));
  registrarAcao_('sistema', 'rodizio', 'rodizio', '', '', escolhido.email + (pulados.length ? ' (pulou ' + pulados.map(function (p) { return p.email; }).join(', ') + ': recebeu direto antes)' : ''));
  return escolhido;
}

// ── Convite, senha e login ──────────────────────────────────────
function enviarConvite_(c, tipo) {
  var token = novoToken_();
  props_().setProperty('PC_C_' + hash_(token), JSON.stringify({ email: c.email, exp: Date.now() + PAINEL.CONVITE_HORAS * 3600000, tipo: tipo }));
  var link = CONFIG.SITE + '/painel/?convite=' + token;
  var novo = tipo === 'convite';
  enviarAvisoCorretor_(c.email, {
    assunto: novo ? 'Crie sua senha do Painel do Corretor — Lidder Imóveis' : 'Nova senha do Painel do Corretor — Lidder Imóveis',
    faixa: novo ? 'Convite · Painel do Corretor' : 'Nova senha',
    titulo: novo ? 'Seu acesso ao Painel do Corretor' : 'Crie uma nova senha',
    nome: c.nome,
    texto: novo
      ? 'Você foi cadastrado no Painel do Corretor da Lidder. Lá você marca seus horários de visita, recebe os clientes do rodízio, confirma visitas e lê os dossiês do MAX. Clique no botão para criar sua senha.'
      : 'Recebemos um pedido para criar uma nova senha do Painel do Corretor. Se não foi você, ignore este e-mail: a senha atual continua valendo.',
    linhas: [['Seu login', c.email], ['Link válido por', PAINEL.CONVITE_HORAS + ' horas (uso único)']],
    link: link,
    semPush: true,
    botao: novo ? 'CRIAR MINHA SENHA' : 'CRIAR NOVA SENHA',
    rodape: 'Este link é pessoal: não encaminhe. A Lidder nunca pede sua senha por e-mail ou WhatsApp.'
  });
}

function admConviteCorretor_(email) {
  var c = corretorPorEmail_(email);
  if (!c) return { ok: false, erro: 'corretor_nao_encontrado' };
  var tipo = c.acesso === ACESSO.LIBERADO ? 'reset' : 'convite';
  enviarConvite_(c, tipo);
  var campos = { conviteEnviadoEm: dataHora_(new Date()) };
  if (c.acesso !== ACESSO.LIBERADO) campos.acesso = ACESSO.ENVIADO;
  atualizarCorretor_(c.email, campos);
  registrarAcao_('ADM', 'adm', tipo === 'convite' ? 'convite_enviado' : 'link_nova_senha', '', '', c.email);
  var r = admRodizio_(); r.enviado = c.email; r.tipo = tipo;
  return r;
}

function admConviteTodos_() {
  var n = 0;
  listarRodizio_().forEach(function (c) {
    if (c.acesso === ACESSO.LIBERADO) return;
    try { enviarConvite_(c, 'convite'); atualizarCorretor_(c.email, { acesso: ACESSO.ENVIADO, conviteEnviadoEm: dataHora_(new Date()) }); n++; }
    catch (err) { console.error('Convite ' + c.email + ': ' + err); }
  });
  registrarAcao_('ADM', 'adm', 'convites_enviados', '', '', n + ' convite(s)');
  var r = admRodizio_(); r.enviados = n;
  return r;
}

function conviteValido_(token) {
  if (!RE_TOKEN_PAINEL_.test(String(token || ''))) return null;
  var chave = 'PC_C_' + hash_(token);
  var cv = lerSegredo_(chave);
  if (!cv || cv.exp < Date.now()) { if (cv) props_().deleteProperty(chave); return null; }
  var c = corretorPorEmail_(cv.email);
  if (!c) return null;
  return { chave: chave, corretor: c, tipo: cv.tipo };
}

function painelConviteInfo_(d) {
  var cv = conviteValido_(d.convite);
  if (!cv) return { ok: false, erro: 'convite_invalido' };
  return { ok: true, nome: primeiroNome_(cv.corretor.nome), email: cv.corretor.email, tipo: cv.tipo, senhaMin: PAINEL.SENHA_MIN };
}

function senhaFraca_(senha, email) {
  senha = String(senha || '');
  if (senha.length < PAINEL.SENHA_MIN || senha.length > 100) return 'senha_curta';
  if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) return 'senha_fraca';
  if (senha.toLowerCase().indexOf(String(email).split('@')[0].toLowerCase()) >= 0) return 'senha_fraca';
  return '';
}

function painelCriarSenha_(d) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  var cv, novo;
  try {
    cv = conviteValido_(d.convite);
    if (!cv) return { ok: false, erro: 'convite_invalido' };
    var problema = senhaFraca_(d.senha, cv.corretor.email);
    if (problema) return { ok: false, erro: problema };
    var sal = novoToken_().slice(0, 32);
    props_().setProperty(chaveUsuario_(cv.corretor.email), JSON.stringify({ email: cv.corretor.email, sal: sal, hash: hashSenha_(d.senha, sal), em: Date.now() }));
    props_().deleteProperty(cv.chave); // uso único
    // Senha nova derruba as sessões antigas desse corretor.
    var todos = props_().getProperties();
    Object.keys(todos).forEach(function (k) {
      if (k.indexOf('PC_S_') === 0) { try { if (JSON.parse(todos[k]).email === cv.corretor.email) { props_().deleteProperty(k); CacheService.getScriptCache().remove('pcs_' + k); } } catch (e) { /* ignora */ } }
    });
    apagarInscricoes_(cv.corretor.email); // aparelhos antigos param de receber; o app reativa sozinho ao entrar de novo
    novo = cv.corretor.acesso !== ACESSO.LIBERADO;
    atualizarCorretor_(cv.corretor.email, { acesso: ACESSO.LIBERADO, senhaCriadaEm: dataHora_(new Date()) });
  } finally {
    lock.releaseLock();
  }
  registrarAcao_(cv.corretor.email, 'corretor', novo ? 'senha_criada' : 'senha_trocada', '', '', '');
  try {
    enviarAvisoCorretor_(cv.corretor.email, novo ? {
      // 2º e-mail do cadastro (logo depois de criar a senha): link para instalar o app.
      assunto: 'Instale o app MAX-Imob no seu celular — Painel do Corretor',
      faixa: 'Passo 2 de 2 · Instalar o app',
      titulo: 'Senha criada! Agora instale o app MAX-Imob',
      nome: cv.corretor.nome,
      texto: 'Abra este e-mail NO SEU CELULAR e toque no botão: o painel vira um app na tela inicial, e você ativa as notificações para saber na hora quando chegar cliente novo, visita ou dossiê do MAX. No iPhone, use o Safari (iOS 16.4 ou mais novo).',
      linhas: [['Login', cv.corretor.email], ['Endereço', 'lidderimoveis.com/painel']],
      link: CONFIG.SITE + '/painel/?instalar=1',
      botao: 'INSTALAR O APP NO CELULAR',
      semPush: true,
      rodape: 'O app mostra só avisos curtos; os dados dos clientes continuam protegidos no painel, com a sua senha. Não encaminhe este e-mail.'
    } : {
      assunto: 'Sua senha do Painel do Corretor foi alterada',
      faixa: 'Senha alterada',
      titulo: 'Senha alterada com sucesso',
      nome: cv.corretor.nome,
      texto: 'A senha do seu Painel do Corretor acabou de ser alterada e as sessões antigas foram encerradas. Se não foi você, avise a gestão.',
      linhas: [['Endereço', 'lidderimoveis.com/painel'], ['Login', cv.corretor.email]],
      semPush: true,
      botao: 'ACESSAR O PAINEL DO CORRETOR'
    });
  } catch (err) { console.error('E-mail de confirmação: ' + err); }
  return painelEntrar_(cv.corretor);
}

function painelEntrar_(c) {
  var token = novoToken_();
  var exp = Date.now() + PAINEL.SESSAO_DIAS * 86400000;
  props_().setProperty('PC_S_' + hash_(token), JSON.stringify({ email: c.email, exp: exp }));
  try { atualizarCorretor_(c.email, { ultimoAcessoEm: dataHora_(new Date()) }); } catch (e) { /* não impede o login */ }
  return { ok: true, token: token, expira: exp, nome: c.nome };
}

function painelLogin_(d) {
  var email = String(d.email || '').trim().toLowerCase();
  if (!RE_EMAIL_.test(email)) return { ok: false, erro: 'login_invalido' };
  var cache = CacheService.getScriptCache();
  var chaveFalhas = 'pcf_' + hash_(email).slice(0, 40);
  var falhas = parseInt(cache.get(chaveFalhas) || '0', 10);
  if (falhas >= PAINEL.MAX_FALHAS) return { ok: false, erro: 'bloqueado' };
  var c = corretorPorEmail_(email);
  var u = lerSegredo_(chaveUsuario_(email));
  var certo = !!(c && u && c.acesso === ACESSO.LIBERADO && iguais_(hashSenha_(String(d.senha || ''), u.sal), u.hash));
  if (!certo) {
    cache.put(chaveFalhas, String(falhas + 1), PAINEL.BLOQUEIO_SEG);
    if (falhas + 1 >= PAINEL.MAX_FALHAS) registrarAcao_(email, 'corretor', 'login_bloqueado', '', '', PAINEL.MAX_FALHAS + ' senhas erradas');
    return { ok: false, erro: 'login_invalido' }; // não diz se o e-mail existe
  }
  cache.remove(chaveFalhas);
  registrarAcao_(email, 'corretor', 'login', '', '', '');
  return painelEntrar_(c);
}

function painelEsqueci_(d) {
  var email = String(d.email || '').trim().toLowerCase();
  var cache = CacheService.getScriptCache();
  var k = 'pce_' + hash_(email).slice(0, 40);
  if (RE_EMAIL_.test(email) && !cache.get(k)) {
    cache.put(k, '1', 10 * 60); // no máximo 1 e-mail a cada 10 min
    var c = corretorPorEmail_(email);
    if (c && c.acesso !== ACESSO.PENDENTE) {
      try { enviarConvite_(c, c.acesso === ACESSO.LIBERADO ? 'reset' : 'convite'); registrarAcao_(email, 'corretor', 'esqueci_senha', '', '', ''); }
      catch (err) { console.error('Esqueci a senha: ' + err); }
    }
  }
  return { ok: true }; // mesma resposta sempre (não revela quem é cadastrado)
}

// Sessão do painel → corretor (ou null). Usada também pelas páginas
// /visita/, /relatorio/ e /oferta/ quando a agenda por corretor está ligada.
function painelSessao_(token) {
  if (!RE_TOKEN_PAINEL_.test(String(token || ''))) return null;
  var chave = 'PC_S_' + hash_(token);
  var cache = CacheService.getScriptCache();
  var email = cache.get('pcs_' + chave);
  if (!email) {
    var s = lerSegredo_(chave);
    if (!s || s.exp < Date.now()) { if (s) props_().deleteProperty(chave); return null; }
    email = s.email;
    cache.put('pcs_' + chave, email, 600);
  }
  var c = corretorPorEmail_(email);
  return c && c.acesso === ACESSO.LIBERADO ? c : null;
}

function exigeLoginCorretor_(d, emailDono) {
  if (!painelLigado_() || !emailDono) return null; // sem corretor: o link do e-mail da gestão continua valendo
  var c = painelSessao_(d.painelToken);
  if (!c) return { ok: false, erro: 'login_necessario' };
  if (c.email !== String(emailDono).trim().toLowerCase()) return { ok: false, erro: 'outro_corretor' };
  return null;
}

// ── App MAX-Imob: notificações no celular (Web Push, padrão VAPID) ──
// Sem serviço de terceiros e sem configuração: na 1ª vez o script cria o par
// de chaves VAPID (P-256) e guarda nas Propriedades (VAPID_PRIVADA/VAPID_PUBLICA).
// O aviso enviado ao celular vai SEM conteúdo: o app acorda, pergunta ao
// script "o que chegou?" (painel_push_ultimo) e mostra só o título curto
// (o mesmo do assunto do e-mail). Nenhum dado do cliente fica no Google/Apple/Mozilla.
// Inscrições: Propriedades PC_P_<hash do endpoint> = { email, ep, em }.
var PUSH = {
  TTL_SEG: 86400,          // o serviço de push guarda o aviso por até 24 h (celular desligado)
  FILA_SEG: 6 * 3600,      // o texto do aviso espera o app buscar por até 6 h
  MAX_APARELHOS: 5,        // por corretor (o mais antigo sai)
  SUB: 'https://lidderimoveis.com',
  // Só estes serviços de push recebem chamadas do script (evita URL arbitrária).
  HOSTS: /^(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/
};

// Curva P-256 em BigInt (V8 do Apps Script).
var P256_ = null;
function p256_() {
  if (P256_) return P256_;
  var B = BigInt;
  P256_ = {
    p: B('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
    n: B('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
    G: [B('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), B('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')]
  };
  return P256_;
}
function ecMod_(a, m) { var r = a % m; return r < BigInt(0) ? r + m : r; }
function ecInv_(a, m) {
  var t = BigInt(0), nt = BigInt(1), r = m, nr = ecMod_(a, m), q, x;
  while (nr !== BigInt(0)) { q = r / nr; x = t - q * nt; t = nt; nt = x; x = r - q * nr; r = nr; nr = x; }
  return ecMod_(t, m);
}
function ecSoma_(P, Q) {
  var c = p256_(), p = c.p;
  if (!P) return Q; if (!Q) return P;
  var l;
  if (P[0] === Q[0]) {
    if (ecMod_(P[1] + Q[1], p) === BigInt(0)) return null;
    l = ecMod_((BigInt(3) * P[0] * P[0] - BigInt(3)) * ecInv_(BigInt(2) * P[1], p), p);
  } else {
    l = ecMod_((Q[1] - P[1]) * ecInv_(Q[0] - P[0], p), p);
  }
  var x = ecMod_(l * l - P[0] - Q[0], p);
  return [x, ecMod_(l * (P[0] - x) - P[1], p)];
}
function ecMult_(k, P) {
  var R = null, A = P;
  while (k > BigInt(0)) { if (k & BigInt(1)) R = ecSoma_(R, A); A = ecSoma_(A, A); k >>= BigInt(1); }
  return R;
}
function bytesParaBig_(b) { var h = '0x'; for (var i = 0; i < b.length; i++) h += ('0' + (b[i] & 0xff).toString(16)).slice(-2); return BigInt(h); }
function bigParaBytes_(v) {
  var h = v.toString(16); while (h.length < 64) h = '0' + h;
  var out = []; for (var i = 0; i < 64; i += 2) { var x = parseInt(h.substr(i, 2), 16); out.push(x > 127 ? x - 256 : x); }
  return out;
}
function b64url_(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }
function aleatorioBig_(n) {
  // 4 UUIDs v4 (SecureRandom do Google) → SHA-256 → número em [1, n-1]
  var sem = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid() + Date.now();
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sem, Utilities.Charset.UTF_8);
  return ecMod_(bytesParaBig_(b), n - BigInt(1)) + BigInt(1);
}
function chavesVapid_() {
  var p = props_(), d = p.getProperty('VAPID_PRIVADA'), pub = p.getProperty('VAPID_PUBLICA');
  if (d && pub) return { d: BigInt('0x' + d), pub: pub };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    d = p.getProperty('VAPID_PRIVADA'); pub = p.getProperty('VAPID_PUBLICA');
    if (d && pub) return { d: BigInt('0x' + d), pub: pub };
    var c = p256_(), k = aleatorioBig_(c.n), Q = ecMult_(k, c.G);
    pub = b64url_([4].concat(bigParaBytes_(Q[0]), bigParaBytes_(Q[1])));
    p.setProperty('VAPID_PRIVADA', k.toString(16)); p.setProperty('VAPID_PUBLICA', pub);
    return { d: k, pub: pub };
  } finally { lock.releaseLock(); }
}
// Assinatura ECDSA P-256 / SHA-256 no formato do JWT (r||s, 64 bytes).
function assinarES256_(texto, d) {
  var c = p256_();
  var e = bytesParaBig_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8));
  for (;;) {
    var k = aleatorioBig_(c.n), R = ecMult_(k, c.G), r = ecMod_(R[0], c.n);
    if (r === BigInt(0)) continue;
    var s = ecMod_(ecInv_(k, c.n) * (e + r * d), c.n);
    if (s === BigInt(0)) continue;
    return bigParaBytes_(r).concat(bigParaBytes_(s));
  }
}
function jwtVapid_(aud) {
  var cache = CacheService.getScriptCache(), ck = 'vapid_' + hash_(aud).slice(0, 30);
  var t = cache.get(ck);
  if (t) return t;
  var ch = chavesVapid_();
  var cab = b64url_(Utilities.newBlob(JSON.stringify({ typ: 'JWT', alg: 'ES256' })).getBytes());
  var corpo = b64url_(Utilities.newBlob(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: PUSH.SUB })).getBytes());
  t = cab + '.' + corpo + '.' + b64url_(assinarES256_(cab + '.' + corpo, ch.d));
  cache.put(ck, t, 11 * 3600);
  return t;
}
function endpointValido_(ep) {
  var m = String(ep || '').match(/^https:\/\/([^\/:?#]+)\/[^\s]{8,700}$/);
  return !!(m && PUSH.HOSTS.test(m[1].toLowerCase()));
}
function chavePush_(ep) { return 'PC_P_' + hash_(ep).slice(0, 40); }
function inscricoesDe_(email) {
  var todos = props_().getProperties(), out = [];
  Object.keys(todos).forEach(function (k) {
    if (k.indexOf('PC_P_') !== 0) return;
    try { var o = JSON.parse(todos[k]); if (o.email === email) { o.chave = k; out.push(o); } } catch (e) { /* ignora */ }
  });
  return out.sort(function (a, b) { return a.em - b.em; });
}
function apagarInscricoes_(email) { inscricoesDe_(String(email || '').toLowerCase()).forEach(function (s) { props_().deleteProperty(s.chave); }); }

function painelPushChave_() { return { ok: true, chave: chavesVapid_().pub }; }
function painelPushInscrever_(c, d) {
  var ep = String(d.endpoint || '');
  if (!endpointValido_(ep)) return { ok: false, erro: 'push_invalido' };
  var todas = inscricoesDe_(c.email), ja = todas.some(function (s) { return s.ep === ep; });
  var lista = todas.filter(function (s) { return s.ep !== ep; });
  while (lista.length >= PUSH.MAX_APARELHOS) props_().deleteProperty(lista.shift().chave);
  var outro = lerSegredo_(chavePush_(ep)); // mesmo aparelho com outro corretor: passa a ser deste
  props_().setProperty(chavePush_(ep), JSON.stringify({ email: c.email, ep: ep, em: Date.now() }));
  if (!ja) registrarAcao_(c.email, 'corretor', 'notificacoes_ativadas', '', '', outro && outro.email !== c.email ? 'aparelho trocou de corretor' : '');
  return { ok: true, aparelhos: lista.length + 1 };
}
function painelPushCancelar_(c, d) {
  var k = chavePush_(String(d.endpoint || '')), s = lerSegredo_(k);
  if (s && s.email === c.email) { props_().deleteProperty(k); registrarAcao_(c.email, 'corretor', 'notificacoes_desativadas', '', '', ''); }
  return { ok: true };
}
// Chamado pelo app (service worker) quando chega um aviso: devolve os textos
// guardados para AQUELE aparelho e apaga. Quem não tem o endpoint não lê nada.
function painelPushUltimo_(d) {
  var ep = String(d.endpoint || '');
  if (!endpointValido_(ep)) return { ok: true, avisos: [] };
  var ck = 'pcpm_' + hash_(ep).slice(0, 40), cache = CacheService.getScriptCache();
  var v = cache.get(ck); cache.remove(ck);
  var avisos = []; try { avisos = v ? JSON.parse(v) : []; } catch (e) { avisos = []; }
  return { ok: true, avisos: avisos };
}
// Envia o aviso para todos os aparelhos do corretor. o = { titulo, texto, url }
function enviarPushCorretor_(email, o) {
  if (typeof BigInt === 'undefined') return 0;
  email = String(email || '').trim().toLowerCase();
  var subs = inscricoesDe_(email);
  if (!subs.length) return 0;
  var url = String(o.url || '');
  if (url.indexOf(CONFIG.SITE + '/') !== 0) url = CONFIG.SITE + '/painel/';
  var aviso = { t: String(o.titulo || 'MAX-Imob').slice(0, 60), c: String(o.texto || '').slice(0, 140), u: url.slice(CONFIG.SITE.length), em: Date.now() };
  var cache = CacheService.getScriptCache(), pub = chavesVapid_().pub;
  var pedidos = subs.map(function (s) {
    var ck = 'pcpm_' + hash_(s.ep).slice(0, 40), fila = [];
    try { fila = JSON.parse(cache.get(ck) || '[]'); } catch (e) { fila = []; }
    fila.push(aviso); cache.put(ck, JSON.stringify(fila.slice(-5)), PUSH.FILA_SEG);
    var aud = s.ep.match(/^https:\/\/[^\/]+/)[0];
    return { url: s.ep, method: 'post', muteHttpExceptions: true, followRedirects: false, payload: '',
      headers: { TTL: String(PUSH.TTL_SEG), Urgency: 'high', Authorization: 'vapid t=' + jwtVapid_(aud) + ', k=' + pub } };
  });
  var ok = 0;
  UrlFetchApp.fetchAll(pedidos).forEach(function (r, i) {
    var st = r.getResponseCode();
    if (st >= 200 && st < 300) ok++;
    else if (st === 404 || st === 410) props_().deleteProperty(subs[i].chave); // aparelho desinstalou / revogou
    else console.error('Push ' + st + ' (' + pedidos[i].url.split('/')[2] + '): ' + String(r.getContentText()).slice(0, 200));
  });
  return ok;
}
function painelPushTeste_(c) {
  var n = enviarPushCorretor_(c.email, { titulo: 'MAX-Imob', texto: 'Notificações ativadas! É assim que você vai ver os avisos de clientes e visitas.', url: CONFIG.SITE + '/painel/' });
  return { ok: true, enviados: n };
}

// ── Rotas do painel ─────────────────────────────────────────────
function rotaPainel_(d) {
  if (d.acao === 'painel_convite_info') return painelConviteInfo_(d);
  if (d.acao === 'painel_criar_senha') return painelCriarSenha_(d);
  if (d.acao === 'painel_login') return painelLogin_(d);
  if (d.acao === 'painel_esqueci') return painelEsqueci_(d);
  if (d.acao === 'painel_push_ultimo') return painelPushUltimo_(d); // app do celular (sem sessão: vale o endpoint do aparelho)
  var c = painelSessao_(d.token);
  if (!c) return { ok: false, erro: 'nao_autenticado' };
  if (d.acao === 'painel_sair') {
    props_().deleteProperty('PC_S_' + hash_(d.token));
    CacheService.getScriptCache().remove('pcs_PC_S_' + hash_(d.token));
    return { ok: true };
  }
  if (d.acao === 'painel_dados') return painelDados_(c);
  if (d.acao === 'painel_push_chave') return painelPushChave_();
  if (d.acao === 'painel_push_inscrever') return painelPushInscrever_(c, d);
  if (d.acao === 'painel_push_cancelar') return painelPushCancelar_(c, d);
  if (d.acao === 'painel_push_teste') return painelPushTeste_(c);
  if (d.acao === 'painel_status') return painelStatus_(c, d.idAgendamento, d.status);
  if (d.acao === 'painel_disponibilidade') return painelSalvarDisponibilidade_(c, d.dias, d.padrao);
  if (d.acao === 'painel_pausa') return painelPausa_(c, d.pausado);
  if (d.acao === 'painel_pdf') return painelPdf_(c, d);
  if (d.acao === 'painel_cards_lidos') return painelCardsLidos_(c, d.idAgendamento);
  if (d.acao === 'painel_estatisticas') return painelEstatisticas_(c, d.dias);
  if (d.acao === 'painel_whatsapp') { registrarAcao_(c.email, 'corretor', 'whatsapp_aberto', d.idAgendamento || '', d.idCadastro || '', ''); return { ok: true }; }
  return { ok: false, erro: 'acao_desconhecida' };
}

function painelDados_(c) {
  var ctx = contextoAgenda_();
  var hoje = Utilities.formatDate(ctx.agora, CONFIG.TZ, 'yyyy-MM-dd');
  var desdeMs = ctx.agora.getTime() - PAINEL.HISTORICO_DIAS * 86400000;
  var relatorios = {};
  try { lerRelatorios_().forEach(function (r) { relatorios[r.idAgendamento] = r; }); } catch (e) { /* sem aba */ }
  var titulos = {};
  try { listarPortfolio_().forEach(function (im) { titulos[String(im.idImovel)] = String(im.titulo || ''); }); } catch (e) { /* sem mix */ }
  var sug = {};
  var evSug = []; // eventos das sugestões (imóvel novo do CRM, reações do cliente)
  try {
    lerSugestoes_().forEach(function (s) {
      var cod = codLimpo_(s.codImobzi) ? 'COD IMOBZI ' + codLimpo_(s.codImobzi) : (s.codigoMix ? 'imóvel ' + s.codigoMix : 'um imóvel');
      if (s.fonte === 'ALERTA' && s.sugeridoEm) evSug.push({ id: String(s.idAgendamento), em: s.sugeridoEm, tipo: 'novo_imovel', nivel: 'info', t: 'Imóvel novo no CRM combina com {c}: ' + cod + (s.nota !== '' ? ' (nota ' + s.nota + ')' : '') + '. Marque Vou oferecer / Não serve.' });
      if (s.clienteQuerVisitar === 'SIM' && s.querVisitarEm) evSug.push({ id: String(s.idAgendamento), em: s.querVisitarEm, tipo: 'quer_visitar', nivel: 'alerta', t: '{c} QUER VISITAR o ' + cod + '. Chame no WhatsApp.' });
      else if ((s.reacaoCliente === 'Amei!' || s.reacaoCliente === 'Gostei') && s.reacaoEm) evSug.push({ id: String(s.idAgendamento), em: s.reacaoEm, tipo: 'reacao', nivel: 'ok', t: '{c} marcou "' + s.reacaoCliente + '" no ' + cod + '.' });
      if (s.clienteAbriuEm) evSug.push({ id: String(s.idAgendamento), em: s.clienteAbriuEm, tipo: 'abriu_selecao', nivel: 'ok', t: '{c} abriu a seleção de imóveis que você enviou.', unico: true });
      var k = String(s.idAgendamento);
      var x = sug[k] = sug[k] || { total: 0, oferecer: 0, naoServe: 0, chaveOferta: '', chaveSelecao: '' };
      x.total++;
      if (s.respostaCorretor === RESP_OFERTA.SIM) x.oferecer++;
      if (s.respostaCorretor === RESP_OFERTA.NAO) x.naoServe++;
      if (s.chaveOferta) x.chaveOferta = String(s.chaveOferta);
      if (s.chaveSelecao) x.chaveSelecao = String(s.chaveSelecao);
    });
  } catch (e) { /* sem aba */ }
  var meu = function (email) { return String(email || '').trim().toLowerCase() === c.email; };
  var limpa = function (v) { return String(v == null ? '' : v).replace(/^'/, ''); };

  var visitas = listarAgendamentos_().filter(function (a) {
    if (!meu(a.corretorEmail)) return false;
    var t = inicioVisitaMs_(a);
    return !t || t >= desdeMs || a.status === STATUS_AG.SOLICITADO || a.status === STATUS_AG.CONFIRMADO;
  }).map(function (a) {
    var r = relatorios[a.idAgendamento] || null;
    var s = sug[a.idAgendamento] || null;
    return {
      idAgendamento: a.idAgendamento, idCadastro: a.idCadastro, data: a.data, hora: a.hora, status: a.status, statusEm: a.statusEm || a.canceladoEm || '',
      nome: limpa(a.nome), telefone: limpa(a.telefone), imovel: limpa(a.imovel), tituloImovel: titulos[limpa(a.imovel)] || '', codImobzi: limpa(a.codImobzi),
      criadoEm: a.criadoEm, remarcadaDe: a.remarcadaDe || '', chave: a.chaveRelatorio || '',
      relatorio: r ? { status: r.status, salvoEm: r.salvoEm, temPdf: !!r.analisePdfUrl } : null,
      cardsLidosEm: a.cardsLidosEm || '',
      cardsPos: r && r.analise ? (lerJson_(r.analise, {}).cardsCorretor || []) : [],
      sugestoes: s ? { total: s.total, oferecer: s.oferecer, naoServe: s.naoServe, chaveOferta: s.chaveOferta, chaveSelecao: s.chaveSelecao } : null
    };
  }).sort(function (a, b) { return (a.data + a.hora) < (b.data + b.hora) ? -1 : 1; });

  var clientes = [];
  var abaC = abaCadastros_(), ult = abaC.getLastRow();
  if (ult >= 2) {
    var col = function (n) { return CAB_CADASTROS.indexOf(n); };
    abaC.getRange(2, 1, ult - 1, CAB_CADASTROS.length).getValues().forEach(function (r) {
      if (!meu(r[col('corretorEmail')])) return;
      var t = Number(r[col('recebidoTimestamp')]) || 0;
      if (t && t < desdeMs) return;
      var cc = {}; CAB_CADASTROS.forEach(function (k, i) { cc[k] = r[i] instanceof Date ? dataHora_(r[i]) : r[i]; });
      var ti = textoInteresse_(cc);
      clientes.push({
        idCadastro: cc.idCadastro, nome: limpa(cc.nome), telefone: limpa(cc.telefone), email: limpa(cc.email), objetivo: cc.objetivo,
        quartos: limpa(cc.quartos), faixa: limpa(cc.faixaInvestimento), prazo: limpa(cc.prazoCompra), prioridades: limpa(cc.prioridades),
        recebidoEm: cc.recebidoEm, ts: t, visitaSolicitada: limpa(cc.visitaSolicitada), idAgendamento: cc.idAgendamento || '',
        interessePrimeiro: ti.primeiro || '', interesseOutros: ti.outros || [],
        nota: cc.notaMax === '' ? null : cc.notaMax, temperatura: limpa(cc.temperaturaMax), pontoCritico: limpa(cc.pontoCriticoMax),
        dossie: cc.status === STATUS.DOSSIE_OK && !!cc.dossiePdfUrl, dossieStatus: cc.status,
        // Grupo de Gatilho de Origem: só o selo e os insights práticos (sem teoria).
        ggo: ggoUsado_(cc) ? GGO.NOMES[ggoUsado_(cc)] : (ggoDireto_(cc.ggoOrigem) ? GGO.DIRETO : ''),
        comoFalar: (function () { var a = null; try { a = JSON.parse(cc.dossie || 'null'); } catch (e) { a = null; } return comoFalar_(cc, a); })(),
        followUp: ggoFollowUp_(cc),
        cards: cardsDoCadastro_(cc)
      });
    });
  }
  clientes.sort(function (a, b) { return b.ts - a.ts; });
  // Cards do dossiê também no cartão da visita (abre no dia da visita).
  var cardsPorCad = {};
  clientes.forEach(function (x) { cardsPorCad[x.idCadastro] = x.cards; });
  visitas.forEach(function (v) { v.cards = cardsPorCad[v.idCadastro] || []; });
  var avisos = avisosPainel_(c, visitas, clientes, evSug, ctx.agora.getTime());

  // Horários: moldura + o que ele marcou + onde já tem visita.
  var meuDisp = mapaDisponibilidade_([c], ctx.moldura)[c.email];
  var ocupados = {};
  Object.keys(ctx.ocup).forEach(function (k) {
    var p = k.split('|');
    if (p[0] !== c.email) return;
    var dh = p[1].split(' ');
    (ocupados[dh[0]] = ocupados[dh[0]] || []).push(dh[1]);
  });
  var lista = ctx.lista;
  var fila = lista.filter(function (x) { return elegivel_(x, true); });
  var pos = -1;
  fila.forEach(function (x, i) { if (x.email === c.email) pos = i; });
  var daVez = escolherNaFila_(null, true, lista);

  return {
    ok: true, hoje: hoje, ligado: painelLigado_(), duracaoMin: AGENDA.DURACAO_MIN,
    corretor: { nome: c.nome, email: c.email, telefone: c.telefone, creci: c.creci, ativo: c.ativo, pausado: c.pausado, desativadoPelaGestao: !c.ativo, recebeuDireto: c.recebeuDireto,
      posicaoFila: pos >= 0 ? pos + 1 : null, naFila: fila.length, daVez: !!(daVez && daVez.email === c.email) },
    visitas: visitas, clientes: clientes, avisos: avisos,
    horarios: { dias: ctx.moldura.dias.map(function (d) { return { data: d.data, ds: d.ds, semana: d.semana, dia: d.dia, horarios: d.horarios, bloqueado: d.bloqueado }; }),
      marcados: meuDisp, ocupados: ocupados, padrao: c.padraoSemanal || null, antecedenciaHoras: ctx.moldura.cfg.antecedenciaHoras }
  };
}

// Mensagens do Dashboard do corretor: últimos 14 dias, mais novas primeiro.
// Junta clientes novos, sugestões (imóvel novo do CRM, reações do cliente)
// e o que a gestão fez nas visitas dele (LOG_ACOES). Só leitura.
function avisosPainel_(c, visitas, clientes, evSug, agoraMs) {
  var desde = agoraMs - 14 * 86400000;
  var porVisita = {}, porCad = {};
  visitas.forEach(function (a) { porVisita[a.idAgendamento] = a; });
  clientes.forEach(function (x) { porCad[x.idCadastro] = x; });
  var nomeDe = function (a) { return a ? String(a.nome || '').trim().split(/\s+/)[0] || 'Cliente' : 'Cliente'; };
  var lista = [];
  var add = function (ms, tipo, nivel, texto, idAg, idCad) {
    if (!ms || ms < desde) return;
    lista.push({ ms: ms, quando: Utilities.formatDate(new Date(ms), CONFIG.TZ, 'dd/MM HH:mm'), tipo: tipo, nivel: nivel, texto: texto, idAgendamento: idAg || '', idCadastro: idCad || '' });
  };
  clientes.forEach(function (x) {
    var a = x.idAgendamento ? porVisita[x.idAgendamento] : null;
    add(x.ts, 'novo_cliente', 'info', 'Novo cliente: ' + nomeDe(x) + (a ? ', pediu visita para ' + rotuloVisita_(a.data, a.hora) : ', sem visita marcada') + '.', x.idAgendamento, x.idCadastro);
  });
  var vistos = {};
  evSug.forEach(function (e) {
    var a = porVisita[e.id];
    if (!a) return;
    if (e.unico) { if (vistos[e.id]) return; vistos[e.id] = true; }
    add(dataHoraParaMs_(e.em), e.tipo, e.nivel, e.t.replace('{c}', nomeDe(a)), e.id, a.idCadastro);
  });
  try {
    var aba = abaLog_(), ultima = aba.getLastRow();
    if (ultima >= 2) {
      var ini = Math.max(2, ultima - 499);
      aba.getRange(ini, 1, ultima - ini + 1, CAB_LOG.length).getValues().forEach(function (r) {
        var o = {}; CAB_LOG.forEach(function (k, i) { o[k] = r[i] instanceof Date ? dataHora_(r[i]) : String(r[i]); });
        var ms = dataHoraParaMs_(o.quando), a = porVisita[o.idAgendamento], det = String(o.detalhe || '').toLowerCase();
        if (o.acao === 'remarcar' && a) add(ms, 'remarcada', 'alerta', 'A gestão remarcou a visita de ' + nomeDe(a) + ': ' + o.detalhe + '. Avise o cliente.', o.idAgendamento, a.idCadastro);
        else if (o.acao === 'reatribuir' && a && det.indexOf('→ ' + c.email) >= 0) add(ms, 'reatribuida', 'alerta', 'A gestão passou para você a visita de ' + nomeDe(a) + ' (' + rotuloVisita_(a.data, a.hora) + ').', o.idAgendamento, a.idCadastro);
        else if (o.acao === 'gestao_desativou' && det === c.email) add(ms, 'gestao_desativou', 'alerta', 'A gestão desativou o seu recebimento de clientes.', '', '');
        else if (o.acao === 'gestao_ativou' && det === c.email) add(ms, 'gestao_ativou', 'ok', 'A gestão reativou o seu recebimento de clientes.', '', '');
      });
    }
  } catch (e) { console.error('avisos painel: ' + e); }
  lista.sort(function (x, y) { return y.ms - x.ms; });
  return lista.slice(0, 20);
}

function minhaVisita_(c, id) {
  var aba = abaAgendamentos_();
  var linha = linhaAgendamento_(aba, 'idAgendamento', id);
  if (!linha) return null;
  var a = lerAgendamento_(aba, linha);
  return String(a.corretorEmail || '').trim().toLowerCase() === c.email ? a : null;
}

function painelStatus_(c, id, status) {
  var a = minhaVisita_(c, id);
  if (!a) return { ok: false, erro: 'agendamento_nao_encontrado' };
  status = String(status || '').toUpperCase();
  var r = admStatusAgendamento_(id, status, true);
  if (!r.ok) return r;
  try {
    var aba = abaAgendamentos_(), linha = linhaAgendamento_(aba, 'idAgendamento', id);
    if (linha && status !== STATUS_AG.CONFIRMADO) gravarAgendamento_(aba, linha, { respostaCorretorEm: dataHora_(new Date()) });
  } catch (err) { console.error(err); }
  registrarAcao_(c.email, 'corretor', 'status_' + status, id, a.idCadastro, rotuloVisita_(a.data, a.hora));
  return { ok: true, status: status, chave: a.chaveRelatorio || '' };
}

// dias: { 'yyyy-MM-dd': ['09:00', ...] } (só os dias enviados mudam);
// padrao: { '1': ['09:00', ...], ... '7': [] } ou null para apagar o padrão.
function painelSalvarDisponibilidade_(c, dias, padrao) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  try {
    var moldura = molduraPainel_(new Date());
    var porData = {};
    moldura.dias.forEach(function (d) { porData[d.data] = d; });
    var ocup = ocupacaoPorCorretor_();
    var novos = {};
    if (dias && typeof dias === 'object') {
      Object.keys(dias).slice(0, PAINEL.DIAS + 2).forEach(function (data) {
        var d = porData[data];
        if (!d || !Array.isArray(dias[data])) return;
        var hs = dias[data].map(String).filter(function (h, i, arr) { return d.horarios.indexOf(h) >= 0 && arr.indexOf(h) === i; });
        // Horário com visita marcada não pode ser desmarcado.
        d.horarios.forEach(function (h) { if (ocup[c.email + '|' + data + ' ' + h] && hs.indexOf(h) < 0) hs.push(h); });
        hs.sort();
        novos[data] = hs;
      });
    }
    var aba = abaDisponibilidade_();
    var ultima = aba.getLastRow();
    var manter = [];
    var hoje = Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd');
    if (ultima >= 2) {
      aba.getRange(2, 1, ultima - 1, CAB_DISPONIBILIDADE.length).getValues().forEach(function (r) {
        var email = String(r[0]).trim().toLowerCase(), data = dataTexto_(r[1]);
        if (!email || data < hoje) return; // passado sai da aba
        if (email === c.email && novos.hasOwnProperty(data)) return; // regravado abaixo
        manter.push([r[0], "'" + data, "'" + String(r[2] || '').replace(/^'/, ''), r[3]]);
      });
    }
    var agora = dataHora_(new Date());
    Object.keys(novos).sort().forEach(function (data) { manter.push([c.email, "'" + data, "'" + novos[data].join(','), agora]); });
    if (ultima >= 2) aba.getRange(2, 1, ultima - 1, CAB_DISPONIBILIDADE.length).clearContent();
    if (manter.length) aba.getRange(2, 1, manter.length, CAB_DISPONIBILIDADE.length).setValues(manter);
    if (padrao !== undefined) {
      var limpo = null;
      if (padrao && typeof padrao === 'object') {
        limpo = {};
        for (var ds = 1; ds <= 7; ds++) {
          limpo[ds] = (Array.isArray(padrao[ds]) ? padrao[ds] : []).map(String).filter(function (h, i, arr) { return RE_HORA_.test(h) && arr.indexOf(h) === i; }).sort().slice(0, 40);
        }
      }
      atualizarCorretor_(c.email, { padraoSemanal: limpo ? JSON.stringify(limpo) : '' });
    }
  } finally {
    lock.releaseLock();
  }
  registrarAcao_(c.email, 'corretor', 'horarios_salvos', '', '', Object.keys(novos).length + ' dia(s)' + (padrao !== undefined ? ' + padrão semanal' : ''));
  return painelDados_(corretorPorEmail_(c.email));
}

function painelPausa_(c, pausado) {
  // Gestão desativou: o botão do corretor não vale (só o ADM reativa).
  if (!c.ativo && !pausado) return { ok: false, erro: 'desativado_pela_gestao' };
  atualizarCorretor_(c.email, { pausadoPeloCorretor: pausado ? 'SIM' : '', pausadoEm: dataHora_(new Date()) });
  registrarAcao_(c.email, 'corretor', pausado ? 'pausou' : 'voltou', '', '', pausado ? 'parou de receber clientes pelo painel' : 'voltou a receber clientes');
  return painelDados_(corretorPorEmail_(c.email));
}

function idArquivoDrive_(url) {
  var m = String(url || '').match(/[-\w]{25,}/);
  return m ? m[0] : '';
}

// PDF do dossiê (cadastro) ou do pós-visita, entregue pelo painel (o
// corretor não precisa de acesso ao Drive).
function painelPdf_(c, d) {
  var url = '', nome = '';
  if (d.tipo === 'posvisita') {
    var a = minhaVisita_(c, d.idAgendamento);
    if (!a) return { ok: false, erro: 'nao_encontrado' };
    var r = lerRelatorios_().filter(function (x) { return String(x.idAgendamento) === String(a.idAgendamento); })[0];
    url = r && r.analisePdfUrl; nome = 'Dossie-pos-visita-' + a.idAgendamento + '.pdf';
  } else {
    var cad = cadastroPorId_(d.idCadastro);
    if (!cad || String(cad.corretorEmail || '').trim().toLowerCase() !== c.email) return { ok: false, erro: 'nao_encontrado' };
    url = cad.dossiePdfUrl; nome = 'Dossie-' + cad.idCadastro + '.pdf';
  }
  var id = idArquivoDrive_(url);
  if (!id) return { ok: false, erro: 'pdf_ainda_nao_gerado' };
  var blob = DriveApp.getFileById(id).getBlob();
  registrarAcao_(c.email, 'corretor', 'pdf_' + (d.tipo === 'posvisita' ? 'posvisita' : 'dossie'), d.idAgendamento || '', d.idCadastro || '', '');
  return { ok: true, nome: nome, base64: Utilities.base64Encode(blob.getBytes()) };
}

function painelEstatisticas_(c, dias) {
  var r = admCorretores_(dias);
  var eu = r.corretores.filter(function (x) { return x.email === c.email; })[0] || null;
  var equipe = r.corretores.filter(function (x) { return x.assertividade !== null; });
  var media = equipe.length ? Math.round(equipe.reduce(function (s, x) { return s + x.assertividade; }, 0) / equipe.length) : null;
  return { ok: true, dias: r.dias, eu: eu, mediaEquipe: media };
}

// ── ADM: chave, resumo e troca de corretor ──────────────────────
function statusPainelAdm_(lista) {
  lista = lista || listarRodizio_();
  var ligado = painelLigado_();
  var liberados = lista.filter(function (c) { return c.acesso === ACESSO.LIBERADO; });
  var comHorario = 0, livresSite = 0;
  try {
    var ctx = contextoAgenda_();
    comHorario = ctx.eleg.filter(function (c) { return Object.keys(ctx.disp[c.email] || {}).some(function (d) { return ctx.disp[c.email][d].length; }); }).length;
    livresSite = horariosLivresPainel_(null, ctx).reduce(function (s, d) { return s + d.horarios.length; }, 0);
  } catch (e) { console.error(e); }
  return { ligado: ligado, total: lista.length, liberados: liberados.length, convitesPendentes: lista.filter(function (c) { return c.acesso !== ACESSO.LIBERADO; }).length,
    comHorario: comHorario, horariosNoSite: livresSite };
}

function admLigarPainel_(ligado) {
  props_().setProperty(PAINEL.PROP_LIGADO, ligado ? 'SIM' : 'NAO');
  CacheService.getScriptCache().remove('painel_ligado');
  registrarAcao_('ADM', 'adm', ligado ? 'agenda_por_corretor_ligada' : 'agenda_por_corretor_desligada', '', '', '');
  return admRodizio_();
}

// Para a aba Agenda do ADM: horários livres de cada corretor (remarcar) e
// quem pode receber uma visita de corretor pausado/inativo.
function resumoPainelAdm_(todos) {
  var ctx = contextoAgenda_();
  var livresPorCorretor = {};
  ctx.eleg.forEach(function (c) { livresPorCorretor[c.email] = horariosLivresPainel_(c.email, ctx); });
  var elegiveis = {};
  ctx.eleg.forEach(function (c) { elegiveis[c.email] = c.nome; });
  var disponiveis = {}; // idAgendamento → [{email, nome}] para reatribuir
  (todos || []).forEach(function (a) {
    if (a.status !== STATUS_AG.SOLICITADO && a.status !== STATUS_AG.CONFIRMADO) return;
    var atual = String(a.corretorEmail || '').toLowerCase();
    if (atual && elegiveis[atual]) return; // corretor ativo: não troca
    var livres = corretoresLivres_(a.data, a.hora, ctx);
    disponiveis[a.idAgendamento] = Object.keys(livres).map(function (e) { return { email: e, nome: elegiveis[e] }; });
  });
  return { ligado: true, livresPorCorretor: livresPorCorretor, reatribuir: disponiveis };
}

// Só quando o corretor da visita está pausado, inativo ou saiu do rodízio.
function admReatribuirAgendamento_(id, email) {
  if (!painelLigado_()) return { ok: false, erro: 'so_com_agenda_por_corretor' };
  email = String(email || '').trim().toLowerCase();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  var a, novo;
  try {
    var aba = abaAgendamentos_();
    var linha = linhaAgendamento_(aba, 'idAgendamento', id);
    if (!linha) return { ok: false, erro: 'agendamento_nao_encontrado' };
    a = lerAgendamento_(aba, linha);
    if (a.status !== STATUS_AG.SOLICITADO && a.status !== STATUS_AG.CONFIRMADO) return { ok: false, erro: 'status_ja_definido' };
    var atual = corretorPorEmail_(a.corretorEmail);
    if (elegivel_(atual, true)) return { ok: false, erro: 'corretor_ativo' };
    novo = corretorPorEmail_(email);
    if (!elegivel_(novo, true)) return { ok: false, erro: 'corretor_nao_encontrado' };
    if (!corretoresLivres_(a.data, a.hora)[email]) return { ok: false, erro: 'horario_indisponivel' };
    var campos = camposCorretor_(novo);
    campos.reatribuidaDe = celulaSegura_(String(a.corretor || '').replace(/^'/, '') + ' <' + (a.corretorEmail || '') + '>');
    campos.prazoLembreteEm = ''; campos.prazoAlertaEm = '';
    gravarAgendamento_(aba, linha, campos);
    try {
      var cad = abaCadastros_(false), lc = acharLinha_(cad, 'idCadastro', a.idCadastro);
      if (lc) atualizarCampos_(cad, lc, { corretor: celulaSegura_(novo.nome), corretorEmail: novo.email });
    } catch (err) { console.error('Reatribuir: cadastro ' + a.idCadastro + ': ' + err); }
  } finally {
    lock.releaseLock();
  }
  registrarAcao_('ADM', 'adm', 'reatribuir', id, a.idCadastro, (a.corretorEmail || 'sem corretor') + ' → ' + novo.email);
  try {
    enviarAvisoCorretor_(novo.email, {
      assunto: 'VISITA PASSADA PARA VOCÊ — ' + primeiroNome_(a.nome) + ' · ' + a.data.split('-').reverse().slice(0, 2).join('/') + ' ' + a.hora,
      faixa: 'Visita repassada pela gestão',
      titulo: 'Você assumiu a visita com ' + primeiroNome_(a.nome),
      nome: novo.nome,
      texto: 'O corretor desta visita está afastado e a gestão passou o atendimento para você. Veja o cliente e o dossiê no painel e confirme com ele pelo WhatsApp.',
      linhas: [['Quando', quandoVisita_(a)], ['Imóvel', a.imovel], ['Status', a.status === STATUS_AG.CONFIRMADO ? 'Confirmada' : 'Aguardando confirmação']],
      ancora: 'visita=' + id
    });
  } catch (err) { console.error('Aviso de reatribuição: ' + err); }
  return admAgenda_();
}

// ── Rotinas automáticas ─────────────────────────────────────────
// Gatilho de 5 min: visita SOLICITADA sem resposta do corretor.
function processarPrazosPainel_() {
  var agora = new Date();
  var hora = Number(Utilities.formatDate(agora, CONFIG.TZ, 'H'));
  if (hora < PAINEL.HORA_COMERCIAL[0] || hora >= PAINEL.HORA_COMERCIAL[1]) return;
  var aba = null;
  listarAgendamentos_().forEach(function (a) {
    if (a.status !== STATUS_AG.SOLICITADO || !a.corretorEmail) return;
    var criado = dataHoraParaMs_(a.criadoEm);
    if (!criado) return;
    var horas = (agora.getTime() - criado) / 3600000;
    try {
      aba = aba || abaAgendamentos_();
      if (horas >= PAINEL.PRAZO_LEMBRETE_H && !a.prazoLembreteEm) {
        enviarAvisoCorretor_(a.corretorEmail, {
          assunto: 'LEMBRETE: confirme a visita com ' + primeiroNome_(a.nome) + ' · ' + a.data.split('-').reverse().slice(0, 2).join('/') + ' ' + a.hora,
          faixa: 'Visita aguardando você', titulo: primeiroNome_(a.nome) + ' está esperando sua confirmação',
          nome: a.corretor, texto: 'A visita foi pedida há mais de ' + PAINEL.PRAZO_LEMBRETE_H + ' h e ainda não foi confirmada. Fale com o cliente pelo WhatsApp e marque no painel.',
          linhas: [['Quando', quandoVisita_(a)], ['Imóvel', a.imovel]], ancora: 'visita=' + a.idAgendamento
        });
        var l1 = linhaAgendamento_(aba, 'idAgendamento', a.idAgendamento);
        if (l1) gravarAgendamento_(aba, l1, { prazoLembreteEm: dataHora_(agora) });
      } else if (horas >= PAINEL.PRAZO_ALERTA_H && a.prazoLembreteEm && !a.prazoAlertaEm) {
        GmailApp.sendEmail(emailsEquipe_(), '[' + a.idAgendamento + '] Visita sem confirmação há ' + Math.floor(horas) + ' h — ' + String(a.corretor || '').replace(/^'/, ''),
          'A visita de ' + primeiroNome_(a.nome) + ' (' + quandoVisita_(a) + ', imóvel ' + a.imovel + ') foi pedida em ' + a.criadoEm +
          ' e o corretor ' + String(a.corretor || '').replace(/^'/, '') + ' ainda não respondeu no painel (lembrete enviado em ' + a.prazoLembreteEm + ').\n\nAcompanhe em ' + CONFIG.SITE + '/adm/#agenda',
          { name: CONFIG.REMETENTE_NOME });
        var l2 = linhaAgendamento_(aba, 'idAgendamento', a.idAgendamento);
        if (l2) gravarAgendamento_(aba, l2, { prazoAlertaEm: dataHora_(agora) });
      }
    } catch (err) { console.error('Prazo ' + a.idAgendamento + ': ' + err); }
  });
}

// Teste diário: limpa segredos vencidos e linhas antigas; avisa agenda vazia.
function rotinaDiariaPainel_() {
  var p = props_(), todos = p.getProperties(), agora = Date.now();
  Object.keys(todos).forEach(function (k) {
    if (k.indexOf('PC_S_') !== 0 && k.indexOf('PC_C_') !== 0) return;
    try { if (JSON.parse(todos[k]).exp < agora) p.deleteProperty(k); } catch (e) { p.deleteProperty(k); }
  });
  if (!painelLigado_()) return;
  var ctx = contextoAgenda_();
  var proximos = ctx.moldura.dias.slice(0, PAINEL.AGENDA_VAZIA_DIAS).map(function (d) { return d.data; });
  ctx.eleg.forEach(function (c) {
    var tem = proximos.some(function (d) { return (ctx.disp[c.email][d] || []).length; });
    if (tem) return;
    try {
      enviarAvisoCorretor_(c.email, {
        assunto: 'Sua agenda está vazia nos próximos ' + PAINEL.AGENDA_VAZIA_DIAS + ' dias — marque seus horários',
        faixa: 'Horários disponíveis', titulo: 'Sem horários, você não recebe visitas',
        nome: c.nome, texto: 'Você não marcou nenhum horário para os próximos ' + PAINEL.AGENDA_VAZIA_DIAS + ' dias. O site só oferece aos clientes os horários marcados pelos corretores.',
        ancora: 'horarios', botao: 'MARCAR MEUS HORÁRIOS'
      });
    } catch (err) { console.error('Agenda vazia ' + c.email + ': ' + err); }
  });
  if (!horariosLivresPainel_(null, ctx).length) {
    GmailApp.sendEmail(emailsEquipe_(), '[LIDDER] Site sem horários de visita',
      'Nenhum corretor marcou horários livres nos próximos dias: o site está oferecendo só "combinar pelo WhatsApp".\n\nVeja em ' + CONFIG.SITE + '/adm/ → Corretores.',
      { name: CONFIG.REMETENTE_NOME });
  }
}

// ═══════════════════════════════════════════════════════════════
// DASHBOARD DO ADM (página inicial): indicadores + mensagens importantes
// ═══════════════════════════════════════════════════════════════
// Só leitura. Junta CADASTROS, AGENDAMENTOS, RELATORIOS_VISITA, sugestões,
// RODIZIO/DISPONIBILIDADE e LOG_ACOES. Dados de cliente reduzidos (1º nome).
var ACOES_IMPORTANTES_ = {
  pausou: 'alerta', voltou: 'ok', gestao_desativou: 'info', gestao_ativou: 'info', login_bloqueado: 'alerta',
  status_CANCELADO: 'info', status_ERRO_CADASTRO: 'alerta', visita_nao: 'info', reatribuir: 'info', remarcar: 'info',
  senha_criada: 'ok', agenda_por_corretor_ligada: 'info', agenda_por_corretor_desligada: 'alerta', relatorio_salvo: 'ok'
};

function admDashboard_() {
  var agora = new Date(), ms = agora.getTime(), dia = 86400000;
  var hoje = Utilities.formatDate(agora, CONFIG.TZ, 'yyyy-MM-dd');
  var em7 = Utilities.formatDate(new Date(ms + 7 * dia), CONFIG.TZ, 'yyyy-MM-dd');
  var ligado = painelLigado_();
  var alertas = []; // { nivel: 'alerta'|'info', texto, aba }

  // Captação
  var cap = { hoje: 0, d7: 0, d30: 0, comVisita30: 0, dossieErro: 0, dossiePendente: 0 };
  var abaC = abaCadastros_(), ult = abaC.getLastRow();
  if (ult >= 2) {
    var col = function (n) { return CAB_CADASTROS.indexOf(n); };
    abaC.getRange(2, 1, ult - 1, CAB_CADASTROS.length).getValues().forEach(function (r) {
      if (!r[col('idCadastro')]) return;
      var t = Number(r[col('recebidoTimestamp')]) || 0;
      var st = String(r[col('status')]);
      if (st === STATUS.ERRO_IA || st === STATUS.FALHA_EMAIL) cap.dossieErro++;
      if (st === STATUS.PENDENTE_IA || st === STATUS.RECEBIDO) cap.dossiePendente++;
      if (!t) return;
      if (Utilities.formatDate(new Date(t), CONFIG.TZ, 'yyyy-MM-dd') === hoje) cap.hoje++;
      if (t >= ms - 7 * dia) cap.d7++;
      if (t >= ms - 30 * dia) { cap.d30++; if (r[col('idAgendamento')]) cap.comVisita30++; }
    });
  }
  if (cap.dossieErro) alertas.push({ nivel: 'alerta', texto: cap.dossieErro + ' cadastro(s) com falha no dossiê ou no e-mail (veja a planilha CADASTROS).', aba: '' });

  // Agenda
  var feitos = mapaRelatorios_();
  var ag = { aguardando: 0, atrasadas: 0, confirmadas7: 0, hoje: 0, realizadas30: 0, canceladas30: 0, relatoriosPendentes: 0 };
  listarAgendamentos_().forEach(function (a) {
    var t = inicioVisitaMs_(a);
    if (a.status === STATUS_AG.SOLICITADO) {
      ag.aguardando++;
      var criado = dataHoraParaMs_(a.criadoEm);
      if ((criado && ms - criado > PAINEL.PRAZO_ALERTA_H * 3600000) || (t && t < ms)) ag.atrasadas++;
    }
    if (a.status === STATUS_AG.CONFIRMADO && a.data >= hoje && a.data <= em7) ag.confirmadas7++;
    if ((a.status === STATUS_AG.CONFIRMADO || a.status === STATUS_AG.SOLICITADO) && a.data === hoje) ag.hoje++;
    if (t && t >= ms - 30 * dia) {
      if (a.status === STATUS_AG.REALIZADO) ag.realizadas30++;
      if (a.status === STATUS_AG.CANCELADO || a.status === STATUS_AG.ERRO_CADASTRO) ag.canceladas30++;
    }
    if (a.status === STATUS_AG.REALIZADO && !feitos[a.idAgendamento]) ag.relatoriosPendentes++;
  });
  ag.taxaRealizacao = ag.realizadas30 + ag.canceladas30 ? Math.round(ag.realizadas30 / (ag.realizadas30 + ag.canceladas30) * 100) : null;
  if (ag.atrasadas) alertas.push({ nivel: 'alerta', texto: ag.atrasadas + ' visita(s) ainda sem confirmação do corretor há mais de ' + PAINEL.PRAZO_ALERTA_H + ' h (ou com a data já passada).', aba: 'agenda' });
  if (ag.relatoriosPendentes) alertas.push({ nivel: 'info', texto: ag.relatoriosPendentes + ' visita(s) realizada(s) sem relatório do corretor.', aba: 'agenda' });

  // Corretores
  var lista = listarRodizio_();
  var cor = { total: lista.length, recebendo: 0, pausados: [], desativados: [], semAcesso: 0, semHorario: [], horariosSite: 0 };
  var ctx = null;
  try { ctx = contextoAgenda_(); } catch (e) { console.error(e); }
  var proximos = ctx ? ctx.moldura.dias.slice(0, PAINEL.AGENDA_VAZIA_DIAS).map(function (d) { return d.data; }) : [];
  lista.forEach(function (c) {
    if (!c.ativo) cor.desativados.push(c.nome);
    else if (c.pausado) cor.pausados.push({ nome: c.nome, desde: c.pausadoEm });
    if (c.acesso !== ACESSO.LIBERADO) cor.semAcesso++;
    if (elegivel_(c, ligado)) {
      cor.recebendo++;
      if (ligado && ctx && !proximos.some(function (d) { return ((ctx.disp[c.email] || {})[d] || []).length; })) cor.semHorario.push(c.nome);
    }
  });
  try { cor.horariosSite = horariosLivres_().reduce(function (s, d) { return s + d.horarios.length; }, 0); } catch (e) { console.error(e); }
  cor.pausados.forEach(function (p) { alertas.push({ nivel: 'alerta', texto: p.nome + ' pausou o próprio recebimento de clientes' + (p.desde ? ' (desde ' + p.desde + ')' : '') + '.', aba: 'corretores' }); });
  if (!cor.recebendo) alertas.push({ nivel: 'alerta', texto: 'Nenhum corretor recebendo clientes agora: cadastros ficam sem corretor.', aba: 'corretores' });
  if (!cor.horariosSite) alertas.push({ nivel: 'alerta', texto: 'O site está sem horários de visita livres: o cliente só consegue "combinar pelo WhatsApp".', aba: ligado ? 'corretores' : 'horarios' });
  if (cor.semHorario.length) alertas.push({ nivel: 'info', texto: 'Sem horários marcados nos próximos ' + PAINEL.AGENDA_VAZIA_DIAS + ' dias: ' + cor.semHorario.join(', ') + '.', aba: 'corretores' });
  if (ligado && cor.semAcesso) alertas.push({ nivel: 'info', texto: cor.semAcesso + ' corretor(es) ainda sem senha do painel.', aba: 'corretores' });

  // Pós-visita (sugestões e seleção do cliente)
  var pos = { sugestoesSemResposta: 0, oferecidos: 0, clienteQuerVisitar: 0 };
  try {
    lerSugestoes_().forEach(function (s) {
      if (!s.respostaCorretor) pos.sugestoesSemResposta++;
      if (s.respostaCorretor === RESP_OFERTA.SIM) pos.oferecidos++;
      if (s.clienteQuerVisitar) pos.clienteQuerVisitar++;
    });
  } catch (e) { /* sem aba */ }

  // Base CRM
  var crm = null;
  try { crm = statusBaseImobzi_(); } catch (e) { /* sem token */ }

  // Últimos eventos importantes (LOG_ACOES)
  var eventos = [];
  try {
    admLog_(300).acoes.forEach(function (a) {
      var nivel = ACOES_IMPORTANTES_[a.acao];
      if (nivel && eventos.length < 20) eventos.push({ quando: a.quando, quem: a.nome, acao: a.acao, nivel: nivel, idAgendamento: a.idAgendamento, detalhe: a.detalhe });
    });
  } catch (e) { console.error(e); }

  return { ok: true, agora: dataHora_(agora), ligado: ligado, versao: VERSAO_CODIGO,
    captacao: cap, agenda: ag, corretores: cor, posVisita: pos, crm: crm, alertas: alertas, eventos: eventos };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}


// ═══════════════════════════════════════════════════════════════
// GRUPOS DE GATILHO DE ORIGEM (GGO) — aprovado pelo Leo em 2026-12-07
// ═══════════════════════════════════════════════════════════════
// Cada cliente carrega um grupo de 1 a 4, do anúncio ao pós-visita:
//   GGO 1 RAPIDEZ · GGO 2 SEGURANÇA · GGO 3 TRANQUILIDADE · GGO 4 EXPERIÊNCIA
// - ggoOrigem: vem do link do anúncio (ggo=1..4 ou utm_content "G2_video01").
// - ggoConfirmado: calculado AQUI, com regra fixa (pergunta "O que pesa mais",
//   prioridades, prazo, quem vai morar e navegação). Grau fraco = fica o de origem.
// - ggoCorretor: o que o corretor marcou no relatório da visita.
// O grupo é INTERNO: o cliente nunca vê; o corretor vê só o selo e os insights
// práticos do MAX (nada de temperamento ou teoria). Não muda o rodízio.

var GGO = {
  NOMES: { 1: 'RAPIDEZ', 2: 'SEGURANÇA', 3: 'TRANQUILIDADE', 4: 'EXPERIÊNCIA' },
  CODIGOS: { 1: 'G1_RAPIDEZ', 2: 'G2_SEGURANCA', 3: 'G3_TRANQUILIDADE', 4: 'G4_EXPERIENCIA' },
  PESA_MAIS: { 'Rapidez': 1, 'Segurança': 2, 'Tranquilidade': 3, 'Novidade': 4 },
  DIRETO: 'DIRETO', // cliente sem origem identificada no link (Leo, 2026-12-07)
  ABA_CUSTOS: 'CUSTOS',
  CAB_CUSTOS: ['inicio', 'fim', 'midia', 'grupo', 'imovel', 'valor', 'obs', 'atualizadoEm'],
  MIDIAS: ['meta', 'google', 'outra']
};

// Guia de tom por grupo (estudo, seção 9). Vai só para o MAX e serve de
// reserva do "Como falar" quando a IA não responde.
var GGO_GUIA_ = {
  1: { primeiroContato: 'Mensagem curta e direta: confirme o dia e o horário.', ritmoDaVisita: 'Visita objetiva, começando pelos pontos fortes do imóvel.',
       oQueLevar: 'Números reais do imóvel: valor, condições e custos mensais.', perguntaChave: 'O que precisa acontecer para você decidir?',
       objecao: 'Sentir que perde tempo ou o controle da decisão.', comoTratar: 'Dê opções e prazos reais e deixe a decisão com ele.',
       followUp: 'Olá, {n}! Obrigado pela visita. Qual é o próximo passo para você: conversar sobre uma proposta ou ver mais uma opção?' },
  2: { primeiroContato: 'Mensagem organizada: confirme a visita e diga que ele poderá conferir tudo com calma.', ritmoDaVisita: 'Sem pressa, com tempo para ele conferir cada detalhe.',
       oQueLevar: 'Ficha do imóvel, planta e os custos (condomínio, IPTU) por escrito.', perguntaChave: 'Que dúvida ainda ficou?',
       objecao: 'Medo de errar ou de algum problema que não viu.', comoTratar: 'Mostre fatos e responda por escrito, item por item.',
       followUp: 'Olá, {n}! Obrigado pela visita. Vou te mandar por aqui um resumo com os dados do imóvel. Ficou alguma dúvida que eu possa conferir para você?' },
  3: { primeiroContato: 'Mensagem acolhedora e sem pressão: confirme a visita e pergunte sobre a rotina dele.', ritmoDaVisita: 'Devagar, deixando ele sentir o espaço e imaginar a rotina.',
       oQueLevar: 'Informações do bairro e dos serviços por perto.', perguntaChave: 'Como você imagina a sua rotina aqui?',
       objecao: 'Adiar a decisão ("vou pensar").', comoTratar: 'Proponha um passo pequeno e sem compromisso.',
       followUp: 'Olá, {n}! Foi um prazer te mostrar o imóvel. Sem pressa: quando quiser conversar sobre o que achou, estou por aqui.' },
  4: { primeiroContato: 'Mensagem animada e leve, pode ser um áudio curto: confirme a visita.', ritmoDaVisita: 'Dinâmica, destacando os ambientes de convívio e lazer.',
       oQueLevar: 'Cenas de uso do imóvel e pontos de lazer por perto.', perguntaChave: 'Que ambiente você mais curtiu?',
       objecao: 'Se dispersar comparando com outras opções.', comoTratar: 'Mantenha o entusiasmo e combine logo a próxima etapa.',
       followUp: 'Olá, {n}! Que bom ter te mostrado o imóvel! Qual ambiente você mais curtiu? Se quiser, marcamos de voltar com quem vai morar com você.' }
};

function ggoDireto_(v) { return String(v == null ? '' : v).replace(/^'/, '').toUpperCase() === 'DIRETO'; }
function ggoNum_(v) { var n = Number(String(v == null ? '' : v).replace(/^'/, '')); return n >= 1 && n <= 4 && Math.round(n) === n ? n : 0; }
function ggoRotulo_(n) { n = ggoNum_(n); return n ? 'GGO ' + n + ' · ' + GGO.NOMES[n] : ''; }

// ggo=1..4 do link; reserva: utm_content começando com "G1_".."G4_".
function ggoDoLink_(ggo, utmContent) {
  var n = ggoNum_(ggo);
  if (n) return n;
  var m = String(utmContent || '').match(/^G([1-4])(?:[_\-\s]|$)/i);
  return m ? Number(m[1]) : '';
}

// Pontos por grupo a partir do que o cliente escolheu e fez. Regra fixa e
// visível (fica na coluna ggoPontos), sem IA. O grupo de origem NÃO entra na
// conta, para medir se o anúncio atraiu quem esperávamos.
function calcularGgo_(v, cz) {
  var p = { 1: 0, 2: 0, 3: 0, 4: 0 }, sinais = [];
  var soma = function (g, n, porque) { p[g] += n; sinais.push('G' + g + '+' + n + ' ' + porque); };
  var r = (cz && cz.respostas) || {};
  // 1) "O que pesa mais na sua decisão?" — sinal mais forte.
  var pm = GGO.PESA_MAIS[r.pesaMais];
  if (pm) soma(pm, 5, 'pesa mais: ' + r.pesaMais);
  // 2) Cartões "O que mais importa" (1º vale mais).
  var CARTAO = { 'Segurança': [2, 3], 'Acabamento': [2], 'Preço': [1], 'Localização': [3], 'Lazer': [4], 'Espaço': [4] };
  (r.prioridadesCartoes || []).slice(0, 3).forEach(function (c, i) {
    (CARTAO[c] || []).forEach(function (g) { soma(g, i === 0 ? 2 : 1, 'importa: ' + c); });
  });
  // 3) Prioridades do formulário.
  var PRIO = {
    'Segurança e tranquilidade': [2, 3], 'Conforto para minha família': [3], 'Localização e proximidade de serviços': [3],
    'Varanda e área de lazer': [4], 'Acabamento e qualidade construtiva': [2], 'Planta e distribuição dos ambientes': [2],
    'Preço e condições de pagamento': [1], 'Potencial de valorização do imóvel': [1], 'Facilidade para alugar': [1]
  };
  String(v.prioridades || '').split(';').map(function (s) { return s.trim(); }).filter(String).slice(0, 3).forEach(function (x) {
    (PRIO[x] || []).forEach(function (g) { soma(g, 1, 'prioridade: ' + x); });
  });
  // 3b) "Responda em 20 segundos" (perguntas novas da página).
  if (r.momento === 'Se eu gostar, quero fechar') soma(1, 2, 'momento: quer fechar se gostar');
  if (r.momento === 'Comparando opções') soma(2, 1, 'momento: comparando');
  if (r.momento === 'Só olhando') soma(3, 1, 'momento: só olhando');
  var COMODO = { 'Sala e varanda': [4, 2], 'Lazer': [4, 2], 'Vista': [4, 1], 'Cozinha': [4, 1], 'Quartos': [3, 1] };
  if (COMODO[r.comodoPrimeiro]) soma(COMODO[r.comodoPrimeiro][0], COMODO[r.comodoPrimeiro][1], 'quer ver primeiro: ' + r.comodoPrimeiro);
  var CONF = { 'Documentação': 2, 'Custos do condomínio': 2, 'Estado de conservação': 1 };
  (Array.isArray(r.conferir) ? r.conferir : []).slice(0, 2).forEach(function (x) {
    if (CONF[x]) soma(2, CONF[x], 'quer conferir: ' + x);
    else if (x === 'Sol e ventilação' || x === 'Barulho') soma(3, 1, 'quer conferir: ' + x);
  });
  if (r.quemDecide === 'Decido sozinho(a)') soma(1, 1, 'decide sozinho(a)');
  if (r.quemDecide === 'Com a família') soma(3, 1, 'decide com a família');
  // 4) Prazo e quem vai morar.
  if (v.prazoCompra === 'O quanto antes') soma(1, 2, 'prazo: o quanto antes');
  if (v.prazoCompra === 'Mais de 6 meses') soma(3, 1, 'prazo: mais de 6 meses');
  var morar = r.quemVaiMorar || [];
  if (morar.indexOf('Filhos pequenos') >= 0 || morar.indexOf('Pais ou idosos') >= 0) soma(3, 1, 'mora com filhos pequenos ou idosos');
  if (morar.indexOf('É para investir') >= 0) soma(1, 1, 'é para investir');
  // 5) Navegação.
  if (cz) {
    var seg = cz.secoesSeg || {}, cl = cz.cliques || {}, reac = r.reacoesFotos || {};
    if ((Number(seg.perguntas_frequentes) || 0) + (Number(seg.caracteristicas) || 0) >= 30) soma(2, 2, '30 s ou mais nas perguntas/ficha');
    var faq = Object.keys(cl).filter(function (k) { return /^faq: /.test(k); }).length;
    if (faq >= 2) soma(2, 1, 'abriu ' + faq + ' perguntas frequentes');
    var amei = Object.keys(reac).filter(function (k) { return reac[k] === 'amei'; }).length;
    if ((cl.ver_video || cl.video_play) && amei) soma(4, 2, 'abriu o vídeo e deu "Amei!"');
    else if (amei >= 2) soma(4, 1, amei + ' "Amei!" nas fotos');
    var ativo = Number(cz.tempoAtivoNestaVisitaSeg) || Number(cz.tempoAtivoSeg) || 0;
    if (v.visitaData && ativo > 0 && ativo < 120) soma(1, 2, 'agendou em menos de 2 min');
  }
  var ordem = [1, 2, 3, 4].sort(function (a, b) { return p[b] - p[a] || a - b; });
  var topo = p[ordem[0]], vant = topo - p[ordem[1]];
  var grau = topo >= 6 && vant >= 3 ? 'forte' : topo >= 3 && vant >= 2 ? 'médio' : 'fraco';
  var confirmado = grau === 'fraco' ? '' : ordem[0];
  var origem = ggoNum_(v.ggoOrigem) || '';
  return {
    origem: origem, confirmado: confirmado, grau: grau, pontos: p,
    texto: ('G1 ' + p[1] + ' · G2 ' + p[2] + ' · G3 ' + p[3] + ' · G4 ' + p[4] + ' | ' + (sinais.join('; ') || 'sem sinais')).slice(0, 1500)
  };
}

// Grupo usado no atendimento: confirmado (se houver), senão o do anúncio.
function ggoUsado_(c) { return ggoNum_(c && c.ggoConfirmado) || ggoNum_(c && c.ggoOrigem) || 0; }

function ggoParaIA_(c) {
  var g = ggoUsado_(c);
  if (!g) return null;
  var guia = GGO_GUIA_[g];
  return {
    grupo: GGO.NOMES[g],
    base: ggoNum_(c.ggoConfirmado) ? (ggoNum_(c.ggoOrigem) === g ? 'anúncio e página concordam' : (ggoNum_(c.ggoOrigem) ? 'confirmado pela página' : 'acesso DIRETO, confirmado pela página')) : 'só pelo anúncio',
    grau: ggoNum_(c.ggoConfirmado) ? String(c.ggoGrau || '') : 'fraco',
    guia: { primeiroContato: guia.primeiroContato, ritmoDaVisita: guia.ritmoDaVisita, oQueLevar: guia.oQueLevar,
      perguntaChave: guia.perguntaChave, objecaoTipica: guia.objecao, comoTratar: guia.comoTratar }
  };
}

// "Como falar com ele": o do MAX; sem ele, o guia do grupo; sem grupo, nada.
function comoFalar_(c, a) {
  var x = a && a.comoFalar;
  if (x && (x.primeiroContato || x.perguntaChave)) {
    return { primeiroContato: String(x.primeiroContato || ''), ritmoDaVisita: String(x.ritmoDaVisita || ''),
      oQueLevar: String(x.oQueLevar || ''), perguntaChave: String(x.perguntaChave || '') };
  }
  var g = ggoUsado_(c);
  return g ? { primeiroContato: GGO_GUIA_[g].primeiroContato, ritmoDaVisita: GGO_GUIA_[g].ritmoDaVisita,
    oQueLevar: GGO_GUIA_[g].oQueLevar, perguntaChave: GGO_GUIA_[g].perguntaChave } : null;
}

// Linha do topo do dossiê, só para constar: "Gatilho: GGO 2 · SEGURANÇA (origem 2 · confirmado 2 ✓)".
function htmlGgoLinha_(c) {
  var g = ggoUsado_(c);
  if (!g) return ggoDireto_(c && c.ggoOrigem) ? '<div class="sub" style="margin-top:2px;"><b>Gatilho:</b> DIRETO (sem origem no link, não confirmado na página)</div>' : '';
  var o = ggoNum_(c.ggoOrigem), f = ggoNum_(c.ggoConfirmado);
  var det = [o ? 'origem ' + o : 'origem DIRETO', f ? 'confirmado ' + f + (o && o === f ? ' ✓' : '') : 'não confirmado na página'].join(' · ');
  return '<div class="sub" style="margin-top:2px;"><b>Gatilho:</b> ' + escaparHtml_(ggoRotulo_(g)) + ' (' + escaparHtml_(det) + ')</div>';
}

// Caixa curta do dossiê (seção "Antes da visita").
function htmlComoFalar_(c, a) {
  var x = comoFalar_(c, a);
  if (!x) return '';
  var e = escaparHtml_;
  var lin = function (k, v) { return v ? '<tr><td style="padding:2px 8px 2px 0;font-weight:bold;white-space:nowrap;vertical-align:top;border:0;">' + k + '</td><td style="padding:2px 0;border:0;">' + e(v) + '</td></tr>' : ''; };
  return '<div class="k" style="margin-top:6px;">Como falar com ele</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:9pt;margin:2px 0 0;">' +
    lin('1º contato', x.primeiroContato) + lin('Na visita', x.ritmoDaVisita) + lin('O que levar', x.oQueLevar) + lin('Para avançar', x.perguntaChave) +
    '</table>';
}

// Mensagem de follow-up sugerida no painel depois da visita (tom do grupo).
function ggoFollowUp_(c) {
  var g = ggoUsado_(c);
  return g ? GGO_GUIA_[g].followUp : '';
}

// ── Aba CUSTOS (gasto por grupo/mídia, lançado à mão no ADM) ──
function abaCustos_() {
  var ss = planilha_();
  var aba = ss.getSheetByName(GGO.ABA_CUSTOS);
  if (!aba) {
    aba = ss.insertSheet(GGO.ABA_CUSTOS);
    aba.getRange(1, 1, 1, GGO.CAB_CUSTOS.length).setValues([GGO.CAB_CUSTOS])
      .setFontWeight('bold').setBackground('#7c3aed').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  }
  return aba;
}
function listarCustos_() {
  var aba = abaCustos_(), ult = aba.getLastRow();
  if (ult < 2) return [];
  return aba.getRange(2, 1, ult - 1, GGO.CAB_CUSTOS.length).getValues().filter(function (r) { return r[0] || r[5]; }).map(function (r) {
    return { inicio: dataTexto_(r[0]), fim: dataTexto_(r[1]), midia: String(r[2] || ''), grupo: ggoNum_(r[3]), imovel: String(r[4] || '').replace(/^'/, ''),
      valor: Number(r[5]) || 0, obs: String(r[6] || '') };
  });
}
function admSalvarCustos_(lista) {
  if (!Array.isArray(lista)) return { ok: false, erro: 'dados_invalidos' };
  if (lista.length > 300) return { ok: false, erro: 'limite' };
  var limpos = [];
  for (var i = 0; i < lista.length; i++) {
    var d = lista[i] || {};
    var ini = String(d.inicio || ''), fim = String(d.fim || '') || ini;
    if (!RE_DATA_.test(ini) || !RE_DATA_.test(fim) || fim < ini) return { ok: false, erro: 'data_invalida', linha: i + 1 };
    var valor = Math.round(Number(String(d.valor || '').replace(',', '.')) * 100) / 100;
    if (!(valor >= 0) || valor > 10000000) return { ok: false, erro: 'valor_invalido', linha: i + 1 };
    var midia = GGO.MIDIAS.indexOf(String(d.midia)) >= 0 ? String(d.midia) : 'outra';
    limpos.push([ini, fim, midia, ggoNum_(d.grupo) || '', String(d.imovel || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20),
      valor, texto_(d.obs, 200), dataHora_(new Date())]);
  }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'servidor_ocupado' };
  try {
    var aba = abaCustos_(), ult = aba.getLastRow();
    if (ult >= 2) aba.getRange(2, 1, ult - 1, GGO.CAB_CUSTOS.length).clearContent();
    if (limpos.length) aba.getRange(2, 1, limpos.length, GGO.CAB_CUSTOS.length).setValues(limpos.map(function (r) {
      return r.map(function (x, j) { return j < 2 ? "'" + x : celulaSegura_(x); });
    }));
  } finally { lock.releaseLock(); }
  registrarAcao_('ADM', 'adm', 'custos_salvos', '', '', limpos.length + ' linha(s)');
  return { ok: true, custos: listarCustos_() };
}

// ── Aba "Grupos de Gatilho" do ADM: grupo x mídia x imóvel ─────
function midiaDe_(src) {
  var s = String(src || '').toLowerCase();
  if (/meta|facebook|instagram|^fb|^ig/.test(s)) return 'meta';
  if (/google|gads|adwords/.test(s)) return 'google';
  return s ? 'outra' : 'orgânico/direto';
}
function admGgo_(dias) {
  dias = [7, 30, 90, 365].indexOf(Number(dias)) >= 0 ? Number(dias) : 30;
  var agora = Date.now(), desde = agora - dias * 86400000;
  var desdeTxt = Utilities.formatDate(new Date(desde), CONFIG.TZ, 'yyyy-MM-dd');
  var hojeTxt = Utilities.formatDate(new Date(agora), CONFIG.TZ, 'yyyy-MM-dd');
  var ags = {};
  listarAgendamentos_().forEach(function (a) { ags[a.idAgendamento] = a; });
  var rels = {};
  try { lerRelatorios_().forEach(function (r) { rels[r.idAgendamento] = r; }); } catch (e) { /* sem aba */ }
  var linhas = {}, conc = { 1: {}, 2: {}, 3: {}, 4: {} }, corr = { 1: {}, 2: {}, 3: {}, 4: {} };
  var tot = { cadastros: 0, comOrigem: 0, confirmados: 0, concordam: 0, comCorretor: 0, corretorConcorda: 0 };
  // Cards de insights: visitas realizadas com cards, quantas o corretor marcou "Li os cards" e o acerto por tipo.
  var cards = { visitasComCards: 0, lidos: 0, avaliados: 0, porTipo: {} };
  TIPOS_CARD_.forEach(function (t) { cards.porTipo[t] = { rotulo: CARD_[t].rotulo, ajudou: 0, emParte: 0, naoAjudou: 0 }; });
  var chave = function (g, m, im) { return g + '|' + m + '|' + im; };
  var nova = function (g, m, im) { return { grupo: g, midia: m, imovel: im, cadastros: 0, agendadas: 0, realizadas: 0, propostas: 0, custo: 0 }; };
  var abaC = abaCadastros_(), ult = abaC.getLastRow();
  if (ult >= 2) {
    var col = function (n) { return CAB_CADASTROS.indexOf(n); };
    abaC.getRange(2, 1, ult - 1, CAB_CADASTROS.length).getValues().forEach(function (r) {
      if (!r[col('idCadastro')]) return;
      var t = Number(r[col('recebidoTimestamp')]) || 0;
      if (!t || t < desde) return;
      var o = ggoNum_(r[col('ggoOrigem')]), f = ggoNum_(r[col('ggoConfirmado')]), k = ggoNum_(r[col('ggoCorretor')]);
      var g = o || 0, m = midiaDe_(r[col('utm_source')]), im = String(r[col('imovelOrigem')] || '—');
      var x = linhas[chave(g, m, im)] = linhas[chave(g, m, im)] || nova(g, m, im);
      x.cadastros++; tot.cadastros++;
      var ag = ags[r[col('idAgendamento')]];
      if (ag) {
        x.agendadas++;
        if (ag.status === STATUS_AG.REALIZADO) {
          x.realizadas++;
          var rel = rels[ag.idAgendamento];
          if (rel && /proposta/i.test(String(rel.proximoPasso || ''))) x.propostas++;
          if (cardsDoCadastro_({ dossie: r[col('dossie')] }).length) {
            cards.visitasComCards++;
            if (ag.cardsLidosEm) cards.lidos++;
            var av = rel ? lerJson_(rel.cardsAjudaram, []) : [];
            if (av.length) cards.avaliados++;
            av.forEach(function (y) {
              var pt = cards.porTipo[y.tipo]; if (!pt) return;
              if (y.resposta === 'Ajudou') pt.ajudou++; else if (y.resposta === 'Em parte') pt.emParte++; else pt.naoAjudou++;
            });
          }
        }
      }
      if (o) { tot.comOrigem++; if (f) { tot.confirmados++; conc[o][f] = (conc[o][f] || 0) + 1; if (o === f) tot.concordam++; } }
      if (k) { tot.comCorretor++; var base = f || o; if (base) { corr[base][k] = (corr[base][k] || 0) + 1; if (base === k) tot.corretorConcorda++; } }
    });
  }
  // Custos do período (proporcional aos dias que caem dentro do período).
  var custos = listarCustos_(), semLinha = 0;
  custos.forEach(function (c) {
    var ini = c.inicio > desdeTxt ? c.inicio : desdeTxt, fim = c.fim < hojeTxt ? c.fim : hojeTxt;
    if (fim < ini) return;
    var diasTot = (new Date(c.fim) - new Date(c.inicio)) / 86400000 + 1, diasDentro = (new Date(fim) - new Date(ini)) / 86400000 + 1;
    var v = c.valor * Math.min(1, diasDentro / Math.max(1, diasTot));
    var alvo = Object.keys(linhas).map(function (k) { return linhas[k]; }).filter(function (x) {
      return x.grupo === c.grupo && x.midia === c.midia && (!c.imovel || x.imovel === c.imovel);
    });
    if (!alvo.length) {
      var im = c.imovel || '—';
      var x = linhas[chave(c.grupo, c.midia, im)] = nova(c.grupo, c.midia, im);
      alvo = [x];
    }
    var soma = alvo.reduce(function (s, x) { return s + x.cadastros; }, 0);
    alvo.forEach(function (x) { x.custo += soma ? v * x.cadastros / soma : v / alvo.length; });
    if (!c.grupo) semLinha++;
  });
  var lista = Object.keys(linhas).map(function (k) { var x = linhas[k]; x.custo = Math.round(x.custo * 100) / 100; return x; });
  lista.sort(function (a, b) { return (a.grupo || 9) - (b.grupo || 9) || a.midia.localeCompare(b.midia) || b.cadastros - a.cadastros; });
  var porGrupo = [1, 2, 3, 4, 0].map(function (g) {
    var xs = lista.filter(function (x) { return x.grupo === g; });
    var s = { grupo: g, nome: g ? GGO.NOMES[g] : 'DIRETO (sem origem no link)', cadastros: 0, agendadas: 0, realizadas: 0, propostas: 0, custo: 0 };
    xs.forEach(function (x) { ['cadastros', 'agendadas', 'realizadas', 'propostas', 'custo'].forEach(function (k) { s[k] += x[k]; }); });
    s.custo = Math.round(s.custo * 100) / 100;
    s.custoPorRealizada = s.realizadas && s.custo ? Math.round(s.custo / s.realizadas) : null;
    return s;
  });
  return { ok: true, dias: dias, nomes: GGO.NOMES, porGrupo: porGrupo, linhas: lista, concordancia: conc, corretor: corr, totais: tot,
    custosNoPeriodo: custos.length, custosSemGrupo: semLinha, cards: cards };
}

// ── Cards de insights para o corretor ──────────────────────────
// Até 3 cards (fale/mostre/pergunte/leve/evite) com o mais importante do
// dossiê. Aparecem no PDF, no e-mail da gestão e no painel do corretor.
var CARD_ = {
  fale: { rotulo: 'FALE ASSIM', cor: '#1f5fd6', fundo: '#eef4ff' },
  mostre: { rotulo: 'MOSTRE PRIMEIRO', cor: '#1f7a4d', fundo: '#eefaf3' },
  pergunte: { rotulo: 'PERGUNTE', cor: '#6b3fb5', fundo: '#f4effc' },
  leve: { rotulo: 'LEVE', cor: '#C2431B', fundo: '#fff1ec' },
  evite: { rotulo: 'EVITE', cor: '#a3342a', fundo: '#fdf0ef' }
};
function normalizarCards_(lista) {
  var vistos = {};
  return (Array.isArray(lista) ? lista : []).filter(function (x) {
    if (!x || !CARD_[x.tipo] || !String(x.titulo || '').trim() || !String(x.acao || '').trim()) return false;
    if (!String(x.pista || '').trim() || vistos[x.tipo]) return false; // sem pista concreta, sem card
    vistos[x.tipo] = true; return true;
  }).slice(0, 3).map(function (x) {
    return { tipo: x.tipo, titulo: String(x.titulo).trim().slice(0, 60), acao: String(x.acao).trim().slice(0, 220), pista: String(x.pista).trim().slice(0, 200) };
  });
}
function lerJson_(v, padrao) {
  if (v && typeof v === 'object') return v;
  try { var x = JSON.parse(String(v || '')); return x == null ? padrao : x; } catch (e) { return padrao; }
}
function cardsDoCadastro_(c) {
  if (!c || !c.dossie) return [];
  return normalizarCards_((lerJson_(c.dossie, {}) || {}).cardsCorretor);
}
// Respostas do relatório: só para cards que existem e opções válidas.
function respostasCards_(lista, cards) {
  if (!Array.isArray(lista) || !cards.length) return '';
  var ok = OPCOES_RELATORIO_.cardsAjudaram, out = [];
  lista.slice(0, 3).forEach(function (x) {
    var i = Number(x && x.indice), card = cards[i];
    if (!card || ok.indexOf(String(x.resposta)) < 0) return;
    out.push({ tipo: card.tipo, titulo: card.titulo, resposta: String(x.resposta) });
  });
  return out.length ? JSON.stringify(out) : '';
}
// HTML dos cards (PDF: compacto=false; e-mail: compacto=true). Tabelas com
// bgcolor porque o conversor de PDF e o Gmail respeitam melhor.
function htmlCards_(cards, titulo, compacto) {
  if (!cards || !cards.length) return '';
  var e = escaparHtml_, u = compacto ? 'px' : 'pt';
  var larg = compacto ? 100 : Math.floor(100 / cards.length); // e-mail: um embaixo do outro (celular)
  var cels = cards.map(function (k) {
    var t = CARD_[k.tipo];
    return '<td valign="top" width="' + larg + '%" bgcolor="' + t.fundo + '" style="background:' + t.fundo + ';border:1px solid #dfe5ee;border-top:4px solid ' + t.cor + ';padding:' + (compacto ? '10px 12px' : '6px 9px') + ';">' +
      '<div style="font-size:' + (compacto ? 11 : 7.5) + u + ';font-weight:bold;letter-spacing:.8px;color:' + t.cor + ';">' + t.rotulo + '</div>' +
      '<div style="font-size:' + (compacto ? 15 : 10.5) + u + ';font-weight:bold;color:#0b1f3a;margin:2px 0 3px;">' + e(k.titulo) + '</div>' +
      '<div style="font-size:' + (compacto ? 13 : 9) + u + ';color:#1e293b;">' + e(k.acao) + '</div>' +
      '<div style="font-size:' + (compacto ? 11 : 8) + u + ';color:#5b6b82;margin-top:4px;"><i>Pista: ' + e(k.pista) + '</i></div></td>';
  });
  var esp = '<td style="width:6px;border:0;padding:0;"></td>';
  return '<div style="font-size:' + (compacto ? 12 : 8.5) + u + ';font-weight:bold;letter-spacing:1px;color:#0b1f3a;margin:0 0 4px;">' + e(titulo) + '</div>' +
    '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0;margin:0 0 ' + (compacto ? 16 : 10) + u + ';page-break-inside:avoid;"><tr>' +
    cels.join(compacto ? '</tr><tr><td style="height:6px;border:0;padding:0;"></td></tr><tr>' : esp) + '</tr></table>';
}
// Painel: corretor marcou "Li os cards" antes da visita.
function painelCardsLidos_(c, id) {
  var a = minhaVisita_(c, id);
  if (!a) return { ok: false, erro: 'agendamento_nao_encontrado' };
  var quando = dataHora_(new Date());
  try {
    var aba = abaAgendamentos_(), linha = linhaAgendamento_(aba, 'idAgendamento', id);
    if (linha && !a.cardsLidosEm) gravarAgendamento_(aba, linha, { cardsLidosEm: quando });
  } catch (err) { console.error('cards lidos: ' + err); }
  if (!a.cardsLidosEm) registrarAcao_(c.email, 'corretor', 'cards_lidos', id, a.idCadastro, '');
  return { ok: true, cardsLidosEm: a.cardsLidosEm || quando };
}
