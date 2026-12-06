// ═══════════════════════════════════════════════════════════════
// REFERÊNCIA — código antigo "BASE INTELIGENTE" (enviado pelo Leo em 2026-12-06)
// Guardado só para consulta: NÃO é colado no Apps Script da Lidder.
// Serve de modelo para a conexão com a API do Imobzi
// (https://api.imobzi.app/v1, cabeçalho X-Imobzi-Secret, paginação por cursor,
// campos de /properties em imovelParaLinha_).
// Retirados antes de publicar (repositório público): e-mail pessoal e URL
// /exec de uma implantação antiga. Nenhuma chave ou token existe neste arquivo;
// todos são lidos das Propriedades do script.
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
// BASE INTELIGENTE — Apps Script Completo
// Versão 27 — 02/07/2026 — Módulo LANCAMENTOS
// ═══════════════════════════════════════════════════════════════

const SHEET_ID = 'XXXXXXXXXXXXX';

const CABECALHO = [
  'dataCadastro','nome','telefone','email','nascimento','estadoCivil','filhos',
  'profissao','empresa','bairroMora','cidadeMora','moradia','bairroTrabalha',
  'raioMaximo','bairroInteresse','segmento',
  // Características do imóvel (etapa 3 do formulário — adicionado em 2026-07)
  'quartos','suites','vagas','areaUtil','areaTerreno',
  'adensavel','andarAlto','aceitaTerreo','churrasqueira',
  'piscina','homeOffice','condFechado','elevador','acessibilidade',
  'padrao','precoLimite','margem_preco',
  'finalidade','fgts','financ','entrada_chip','permuta','entrada','canal',
  'primeiroContato','ultimoContato','produtoOrigem','naoFechou','urgencia',
  'indicadoPor','conversa','observacoes','score','prioridade','categoria','nome_bruto',
  'tipo_contato','tags',
  // ID permanente do cliente (adicionado em 2026-07) — gerado uma vez, nunca
  // recalculado por posição de linha. Ver proximoIdCliente_() e
  // preencherIdsFaltantes(). Substitui gerarCodigo_(linha), que quebrava toda
  // vez que a planilha era reimportada/reordenada (códigos passavam a apontar
  // pra pessoas diferentes).
  'idCliente',
  // Campos de texto livre (adicionado em 2026-07) — complementam os chips de
  // "Comodidades desejadas" e "Canal de origem" pra registrar algo que não
  // está na lista fixa, sem forçar a criação de uma tag nova pra cada caso
  // único. Vão no FIM do array pelo mesmo motivo de sempre: migrarCabecalhoContatos()
  // só sabe ANEXAR colunas novas, nunca inserir no meio.
  'comodidadesOutras', 'canalOutro',
  // Mais 3 tags em "Situação financeira" (adicionado em 2026-07) — cada uma é
  // uma flag independente, mesmo padrão de fgts/financ/entrada_chip/permuta.
  'financiamento', 'avista', 'permutaCarro',
  // Data/hora da última EDIÇÃO do cadastro (adicionado em 2026-07) — diferente
  // de dataCadastro (nunca muda, é a criação) e de ultimoContato (é sobre a
  // conversa com o cliente, preenchido manualmente). dataAtualizacao é
  // automática: salvar()/atualizar() gravam "agora" toda vez. Usada pra medir
  // frescor do cadastro (scoreComFrescor_) e pro alerta de "esfriando" no
  // dashboard (contatos.html, adm_dados_insights).
  'dataAtualizacao',
  // Estágio do cliente no funil de vendas (adicionado em 2026-07) — valores:
  // Fechamento, Urgentes, Pós-Visita, Agendar Visita, Pré-Atendimento, Ganhos, Perda.
  // Vazio = sem estágio. "Perda" não aparece no funil do Dashboard (sem
  // card) — só existe como opção nas caixas de seleção, pra registrar o
  // motivo sem perder o dado; serve de base pra análises futuras.
  'pipeline',
  // Data/hora em que o cliente ENTROU no estágio atual do pipeline (não
  // confundir com dataAtualizacao, que muda em qualquer edição do cadastro).
  // Usada só pra calcular "há quantos dias nesse estágio" e mostrar o sinal
  // de estagnação (! com 5+ dias, !! com 15+ dias) no funil do Dashboard.
  'pipelineData',
  // Etapa 7 (Relacionamento, adicionado em 2026-07) — lembrete simples de
  // acompanhamento: o que fazer e quando. proximaAcaoData em "dd/MM/yyyy"
  // (mesmo padrão do resto do projeto, evita o parser ambíguo do JS pra
  // string não-ISO). Vencido/vence hoje aparece no card "Ações planejadas"
  // do Dashboard (ver adm_dados_insights). Sem estrutura de recorrência
  // ainda — é só um campo de texto + data, de propósito.
  'proximaAcao', 'proximaAcaoData',
  // Situação do imóvel que o cliente procura (adicionado em 2026-07) — Usado/
  // Novo/Na Planta, múltipla escolha (mesmo padrão de chip de "Padrão"). Vai
  // no FIM do array pelo mesmo motivo de sempre: migrarCabecalhoContatos()
  // só sabe ANEXAR colunas novas, nunca inserir no meio.
  'situacaoImovel'
];

const CABECALHO_LANCAMENTOS = [
  'idLancamento', 'nomeEmpreendimento', 'construtora',
  'tipo', 'bairro', 'cidade', 'endereco',
  'status', 'previsaoEntrega',
  'quartos', 'suites', 'banheiros', 'vagas', 'areaUtil', 'areaTerr',
  'unidade', 'escaninho', 'padrao',
  'precoMedio', 'precoMin', 'precoMax', 'preco', 'dataTabela', 'statusTabela',
  'urlSite', 'foto',
  'entrada', 'parcelasObra', 'parcelasEntrega', 'avaliacaoBanco', 'fgts', 'planoLongo',
  'lazer', 'conceito', 'dataCadastro',
  // Estado (UF) — adicionado em 2026-07. Vai no FIM do array (não no meio, perto
  // de cidade) porque migrarCabecalhoLancamentos() só sabe ANEXAR colunas novas
  // no final da planilha — inserir no meio desalinharia os dados já existentes.
  'estado',
  // idOferta — código único por LINHA (uma tipologia específica dentro de um
  // lançamento), formato "LAN-00011-01". Antes só existia idLancamento (o
  // empreendimento inteiro, várias linhas) — sem código por oferta, o
  // BaseImob usava a posição na lista atual como identificador (quebrava toda
  // vez que o filtro mudava a ordem). Com esse código, o mesmo imóvel que o
  // cliente marcou interesse consegue ser referenciado depois (email, busca
  // aberta) de forma estável. Ver salvarLancamento_().
  'idOferta',
  // Campos adicionados em 2026-07 ("Alterações 08/07") pra suportar
  // "Lote Condomínio Horizontal": estoque/totalUnidades/dataLancamento são do
  // empreendimento inteiro (vêm do bloco "Outras informações" da Orulo); qd/lt
  // e o plano de pagamento por tipologia (ato/entrada, sinal, mensais, anuais,
  // precoTotal) são POR UNIDADE — cada tipologia pode ter condições diferentes.
  // dataTabela passou a ser lida de u.dataTabela (por unidade) em vez de
  // dados.dataTabela — a coluna em si não mudou de lugar no array.
  'estoque', 'totalUnidades', 'dataLancamento',
  'qd', 'lt',
  'atoEntrada', 'atoEntradaQtd',
  'sinal', 'sinalQtd',
  'mensais', 'mensaisQtd',
  'anuais', 'anuaisQtd',
  'precoTotal',
  // tipoEmpreendimento — "Condomínio Horizontal"/"Condomínio Vertical", nível
  // do empreendimento inteiro. Distinto de "tipo" (produto: Apartamento/Casa/
  // Terreno/etc), que a partir de agora é lido POR UNIDADE (u.tipo) em vez de
  // dados.tipo — um mesmo lançamento pode ter tipologias de produtos
  // diferentes (ex: lotes e casas prontas no mesmo condomínio).
  'tipoEmpreendimento',
  // Gerente Comercial do Produto — contato do responsável comercial desse
  // empreendimento específico (nível do lançamento inteiro, não por
  // unidade), cadastrado via painel/drawer na página Editar. Adicionado em
  // 2026-07, ao final do array pelo mesmo motivo de sempre.
  'gerenteNome', 'gerenteTelefone', 'gerenteObs',
  // prazoMaximo — prazo máximo de parcelamento em meses (ex: 120). Quanto
  // maior, mais acessível financeiramente; usado como eixo no Score de Tração.
  'prazoMaximo',
  // statusAtivo — soft delete: 'Ativo' (padrão) ou 'Excluído').
  'statusAtivo',
  // Plano de Pagamento do EMPREENDIMENTO (painel destacado em "Dados Gerais",
  // adicionado em 2026-07) — distinto dos campos POR UNIDADE 'sinal'/'mensais'/
  // 'anuais' já existentes acima (removidos da UI, mas o nome já estava em uso
  // no array — por isso o prefixo "plano" aqui, pra não colidir).
  // planoSinal/Mensais/SemestraisParcelas são QUANTIDADE DE PARCELAS (ex:
  // Mensais=27 → 27 parcelas mensais), não valor em R$ nem percentual.
  // planoUnicaData e planoFinanciamentoEm são datas "AAAA-MM" (input
  // type=month) — "Única" é um pagamento pontual numa data específica (não
  // uma contagem, sempre 1x por definição), e planoFinanciamentoEm é usado só
  // pra CALCULAR "prazoMaximo" no front-end (meses entre hoje e essa data); o
  // valor calculado é gravado normalmente no campo prazoMaximo já existente,
  // não duplicado aqui. Vai no FIM do array (depois
  // de 'statusAtivo', que era o último até agora) pelo mesmo motivo de sempre:
  // migrarCabecalhoLancamentos() só sabe ANEXAR colunas novas, nunca inserir
  // no meio — colocar antes de 'statusAtivo' desalinharia os dados já salvos.
  'planoSinalParcelas', 'planoMensaisParcelas', 'planoSemestraisParcelas',
  'planoUnicaData', 'planoFinanciamentoEm',
  // planoAnuaisParcelas (quantidade de parcelas, mesmo padrão de Sinal/
  // Mensais/Semestrais) e planoCaptacaoPerc (2026-07) — % do valor total que
  // o cliente paga direto até o imóvel ficar pronto (Condomínio Vertical); o
  // restante é financiamento bancário após o Habite-se. Quanto MENOR esse %,
  // mais acessível o produto pro cliente — Sinal/Mensais/Semestrais/Anuais
  // são as parcelas em que esse total é fracionado. Vai no FIM do array pelo
  // mesmo motivo de sempre (ver comentário acima).
  'planoAnuaisParcelas', 'planoCaptacaoPerc',
  // idEmpreendimento — código único por par NOME+CONSTRUTORA (EMP-NNN).
  // Dois cadastros com mesmo nome e mesma construtora = mesmo código,
  // independente de quantas vezes o empreendimento for reimportado ou editado.
  // Diferente de idLancamento (por importação/sessão) — este é estável
  // e serve pra rastrear histórico e velocidade de vendas do estoque.
  'idEmpreendimento',
  // historicoEstoque — JSON [{data, valor}] — cada entrada registra o estoque
  // no momento em que foi salvo. Permite calcular velocidade de vendas.
  'historicoEstoque',
  // dataUltimaAtualizacao — dd/MM/yyyy HH:mm — preenchida apenas em updates
  // (vazia no primeiro cadastro); indica quando o dado foi revisado pela última vez.
  'dataUltimaAtualizacao',
  // qtdAndares / aptoPorAndar — estrutura física do Condomínio Vertical,
  // extraídos da Orulo ("Número de andares" / "Unidades por andar").
  // dataAtualizacaoOrulo — data do campo "Atualizado em" da Orulo.
  // obs — nota livre descrevendo o que mudou nessa atualização (Padrão Vendedor).
  'qtdAndares', 'aptoPorAndar', 'dataAtualizacaoOrulo', 'obs',
  // linkMaps — URL do Google Maps do empreendimento. Adicionado ao fim do array
  // pelo motivo de sempre: migrarCabecalhoLancamentos() só sabe anexar colunas novas.
  'linkMaps',
  // dataUltimaVerificacao — data em que o corretor confirmou os dados diretamente
  // com a construtora (ex: "15/08/2026"). Distinta de dataUltimaAtualizacao (edição
  // técnica do cadastro) -- esta é a verificação humana do campo comercial.
  // Gravada via botão "Marcar verificado hoje" na aba CONSTRUTORA ALVO.
  'dataUltimaVerificacao',
];

// ═══════════════════════════════════════════════════════════════
// ROTAS HTTP
// ═══════════════════════════════════════════════════════════════

// Ações que fazem parte do próprio fluxo de login/reset de senha — não
// exigem uma sessão já validada (senão ninguém conseguiria logar).
// 'listar_lancamentos' também é pública: é lida pelo BASEIMOB (visitante
// anônimo de anúncio, sem login nenhum), além do Base Inteligente.
// 'selecionar_isca' também é pública: chamada de app-lancamentos.html (landing
// page de captura, sem login), igual listar_lancamentos.
var ACOES_PUBLICAS_GET = ['verificar_senha', 'esqueci_senha', 'validar_token', 'listar_lancamentos', 'listar_lancamentos_resumo', 'rodar_matching', 'selecionar_isca', 'listar_comentarios_aprovados', 'moderar_comentario_email'];

// ── CHAVE DO APP LANÇAMENTOS ──────────────────────────────────────────────
// Camada extra pras rotas públicas que só o App Lançamentos usa (não a
// sessão do painel -- essas rotas continuam sem login de propósito, pro
// visitante anônimo do funil). Pedido explícito do usuário: dificultar que
// alguém copie o HTML/JS do app e reaproveite a estrutura puxando dados
// reais de um backend que não é dele. IMPORTANTE ser honesto sobre o
// alcance disso: como a chave vai dentro do HTML/config.js que o navegador
// baixa, ela é visível a quem abrir "Ver código-fonte" -- não impede uma
// cópia fiel e deliberada do arquivo inteiro. O que ela impede de verdade é
// uso casual/automatizado direto da API (scraper batendo na rota sem passar
// pelo app, reimplementação rápida sem notar que precisa da chave). Se
// precisar rotacionar (ex: chave vazou e está sendo abusada), troca o valor
// aqui E em painel/config.js (APP_KEY_LANCAMENTOS_) juntos.
var APP_KEY_LANCAMENTOS_ = 'ldapp26-7hK3pQxvN2';
function chaveAppValida_(chave) {
  return String(chave || '') === APP_KEY_LANCAMENTOS_;
}

function doGet(e) {
  if (!e || !e.parameter) return ok({ status: 'sem parametros' });
  var acao = e.parameter.acao;

  // BASEIMOB manda os dados via GET com ?dados=<json> (mesmo truque do
  // no-cors usado no restante do projeto) — a acao fica DENTRO do JSON, não
  // como parâmetro solto. São ações públicas: visitante de anúncio não tem
  // sessão, e nunca gravam na aba CONTATOS. As três usadas pelo App
  // Lançamentos (interesse_lancamento/registrar_evento_funil/
  // enviar_comentario_app) também exigem a chave do app (ver comentário
  // acima) -- lead_lancamento é do BASEIMOB, sem chave, não é escopo desse
  // pedido.
  if (e.parameter.dados) {
    var dadosGet = {};
    try { dadosGet = JSON.parse(e.parameter.dados); } catch(errGet) {}
    if (dadosGet.acao === 'lead_lancamento')      return ok(salvarLeadLancamento_(dadosGet));
    if (dadosGet.acao === 'lead_lp_externa')      return ok(salvarLeadLpExterna_(dadosGet));
    if (dadosGet.acao === 'interesse_lancamento') {
      if (!chaveAppValida_(dadosGet.chave)) return ok({ status: 'nao_autorizado' });
      return ok(salvarInteresse_(dadosGet));
    }
    if (dadosGet.acao === 'registrar_evento_funil') {
      if (!chaveAppValida_(dadosGet.chave)) return ok({ status: 'nao_autorizado' });
      return ok(registrarEventoFunil_(dadosGet));
    }
    if (dadosGet.acao === 'registrar_acesso_capa') {
      return ok(registrarAcessoCapa_(dadosGet));
    }
    if (dadosGet.acao === 'enviar_comentario_app') {
      if (!chaveAppValida_(dadosGet.chave)) return ok({ status: 'nao_autorizado' });
      return ok(salvarComentarioApp_(dadosGet));
    }
  }

  if (ACOES_PUBLICAS_GET.indexOf(acao) < 0 && !sessaoValida_(e.parameter.token)) {
    return ok({ status: 'nao_autenticado' });
  }

  if (acao === 'buscar') {
    var q     = e.parameter.q || '';
    var qLow  = q.toLowerCase();
    var aba   = getAba();
    var dados = aba.getDataRange().getValues();
    var cab   = dados[0];
    var res   = [];
    var idxIdCliente_ = cab.indexOf('idCliente');
    for (var i = 1; i < dados.length; i++) {
      var row  = dados[i];
      var nome = String(row[cab.indexOf('nome')]     || '').toLowerCase();
      var tel  = String(row[cab.indexOf('telefone')] || '').toLowerCase();
      // Busca por código (idCliente) também — usada em telas de "localizar
      // cliente por nome ou código" (ex: favoritar em lote na Busca Aberta).
      var idc  = idxIdCliente_ >= 0 ? String(row[idxIdCliente_] || '').toLowerCase() : '';
      if (nome.indexOf(qLow) >= 0 || tel.indexOf(qLow) >= 0 || (qLow && idc.indexOf(qLow) >= 0)) {
        var obj = { _linha: i + 1 };
        cab.forEach(function(c, j) { obj[c] = row[j]; });
        obj.scoreEfetivo = scoreComFrescor_(obj.score, obj.dataAtualizacao);
        res.push(obj);
      }
    }
    return ok(res);
  }

  if (acao === 'buscar_linha') {
    var lin = parseInt(e.parameter.linha);
    var abaBL = getAba();
    if (!lin || lin < 2 || lin > abaBL.getLastRow()) return ok(null);
    var cabBL = abaBL.getRange(1, 1, 1, CABECALHO.length).getValues()[0];
    var rowBL = abaBL.getRange(lin, 1, 1, CABECALHO.length).getValues()[0];
    var objBL = { _linha: lin };
    cabBL.forEach(function(c, j) { objBL[c] = rowBL[j]; });
    objBL.scoreEfetivo = scoreComFrescor_(objBL.score, objBL.dataAtualizacao);
    return ok(objBL);
  }

  // Checagem de saúde do backend (index.html, tela de login) — deliberadamente
  // sem tocar em PropertiesService/Spreadsheet, pra medir só "o deploy está no
  // ar", nunca lentidão de planilha/quota. Se essa rota não responder em
  // poucos segundos, o problema é a URL/implantação do Apps Script em si
  // (ex: "Nova implantação" trocou a URL), não alguma função pesada.
  if (acao === 'ping')             return ok({ ok: true, ts: new Date().getTime() });
  if (acao === 'dashboard')        return ok(dadosDashboard());
  if (acao === 'verificar_senha')  return verificarSenha_(e.parameter.hash);
  if (acao === 'esqueci_senha')    return esquecerSenha_();
  if (acao === 'validar_token')    return validarToken_(e.parameter.token);
  if (acao === 'matches_cliente')       return matchesCliente_(e.parameter.cod);
  if (acao === 'matches_imoveis_batch') return matchesImoveisBatch_(e.parameter.codigos);
  if (acao === 'listar_favoritos') return ok(listarFavoritos_(e.parameter.cod));
  if (acao === 'listar_top_favoritos') return ok(listarTopFavoritos_());
  if (acao === 'listar_acoes_planejadas') return ok(listarAcoesPlanejadas_(e.parameter.idCliente));
  if (acao === 'opcoes_filtro')    return ok(opcoesFiltro_());
  if (acao === 'listar_lancamentos')         return ok(listarLancamentos_());
  // As duas rotas de leitura do App Lançamentos também exigem a chave do
  // app (ver APP_KEY_LANCAMENTOS_/chaveAppValida_ acima) -- devolve vazio em
  // vez de erro, pra não dar pista nenhuma sobre o motivo pra quem tentar
  // bater direto na rota sem passar pelo app de verdade.
  if (acao === 'listar_lancamentos_resumo') {
    if (!chaveAppValida_(e.parameter.chave)) return ok({ empreendimentos: [], atualizadoEm: '' });
    return ok(listarLancamentosResumoPublico_());
  }
  if (acao === 'listar_comentarios_aprovados') {
    if (!chaveAppValida_(e.parameter.chave)) return ok({ comentarios: [] });
    return ok(listarComentariosAprovados_());
  }
  // Moderação via link de e-mail -- pública, protegida pela chave do app.
  // Clicado diretamente no e-mail de notificação de avaliação (GET puro,
  // sem login), devolve uma página HTML com mensagem de confirmação.
  if (acao === 'moderar_comentario_email') {
    if (!chaveAppValida_(e.parameter.chave)) {
      return HtmlService.createHtmlOutput('<p>Link inválido ou expirado.</p>').setTitle('Erro');
    }
    var statusEmail = e.parameter.status;
    var idEmail     = e.parameter.id;
    if (statusEmail === 'Excluido') {
      excluirComentarioApp_({ id: idEmail });
      return HtmlService.createHtmlOutput('<h2>🗑 Avaliação excluída.</h2>').setTitle('Excluída');
    }
    var resEmail = moderarComentarioApp_({ id: idEmail, status: statusEmail });
    var msgEmail = resEmail.ok
      ? (statusEmail === 'Aprovado'
          ? '<h2 style="color:green">✅ Avaliação aprovada e publicada.</h2>'
          : '<h2 style="color:#c00">❌ Avaliação rejeitada.</h2>')
      : '<h2>Erro: ' + (resEmail.erro || 'não encontrado') + '</h2>';
    return HtmlService.createHtmlOutput(msgEmail).setTitle('Moderação');
  }
  if (acao === 'listar_comentarios_app')     return ok(listarComentariosAppTodos_());
  if (acao === 'listar_mix_segmentos')       return ok(listarMixSegmentosPublicados_());
  if (acao === 'selecionar_isca') return ok(selecionarIscaPublico_({
    motivacoes: String(e.parameter.motivacoes || '').split(',').filter(Boolean),
    precoAlvo:  e.parameter.precoAlvo,
    situacao:   e.parameter.situacao,
  }));
  if (acao === 'listar_padroes_vendedores')  return ok(listarPadroesVendedores_());
  if (acao === 'listar_modelos_vendedores')  return ok(listarModelosVendedores_());
  if (acao === 'listar_revendas_construtoras') return ok(listarRevendasConstrutoras_());
  if (acao === 'buscar_revenda_construtora') return ok(buscarRevendaConstrutoraPorCodigo_(e.parameter));
  if (acao === 'listar_construtoras_parceiras') return ok(listarConstrutorasParceiras_());
  if (acao === 'listar_leads_baseimob') return ok(listarLeadsBaseimob_());
  // Central de Inteligência Comportamental (Fase 2) -- protegidas por
  // sessão (não são ações públicas do funil, são consumo interno do dashboard).
  if (acao === 'listar_estatisticas_funil') return ok(listarEstatisticasFunil_({ dias: e.parameter.dias }));
  if (acao === 'listar_segmentos_comportamentais') return ok(listarSegmentosComportamentais_());
  if (acao === 'limpar_eventos_funil') return ok(limparEventosFunil_());
  if (acao === 'limpar_acessos_app')  return ok(limparAcessosApp_());
  // Acessos da capa do app (Fase 4) -- dados de navegação capturados antes do lead finalizar.
  if (acao === 'listar_acessos_capa') return ok(listarAcessosCapa_({ dias: e.parameter.dias }));
  // Integração Google Ads (Fase 3) -- protegida por sessão, mesmo motivo.
  if (acao === 'listar_metricas_google_ads') return ok(listarMetricasGoogleAds_({ dias: e.parameter.dias }));
  if (acao === 'listar_series_google_ads') return ok(listarSeriesGoogleAds_({ dias: e.parameter.dias }));
  if (acao === 'listar_leads_imobzi')   return ok(listarLeadsImobzi_({}));
  if (acao === 'listar_todos_leads_imobzi') return ok(listarLeadsImobzi_({todos:true}));
  if (acao === 'listar_revenda_lista')      return ok(listarRevendaLista_());
  if (acao === 'buscar_afins_imovel') {
    var afCod    = String(e.parameter.cod    || '').trim();
    var afBairro = String(e.parameter.bairro || '').trim();
    var afTipo   = String(e.parameter.tipo   || '').trim();
    var afPreco  = Number(e.parameter.preco  || 0);
    return ok(buscarAfinsImovelRevenda_(afCod, afBairro, afTipo, afPreco));
  }
  if (acao === 'rodar_matching') {
    try {
      rodarMatching();
      return ok({ status: 'matching_concluido' });
    } catch(err) {
      return ok({ status: 'erro', motivo: String(err) });
    }
  }

  // ── ADM — rotas protegidas por sessão (não estão em ACOES_PUBLICAS_GET) ──
  if (acao === 'adm_rodar_matching') {
    try { rodarMatching(); return ok({ status: 'ok', msg: 'Matching recalculado.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_sincronizar_revenda') {
    try { sincronizarRevenda(); return ok({ status: 'ok', msg: 'REVENDA sincronizada com Imobzi.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_criar_gatilho_matching') {
    try { criarGatilhoMatching(); return ok({ status: 'ok', msg: 'Gatilho rodarMatching (12h) criado.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_criar_gatilho_revenda') {
    try { criarGatilhoRevenda(); return ok({ status: 'ok', msg: 'Gatilho sincronizarRevenda (6h) criado.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_sincronizar_imobzi') {
    try {
      var r = sincronizarLeadsImobzi_();
      return ok({ status: 'ok', msg: 'Sync Imobzi: ' + (r.novos||0) + ' novos, ' + (r.duplicados||0) + ' duplicados.' });
    } catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_instalar_gatilho_imobzi') {
    try { instalarTriggerSyncImobzi(); return ok({ status: 'ok', msg: 'Gatilho Imobzi (5min) instalado.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_preencher_ids_faltantes') {
    try { preencherIdOfertaFaltantes(); return ok({ status: 'ok', msg: 'idOfertas preenchidos.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  // Nome diferente de 'adm_preencher_ids_faltantes' de propósito — aquela rota
  // já é usada pro idOferta de LANCAMENTOS; esta é o idCliente de CONTATOS
  // (preencherIdsFaltantes() nunca tinha rota nem rodava sozinha, então
  // contatos antigos ficavam pra sempre sem código visível no formulário).
  if (acao === 'adm_preencher_ids_faltantes_contatos') {
    try { preencherIdsFaltantes(); return ok({ status: 'ok', msg: 'idClientes preenchidos.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_migrar_cabecalho_lancamentos') {
    try { migrarCabecalhoLancamentos(); return ok({ status: 'ok', msg: 'Cabeçalho LANCAMENTOS atualizado.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_migrar_cabecalho_contatos') {
    try { migrarCabecalhoContatos(); return ok({ status: 'ok', msg: 'Cabeçalho CONTATOS atualizado.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_preencher_data_atualizacao') {
    try { preencherDataAtualizacaoFaltantes(); return ok({ status: 'ok', msg: 'dataAtualizacao preenchida.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_migrar_acoes_planejadas') {
    try { migrarAcoesPlanejadasExistentes_(); return ok({ status: 'ok', msg: 'Ações planejadas migradas pro histórico.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_testar_matching') {
    try { return ok(testarMatching()); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_verificar_gatilhos') {
    try {
      var gatilhos = ScriptApp.getProjectTriggers().map(function(t) {
        return { funcao: t.getHandlerFunction() };
      });
      return ok({ gatilhos: gatilhos });
    } catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_listar_links_uteis') return ok(listarLinksUteis_());

  // Diagnóstico pontual: investigar por que um imóvel específico da Imobzi
  // não aparece na REVENDA (ex: ativo no CRM mas não marcado "publicar no
  // site") sem precisar adivinhar os nomes/valores dos campos da API.
  if (acao === 'adm_debug_imovel_revenda') {
    try {
      var codigoBusca_dbg = String(e.parameter.codigo || '').trim();
      if (!codigoBusca_dbg) return ok({ status: 'erro', motivo: 'informe ?codigo=' });
      var achado_dbg = debugImovelRevenda_(codigoBusca_dbg);
      if (!achado_dbg) return ok({ status: 'nao_encontrado_na_imobzi', codigo: codigoBusca_dbg });
      return ok({ status: 'ok', imovel: achado_dbg });
    } catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }

  // ── Módulo Perfil do Vendedor ────────────────────────────────
  if (acao === 'getPerfilVendedor')           return ok(obterPerfilVendedor_(e.parameter.codigo, e.parameter.origemImovel));
  if (acao === 'listarTriangulosOportunidade') return ok(listarTriangulosOportunidade_());
  if (acao === 'calcularEisenhower') return ok(calcularEisenhower_(e.parameter.tipo, e.parameter.idEntidade, e.parameter.idProduto));
  if (acao === 'listarFacaHoje')              return ok(listarFacaHoje_());
  if (acao === 'listarJanelaAberta')          return ok(listarJanelaAberta_());
  if (acao === 'listarPerfisVendedor')        return ok(lerAba_('VENDEDORES_PERFIL'));
  if (acao === 'adm_migrar_cabecalho_vendedores_perfil') {
    try { migrarCabecalhoVendedoresPerfil(); return ok({ status: 'ok', msg: 'VENDEDORES_PERFIL criado/atualizado.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_migrar_cabecalho_padroes_vendedores') {
    try { migrarCabecalhoPadroesVendedores(); return ok({ status: 'ok', msg: 'PADROES_VENDEDORES criado/atualizado.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_migrar_cabecalho_modelos_vendedores') {
    try { migrarCabecalhoModelosVendedores(); return ok({ status: 'ok', msg: 'MODELOS_VENDEDORES criado/atualizado.' }); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }
  if (acao === 'adm_recalcular_padroes_vendedores') {
    try { return ok(recalcularPadroesVendedores_()); }
    catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }

  if (acao === 'adm_dados_insights') {
    try {
      // getActiveSpreadsheet() devolve null quando o script roda como Web App
      // (fora do contexto de "planilha aberta" no navegador) — foi assim que
      // essa rota inteira quebrou em silêncio (capturado pelo catch abaixo,
      // sem nenhum aviso visível). openById(SHEET_ID) é o padrão usado em
      // todo o resto do projeto (ver getAba()) e funciona em qualquer contexto.
      var ss_ = SpreadsheetApp.openById(SHEET_ID);
      var hoje_ = new Date();
      var tz_   = Session.getScriptTimeZone();
      var semContato90_ = 0, bairros_ = {}, canais_ = {};
      var dormentes_ = [], bairroMap_ = {}, canalMap_ = {};
      var esfriando15_ = 0, esfriandoList_ = [];
      var acoesPlanejadas_ = [];

      var abaC_ = ss_.getSheetByName('CONTATOS');
      if (abaC_ && abaC_.getLastRow() > 1) {
        var nC_ = abaC_.getLastRow() - 1;
        var dadosC_ = abaC_.getRange(2, 1, nC_, CABECALHO.length).getValues();
        var iNome_ = CABECALHO.indexOf('nome');
        var iTel_  = CABECALHO.indexOf('telefone');
        var iUC_   = CABECALHO.indexOf('ultimoContato');
        var iBI_   = CABECALHO.indexOf('bairroInteresse');
        var iCan_  = CABECALHO.indexOf('canal');
        var iSc_   = CABECALHO.indexOf('score');
        var iCat_  = CABECALHO.indexOf('categoria');
        var iSeg_  = CABECALHO.indexOf('segmento');
        var iPad_  = CABECALHO.indexOf('padrao');
        var iUrg_  = CABECALHO.indexOf('urgencia');
        var iId_   = CABECALHO.indexOf('idCliente');
        var iDA_   = CABECALHO.indexOf('dataAtualizacao');
        var FORA_  = ['Corretor','Parceiro','Descartar','Igreja'];

        dadosC_.forEach(function(r_) {
          if (!r_[iNome_]) return;
          var nome_ = String(r_[iNome_]||'');
          var tel_  = String(r_[iTel_]||'');
          var sc_   = parseInt(r_[iSc_])||0;
          var seg_  = String(r_[iSeg_]||'');
          var pad_  = String(r_[iPad_]||'');
          var urg_  = String(r_[iUrg_]||'');
          var id_   = String(r_[iId_]||'');
          var can_  = (String(r_[iCan_]||'').trim()) || 'Não informado';
          var cat_  = String(r_[iCat_]||'').trim();
          var bais_ = String(r_[iBI_]||'');

          var uc_   = r_[iUC_];
          var d_    = uc_ instanceof Date ? uc_ : (uc_ ? new Date(String(uc_)) : null);
          var dias_ = (d_ && !isNaN(d_.getTime())) ? Math.round((hoje_ - d_) / 86400000) : 9999;
          var ucStr_= (d_ && !isNaN(d_.getTime())) ? Utilities.formatDate(d_, tz_, 'dd/MM/yyyy') : '—';

          if (dias_ > 90) {
            semContato90_++;
            if (dormentes_.length < 100)
              dormentes_.push({nome:nome_,telefone:tel_,segmento:seg_,padrao:pad_,urgencia:urg_,score:sc_,ultimoContato:ucStr_,idCliente:id_,dias:dias_});
          }

          // "Esfriando": janela de aviso ENTRE 15 e 30 dias sem edição do
          // cadastro — mesmos limiares de fatorFrescor_() pro Score do
          // Cliente. Acima de 30 dias o cadastro já é "Frio" (fator 0.65,
          // caso encerrado) e não entra mais aqui — o alerta é sobre quem
          // ainda dá pra reverter antes de esfriar de vez, não sobre quem já
          // esfriou. Só conta leads de verdade (fora Corretor/Parceiro/
          // Descartar/Igreja).
          if (FORA_.indexOf(cat_) < 0) {
            var diasDA_ = diasDesdeData_(r_[iDA_]);
            if (diasDA_ !== null && diasDA_ > 15 && diasDA_ <= 30) {
              esfriando15_++;
              if (esfriandoList_.length < 100)
                esfriandoList_.push({nome:nome_,telefone:tel_,segmento:seg_,padrao:pad_,urgencia:urg_,score:sc_,idCliente:id_,dias:diasDA_});
            }
          }

          bais_.split(',').forEach(function(b_) {
            b_ = b_.trim();
            if (b_.length <= 2) return;
            bairros_[b_] = (bairros_[b_]||0) + 1;
            if (!bairroMap_[b_]) bairroMap_[b_] = [];
            if (bairroMap_[b_].length < 50)
              bairroMap_[b_].push({nome:nome_,telefone:tel_,segmento:seg_,padrao:pad_,urgencia:urg_,score:sc_,ultimoContato:ucStr_,idCliente:id_});
          });

          if (FORA_.indexOf(cat_) < 0) {
            if (!canais_[can_]) canais_[can_] = {soma:0, n:0, clientes:[]};
            canais_[can_].soma += sc_;
            canais_[can_].n++;
            if (canais_[can_].clientes.length < 50)
              canais_[can_].clientes.push({nome:nome_,telefone:tel_,segmento:seg_,padrao:pad_,urgencia:urg_,score:sc_,ultimoContato:ucStr_,idCliente:id_});
          }
        });
      }

      // Etapa 7 (Relacionamento): fonte agora é a aba ACOES_PLANEJADAS (log
      // permanente), não mais CONTATOS.proximaAcao/proximaAcaoData — "Desativar"
      // na ficha do cliente marca status='Inativa' e some daqui, sem apagar o
      // histórico. diasAteVencimento_ devolve negativo pra data futura, positivo
      // pra vencida, 0 pra hoje; traz vencidas + hoje + próximos 7 dias (>= -7).
      // O card só considera a ação ATIVA mais recente de cada cliente — se o
      // corretor cadastrar uma nova sem desativar a anterior, a antiga não
      // deve mais aparecer (a ordem das linhas na aba já é cronológica via
      // appendRow, então a última ocorrência Ativa de um idCliente É a mais
      // recente, sobrescrevendo qualquer uma anterior no map abaixo).
      var abaAP_ = ss_.getSheetByName('ACOES_PLANEJADAS');
      if (abaAP_ && abaAP_.getLastRow() > 1) {
        var iAPId_     = CABECALHO_ACOES_PLANEJADAS.indexOf('idCliente');
        var iAPNome_   = CABECALHO_ACOES_PLANEJADAS.indexOf('cliNome');
        var iAPTel_    = CABECALHO_ACOES_PLANEJADAS.indexOf('telefone');
        var iAPAcao_   = CABECALHO_ACOES_PLANEJADAS.indexOf('acao');
        var iAPData_   = CABECALHO_ACOES_PLANEJADAS.indexOf('dataPlanejada');
        var iAPStatus_ = CABECALHO_ACOES_PLANEJADAS.indexOf('status');
        var dadosAP_ = abaAP_.getRange(2, 1, abaAP_.getLastRow() - 1, CABECALHO_ACOES_PLANEJADAS.length).getValues();
        var maisRecentePorCliente_ = {};
        dadosAP_.forEach(function(r_) {
          if (String(r_[iAPStatus_] || '').trim() !== 'Ativa') return;
          var idc_ = String(r_[iAPId_] || '').trim();
          if (!idc_) return;
          maisRecentePorCliente_[idc_] = r_;
        });
        Object.keys(maisRecentePorCliente_).forEach(function(idc_) {
          var r_ = maisRecentePorCliente_[idc_];
          var dataPlan_ = r_[iAPData_];
          if (!dataPlan_) return;
          var diasAcao_ = diasAteVencimento_(dataPlan_);
          if (diasAcao_ === null || diasAcao_ < -7) return;
          acoesPlanejadas_.push({
            nome: String(r_[iAPNome_] || ''), telefone: String(r_[iAPTel_] || ''),
            idCliente: idc_,
            proximaAcao: String(r_[iAPAcao_] || ''),
            proximaAcaoData: (dataPlan_ instanceof Date) ? Utilities.formatDate(dataPlan_, tz_, 'dd/MM/yyyy') : String(dataPlan_),
            dias: diasAcao_
          });
        });
      }

      dormentes_.sort(function(a,b){ return b.dias - a.dias; });
      esfriandoList_.sort(function(a,b){ return b.dias - a.dias; });
      acoesPlanejadas_.sort(function(a,b){ return b.dias - a.dias; });

      var topBairros_ = Object.entries(bairros_)
        .sort(function(a,b){return b[1]-a[1]}).slice(0,5)
        .map(function(e_){return {bairro:e_[0], n:e_[1]};});
      var bairroTopClientes_ = topBairros_.length ? (bairroMap_[topBairros_[0].bairro]||[]) : [];

      var canalTop_ = {nome:'—', media:0, total:0};
      var canalTopClientes_ = [];
      Object.keys(canais_).forEach(function(c_) {
        if (canais_[c_].n < 3) return;
        var med_ = Math.round(canais_[c_].soma / canais_[c_].n);
        if (med_ > canalTop_.media) {
          canalTop_ = {nome:c_, media:med_, total:canais_[c_].n};
          canalTopClientes_ = canais_[c_].clientes;
        }
      });

      var abaLL_ = ss_.getSheetByName('LEADS_LANCAMENTOS');
      var leadsPendentes_ = 0, leadsTotal_ = 0, leadsList_ = [];
      if (abaLL_ && abaLL_.getLastRow() > 1) {
        var nLL_   = abaLL_.getLastRow() - 1;
        var dadosLL_ = abaLL_.getRange(2, 1, nLL_, CABECALHO_LEADS_LANCAMENTOS.length).getValues();
        var iTipo_  = CABECALHO_LEADS_LANCAMENTOS.indexOf('tipo_contato');
        var iNLL_   = CABECALHO_LEADS_LANCAMENTOS.indexOf('nome');
        var iTelLL_ = CABECALHO_LEADS_LANCAMENTOS.indexOf('telefone');
        var iCanLL_ = CABECALHO_LEADS_LANCAMENTOS.indexOf('canal');
        var iScLL_  = CABECALHO_LEADS_LANCAMENTOS.indexOf('score');
        var iIdLL_  = CABECALHO_LEADS_LANCAMENTOS.indexOf('idCliente');
        dadosLL_.forEach(function(r_) {
          if (!r_[0]) return;
          leadsTotal_++;
          if (String(r_[iTipo_]||'') !== 'MIGRADO CONTATOS') {
            leadsPendentes_++;
            if (leadsList_.length < 100)
              leadsList_.push({nome:String(r_[iNLL_]||''),telefone:String(r_[iTelLL_]||''),tipo_contato:String(r_[iTipo_]||''),canal:String(r_[iCanLL_]||''),score:parseInt(r_[iScLL_])||0,idCliente:String(r_[iIdLL_]||'')});
          }
        });
      }

      return ok({
        semContato90: semContato90_,
        topBairros: topBairros_,
        canalTop: canalTop_,
        leadsPendentes: leadsPendentes_,
        leadsTotal: leadsTotal_,
        dormentes: dormentes_,
        bairroTopClientes: bairroTopClientes_,
        canalTopClientes: canalTopClientes_,
        leadsList: leadsList_,
        esfriando15: esfriando15_,
        esfriandoList: esfriandoList_,
        acoesPlanejadas: acoesPlanejadas_
      });
    } catch(err) { return ok({ status: 'erro', motivo: String(err) }); }
  }

  if (acao === 'revenda_diff') {
    try {
      var props_rd  = PropertiesService.getScriptProperties();
      var sync_rd   = props_rd.getProperty('bi_revenda_ultima_sync') || '—';
      var ancoraMs_rd = parseInt(props_rd.getProperty('bi_revenda_ancora_ts') || '0', 10);
      var antesDesde_rd = ancoraMs_rd ? Utilities.formatDate(new Date(ancoraMs_rd), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') : '—';
      var imobziLastIso_rd = props_rd.getProperty('IMOBZI_LAST_SYNC') || '';
      var ultimaSyncImobziLeads_rd = imobziLastIso_rd
        ? Utilities.formatDate(new Date(imobziLastIso_rd), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm')
        : '—';
      var ss_rd    = SpreadsheetApp.openById(SHEET_ID);
      var antesObjs_rd  = linhasComoObjetos_(ss_rd.getSheetByName('REVENDA_ANTERIOR'));
      var depoisObjs_rd = linhasComoObjetos_(ss_rd.getSheetByName('REVENDA'));

      var antesPorCodObj_rd  = {}; antesObjs_rd.forEach(function(o)  { if (o.codigo) antesPorCodObj_rd[o.codigo]  = o; });
      var depoisPorCodObj_rd = {}; depoisObjs_rd.forEach(function(o) { if (o.codigo) depoisPorCodObj_rd[o.codigo] = o; });
      var adicionados_rd = depoisObjs_rd.filter(function(o) { return o.codigo && !antesPorCodObj_rd[o.codigo]; });
      var removidos_rd   = antesObjs_rd.filter(function(o)  { return o.codigo && !depoisPorCodObj_rd[o.codigo]; });
      // "Modificado": mesmo código presente nos dois lados, mas algum campo de
      // conteúdo mudou (preço, endereço, etc.) — ver imovelMudou_. Sem isso, um
      // imóvel que só teve o preço atualizado não aparecia em lugar nenhum do
      // painel (não é novo, não foi removido).
      var modificados_rd = depoisObjs_rd.filter(function(o) {
        var ant = o.codigo && antesPorCodObj_rd[o.codigo];
        return !!ant && imovelMudou_(ant, o);
      }).map(function(o) {
        return Object.assign({}, o, { _mudancas: descreverMudancas_(antesPorCodObj_rd[o.codigo], o) });
      });

      // contagem por tipo (o que a tabela "Último/Modificado/Novo/Variação" exibe)
      var ultimoPorTipo_rd = {}, depoisPorTipo_rd = {}, novoPorTipo_rd = {}, modPorTipo_rd = {};
      var incTipo_rd = function(mapa, tipo) { mapa[tipo] = (mapa[tipo] || 0) + 1; };
      antesObjs_rd.forEach(function(o)   { incTipo_rd(ultimoPorTipo_rd,  o.tipo || 'Outros'); });
      depoisObjs_rd.forEach(function(o)  { incTipo_rd(depoisPorTipo_rd,  o.tipo || 'Outros'); });
      adicionados_rd.forEach(function(o) { incTipo_rd(novoPorTipo_rd,    o.tipo || 'Outros'); });
      modificados_rd.forEach(function(o) { incTipo_rd(modPorTipo_rd,     o.tipo || 'Outros'); });

      var todosTipos_rd = {};
      Object.keys(ultimoPorTipo_rd).forEach(function(t)  { todosTipos_rd[t] = true; });
      Object.keys(depoisPorTipo_rd).forEach(function(t) { todosTipos_rd[t] = true; });
      var delta_rd = Object.keys(todosTipos_rd).map(function(t) {
        var ultimo = ultimoPorTipo_rd[t] || 0;
        var depois = depoisPorTipo_rd[t] || 0;
        return {tipo: t, ultimo: ultimo, modificado: modPorTipo_rd[t] || 0, novo: novoPorTipo_rd[t] || 0, variacao: depois - ultimo};
      }).sort(function(a, b) { return (depoisPorTipo_rd[b.tipo] || 0) - (depoisPorTipo_rd[a.tipo] || 0); });

      // Matches e melhor score para cada imóvel — calculados diretamente no
      // diff, sem depender de rodarMatching ou matches_imoveis_batch. Usa os
      // mesmos filtros de contatos elegíveis que rodarMatching (tem segmento,
      // preço ou bairro), threshold >= 70 para a lista de clientes-alvo, e
      // qualquer score > 0 para _bestScore (mostra mesmo abaixo de 70).
      var contatosRd_    = lerAba_('CONTATOS');
      var contataveis_rd = contatosRd_.filter(function(c) {
        return !!(c.segmento || c.precoLimite || c.bairroInteresse);
      });
      function computeMatchesForImo_(imo) {
        var best = 0;
        var matches = [];
        contataveis_rd.forEach(function(c) {
          var res = calcularMatch_(c, imo);
          if (res.score > best) best = res.score;
          if (res.score >= 70) {
            matches.push({
              codCliente: String(c.idCliente || '').trim(),
              nome:       String(c.nome      || '').trim(),
              seg:        c.segmento         || '',
              score:      res.score
            });
          }
        });
        matches.sort(function(a, b) { return b.score - a.score; });
        return { bestScore: best, matches: matches };
      }
      adicionados_rd.forEach(function(o) {
        o.fonte = o.fonte || 'REVENDA';
        var r = computeMatchesForImo_(o);
        o._bestScore        = r.bestScore;
        o._computedMatches  = r.matches;
      });
      modificados_rd.forEach(function(o) {
        o.fonte = o.fonte || 'REVENDA';
        var r = computeMatchesForImo_(o);
        o._bestScore        = r.bestScore;
        o._computedMatches  = r.matches;
      });
      removidos_rd.forEach(function(o) {
        o.fonte = o.fonte || 'REVENDA';
        var r = computeMatchesForImo_(o);
        o._bestScore        = r.bestScore;
        o._computedMatches  = r.matches;
      });

      return ok({
        ultimaSync: sync_rd,
        ultimaSyncImobziLeads: ultimaSyncImobziLeads_rd,
        antesDesde: antesDesde_rd,
        totalAntes: antesObjs_rd.length,
        totalDepois: depoisObjs_rd.length,
        delta: delta_rd,
        adicionados: adicionados_rd,
        removidos: removidos_rd,
        modificados: modificados_rd
      });
    } catch(err) { return ok({ultimaSync:'—', ultimaSyncImobziLeads:'—', antesDesde:'—', totalAntes:0, totalDepois:0, delta:[], adicionados:[], removidos:[], modificados:[]}); }
  }

  if (acao === 'pipeline_dados') {
    try {
      var ss_ = SpreadsheetApp.openById(SHEET_ID);
      var aba_ = ss_.getSheetByName('CONTATOS');
      var dados_ = aba_.getDataRange().getValues();
      var cab_ = dados_[0];
      var iNome_    = cab_.indexOf('nome');
      var iId_      = cab_.indexOf('idCliente');
      var iPip_     = cab_.indexOf('pipeline');
      var iPipData_ = cab_.indexOf('pipelineData');
      var iSeg_     = cab_.indexOf('segmento');
      var stages_ = {leadImobzi:[],fechamento:[],urgentes:[],posVisita:[],agendarVisita:[],potencial:[],preAtendimento:[],ganhos:[]};
      // "Perda" de propósito não entra aqui — não tem card no funil do
      // Dashboard, só existe como opção nas caixas de seleção (pipSelectHtml)
      // pra registrar o motivo sem perder o dado, servindo de base pra
      // análises futuras. Como não está no keyMap_, cai no "if (!sk_) continue"
      // abaixo e simplesmente não aparece em nenhuma coluna do funil.
      // "Ganhos" também não aparece como coluna no funil — está no keyMap_ mas
      // é exibido como card separado na seção "Visão geral" do Dashboard.
      var keyMap_ = {'Lead Imobzi':'leadImobzi','Fechamento':'fechamento','Urgentes':'urgentes','Pós-Visita':'posVisita','Agendar Visita':'agendarVisita','Potencial':'potencial','Pré-Atendimento':'preAtendimento','Ganhos':'ganhos'};
      // Contagem de favoritos por idCliente — mostrada ao lado do nome no funil
      var favCounts_ = {};
      var abaFav_ = ss_.getSheetByName('FAVORITOS');
      if (abaFav_ && abaFav_.getLastRow() > 1) {
        var favDados_ = abaFav_.getDataRange().getValues();
        var favCab_   = favDados_[0];
        var iFavId_   = favCab_.indexOf('idCliente');
        if (iFavId_ >= 0) {
          for (var fi_ = 1; fi_ < favDados_.length; fi_++) {
            var fid_ = String(favDados_[fi_][iFavId_] || '').trim();
            if (fid_) favCounts_[fid_] = (favCounts_[fid_] || 0) + 1;
          }
        }
      }
      if (iPip_ >= 0) {
        for (var pi_ = 1; pi_ < dados_.length; pi_++) {
          var pip_  = String(dados_[pi_][iPip_] || '').trim();
          var nome_ = String(dados_[pi_][iNome_] || '').trim();
          var id_   = String(dados_[pi_][iId_]   || '').trim();
          if (!pip_ || !nome_) continue;
          var sk_ = keyMap_[pip_];
          if (!sk_) continue;
          // Dias desde que entrou nesse estágio — alimenta o sinal de
          // estagnação (! com 5+ dias, !! com 15+ dias) no funil.
          var dias_ = iPipData_ >= 0 ? diasDesdeData_(dados_[pi_][iPipData_]) : null;
          var seg_  = iSeg_ >= 0 ? String(dados_[pi_][iSeg_] || '').trim() : '';
          stages_[sk_].push({nome: nome_, nomeCompleto: nome_, idCliente: id_, dias: dias_, segmento: seg_, favs: favCounts_[id_] || 0});
        }
      }
      return ok({stages: stages_});
    } catch(err) { return ok({stages:{leadImobzi:[],fechamento:[],urgentes:[],posVisita:[],agendarVisita:[],potencial:[],preAtendimento:[],ganhos:[]}}); }
  }

  return ok({ status: 'acao desconhecida' });
}

function doPost(e) {
  var contents = e.postData ? e.postData.contents : '';
  // LOG TEMPORÁRIO — salva payload bruto para diagnóstico do webhook Imobzi
  try {
    var ss   = SpreadsheetApp.openById(SHEET_ID);
    var logAba = ss.getSheetByName('WEBHOOK_LOG') || ss.insertSheet('WEBHOOK_LOG');
    if (logAba.getLastRow() === 0) logAba.appendRow(['timestamp','contentType','body']);
    logAba.appendRow([
      Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm:ss'),
      e.postData ? e.postData.type : '',
      contents
    ]);
  } catch(logErr) {}
  // Requisições enviadas via `new FormData()` (várias telas do dashboard.html/
  // contatos.html, ex: excluirLeadImobzi_, migrarLead) chegam como
  // multipart/form-data — pra esse content-type o Apps Script já parseia os
  // campos em e.parameter (igual faz pro doGet), então postData.contents vem
  // como o corpo bruto delimitado por boundary, ilegível pelo parser de
  // x-www-form-urlencoded de parseBody(). Sem esse fallback, TODA chamada via
  // FormData caía em d={} (token undefined) e tomava "nao_autenticado" —
  // consequência visível: clicar em "excluir lead" deslogava o usuário em vez
  // de excluir. JSON puro (Content-Type: application/json) e POSTs via
  // URLSearchParams continuam passando por parseBody(contents) normalmente,
  // já que nenhum dos dois preenche e.parameter.dados do jeito que o
  // multipart preenche.
  var d;
  if (e.parameter && e.parameter.dados) {
    try { d = JSON.parse(e.parameter.dados); } catch(errParseParam) { d = parseBody(contents); }
  } else {
    d = parseBody(contents);
  }

  // 'salvar_senha' fica de fora — pertence ao fluxo de redefinição de senha
  // (protegido pelo próprio token de reset de validarToken_/salvarSenhaReset_,
  // usado justamente por quem ainda não tem uma sessão ativa).
  if (d.acao === 'salvar_senha')  return salvarSenhaReset_(d);

  // BASEIMOB (lead_lancamento/interesse_lancamento) também é pública — o
  // visitante de anúncio nunca faz login. Suportado aqui também (via POST)
  // além do GET com ?dados=, caso o front mande assim no futuro.
  if (d.acao === 'lead_lancamento')      return ok(salvarLeadLancamento_(d));
  if (d.acao === 'interesse_lancamento') return ok(salvarInteresse_(d));
  if (d.acao === 'lead_lp_externa')      return ok(salvarLeadLpExterna_(d));
  // Beacon de abandono (navigator.sendBeacon, disparado no beforeunload) --
  // chega aqui via POST, corpo é o JSON puro (parseBody já trata isso).
  if (d.acao === 'registrar_evento_funil') return ok(registrarEventoFunil_(d));
  if (d.acao === 'registrar_acesso_capa') return ok(registrarAcessoCapa_(d));
  // Imobzi webhook — público (vem do sistema externo sem sessão).
  // Negócio (Deal): Imobzi envia {event:"deal_created", deal:{...}}
  if (d.event === 'deal_created' || d.event === 'deal_updated' || (d.deal && d.deal.db_id)) {
    return ok(salvarLeadImobziDeal_(d));
  }
  // Legado: payload de contato direto (contact_type=lead) ou acao manual
  if (d.acao === 'receber_lead_imobzi' || d.contact_type === 'lead' || d.cellphone) {
    return ok(salvarLeadImobzi_(d));
  }

  if (!sessaoValida_(d.token)) return ok({ status: 'nao_autenticado' });

  if (d.acao === 'moderar_comentario_app') return ok(moderarComentarioApp_(d));
  if (d.acao === 'excluir_comentario_app') return ok(excluirComentarioApp_(d));
  if (d.acao === 'excluir')       return ok(excluir_(d));
  if (d.acao === 'busca_aberta')      return ok(buscaAberta_(d));
  if (d.acao === 'salvar_lancamento') return ok(salvarLancamento_(d.dados || d));
  if (d.acao === 'excluir_lancamento')    return ok(excluirLancamento_(d));
  if (d.acao === 'salvar_modelo_vendedor') return ok(salvarModeloVendedor_(d.dados || d));
  if (d.acao === 'excluir_modelo_vendedor') return ok(excluirModeloVendedor_(d.dados || d));
  if (d.acao === 'importar_revendas_construtoras') return ok(importarRevendasConstrutoras_(d.dados || d));
  if (d.acao === 'excluir_revenda_construtora')     return ok(excluirRevendaConstrutora_(d));
  if (d.acao === 'excluir_todos_revendas_construtora') return ok(excluirTodosRevendasConstrutora_(d));
  if (d.acao === 'atualizar_status_revenda_construtora') return ok(atualizarStatusRevendaConstrutora_(d));
  if (d.acao === 'atualizar_visita_revenda_construtora') return ok(atualizarDetalhesVisitaRevendaConstrutora_(d));
  if (d.acao === 'cadastrar_construtora_parceira')  return ok(cadastrarConstrutoraParceira_(d.dados || d));
  if (d.acao === 'excluir_construtora_parceira')    return ok(excluirConstrutoraParceira_(d));
  if (d.acao === 'set_status_imovel')     return ok(setStatusImovel_(d));
  if (d.acao === 'marcar_verificado_lancamento') return ok(marcarVerificadoLancamento_(d));
  if (d.acao === 'migrar_lead_baseimob')  return ok(migrarLeadBaseimob_(d));
  if (d.acao === 'qualificar_lead_baseimob') return ok(qualificarLeadBaseimob_(d));
  if (d.acao === 'converter_lead_venda_baseimob') return ok(converterLeadVendaBaseimob_(d));
  if (d.acao === 'excluir_lead_baseimob') return ok(excluirLeadBaseimob_(d));
  if (d.acao === 'listar_leads_imobzi')             return ok(listarLeadsImobzi_(d));
  if (d.acao === 'sincronizar_imobzi')              return ok(sincronizarLeadsImobzi_());
  if (d.acao === 'atualizar_pipeline_lead_imobzi')  return ok(atualizarPipelineLeadImobzi_(d));
  if (d.acao === 'excluir_lead_imobzi')             return ok(excluirLeadImobzi_(d));
  if (d.acao === 'excluir_revenda_imovel')          return ok(excluirRevendaImovel_(d));
  if (d.acao === 'atualizar_lead_imobzi')           return ok(atualizarLeadImobzi_(d));
  if (d.acao === 'toggle_favorito')       return ok(toggleFavorito_(d));
  if (d.acao === 'adicionar_favorito')    return ok(adicionarFavorito_(d));
  if (d.acao === 'salvar_pipeline')       return ok(salvarPipeline_(d));
  if (d.acao === 'desativar_acao_planejada') return ok(desativarAcaoPlanejada_(d));
  if (d.acao === 'salvar_link_util')      return ok(salvarLinkUtil_(d));
  if (d.acao === 'excluir_link_util')     return ok(excluirLinkUtil_(d));
  if (d.acao === 'salvar_perfil_vendedor') return ok(salvarPerfilVendedor_(d));
  if (d.acao === 'publicar_mix_segmento') return ok(publicarMixSegmento_(d));
  // Qualquer outra ação nomeada mas não reconhecida NÃO deve cair pra salvar() —
  // já criou um contato em branco na base por engano com uma ação com typo/nova
  // ainda não implantada. Só chega em salvar()/atualizar() sem "acao" no payload.
  if (d.acao) return ok({ status: 'acao desconhecida' });
  if (d._linha) return ok(atualizar(d));
  if (!d.nome || !d.telefone) return ok({ status: 'erro', motivo: 'nome_e_telefone_obrigatorios' });
  return ok(salvar(d));
}

// ═══════════════════════════════════════════════════════════════
// CONTATOS — Salvar / Atualizar / Excluir
// ═══════════════════════════════════════════════════════════════

// Próximo ID permanente disponível (CLI-NNNNN). Lê a coluna idCliente inteira
// e pega o maior número já usado + 1 — não depende de posição de linha, então
// sobrevive a reordenação/reimportação da planilha.
function proximoIdCliente_() {
  var aba     = getAba();
  var lastRow = aba.getLastRow();
  var idxId   = CABECALHO.indexOf('idCliente') + 1; // 1-based
  var maxNum  = 10000;
  if (lastRow >= 2) {
    var valores = aba.getRange(2, idxId, lastRow - 1, 1).getValues();
    valores.forEach(function(row) {
      var m = String(row[0] || '').match(/(\d+)\s*$/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    });
  }
  return 'CLI-' + (maxNum + 1);
}

function salvar(d) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var aba    = getAba();
    var agora  = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    var novoId = proximoIdCliente_();
    var linha = CABECALHO.map(function(col) {
      if (col === 'dataCadastro')     return agora;
      if (col === 'dataAtualizacao')  return agora;
      if (col === 'tipo_contato')     return 'LEAD INTERESSADO';
      if (col === 'idCliente')        return novoId;
      // Estágio já vem definido na criação (ex: formulário) → marca a data de
      // entrada nesse estágio junto, pro sinal de estagnação já começar a contar.
      if (col === 'pipelineData')     return d.pipeline ? agora : '';
      return d[col] !== undefined ? d[col] : '';
    });
    aba.appendRow(linha);
    if (d.proximaAcaoData) {
      registrarAcaoPlanejada_({ idCliente: novoId, cliNome: d.nome, telefone: d.telefone, acao: d.proximaAcao, dataPlanejada: d.proximaAcaoData });
    }
    return { status: 'salvo', idCliente: novoId };
  } finally {
    lock.releaseLock();
  }
}

function excluir_(d) {
  var lin = parseInt(d._linha);
  if (!lin || lin < 2) return { status: 'erro', motivo: 'linha invalida' };
  getAba().deleteRow(lin);
  return { status: 'excluido', linha: lin };
}

// Leads e Contatos são bases separadas (decisão do usuário, 2026-07) — não
// uma extensão uma da outra. Quando o corretor leva o pipeline de um contato
// JÁ EXISTENTE de volta pro estágio "Lead Imobzi", o cadastro sai de CONTATOS
// de vez (sem preservar observações/histórico — decisão explícita do
// usuário) e volta a existir em LEADS_IMOBZI com o status "RE-LEAD-IMOBZI",
// reaparecendo na lista de leads pendentes de triagem. Não gera cascata de
// limpeza em FAVORITOS/MATCHES, mesmo comportamento de excluir_().
//
// idClienteBase carrega o idCliente ORIGINAL pra frente: um re-lead-imobzi
// não é um lead novo nem um cliente novo, é o MESMO cliente numa configuração
// diferente (de volta pra base de leads) — sem isso, quando o lead fosse
// migrado de volta pra CONTATOS (ver atualizarPipelineLeadImobzi_), ele
// ganharia um idCliente novo e viraria, pro sistema, uma pessoa diferente.
function reverterContatoParaLeadImobzi_(nome, telefone, email, idCliente) {
  var abaLeads = obterAbaLeadsImobzi_();
  var agora    = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var linha = CABECALHO_LEADS_IMOBZI.map(function(col) {
    if (col === 'dataCadastro')  return agora;
    if (col === 'nome')          return String(nome       || '').trim();
    if (col === 'telefone')      return String(telefone   || '').trim();
    if (col === 'email')         return String(email      || '').trim();
    if (col === 'pipeline')      return 'LEAD';
    if (col === 'statusBase')    return 'RE-LEAD-IMOBZI';
    if (col === 'idClienteBase') return String(idCliente   || '').trim();
    if (col === 'canal')         return 'Imobzi / CRM';
    if (col === 'idLeadImobzi')  return Utilities.getUuid();
    return '';
  });
  abaLeads.appendRow(linha);
}

function salvarPipeline_(d) {
  if (!d.idCliente && !d._linha) return {ok: false, motivo: 'sem identificador'};
  var aba   = getAba();
  var dados = aba.getDataRange().getValues();
  var cab   = dados[0];
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  // Garante a coluna (adiciona ao cabeçalho se ainda não existir) e devolve o
  // índice — usado tanto pra "pipeline" quanto pra "pipelineData".
  function garantirColuna_(nome) {
    var idx = cab.indexOf(nome);
    if (idx < 0) {
      idx = cab.length;
      cab.push(nome);
      aba.getRange(1, idx + 1).setValue(nome);
    }
    return idx;
  }
  var iPip     = garantirColuna_('pipeline');
  var iPipData = garantirColuna_('pipelineData');

  var iId    = cab.indexOf('idCliente');
  var iNome  = cab.indexOf('nome');
  var iTel   = cab.indexOf('telefone');
  var iEmail = cab.indexOf('email');
  for (var i = 1; i < dados.length; i++) {
    var match = d.idCliente ? String(dados[i][iId] || '') === String(d.idCliente) : (i + 1 === parseInt(d._linha));
    if (match) {
      var pipelineAtual = String(dados[i][iPip] || '');
      if (d.pipeline === 'Lead Imobzi' && pipelineAtual !== 'Lead Imobzi') {
        reverterContatoParaLeadImobzi_(dados[i][iNome], dados[i][iTel], iEmail >= 0 ? dados[i][iEmail] : '', dados[i][iId]);
        aba.deleteRow(i + 1);
        return { ok: true, revertidoParaLeadImobzi: true };
      }
      aba.getRange(i + 1, iPip + 1).setValue(d.pipeline || '');
      // Toda troca de estágio por aqui reinicia a contagem de dias — é
      // sempre uma mudança intencional (select de pipeline sendo trocado).
      aba.getRange(i + 1, iPipData + 1).setValue(d.pipeline ? agora : '');
      return {ok: true};
    }
  }
  return {ok: false, motivo: 'cliente nao encontrado'};
}

// Normaliza um valor de data pra comparação — o Sheets pode ter convertido a
// string "dd/MM/yyyy" pra um Date de verdade sozinho (mesmo efeito visto em
// pipelineData/dataAtualizacao), então comparar direto (Date !== string)
// sempre daria "mudou" mesmo sem mudança real.
function normalizarDataComparavel_(v) {
  if (!v) return '';
  if (v instanceof Date) return Utilities.formatDate(v, 'America/Sao_Paulo', 'dd/MM/yyyy');
  return String(v);
}

function atualizar(d) {
  var aba           = getAba();
  var lin           = parseInt(d._linha);
  var existente     = aba.getRange(lin, 1, 1, CABECALHO.length).getValues()[0];
  var dataCad       = existente[CABECALHO.indexOf('dataCadastro')];
  var tipoAtual     = existente[CABECALHO.indexOf('tipo_contato')];
  var idAtual       = existente[CABECALHO.indexOf('idCliente')];
  var pipelineAtual = existente[CABECALHO.indexOf('pipeline')];
  var pipelineDataAtual = existente[CABECALHO.indexOf('pipelineData')];
  var proxAcaoAtual     = String(existente[CABECALHO.indexOf('proximaAcao')] || '');
  var proxAcaoDataAtual = existente[CABECALHO.indexOf('proximaAcaoData')];
  var agora     = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  // Mesma regra de salvarPipeline_: levar o pipeline de volta pra "Lead
  // Imobzi" pelo formulário completo também tira o cadastro de CONTATOS e
  // devolve pra LEADS_IMOBZI — ver reverterContatoParaLeadImobzi_.
  if (d.pipeline === 'Lead Imobzi' && String(pipelineAtual || '') !== 'Lead Imobzi') {
    reverterContatoParaLeadImobzi_(
      existente[CABECALHO.indexOf('nome')],
      existente[CABECALHO.indexOf('telefone')],
      existente[CABECALHO.indexOf('email')],
      idAtual
    );
    aba.deleteRow(lin);
    return { status: 'revertido_lead_imobzi', linha: lin };
  }
  var linha = CABECALHO.map(function(col) {
    if (col === 'dataCadastro') return dataCad;
    // Toda edição conta como atualização "fresca" — diferente de dataCadastro,
    // este campo NÃO é preservado (ver scoreComFrescor_/fatorFrescor_).
    if (col === 'dataAtualizacao') return agora;
    // Preserva a classificação manual do tipo_contato — o formulário não a edita
    if (col === 'tipo_contato') return d[col] !== undefined && d[col] !== '' ? d[col] : tipoAtual;
    // ID permanente nunca muda numa edição
    if (col === 'idCliente') return idAtual;
    // Só reinicia a contagem de dias se o estágio realmente mudou nesta
    // edição — editar qualquer outro campo do cadastro não deve resetar o
    // sinal de estagnação do pipeline.
    if (col === 'pipelineData') {
      var pipelineNovo = d.pipeline !== undefined ? d.pipeline : pipelineAtual;
      return pipelineNovo !== pipelineAtual ? agora : pipelineDataAtual;
    }
    return d[col] !== undefined ? d[col] : '';
  });
  aba.getRange(lin, 1, 1, CABECALHO.length).setValues([linha]);

  // Registra no histórico (ACOES_PLANEJADAS) só quando a ação ou a data
  // planejada de fato mudou nesta edição — evita logar de novo a cada save
  // que não mexeu nisso.
  if (d.proximaAcaoData) {
    var mudouAcao = normalizarDataComparavel_(d.proximaAcaoData) !== normalizarDataComparavel_(proxAcaoDataAtual)
      || (d.proximaAcao || '') !== proxAcaoAtual;
    if (mudouAcao) {
      registrarAcaoPlanejada_({ idCliente: idAtual, cliNome: d.nome, telefone: d.telefone, acao: d.proximaAcao, dataPlanejada: d.proximaAcaoData });
    }
  }

  return { status: 'atualizado', linha: lin };
}

// Roda UMA VEZ (manual, no editor do Apps Script) depois de implantar esta
// versão — garante o cabeçalho da coluna idCliente e preenche o ID de todo
// contato que ainda não tem (toda a base atual, migrada antes desta feature).
function preencherIdsFaltantes() {
  var aba     = getAba();
  var lastRow = aba.getLastRow();
  var idxId   = CABECALHO.indexOf('idCliente') + 1; // 1-based
  aba.getRange(1, idxId).setValue('idCliente');
  if (lastRow < 2) { Logger.log('Nenhuma linha de dados.'); return; }

  var valores = aba.getRange(2, idxId, lastRow - 1, 1).getValues();
  var maxNum  = 10000;
  var faltando = [];
  for (var i = 0; i < valores.length; i++) {
    var v = String(valores[i][0] || '').trim();
    if (v) {
      var m = v.match(/(\d+)\s*$/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    } else {
      faltando.push(i + 2); // linha real na planilha (1-based, +1 pro cabeçalho)
    }
  }
  faltando.forEach(function(lin) {
    maxNum++;
    aba.getRange(lin, idxId).setValue('CLI-' + maxNum);
  });
  Logger.log('IDs preenchidos: ' + faltando.length + ' (ultimo id: CLI-' + maxNum + ')');
}

// Roda a cada login (ver FUNCOES em index.html) — mesmo problema que
// preencherIdsFaltantes() resolvia pro idCliente: dataAtualizacao só é
// gravado quando salvar()/atualizar() rodam, então todo contato criado antes
// dessa coluna existir fica com o campo vazio, e a coluna "Status" em
// contatos.html (e o desconto de fatorFrescor_ no score) não tem o que
// mostrar. Usa dataCadastro como aproximação razoável — não sabemos quando
// foi editado de verdade, mas sabemos desde quando existe, e um cadastro
// nunca tocado desde a criação DEVE aparecer frio se for antigo. Idempotente:
// só preenche onde está vazio.
function preencherDataAtualizacaoFaltantes() {
  var aba     = getAba();
  var lastRow = aba.getLastRow();
  if (lastRow < 2) { Logger.log('Nenhuma linha de dados.'); return; }
  var idxDA = CABECALHO.indexOf('dataAtualizacao') + 1; // 1-based
  var idxDC = CABECALHO.indexOf('dataCadastro') + 1;
  var valoresDA = aba.getRange(2, idxDA, lastRow - 1, 1).getValues();
  var valoresDC = aba.getRange(2, idxDC, lastRow - 1, 1).getValues();
  var preenchidos = 0;
  for (var i = 0; i < valoresDA.length; i++) {
    if (!valoresDA[i][0] && valoresDC[i][0]) {
      aba.getRange(i + 2, idxDA).setValue(valoresDC[i][0]);
      preenchidos++;
    }
  }
  Logger.log('dataAtualizacao preenchida em ' + preenchidos + ' linhas (usando dataCadastro).');
}

// Backfill único: clientes que já tinham proximaAcao/proximaAcaoData
// preenchidos ANTES da aba ACOES_PLANEJADAS existir (histórico introduzido em
// 2026-07) nunca geraram uma linha de log — registrarAcaoPlanejada_() só
// dispara quando o valor MUDA numa edição, e esses clientes não foram
// editados de novo depois da migração. Idempotente: usa idCliente+data como
// chave pra não duplicar se rodar mais de uma vez (ver FUNCOES em index.html).
function migrarAcoesPlanejadasExistentes_() {
  var aba     = getAba();
  var lastRow = aba.getLastRow();
  if (lastRow < 2) { Logger.log('Nenhuma linha de dados.'); return; }
  var dados = aba.getRange(2, 1, lastRow - 1, CABECALHO.length).getValues();
  var iId   = CABECALHO.indexOf('idCliente');
  var iNome = CABECALHO.indexOf('nome');
  var iTel  = CABECALHO.indexOf('telefone');
  var iPA   = CABECALHO.indexOf('proximaAcao');
  var iPAD  = CABECALHO.indexOf('proximaAcaoData');

  var abaAP = obterAbaAcoesPlanejadas_();
  var jaExiste_ = {};
  if (abaAP.getLastRow() > 1) {
    var dadosAP  = abaAP.getRange(2, 1, abaAP.getLastRow() - 1, CABECALHO_ACOES_PLANEJADAS.length).getValues();
    var iAPId    = CABECALHO_ACOES_PLANEJADAS.indexOf('idCliente');
    var iAPData  = CABECALHO_ACOES_PLANEJADAS.indexOf('dataPlanejada');
    dadosAP.forEach(function(r) {
      jaExiste_[String(r[iAPId]) + '|' + normalizarDataComparavel_(r[iAPData])] = true;
    });
  }

  var migrados = 0;
  dados.forEach(function(row) {
    var idCliente = String(row[iId] || '').trim();
    var dataPlan  = row[iPAD];
    if (!idCliente || !dataPlan) return;
    var dataNorm = normalizarDataComparavel_(dataPlan);
    var chave = idCliente + '|' + dataNorm;
    if (jaExiste_[chave]) return;
    registrarAcaoPlanejada_({ idCliente: idCliente, cliNome: row[iNome], telefone: row[iTel], acao: row[iPA], dataPlanejada: dataNorm });
    jaExiste_[chave] = true;
    migrados++;
  });
  Logger.log('Ações planejadas migradas pro histórico: ' + migrados);
}

// ═══════════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════════

// Pesos por posição no ranking de matches do cliente (1º-4º; 5º em diante usa sempre 1)
var PESOS_MATCH_RANK = [5, 4, 3, 2, 1];
function pesoPorRank_(idx) {
  return idx < PESOS_MATCH_RANK.length ? PESOS_MATCH_RANK[idx] : 1;
}

// ── Frescor do cadastro (2026-07) ──────────────────────────────
// Cadastro atualizado recentemente pesa mais no Score do Cliente — um lead
// que ninguém mexe há semanas está "esfriando", mesmo que o perfil declarado
// seja bom. Fator multiplicativo, não pontos fixos: assim o efeito é
// proporcional pra qualquer nível de score, não só pra quem tem sobra.
function diasDesdeData_(dataStr) {
  if (!dataStr) return null;
  var d;
  if (dataStr instanceof Date) {
    d = dataStr;
  } else {
    // dataAtualizacao é gravado como "dd/MM/yyyy HH:mm" (Utilities.formatDate).
    // new Date(string) NÃO pode ser usado aqui: o parser nativo do JS trata
    // strings não-ISO como MM/DD/YYYY (padrão americano), trocando dia e mês
    // silenciosamente sempre que o dia é <= 12 (ex: "06/07/2026" viraria 7 de
    // junho em vez de 6 de julho). Regex explícito evita essa ambiguidade.
    var m = String(dataStr).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    if (!m) return null;
    d = new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10),
                 parseInt(m[4] || 0, 10), parseInt(m[5] || 0, 10));
  }
  if (isNaN(d.getTime())) return null;
  return Math.round((new Date() - d) / 86400000);
}

// Como diasDesdeData_, mas compara meia-noite a meia-noite (zera a hora dos
// dois lados) em vez de "agora" — pensado pra campos de DATA sem hora, como
// proximaAcaoData: sem isso, "vence hoje" oscilava entre 0 e 1 dependendo da
// hora do dia em que a rota rodava (14h de hoje menos 00h de hoje é só 0,58
// dia, mas Math.round vira 1). Positivo = venceu há N dias, 0 = vence hoje,
// negativo = ainda não venceu.
function diasAteVencimento_(dataStr) {
  if (!dataStr) return null;
  var d;
  if (dataStr instanceof Date) {
    d = new Date(dataStr.getFullYear(), dataStr.getMonth(), dataStr.getDate());
  } else {
    var m = String(dataStr).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!m) return null;
    d = new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
  }
  if (isNaN(d.getTime())) return null;
  var hoje = new Date();
  hoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return Math.round((hoje - d) / 86400000);
}

function fatorFrescor_(dataAtualizacaoStr) {
  var dias = diasDesdeData_(dataAtualizacaoStr);
  if (dias === null) return 1; // sem data (cadastro legado) → não penaliza
  if (dias <= 15) return 1;    // até 15 dias: mais alto (sem penalidade)
  if (dias <= 30) return 0.85; // 15–30 dias: valor médio
  return 0.65;                 // mais de 30 dias: valor baixo
}

function scoreComFrescor_(scoreBase, dataAtualizacaoStr) {
  var base = parseInt(scoreBase) || 0;
  return Math.round(base * fatorFrescor_(dataAtualizacaoStr));
}

// Score Total = combina o score do cadastro (35%) com a média ponderada dos
// scores dos matches do cliente (65%), dando mais peso aos melhores matches.
// Sem matches, cai de volta pro score do cadastro puro.
function calcularScoreTotal_(scoreCliente, scoresMatches) {
  // Sem nenhum match, o componente de qualidade de produto (65% do peso) é
  // zero — um cliente sem nada pra oferecer não pode virar morno/quente só
  // pelo score de cadastro (máximo possível aqui: 100 × 0.35 = 35, sempre frio).
  if (!scoresMatches || !scoresMatches.length) return scoreCliente * 0.35;
  var somaPonderada = 0, totalPesos = 0;
  scoresMatches.forEach(function(sc, idx) {
    var p = pesoPorRank_(idx);
    somaPonderada += sc * p;
    totalPesos += p;
  });
  return (scoreCliente * 0.35) + ((somaPonderada / totalPesos) * 0.65);
}

// Classifica a temperatura pelo Score Total, com regra especial: se existe
// pelo menos 1 match com score >= 85 (produto ideal), sobe pra QUENTE mesmo
// que o Score Total não alcance 75.
function classificarTemperatura_(scoreTotal, scoresMatches) {
  var temMatchIdeal = (scoresMatches || []).some(function(sc) { return sc >= 85; });
  if (temMatchIdeal) return 'quente';
  if (scoreTotal >= 75) return 'quente';
  if (scoreTotal >= 50) return 'morno';
  return 'frio';
}

// Categorias que não representam leads de venda — ficam fora das listas de temperatura
var CATEGORIAS_FORA_MATCH = ['Corretor', 'Parceiro', 'Descartar', 'Igreja'];

function dadosDashboard() {
  var ss    = SpreadsheetApp.openById(SHEET_ID);
  var aba   = ss.getSheetByName('CONTATOS');
  var dados = aba.getDataRange().getValues();
  var cab   = dados[0];

  // Lê MATCHES primeiro — precisamos dos scores de cada cliente antes de
  // classificar a temperatura (Score Total depende dos matches dele).
  var scoresPorCliente = {}; // cod -> [scoreMatch, ...] ordenado desc
  var abaMat = ss.getSheetByName('MATCHES');
  if (abaMat) {
    var matDados = abaMat.getDataRange().getValues();
    if (matDados.length > 1) {
      var matCab = matDados[0];
      var iCC = matCab.indexOf('cliCodigo');
      var iSC = matCab.indexOf('scoreMatch');
      for (var m = 1; m < matDados.length; m++) {
        var cc = String(matDados[m][iCC] || '');
        if (!cc) continue;
        var scMat = parseInt(matDados[m][iSC]) || 0;
        if (!scoresPorCliente[cc]) scoresPorCliente[cc] = [];
        scoresPorCliente[cc].push(scMat);
      }
      Object.keys(scoresPorCliente).forEach(function(k) {
        scoresPorCliente[k].sort(function(a, b) { return b - a; });
      });
    }
  }

  var total = 0;
  var quentes = [], mornos = [], frios = [];
  var segmentos = {}, padroes = {};

  for (var i = 1; i < dados.length; i++) {
    var row = dados[i];
    var obj = {};
    cab.forEach(function(c, j) { obj[c] = row[j]; });
    if (!obj.nome) continue;
    total++;

    var s = obj.segmento || ''; if (s) segmentos[s] = (segmentos[s] || 0) + 1;
    var p = obj.padrao   || ''; if (p) padroes[p]   = (padroes[p]   || 0) + 1;

    // Corretor/Parceiro/Descartar/Igreja não entram nas listas de temperatura
    if (CATEGORIAS_FORA_MATCH.indexOf(obj.categoria) >= 0) continue;

    var scoreCliente  = parseInt(obj.score) || 0;
    // Score com frescor entra na classificação de temperatura (cadastro
    // desatualizado "esfria" mesmo com perfil declarado bom) — o score BRUTO
    // continua exposto em item.score pra não confundir o corretor sobre o
    // que ele realmente cadastrou.
    var scoreClienteFresco = scoreComFrescor_(scoreCliente, obj.dataAtualizacao);
    var cod           = String(obj.idCliente || '').trim() || gerarCodigo_(i);
    var scoresMatches = scoresPorCliente[cod] || [];
    var scoreTotal    = calcularScoreTotal_(scoreClienteFresco, scoresMatches);
    var temperatura   = classificarTemperatura_(scoreTotal, scoresMatches);
    var nome          = String(obj.nome || '').trim();
    var item = {
      cod: cod, nome: nome,
      score: scoreCliente,
      scoreEfetivo: scoreClienteFresco,
      scoreTotal: Math.round(scoreTotal * 10) / 10,
      seg: obj.segmento || '', pad: obj.padrao || '',
      urg: obj.urgencia || obj.prioridade || '',
      // Usados na tela "Ver" de Quentes/Mornos/Frios (insight-detail.html,
      // tableClientes()) — sem isso a coluna Telefone/Último contato ficava
      // sempre "—", mesmo com o dado presente na planilha.
      tel: obj.telefone || '', ultimoContato: obj.ultimoContato || '',
      pipeline: obj.pipeline || ''
    };
    if      (temperatura === 'quente') quentes.push(item);
    else if (temperatura === 'morno')  mornos.push(item);
    else                                frios.push(item);
  }

  // Contagem de matches por cliente: mc80 (score>=80) e mc70 (70-79),
  // derivada do mesmo scoresPorCliente já lido acima (sem reler a aba).
  var matchCounts = {};
  Object.keys(scoresPorCliente).forEach(function(cc) {
    var counts = { mc80: 0, mc70: 0 };
    scoresPorCliente[cc].forEach(function(sc) {
      if (sc >= 80) counts.mc80++;
      else if (sc >= 70) counts.mc70++;
    });
    matchCounts[cc] = counts;
  });

  // Contagem de favoritos por idCliente
  var favCounts = {};
  var abaFav = ss.getSheetByName('FAVORITOS');
  if (abaFav && abaFav.getLastRow() > 1) {
    var favDados = abaFav.getDataRange().getValues();
    var favCab_  = favDados[0];
    var iFavId   = favCab_.indexOf('idCliente');
    if (iFavId >= 0) {
      for (var fi = 1; fi < favDados.length; fi++) {
        var fid = String(favDados[fi][iFavId] || '').trim();
        if (fid) favCounts[fid] = (favCounts[fid] || 0) + 1;
      }
    }
  }

  [quentes, mornos, frios].forEach(function(lista) {
    lista.forEach(function(item) {
      var mc = matchCounts[item.cod] || { mc80: 0, mc70: 0 };
      item.mc80  = mc.mc80;
      item.mc70  = mc.mc70;
      item.favs  = favCounts[item.cod] || 0;
    });
    lista.sort(function(a, b) { return b.scoreTotal - a.scoreTotal; });
  });

  // Top 20 para rankings do dashboard
  var top20 = dados.slice(1).map(function(row, i) {
    var obj = {};
    cab.forEach(function(c, j) { obj[c] = row[j]; });
    return {
      cod: String(obj.idCliente || '').trim() || gerarCodigo_(i + 1),
      nome: String(obj.nome || '').trim(),
      score: parseInt(obj.score) || 0,
      seg: obj.segmento || '', pad: obj.padrao || '',
      urg: obj.urgencia || obj.prioridade || ''
    };
  }).filter(function(x) { return x.nome; })
    .sort(function(a, b) { return b.score - a.score; })
    .slice(0, 20);

  // Estatísticas REVENDA
  var produtos = {
    total: 0,
    porTipo:   {},
    porFaixa:  { 'Ate 300k': 0, '300k-700k': 0, '700k-1.5M': 0, 'Acima 1.5M': 0 },
    porPadrao: {}
  };
  var abaRev = ss.getSheetByName('REVENDA');
  if (abaRev) {
    var revDados = abaRev.getDataRange().getValues();
    var revCab   = revDados[0];
    var iT = revCab.indexOf('tipo');
    var iV = revCab.indexOf('valorVenda');
    var iP = revCab.indexOf('padrao');
    for (var r = 1; r < revDados.length; r++) {
      produtos.total++;
      var tipo = String(revDados[r][iT] || 'Outros');
      produtos.porTipo[tipo] = (produtos.porTipo[tipo] || 0) + 1;
      var pad2 = String(revDados[r][iP] || 'Outros');
      produtos.porPadrao[pad2] = (produtos.porPadrao[pad2] || 0) + 1;
      var vStr = String(revDados[r][iV] || '0').replace(/[^\d]/g, '');
      var v    = parseInt(vStr) || 0;
      if      (v <= 300000)  produtos.porFaixa['Ate 300k']++;
      else if (v <= 700000)  produtos.porFaixa['300k-700k']++;
      else if (v <= 1500000) produtos.porFaixa['700k-1.5M']++;
      else                   produtos.porFaixa['Acima 1.5M']++;
    }
  }

  // Estatísticas CONSTRUTORA-APARTAMENTOS
  var construtora = {
    total: 0,
    porConstrutora: {},
    porStatus: {},
    porClasse: {},
    porFaixa: { 'Ate 300k': 0, '300k-700k': 0, '700k-1.5M': 0, 'Acima 1.5M': 0 },
    porBairro: {},
    destaques: []
  };
  var abaCons = ss.getSheetByName('CONSTRUTORA-APARTAMENTOS');
  if (abaCons) {
    var consDados = abaCons.getDataRange().getValues();
    if (consDados.length > 1) {
      var consCab  = consDados[0];
      var iEmp     = consCab.indexOf('empreendimento');
      var iCons    = consCab.indexOf('construtora');
      var iStat    = consCab.indexOf('status');
      var iCls     = consCab.indexOf('classe');
      var iPreco   = consCab.indexOf('preco');
      var iBairro  = consCab.indexOf('bairro');
      var iArea    = consCab.indexOf('areaPrivM2');
      var iEntrega = consCab.indexOf('dataEntrega');
      var iEntPc   = consCab.indexOf('entradaPerc');
      var iQts     = consCab.indexOf('quartos');
      var empsVistos = {};

      for (var cx = 1; cx < consDados.length; cx++) {
        var crow   = consDados[cx];
        var cemp   = String(crow[iEmp]   || '').trim();
        var ccons  = String(crow[iCons]  || '').trim();
        var cstat  = String(crow[iStat]  || '').trim();
        var ccls   = String(crow[iCls]   || '').trim();
        var cpreco = parseInt(String(crow[iPreco] || '0').replace(/[^\d]/g, '')) || 0;
        var cbairro= String(crow[iBairro]|| '').trim();
        if (!cemp) continue;
        construtora.total++;
        if (ccons)   construtora.porConstrutora[ccons] = (construtora.porConstrutora[ccons] || 0) + 1;
        if (cstat)   construtora.porStatus[cstat]      = (construtora.porStatus[cstat]      || 0) + 1;
        if (ccls)    construtora.porClasse[ccls]        = (construtora.porClasse[ccls]        || 0) + 1;
        if (cbairro) construtora.porBairro[cbairro]    = (construtora.porBairro[cbairro]    || 0) + 1;
        if      (cpreco <= 300000)  construtora.porFaixa['Ate 300k']++;
        else if (cpreco <= 700000)  construtora.porFaixa['300k-700k']++;
        else if (cpreco <= 1500000) construtora.porFaixa['700k-1.5M']++;
        else                        construtora.porFaixa['Acima 1.5M']++;
        if (!empsVistos[cemp]) {
          empsVistos[cemp] = true;
          construtora.destaques.push({
            empreendimento: cemp,
            construtora: ccons,
            status: cstat,
            classe: ccls,
            preco: cpreco,
            bairro: cbairro,
            area: String(crow[iArea]    || ''),
            entrega: String(crow[iEntrega] || ''),
            entradaPerc: String(crow[iEntPc]  || ''),
            quartos: String(crow[iQts]  || '')
          });
        }
      }
      construtora.destaques.sort(function(a, b) { return a.preco - b.preco; });
      construtora.destaques = construtora.destaques.slice(0, 6);
    }
  }

  return {
    total: total, segmentos: segmentos, padroes: padroes,
    top20: top20, quentes: quentes, mornos: mornos, frios: frios,
    produtos: produtos, construtora: construtora
  };
}

// ═══════════════════════════════════════════════════════════════
// MATCHES — Busca por cliente
// ═══════════════════════════════════════════════════════════════

function matchesCliente_(cod) {
  if (!cod) return ok([]);
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('MATCHES');
  if (!aba) return ok([]);
  var dados = aba.getDataRange().getValues();
  if (dados.length < 2) return ok([]);
  var cab  = dados[0];
  var iCod = cab.indexOf('cliCodigo');
  var res  = [];
  for (var i = 1; i < dados.length; i++) {
    if (String(dados[i][iCod]) === String(cod)) {
      var obj = {};
      cab.forEach(function(c, j) { obj[c] = String(dados[i][j]); });
      res.push(obj);
    }
  }
  res.sort(function(a, b) { return parseInt(b.scoreMatch || 0) - parseInt(a.scoreMatch || 0); });
  return ok(res.slice(0, 10));
}

// MATCHES — Busca reversa por imóvel (batch)
// ═══════════════════════════════════════════════════════════════

function matchesImoveisBatch_(codigos) {
  if (!codigos) return ok({});
  var lista = String(codigos).split(',').map(function(s) { return s.trim(); }).filter(Boolean);
  if (!lista.length) return ok({});
  var ss   = SpreadsheetApp.openById(SHEET_ID);
  var aba  = ss.getSheetByName('MATCHES');
  if (!aba) return ok({});
  var dados = aba.getDataRange().getValues();
  if (dados.length < 2) return ok({});
  var cab      = dados[0];
  var iImoCod  = cab.indexOf('imoCodigo');
  var iCliCod  = cab.indexOf('cliCodigo');
  var iCliNome = cab.indexOf('cliNome');
  var iCliSeg  = cab.indexOf('cliSegmento');
  var iScore   = cab.indexOf('scoreMatch');
  var iCliScore= cab.indexOf('cliScore');
  var set = {};
  lista.forEach(function(c) { set[c] = true; });
  var res = {};
  for (var i = 1; i < dados.length; i++) {
    var imoCod = String(dados[i][iImoCod]);
    if (!set[imoCod]) continue;
    if (!res[imoCod]) res[imoCod] = [];
    var sc = parseInt(dados[i][iScore]) || parseInt(dados[i][iCliScore]) || 0;
    res[imoCod].push({
      codCliente: String(dados[i][iCliCod]),
      nome:       String(dados[i][iCliNome]),
      seg:        String(dados[i][iCliSeg]),
      score:      sc
    });
  }
  Object.keys(res).forEach(function(cod) {
    res[cod].sort(function(a, b) { return b.score - a.score; });
  });
  return ok(res);
}

// ═══════════════════════════════════════════════════════════════
// CONSTRUTORA-APARTAMENTOS — Cabeçalho e inicialização
// ═══════════════════════════════════════════════════════════════

var CABECALHO_CONSTRUTORA = [
  'codigo','dataAtualizacao','empreendimento','construtora',
  'dataLancamento','status','dataEntrega','projeto',
  'unidades','quartos','suites','vagas','torre',
  'areaTotalM2','areaPrivM2',
  'classe','segmento','preco','precoPorM2',
  'bairro','cidade','pontoReferencia','observacoes',
  'tabela','entradaPerc','entradaValor',
  'sinalPerc','sinalValor',
  'comissaoPerc','comissaoValor',
  'corretorPerc','corretorValor'
];

function criarAbaConstrutora() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('CONSTRUTORA-APARTAMENTOS');
  if (!aba) aba = ss.insertSheet('CONSTRUTORA-APARTAMENTOS');
  aba.clearContents();
  aba.getRange(1, 1, 1, CABECALHO_CONSTRUTORA.length).setValues([CABECALHO_CONSTRUTORA]);
  var cab = aba.getRange(1, 1, 1, CABECALHO_CONSTRUTORA.length);
  cab.setFontWeight('bold').setBackground('#1a0f3c').setFontColor('#ffffff');
  aba.setFrozenRows(1);
  Logger.log('Aba CONSTRUTORA-APARTAMENTOS criada com ' + CABECALHO_CONSTRUTORA.length + ' colunas.');
}

function constutoraParaImovel_(row) {
  return {
    codigo:       row.codigo         || '',
    tipo:         'Apartamento',
    bairro:       row.bairro         || '',
    cidade:       row.cidade         || '',
    condominio:   row.empreendimento || '',
    quartos:      row.quartos        || '',
    suites:       row.suites         || '',
    vagas:        row.vagas          || '',
    areaUtil:     row.areaPrivM2     || '',
    valorVenda:   row.preco          || '',
    padrao:       row.classe         || row.segmento || '',
    estagio:      row.status         || '',
    foto:         '',
    urlSite:      '',
    construtora:  row.construtora    || '',
    dataEntrega:  row.dataEntrega    || '',
    entradaPerc:  row.entradaPerc    || '',
    entradaValor: row.entradaValor   || '',
    sinalPerc:    row.sinalPerc      || '',
    sinalValor:   row.sinalValor     || '',
    comissaoPerc: row.comissaoPerc   || '',
    comissaoValor:row.comissaoValor  || '',
    corretorPerc: row.corretorPerc   || '',
    corretorValor:row.corretorValor  || '',
    tabela:       row.tabela         || '',
    fonte:        'CONSTRUTORA'
  };
}

// Converte linha da aba LANCAMENTOS para o formato de produto do motor de matching
function lancamentoParaImovel_(row) {
  var q  = parseInt(row.quartos) || 0;
  var s  = parseInt(row.suites)  || 0;
  var v  = parseInt(row.vagas)   || 0;

  // Sem quartos e sem vagas → Terreno/Lote; tipo declarado tem prioridade
  var tipo = row.tipo || ((q === 0 && v === 0) ? 'Terreno' : 'Apartamento');

  // Label de tipologia para exibição (reconstruído dos campos separados)
  var tipologiaLabel = (q === 0 && v === 0) ? '' : (q === 0 ? 'Studio' : q + 'q' + (s > 0 ? '+' + s + 's' : ''));

  var precoMin = parseFloat(String(row.precoMin  || '').replace(/[^\d]/g, '')) || 0;
  var precoMed = parseFloat(String(row.precoMedio|| '').replace(/[^\d]/g, '')) || precoMin;

  return {
    codigo:        String(row.idLancamento || ''),
    tipo:          tipo,
    bairro:        row.bairro             || '',
    cidade:        row.cidade             || '',
    condominio:    row.nomeEmpreendimento || '',
    endereco:      row.endereco           || '',
    quartos:       q || '',
    suites:        s || '',
    banheiros:     parseInt(row.banheiros) || '',
    vagas:         v || '',
    areaUtil:      row.areaUtil           || '',
    areaTerr:      row.areaTerr           || '',
    valorVenda:    precoMed               || '',
    padrao:        row.padrao             || '',
    estagio:       row.status             || '',
    foto:          row.foto               || '',
    urlSite:       row.urlSite            || '',
    construtora:   row.construtora        || '',
    dataEntrega:   row.previsaoEntrega    || '',
    entradaPerc:   row.entrada            || '',
    entradaValor:  '',
    sinalPerc:     '', sinalValor:     '',
    comissaoPerc:  '', comissaoValor: '',
    corretorPerc:  '', corretorValor: '',
    tabela:        '',
    // Campos extras exclusivos de lançamentos
    precoMin:      precoMin  || '',
    precoMax:      parseFloat(String(row.precoMax || '').replace(/[^\d]/g, '')) || '',
    precoMedio:    precoMed  || '',
    tipologiaLabel:tipologiaLabel,
    qtdUnidades:   row.unidade     || '',
    idLancamento:  row.idLancamento|| '',
    idEmpreendimento: row.idEmpreendimento || '',
    idOferta:      row.idOferta    || '',
    dataTabela:    row.dataTabela  || '',
    statusTabela:  row.statusTabela|| '',
    estado:        row.estado      || '',
    statusAtivo:   row.statusAtivo || 'Ativo',
    fonte:         'LANCAMENTO',
  };
}

// ═══════════════════════════════════════════════════════════════
// MOTOR DE MATCHING — CONTATOS × REVENDA + CONSTRUTORA → MATCHES
// ═══════════════════════════════════════════════════════════════

var CABECALHO_MATCHES = [
  'fonte',
  'cliCodigo','cliNome','cliScore','cliPrioridade',
  'cliSegmento','cliPadrao','cliPrecoLimite',
  'cliBairroInteresse','cliConversa',
  'imoCodigo','imoTipo','imoBairro','imoCondominio',
  'imoQuartos','imoSuites','imoVagas','imoAreaUtil',
  'imoValorVenda','imoPadrao','imoEstagio','imoFoto','imoUrl',
  'imoConstrutora','imoEntrega',
  'imoEntradaPerc','imoEntradaValor','imoSinalPerc','imoSinalValor',
  'imoComissaoPerc','imoComissaoValor','imoCorretorPerc','imoCorretorValor',
  'imoTabela','imoDataTabela','imoStatusTabela',
  'scoreMatch','detalheMatch','dataMatch',
  'imoStatusRC'
];

function lerAba_(nomeAba) {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName(nomeAba);
  if (!aba) return [];
  var dados = aba.getDataRange().getValues();
  if (dados.length < 2) return [];
  var cab  = dados[0];
  var rows = [];
  for (var i = 1; i < dados.length; i++) {
    var obj = {};
    cab.forEach(function(c, j) { obj[c] = dados[i][j]; });
    obj._rowIdx = i; // índice 1-based, mesmo usado em gerarCodigo_
    rows.push(obj);
  }
  return rows;
}

function gerarCodigo_(linha) {
  return 'CLI-' + String(linha + 10000).slice(-5);
}

function norm_(s) {
  return String(s || '').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

function parseMoeda_(s) {
  if (!s) return 0;
  return parseInt(String(s).replace(/[^\d]/g, '')) || 0;
}

// ── Extração de tipo de imóvel ────────────────────────────────

function extrairTipo_(texto) {
  var t = norm_(texto);
  if (/\bapto\b|\bapartamento\b/.test(t))        return 'apartamento';
  if (/casa\s*cond|\bcasa\s*de\s*cond/.test(t))  return 'casa condominio';
  if (/\bsobrado\b|\bsob\b/.test(t))             return 'sobrado';
  if (/\bcasa\b|\bcs\b/.test(t))                 return 'casa';
  // Checado ANTES do "lote" genérico: "Lote Comercial" tem escala de mercado e
  // uso completamente diferentes de um lote residencial (ver CHANGELOG
  // 2026-07-03 pt.4) — sem essa ordem, `\blote\b` casava primeiro e um cliente
  // que quer lote residencial aparecia como match de lote comercial (e vice-versa).
  if (/\bsala\b|\bcomercial\b|\bloja\b/.test(t)) return 'comercial';
  if (/\blote\b|\blt\b|\bterreno\b/.test(t))     return 'lote';
  if (/\bch[aá]cara\b|\bs[ií]tio\b/.test(t))    return 'chacara';
  return '';
}

// ── Score de tipo ─────────────────────────────────────────────
// Grupos separados: apartamento ≠ casa/sobrado (mesma faixa residencial
// não basta — são produtos completamente diferentes para o comprador)

function scoreTipo_(textoCliente, tipoImovel, segmentoCliente) {
  // Campo estruturado (segmento, escolhido no formulário) manda mais que texto
  // livre — conversa/observações podem citar "casa" fora de contexto (ex:
  // "moramos numa casa alugada") e sequestrar a detecção do tipo desejado.
  // Desde que os chips de "Tipo de imóvel" viraram múltipla escolha (2026-07),
  // segmentoCliente pode trazer vários tipos separados por vírgula (ex: "Casa,
  // Apartamento") — cada um é testado e o cliente é compatível se o imóvel
  // bater com QUALQUER um dos tipos que ele marcou.
  var segmentos = String(segmentoCliente || '').split(',')
    .map(function(s) { return s.trim(); }).filter(Boolean);
  var tiposCli = segmentos.map(extrairTipo_).filter(Boolean);
  if (!tiposCli.length) {
    var doTexto = extrairTipo_(textoCliente);
    if (doTexto) tiposCli = [doTexto];
  }

  // O tipo do imóvel precisa passar pelo mesmo normalizador que o tipo do
  // cliente — senão "Terreno" (como a Imobzi rotula lotes) nunca bate com
  // "lote" (como o cliente que escolhe "Lote em cond." é normalizado), e o
  // match é descartado por engano. Sem correspondência reconhecida, cai para
  // o texto normalizado bruto (preserva o match exato por nome, ex: "Flat").
  var tipoImo = extrairTipo_(tipoImovel) || norm_(tipoImovel || '');

  // Sem preferência declarada: pontua neutro
  if (!tiposCli.length) return 8;

  // Grupos de compatibilidade:
  // horizontal: casa, casa condominio, sobrado — mutuamente compatíveis
  // vertical:   apartamento — incompatível com horizontal
  // terra:      lote, chácara
  // comercial:  sala, loja, galpão
  var horizontal = ['casa', 'casa condominio', 'sobrado'];
  var vertical   = ['apartamento'];
  var terra      = ['lote', 'chacara'];
  var comercial  = ['comercial', 'sala', 'loja'];

  function grupo_(tp) {
    if (horizontal.indexOf(tp) >= 0) return 'horiz';
    if (vertical.indexOf(tp)   >= 0) return 'vert';
    if (terra.indexOf(tp)      >= 0) return 'terra';
    if (comercial.some(function(x) { return tp.indexOf(x) >= 0; })) return 'com';
    return 'out';
  }

  var gImo = grupo_(tipoImo);

  // Com múltiplos tipos declarados, o cliente é compatível pelo MELHOR deles
  // — se marcou "Casa" e "Apartamento", um imóvel do tipo Apartamento não deve
  // ser descartado só porque também marcou Casa.
  var melhor = 0;
  tiposCli.forEach(function(tipoCli) {
    var pontos;
    // Match exato ou subtipo (ex: "casa condominio" contém "casa")
    if (tipoImo === tipoCli ||
        tipoImo.indexOf(tipoCli) >= 0 ||
        tipoCli.indexOf(tipoImo) >= 0) {
      pontos = 25;
    } else {
      var gCli = grupo_(tipoCli);
      // Mesmo grupo e não capturado acima → compatível parcial
      pontos = (gCli === gImo && gCli !== 'out') ? 12 : 0;
    }
    if (pontos > melhor) melhor = pontos;
  });

  // Grupos diferentes de TODOS os tipos declarados = incompatível = 0
  return melhor;
}

// ── Score de quartos ──────────────────────────────────────────

function extrairQuartos_(texto) {
  var t    = norm_(texto);
  var pats = [/(\d)\s*quarto/, /\b(\d)\s*q\b/, /(\d)\s*dorm/, /\b(\d)\s*suite/];
  for (var i = 0; i < pats.length; i++) {
    var m = t.match(pats[i]);
    if (m) return parseInt(m[1]);
  }
  return 0;
}

// quartosCliente é o campo estruturado do formulário (chip "Quartos", múltipla
// escolha desde 2026-07 — pode vir "2, 3"). Prioridade igual scoreTipo_/
// scorePadrao_: campo estruturado manda, texto livre só entra se o cliente
// nunca declarou nada ali (senão editar o cadastro pra tirar uma preferência
// não teria efeito nenhum no matching, porque o texto antigo continuaria
// "puxando" o mesmo resultado de antes).
function scoreQuartos_(textoCliente, quartosImovel, quartosCliente) {
  var qImo = parseInt(quartosImovel) || 0;
  if (qImo === 0) return 10; // imóvel sem info de quartos → neutro

  var declarados = String(quartosCliente || '').split(',')
    .map(function(s) { return s.trim(); }).filter(Boolean);
  var qsCli = declarados.map(function(v) { return parseInt(v); })
    .filter(function(n) { return !isNaN(n); });
  if (!qsCli.length) {
    var doTexto = extrairQuartos_(textoCliente);
    if (doTexto) qsCli = [doTexto];
  }
  if (!qsCli.length) return 12; // cliente sem preferência → aceita qualquer

  var melhor = 0;
  qsCli.forEach(function(qCli) {
    var diff = Math.abs(qCli - qImo);
    var pontos = diff === 0 ? 20 : diff === 1 ? 10 : 0;
    if (pontos > melhor) melhor = pontos;
  });
  return melhor;
}

// suitesCliente é o campo estruturado do formulário — mesma prioridade de
// scoreQuartos_: estruturado manda, texto livre é só fallback pra quem nunca
// teve esse campo preenchido.
function scoreSuites_(textoCliente, suitesImovel, suitesCliente) {
  var svImo = parseInt(suitesImovel) || 0;
  if (svImo === 0) return 0;

  var declarados = String(suitesCliente || '').split(',')
    .map(function(s) { return s.trim(); }).filter(Boolean);
  var svsCli = declarados.map(function(v) { return parseInt(v); })
    .filter(function(n) { return !isNaN(n); });
  if (svsCli.length) return svsCli.indexOf(svImo) >= 0 ? 3 : 0;

  var t = norm_(textoCliente);
  return t.indexOf(svImo + ' suite') >= 0 ? 3 : 0;
}

// ── Score de preço ────────────────────────────────────────────
// precoLimite é o teto/referência informado pelo cliente (ex: "quero até 250k").
// Margem padrão de tolerância: 30% para mais ou para menos, ajustável por
// cliente via campo margem_preco. Acima da margem, o imóvel é excluído (score 0).

function scorePreco_(valorImo, precoLimite, margemPerc) {
  var limite = parseMoeda_(precoLimite) || 0;
  if (!valorImo || !limite) return 15; // sem referência → aceita qualquer preço

  var margem = parseFloat(margemPerc) || 30;
  var distPerc = Math.abs(valorImo - limite) / limite * 100;

  if (distPerc > margem) return 0;   // fora da margem tolerável → excluído
  if (distPerc <= 5)  return 100;
  if (distPerc <= 10) return 95;
  if (distPerc <= 15) return 85;
  if (distPerc <= 20) return 75;
  if (distPerc <= 25) return 70;
  return 60; // até o limite da margem (26%–30% por padrão)
}

// ── Score de bairro ───────────────────────────────────────────

function scoreBairro_(bairroInteresse, bairroImo, cidadeImo) {
  if (!bairroInteresse) return 3;
  var interesse = norm_(bairroInteresse);
  var imo       = norm_(bairroImo || '');
  var cidade    = norm_(cidadeImo || '');
  var bairros   = interesse.split(/[,;\/]/);
  for (var i = 0; i < bairros.length; i++) {
    var b = bairros[i].trim();
    if (b && (imo.indexOf(b) >= 0 || b.indexOf(imo) >= 0)) return 15;
  }
  if (cidade && interesse.indexOf(cidade) >= 0) return 5;
  return 0;
}

// ── Score de padrão ───────────────────────────────────────────

function normPadrao_(s) {
  var t = norm_(s);
  if (t.indexOf('popular') >= 0 || t.indexOf('econom') >= 0) return 'popular';
  if (t.indexOf('medio')   >= 0)                             return 'medio';
  if (t.indexOf('alto')    >= 0)                             return 'alto';
  if (t.indexOf('luxo')    >= 0 || t.indexOf('premium') >= 0) return 'luxo';
  if (t === 'master' || t === 'classic' || t === 'prime')    return 'alto';
  if (t === 'standard' || t === 'essencial')                 return 'medio';
  return t;
}

var ORDEM_PADRAO = ['popular', 'medio', 'alto', 'luxo'];
function scorePadrao_(pCli, pImo) {
  var b = normPadrao_(pImo);
  // Múltipla escolha (2026-07): pCli pode trazer vários padrões separados por
  // vírgula — pontua pelo melhor entre os declarados, mesma lógica de scoreTipo_.
  var padroesCli = String(pCli || '').split(',').map(function(s) { return s.trim(); }).filter(Boolean);
  if (!padroesCli.length || !b) return 5; // sem padrão declarado → aceita qualquer
  var melhor = 0;
  padroesCli.forEach(function(p) {
    var a = normPadrao_(p);
    if (!a) return;
    var pontos;
    if (a === b) { pontos = 10; }
    else {
      var ia = ORDEM_PADRAO.indexOf(a), ib = ORDEM_PADRAO.indexOf(b);
      pontos = (ia < 0 || ib < 0) ? 3 : (Math.abs(ia - ib) === 1 ? 5 : 0);
    }
    if (pontos > melhor) melhor = pontos;
  });
  return melhor;
}

// ── Score de status de triagem (só revendas de construtoras) ─────────
//
// Bônus adicional no match pro estágio de triagem do imóvel de revenda de
// construtora (ver STATUS_REVENDA_CONSTRUTORA_VALIDOS) — IMPORTADA (recém
// captado, ainda não revisado) não ganha bônus nenhum; VALIDA/POTENCIAL/
// OPORTUNIDADE ganham cada vez mais, refletindo que um imóvel já visitado e
// confirmado como bom negócio deve aparecer na frente de um lote ainda cru.
// Produtos de outras origens (REVENDA normal, CONSTRUTORA-APARTAMENTOS,
// LANCAMENTOS) não têm esse campo — imovel.statusRC vem vazio e a função
// retorna 0, sem afetar o score deles.
var PONTOS_STATUS_REVENDA_CONSTRUTORA = { 'IMPORTADA': 0, 'VALIDA': 3, 'POTENCIAL': 6, 'OPORTUNIDADE': 10 };
function scoreStatusRC_(statusRC) {
  return PONTOS_STATUS_REVENDA_CONSTRUTORA[String(statusRC || '').toUpperCase()] || 0;
}

// ── Cálculo de match ──────────────────────────────────────────

function calcularMatch_(contato, imovel) {
  var valorImo  = parseMoeda_(imovel.valorVenda);
  var textoFull = [
    contato.conversa, contato.observacoes,
    contato.nome_bruto, contato.produtoOrigem
  ].join(' ');

  var ptTipo    = scoreTipo_(textoFull, imovel.tipo, contato.segmento);

  // Tipo incompatível (ex: cliente quer Apartamento, imóvel é Casa) desqualifica
  // o match inteiro — preço/bairro perfeitos não compensam um produto
  // fundamentalmente diferente do que o cliente pediu. scoreTipo_ só retorna 0
  // quando o cliente declarou um tipo e ele está num grupo incompatível
  // (vertical × horizontal × terra × comercial); sem preferência declarada
  // (segmento vazio/Indefinido) o retorno é 8, não desqualifica.
  if (ptTipo === 0) {
    return { score: 0, detalhes: 'tipo incompatível' };
  }

  var ptPreco    = scorePreco_(valorImo, contato.precoLimite, contato.margem_preco);
  var ptQuartos  = scoreQuartos_(textoFull, imovel.quartos, contato.quartos);
  var ptBairro   = scoreBairro_(contato.bairroInteresse, imovel.bairro, imovel.cidade);
  var ptPadrao   = scorePadrao_(contato.padrao, imovel.padrao);
  var ptStatusRC = scoreStatusRC_(imovel.statusRC);

  var bonus = 0;
  var t  = norm_(textoFull);
  bonus += scoreSuites_(textoFull, imovel.suites, contato.suites);
  var vg = parseInt(imovel.vagas) || 0;
  if (vg > 0 && (t.indexOf(vg + ' vaga') >= 0 || t.indexOf(vg + 'vg') >= 0)) bonus += 2;

  // ptPreco vem em escala 0-100 (bandas da margem de 30%) — pra não "estourar"
  // o total junto com tipo/quartos/bairro/padrao e mascarar preços ruins atrás
  // de um score 100 (ex: imóvel 30% abaixo do precoLimite, mas com tipo/quartos
  // perfeitos, aparecia com nota 100 igual um match perfeito), a contribuição
  // dele no total volta a ser proporcional (até 30 pontos, como era antes da
  // margem de 30% existir). O valor de 0-100 continua exposto no detalheMatch.
  var ptPrecoContrib = ptPreco * 0.3;

  var total = ptTipo + ptPrecoContrib + ptQuartos + ptBairro + ptPadrao + ptStatusRC + bonus;

  var det = [];
  if (ptTipo     > 0) det.push('tipo:'     + ptTipo);
  if (ptPreco    > 0) det.push('preco:'    + ptPreco);
  if (ptQuartos  > 0) det.push('quartos:'  + ptQuartos);
  if (ptBairro   > 0) det.push('bairro:'   + ptBairro);
  if (ptPadrao   > 0) det.push('padrao:'   + ptPadrao);
  if (ptStatusRC > 0) det.push('statusRC:' + ptStatusRC);
  if (bonus      > 0) det.push('bonus:'    + bonus);

  return { score: Math.round(Math.min(total, 100)), detalhes: det.join(' | ') };
}

// ═══════════════════════════════════════════════════════════════
// BUSCA ABERTA — descrição livre → matches, sem precisar de cadastro
// ═══════════════════════════════════════════════════════════════

// Extrai um valor de referência (precoLimite) de texto livre — mesma lógica
// de extrair_valores() do processar_contatos_v3.py, adaptada pra JS.
function extrairValorTexto_(texto) {
  var t = norm_(texto);
  var valores = [];
  var m;

  var reK = /(\d[\d.,]*)\s*k\b/g;
  while ((m = reK.exec(t))) {
    var vK = parseFloat(m[1].replace(/\./g, '').replace(',', '.')) * 1000;
    if (!isNaN(vK)) valores.push(Math.round(vK));
  }

  var reMil = /(\d[\d.,]*)\s*mil\b/g;
  while ((m = reMil.exec(t))) {
    var vMil = parseFloat(m[1].replace(/\./g, '').replace(',', '.')) * 1000;
    if (!isNaN(vMil)) valores.push(Math.round(vMil));
  }

  var reGrande = /\b(\d{1,3}(?:[.,]\d{3})+)\b/g;
  while ((m = reGrande.exec(t))) {
    var vG = parseInt(m[1].replace(/[.,]/g, ''), 10);
    if (!isNaN(vG) && vG >= 100000) valores.push(vG);
  }

  // "Mi" ambíguo: número pequeno = milhão, número grande = mil (igual à
  // heurística do script de migração)
  var reMi = /(\d[\d.,\s]*)\s*mi\b/g;
  while ((m = reMi.exec(t))) {
    var numMi = parseFloat(m[1].replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
    if (!isNaN(numMi)) valores.push(Math.round(numMi * (numMi < 100 ? 1000000 : 1000)));
  }

  var reMilhao = /(\d[\d.,]*)\s*milh(?:ao|oes)\b/g;
  while ((m = reMilhao.exec(t))) {
    var vM = parseFloat(m[1].replace(/\./g, '').replace(',', '.')) * 1000000;
    if (!isNaN(vM)) valores.push(Math.round(vM));
  }

  if (!valores.length) return '';
  return String(Math.max.apply(null, valores));
}

// Roda a descrição livre contra REVENDA + CONSTRUTORA-APARTAMENTOS usando o
// mesmo motor de match do rodarMatching(), sem gravar nada — puramente uma
// consulta. Retorna o que foi entendido do texto + os imóveis compatíveis.
var TIPO_LABEL_BUSCA = {
  'apartamento': 'Apartamento', 'casa': 'Casa', 'sobrado': 'Sobrado',
  'casa condominio': 'Casa', 'lote': 'Lote em cond.',
  'comercial': 'Sala comercial', 'chacara': 'Chácara'
};

// Tipos e bairros reais existentes em REVENDA + CONSTRUTORA-APARTAMENTOS, pra
// alimentar os chips da Busca Aberta dinamicamente (em vez de lista fixa que
// não reflete o estoque de verdade).
// "AEROVIARIO" (maiúsculo) e "Aeroviário" (com acento) são o mesmo bairro
// escrito diferente por quem cadastrou — agrupa por texto normalizado
// (norm_) pra não duplicar o mesmo lugar na lista de chips.
function tituloCase_(s) {
  return String(s || '').toLowerCase().replace(/(^|\s)([a-zà-ÿ])/g, function(m, p1, p2) {
    return p1 + p2.toUpperCase();
  });
}

function opcoesFiltro_() {
  var revenda     = lerAba_('REVENDA');
  var construtora = lerAba_('CONSTRUTORA-APARTAMENTOS');
  var lancamentos = lerAba_('LANCAMENTOS');

  var tiposMap = {};
  function registrarTipo(t) {
    t = String(t || '').trim();
    if (!t) return;
    var chave = norm_(t);
    if (!tiposMap[chave]) tiposMap[chave] = tituloCase_(t);
  }
  revenda.forEach(function(r) { registrarTipo(r.tipo); });
  if (construtora.length) registrarTipo('Apartamento');
  lancamentos.forEach(function(r) { registrarTipo(r.tipo); });

  var bairrosMap = {};
  function registrarBairro(b) {
    b = String(b || '').trim();
    if (!b) return;
    var chave = norm_(b);
    if (!bairrosMap[chave]) bairrosMap[chave] = tituloCase_(b);
  }
  revenda.forEach(function(r) { registrarBairro(r.bairro); });
  construtora.forEach(function(r) { registrarBairro(r.bairro); });
  lancamentos.forEach(function(r) { registrarBairro(r.bairro); });

  // Status do empreendimento — só existe de forma estruturada em LANCAMENTOS
  // e CONSTRUTORA-APARTAMENTOS (Em planta/Em obras/Pronto/Pronto novo/Entregue);
  // REVENDA é sempre pronto/usado, não tem esse conceito.
  var statusMap = {};
  function registrarStatus(s) {
    s = String(s || '').trim();
    if (!s) return;
    var chave = norm_(s);
    if (!statusMap[chave]) statusMap[chave] = s; // preserva a grafia original (ex: "Pronto novo")
  }
  lancamentos.forEach(function(r) { registrarStatus(r.status); });
  construtora.forEach(function(r) { registrarStatus(r.status); });

  // Cidade — as 3 fontes têm coluna própria com esse nome.
  var cidadesMap = {};
  function registrarCidade(c) {
    c = String(c || '').trim();
    if (!c) return;
    var chave = norm_(c);
    if (!cidadesMap[chave]) cidadesMap[chave] = tituloCase_(c);
  }
  revenda.forEach(function(r) { registrarCidade(r.cidade); });
  construtora.forEach(function(r) { registrarCidade(r.cidade); });
  lancamentos.forEach(function(r) { registrarCidade(r.cidade); });

  // Padrão (Popular/Médio/Alto/Luxo) — REVENDA e LANCAMENTOS têm coluna
  // "padrao" direto; CONSTRUTORA-APARTAMENTOS guarda o equivalente em "classe"
  // (mesma coluna usada por constutoraParaImovel_ pra montar o padrao do imóvel).
  var padroesMap = {};
  function registrarPadrao(p) {
    p = String(p || '').trim();
    if (!p) return;
    var chave = norm_(p);
    if (!padroesMap[chave]) padroesMap[chave] = tituloCase_(p);
  }
  revenda.forEach(function(r) { registrarPadrao(r.padrao); });
  construtora.forEach(function(r) { registrarPadrao(r.classe); });
  lancamentos.forEach(function(r) { registrarPadrao(r.padrao); });

  // Estado (UF) — só existe em LANCAMENTOS hoje (REVENDA/CONSTRUTORA não têm
  // essa coluna); filtrar por estado naturalmente só retorna Lançamentos.
  var estadosMap = {};
  function registrarEstado(e) {
    e = String(e || '').trim();
    if (!e) return;
    var chave = norm_(e);
    if (!estadosMap[chave]) estadosMap[chave] = e.toUpperCase();
  }
  lancamentos.forEach(function(r) { registrarEstado(r.estado); });

  var tipos    = Object.keys(tiposMap).map(function(k) { return tiposMap[k]; }).sort();
  var bairros  = Object.keys(bairrosMap).map(function(k) { return bairrosMap[k]; }).sort();
  var status   = Object.keys(statusMap).map(function(k) { return statusMap[k]; }).sort();
  var cidades  = Object.keys(cidadesMap).map(function(k) { return cidadesMap[k]; }).sort();
  var padroes  = Object.keys(padroesMap).map(function(k) { return padroesMap[k]; }).sort();
  var estados  = Object.keys(estadosMap).map(function(k) { return estadosMap[k]; }).sort();

  return { tipos: tipos, bairros: bairros, status: status, cidades: cidades, padroes: padroes, estados: estados };
}

// Normaliza um filtro de chip pra array — aceita tanto o formato antigo
// (string única, de quando os chips eram seleção única) quanto o novo
// (array, seleção múltipla). Remove valores vazios/placeholder.
function paraArray_(v) {
  var arr = Array.isArray(v) ? v : (v ? [v] : []);
  return arr.filter(function(x) { return x && x !== 'Qualquer' && x !== 'Indiferente'; });
}

// Quartos/suítes/vagas em modo múltipla escolha (ex: cliente aceita 2 OU 3
// quartos) — filtro rígido de "bate com pelo menos um dos valores marcados",
// com suporte ao sufixo "+" dos chips (ex: "4+" quartos = 4 ou mais).
function imovelBateContagem_(valorImo, valoresSelecionados) {
  if (!valoresSelecionados.length) return true;
  var n = parseInt(valorImo) || 0;
  return valoresSelecionados.some(function(v) {
    v = String(v).trim();
    if (v.indexOf('+') >= 0) return n >= parseInt(v);
    return n === parseInt(v);
  });
}

// d: { tipo:[], padrao:[], quartos:[], suites:[], vagas:[], precoMax, areaMin,
//      bairros:[], cidade:[], estado:[], status:[], condPagto:[], extras:[], urgencia, texto }
// Todos os chips (exceto urgência, que hoje só é exibida, não filtra) aceitam
// múltipla escolha — cliente pode marcar "2 e 3 quartos", "Alto e Luxo", etc.
// Combina os chips estruturados (mais confiáveis) com o texto livre (fallback/contexto),
// monta um "contato sintético" e roda no mesmo motor de match do rodarMatching().
// extras/condPagto ainda não afetam o score — REVENDA/CONSTRUTORA não têm essas colunas
// hoje (só existem como preferência do cliente em CONTATOS).
function buscaAberta_(d) {
  d = d || {};
  var textoLivre = d.texto || '';

  var bairros = paraArray_(d.bairros);
  var bairroInteresse = d.bairroCidade || (bairros.length ? bairros.join(', ') : textoLivre);

  var tiposArr   = paraArray_(d.tipo);
  var padroesArr = paraArray_(d.padrao);

  // Base do "contato sintético" comum a todas as combinações de tipo/padrão
  // testadas abaixo — só segmento e padrao mudam por combinação.
  var contatoBase = {
    precoLimite: d.precoMax || extrairValorTexto_(textoLivre),
    margem_preco: '',
    bairroInteresse: bairroInteresse,
    conversa: textoLivre,
    observacoes: '',
    produtoOrigem: '',
    nome_bruto: ''
  };

  // Tipo e padrão entram no motor de match (scoreTipo_/scorePadrao_), que só
  // aceita UM valor de cada por chamada. Com múltipla escolha, testamos cada
  // combinação tipo×padrão marcada e ficamos com a de melhor score pra cada
  // imóvel — equivalente a "compatível com qualquer um dos marcados".
  function melhorMatch_(imo) {
    var candidatosTipo   = tiposArr.length   ? tiposArr   : [''];
    var candidatosPadrao = padroesArr.length ? padroesArr : [''];
    var melhor = null;
    candidatosTipo.forEach(function(tipoCand) {
      candidatosPadrao.forEach(function(padraoCand) {
        var contato = {
          segmento: tipoCand || textoLivre,
          precoLimite: contatoBase.precoLimite,
          margem_preco: '',
          bairroInteresse: contatoBase.bairroInteresse,
          conversa: contatoBase.conversa,
          observacoes: '',
          produtoOrigem: '',
          nome_bruto: '',
          padrao: padraoCand
        };
        var res = calcularMatch_(contato, imo);
        if (!melhor || res.score > melhor.score) melhor = res;
      });
    });
    return melhor;
  }

  var statusMap   = getStatusMapRevenda_();
  var revenda     = lerAba_('REVENDA').map(function(r) {
    r.fonte = 'REVENDA';
    r.statusAtivo = statusMap[String(r.codigo || '')] || 'Ativo';
    return r;
  });
  var construtora = lerAba_('CONSTRUTORA-APARTAMENTOS').map(function(r) {
    var im = constutoraParaImovel_(r);
    im.statusAtivo = statusMap[String(im.codigo || '')] || 'Ativo';
    return im;
  });
  // Soft-delete (mesmo motivo de listarLancamentos_): sem esse filtro, um
  // lançamento excluído no Mapa Geral continuava aparecendo na Busca Aberta
  // -- as duas telas devem mostrar sempre a mesma base "atual" de LANCAMENTOS.
  var lancamentos = lerAba_('LANCAMENTOS').map(lancamentoParaImovel_)
    .filter(function(im) { return im.statusAtivo !== 'Excluído'; });
  var todos       = revenda.concat(construtora).concat(lancamentos);

  // Quartos/suítes/vagas — filtro rígido de múltipla escolha (ver imovelBateContagem_).
  var quartosArr = paraArray_(d.quartos);
  var suitesArr  = paraArray_(d.suites);
  var vagasArr   = paraArray_(d.vagas);
  if (quartosArr.length) todos = todos.filter(function(imo) { return imovelBateContagem_(imo.quartos, quartosArr); });
  if (suitesArr.length)  todos = todos.filter(function(imo) { return imovelBateContagem_(imo.suites,  suitesArr);  });
  if (vagasArr.length)   todos = todos.filter(function(imo) { return imovelBateContagem_(imo.vagas,   vagasArr);   });

  // Status do empreendimento (Em planta/Em obras/Pronto/Pronto novo/Entregue) —
  // filtro rígido de múltipla escolha: não faz sentido "pontuar parcialmente"
  // um estágio errado, ou é um dos estágios que o cliente quer ou não é.
  var statusArr = paraArray_(d.status).map(norm_);
  if (statusArr.length) {
    todos = todos.filter(function(imo) { return statusArr.indexOf(norm_(imo.estagio || '')) >= 0; });
  }

  // Cidade — filtro rígido de múltipla escolha (cliente pode aceitar mais de uma cidade).
  var cidadeArr = paraArray_(d.cidade).map(norm_);
  if (cidadeArr.length) {
    todos = todos.filter(function(imo) { return cidadeArr.indexOf(norm_(imo.cidade || '')) >= 0; });
  }

  // Estado (UF) — filtro rígido de múltipla escolha. Só LANCAMENTOS tem essa
  // coluna hoje, então filtrar por estado naturalmente restringe a busca só a Lançamentos.
  var estadoArr = paraArray_(d.estado).map(norm_);
  if (estadoArr.length) {
    todos = todos.filter(function(imo) { return estadoArr.indexOf(norm_(imo.estado || '')) >= 0; });
  }

  // Área útil mínima — piso rígido (diferente de preço, que tem margem pra
  // ambos os lados de um alvo: aqui é só "pelo menos X m²", sem teto).
  // Imóvel sem área cadastrada fica de fora quando o filtro está ativo — não
  // dá pra saber se atende um mínimo que não está informado.
  var areaMinFiltro = parseFloat(d.areaMin) || 0;
  if (areaMinFiltro > 0) {
    todos = todos.filter(function(imo) { return (parseFloat(imo.areaUtil) || 0) >= areaMinFiltro; });
  }

  // Limiar mais permissivo que o rodarMatching (70) — aqui é exploratório,
  // não alimenta o dashboard/MATCHES, então vale mostrar até opções parciais.
  // Quando bairroCidade está preenchido, inclui qualquer imóvel que bata com
  // ao menos um dos termos (independente do score global) — o front ordena
  // por prioridade de termo depois.
  var bcTermos = (d.bairroCidade || '').split(',').map(function(t) { return norm_(t.trim()); }).filter(Boolean);
  function bateNoBairro_(imo) {
    if (!bcTermos.length) return false;
    var b = norm_(imo.bairro || '');
    var c = norm_(imo.condominio || '');
    return bcTermos.some(function(t) {
      return (b && (b.indexOf(t) >= 0 || t.indexOf(b) >= 0)) ||
             (c && (c.indexOf(t) >= 0 || t.indexOf(c) >= 0));
    });
  }
  var resultados = [];
  todos.forEach(function(imo) {
    var res = melhorMatch_(imo);
    if (res.score >= 40 || bateNoBairro_(imo)) resultados.push({ imo: imo, score: res.score, det: res.detalhes });
  });
  resultados.sort(function(a, b) {
    if (b.score !== a.score) return b.score - a.score;
    var precoA = parseFloat(String(a.imo.valorVenda || a.imo.precoMin || a.imo.preco || '').replace(/[^\d]/g,'')) || Infinity;
    var precoB = parseFloat(String(b.imo.valorVenda || b.imo.precoMin || b.imo.preco || '').replace(/[^\d]/g,'')) || Infinity;
    return precoA - precoB;
  });
  resultados = resultados.slice(0, 30);

  return {
    interpretado: {
      tipo: tiposArr.length ? tiposArr.join(' ou ') : (TIPO_LABEL_BUSCA[extrairTipo_(textoLivre)] || ''),
      precoLimite: contatoBase.precoLimite,
      bairros: bairros.length ? bairros.join(', ') : '',
      status: statusArr.length ? paraArray_(d.status).join(' ou ') : '',
      cidade: cidadeArr.length ? paraArray_(d.cidade).join(' ou ') : '',
      padrao: padroesArr.length ? padroesArr.join(' ou ') : '',
      estado: estadoArr.length ? paraArray_(d.estado).join(' ou ') : '',
      areaMin: areaMinFiltro || ''
    },
    resultados: resultados.map(function(r) {
      var imo = r.imo;
      return {
        fonte: imo.fonte || 'REVENDA',
        codigo: imo.codigo || '', endereco: imo.endereco || '',
        tipo: imo.tipo || '', bairro: imo.bairro || '', condominio: imo.condominio || '',
        quartos: imo.quartos || '', suites: imo.suites || '', vagas: imo.vagas || '',
        areaUtil: imo.areaUtil || '', valorVenda: imo.valorVenda || '', padrao: imo.padrao || '',
        estagio: imo.estagio || '', foto: imo.foto || '', url: imo.urlSite || '',
        construtora: imo.construtora || '', entradaPerc: imo.entradaPerc || '',
        precoMin: imo.precoMin || '', precoMax: imo.precoMax || '',
        tipologiaLabel: imo.tipologiaLabel || '', idLancamento: imo.idLancamento || '',
        idEmpreendimento: imo.idEmpreendimento || '',
        idOferta: imo.idOferta || '',
        dataTabela: imo.dataTabela || '', statusTabela: imo.statusTabela || '',
        score: r.score, detalhe: r.det
      };
    })
  };
}

// ── Persiste matches ──────────────────────────────────────────

function empurrarMatch_(matches, c, par, agora) {
  var imo = par.imo;
  matches.push([
    imo.fonte || 'REVENDA',
    String(c.idCliente || '').trim() || gerarCodigo_(c._rowIdx), String(c.nome || '').trim(),
    parseInt(c.score) || 0, c.urgencia || c.prioridade || '',
    c.segmento || '', c.padrao || '',
    c.precoLimite || '',
    c.bairroInteresse || '', String(c.conversa || '').substring(0, 120),
    imo.codigo || '', imo.tipo || '', imo.bairro || '', imo.condominio || '',
    imo.quartos || '', imo.suites || '', imo.vagas || '', imo.areaUtil || '',
    imo.valorVenda || '', imo.padrao || '', imo.estagio || '',
    imo.foto || '', imo.urlSite || '',
    imo.construtora || '', imo.dataEntrega || '',
    imo.entradaPerc || '', imo.entradaValor || '',
    imo.sinalPerc || '', imo.sinalValor || '',
    imo.comissaoPerc || '', imo.comissaoValor || '',
    imo.corretorPerc || '', imo.corretorValor || '',
    imo.tabela       || '',
    imo.dataTabela   || '',
    imo.statusTabela || '',
    par.score, par.det, agora,
    imo.statusRC || ''
  ]);
}

// ── Execução do matching ──────────────────────────────────────

function rodarMatching() {
  Logger.log('Iniciando motor de matching v26...');
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  var contatos    = lerAba_('CONTATOS');
  var revenda     = lerAba_('REVENDA');
  var construtora = lerAba_('CONSTRUTORA-APARTAMENTOS');
  var lancamentos = lerAba_('LANCAMENTOS');
  var revendasConst = lerAba_('REVENDAS_CONSTRUTORAS');

  var imoveisRevenda = revenda.map(function(r) { r.fonte = 'REVENDA'; return r; });
  var imoveisConst   = construtora.map(function(r) { return constutoraParaImovel_(r); });
  var imoveisLanc    = lancamentos.map(lancamentoParaImovel_);
  var imoveisRC      = revendasConst.map(revendaConstrutoraParaImovel_);

  Logger.log('Contatos: ' + contatos.length +
             ' | Revenda: ' + revenda.length +
             ' | Construtora: ' + construtora.length +
             ' | Lançamentos: ' + lancamentos.length +
             ' | Revendas-Construtoras: ' + revendasConst.length);

  if (contatos.length === 0 || (imoveisRevenda.length === 0 && imoveisConst.length === 0 && imoveisLanc.length === 0 && imoveisRC.length === 0)) {
    Logger.log('Dados insuficientes.'); return;
  }

  // Elegível pra matching: ter alguma preferência declarada (segmento, preço
  // ou bairro). Não filtra mais por score de cadastro — a base migrada tem
  // score heurístico baixo mesmo quando o segmento/produto está bem
  // identificado, e isso excluía a maioria dos contatos migrados do matching.
  var contataveis = contatos.filter(function(c) {
    return !!(c.segmento || c.precoLimite || c.bairroInteresse);
  });
  Logger.log('Contatos aptos: ' + contataveis.length + ' de ' + contatos.length);

  var matches = [];

  contataveis.forEach(function(c) {
    var paresRev   = [];
    var paresConst = [];
    var paresLanc  = [];
    var paresRC    = [];

    imoveisRevenda.forEach(function(imo) {
      var res = calcularMatch_(c, imo);
      if (res.score >= 70) paresRev.push({ imo: imo, score: res.score, det: res.detalhes });
    });

    imoveisConst.forEach(function(imo) {
      var res = calcularMatch_(c, imo);
      if (res.score >= 70) paresConst.push({ imo: imo, score: res.score, det: res.detalhes });
    });

    imoveisLanc.forEach(function(imo) {
      var res = calcularMatch_(c, imo);
      if (res.score >= 70) paresLanc.push({ imo: imo, score: res.score, det: res.detalhes });
    });

    imoveisRC.forEach(function(imo) {
      var res = calcularMatch_(c, imo);
      if (res.score >= 70) paresRC.push({ imo: imo, score: res.score, det: res.detalhes });
    });

    paresRev.sort(function(a, b)   { return b.score - a.score; });
    paresConst.sort(function(a, b) { return b.score - a.score; });
    paresLanc.sort(function(a, b)  { return b.score - a.score; });
    paresRC.sort(function(a, b)    { return b.score - a.score; });

    // Top 5 REVENDA + top 5 CONSTRUTORA + top 5 LANCAMENTO + top 5
    // REVENDA_CONSTRUTORA, reordenados por score
    var pares = paresRev.slice(0, 5).concat(paresConst.slice(0, 5)).concat(paresLanc.slice(0, 5)).concat(paresRC.slice(0, 5));
    pares.sort(function(a, b) { return b.score - a.score; });

    pares.forEach(function(par) { empurrarMatch_(matches, c, par, agora); });
  });

  // Ordena matches globalmente por scoreMatch
  var idxScore = CABECALHO_MATCHES.indexOf('scoreMatch'); // 0-indexed
  matches.sort(function(a, b) { return b[idxScore] - a[idxScore]; });
  Logger.log('Pares gerados: ' + matches.length);

  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('MATCHES');
  if (!aba) aba = ss.insertSheet('MATCHES');
  aba.clearContents();

  var linhas = [CABECALHO_MATCHES].concat(matches);
  aba.getRange(1, 1, linhas.length, CABECALHO_MATCHES.length).setValues(linhas);

  var colScore = idxScore + 1; // 1-indexed para Range
  // Força scoreMatch como número — evita auto-format de data pelo Sheets
  if (matches.length > 0) {
    aba.getRange(2, colScore, matches.length, 1).setNumberFormat('0');
  }

  var cabRow = aba.getRange(1, 1, 1, CABECALHO_MATCHES.length);
  cabRow.setFontWeight('bold').setBackground('#0f3460').setFontColor('#ffffff');
  aba.setFrozenRows(1);

  for (var i = 2; i <= linhas.length; i++) {
    var sc  = matches[i - 2] ? matches[i - 2][idxScore] : 0;
    var cor = sc >= 80 ? '#c8f7c5' : sc >= 70 ? '#fef9c3' : '#fde8e8';
    aba.getRange(i, colScore).setBackground(cor);
  }

  Logger.log('MATCHES gerado: ' + matches.length + ' pares em ' + agora);
}

function criarGatilhoMatching() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'rodarMatching') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('rodarMatching').timeBased().everyHours(12).create();
  Logger.log('Gatilho matching criado: a cada 12 horas.');
}

// ═══════════════════════════════════════════════════════════════
// REVENDA — Sincronização automática com Imobzi
// ═══════════════════════════════════════════════════════════════

// O token NUNCA fica hardcoded aqui — este arquivo é público no GitHub.
// Configure uma vez em: Editor do Apps Script → ⚙️ Configurações do projeto →
// Propriedades do script → adicionar IMOBZI_TOKEN com o valor do token.
function obterImobziToken_() {
  var token = PropertiesService.getScriptProperties().getProperty('IMOBZI_TOKEN');
  if (!token) throw new Error('IMOBZI_TOKEN não configurado em Propriedades do script.');
  return token;
}
var IMOBZI_BASE  = 'https://api.imobzi.app/v1';
var IMOBZI_LIMIT = 50;

var CABECALHO_REVENDA = [
  'codigo','db_id','tipo','finalidade','bairro','cidade','endereco','condominio',
  'quartos','suites','banheiros','vagas','areaUtil','areaTerr',
  'valorVenda','padrao','estagio','publicadoSite','urlSite','foto',
  'dataCadastro','dataAtualizacao','latitude','longitude','ultimaSincronizacao'
];

// Busca uma página de /properties na Imobzi, com retry — um erro de rede
// passageiro (timeout, 5xx) não pode mais truncar a sincronização inteira em
// silêncio (era exatamente isso que a versão anterior fazia: um único erro
// de página e o buscarTodosImoveis_ desistia ali, sem avisar, potencialmente
// deixando de fora qualquer imóvel que estivesse nas páginas seguintes).
function buscarPaginaImobzi_(url, headers) {
  var resp = null;
  for (var tentativa = 1; tentativa <= 3; tentativa++) {
    resp = UrlFetchApp.fetch(url, { method: 'get', headers: headers, muteHttpExceptions: true });
    if (resp.getResponseCode() === 200) return resp;
    Logger.log('Erro Imobzi (tentativa ' + tentativa + '/3) ' + resp.getResponseCode() + ': ' + resp.getContentText().substring(0, 200));
    if (tentativa < 3) Utilities.sleep(1000 * tentativa);
  }
  return resp; // ainda com erro após 3 tentativas — chamador decide o que fazer
}

// Nota: "publicar no site" (site_publish) NÃO é usado como filtro aqui de
// propósito — investigado em 2026-07 (imóvel Cód. 3468): a API já devolve o
// imóvel com status/active/sale_value corretos mesmo com site_publish=false,
// então o portfólio interno (Base Inteligente) não deve depender desse flag,
// que só controla a publicação no site público da imobiliária.
function buscarTodosImoveis_() {
  var headers = { 'X-Imobzi-Secret': obterImobziToken_() };
  var todos   = [];
  var cursor  = null;
  var pagina  = 0;

  do {
    var url = IMOBZI_BASE + '/properties?limit=' + IMOBZI_LIMIT;
    if (cursor) url += '&cursor=' + encodeURIComponent(cursor);

    var resp = buscarPaginaImobzi_(url, headers);
    if (resp.getResponseCode() !== 200) {
      Logger.log('Falha definitiva ao buscar página ' + (pagina + 1) + ' da Imobzi após 3 tentativas — sincronização pode estar incompleta.');
      break;
    }

    var dados = JSON.parse(resp.getContentText());
    var props = dados.properties || [];

    props.forEach(function(p) {
      var saleValue = p.sale_value || 0;
      var ativo     = p.active !== false;
      var status    = p.status || '';
      if (saleValue > 0 && status === 'available' && ativo) todos.push(p);
    });

    cursor = dados.cursor || null;
    pagina++;
    if (pagina >= 50) break;
    Utilities.sleep(300);

  } while (cursor && todos.length < (dados.count || 9999));

  return todos;
}

// Busca um imóvel específico direto na API da Imobzi por código (sem aplicar
// o filtro de saleValue/status/active de buscarTodosImoveis_) — usado pela
// rota adm_debug_imovel_revenda pra inspecionar por que um imóvel não está
// entrando na sincronização (ex: status/active/site_publish reais na Imobzi).
function debugImovelRevenda_(codigo) {
  var headers = { 'X-Imobzi-Secret': obterImobziToken_() };
  var cursor = null, pagina = 0, achado = null;
  do {
    var url = IMOBZI_BASE + '/properties?limit=' + IMOBZI_LIMIT;
    if (cursor) url += '&cursor=' + encodeURIComponent(cursor);
    var resp = buscarPaginaImobzi_(url, headers);
    if (resp.getResponseCode() !== 200) break;
    var dados = JSON.parse(resp.getContentText());
    var props = dados.properties || [];
    for (var i = 0; i < props.length; i++) {
      if (String(props[i].code) === String(codigo)) { achado = props[i]; break; }
    }
    if (achado) break;
    cursor = dados.cursor || null;
    pagina++;
    if (pagina >= 50) break;
    Utilities.sleep(300);
  } while (cursor);
  return achado;
}

function formatarMoeda_(v) {
  if (!v || v === 0) return '';
  return 'R$ ' + Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function inferirPadrao_(valor) {
  if (!valor) return '';
  if (valor >= 1500000) return 'Luxo';
  if (valor >= 700000)  return 'Alto';
  if (valor >= 300000)  return 'Medio';
  return 'Popular';
}

function traduzFinalidade_(f) {
  return { residential: 'Residencial', commercial: 'Comercial', rural: 'Rural' }[f] || (f || '');
}

function traduzEstagio_(s) {
  return { ready: 'Pronto', plant: 'Planta', building: 'Construcao' }[s] || (s || '');
}

function imovelParaLinha_(p, agora) {
  var end  = [p.address, p.address_complement].filter(Boolean).join(', ');
  var foto = (p.cover_photo && p.cover_photo.url) ? p.cover_photo.url : '';
  var venda = p.sale_value || 0;
  return [
    p.code || '', p.db_id || '', p.property_type || '',
    traduzFinalidade_(p.finality || ''),
    p.neighborhood || '', p.city || '', end, p.building_name || '',
    p.bedroom || '', p.suite || '', p.bathroom || '', p.garage || '',
    p.useful_area || '', p.lot_area || '',
    formatarMoeda_(venda), inferirPadrao_(venda),
    traduzEstagio_(p.stage || ''),
    p.site_publish ? 'Sim' : 'Nao', p.site_url || '', foto,
    (p.created_at || '').substring(0, 10),
    (p.updated_at || '').substring(0, 10),
    p.latitude || '', p.longitude || '', agora
  ];
}

// Campos de conteúdo comparados por imovelMudou_ para detectar imóvel
// "Modificado" no revenda_diff — de propósito NÃO inclui codigo/db_id
// (identidade, não conteúdo) nem dataCadastro/dataAtualizacao/
// ultimaSincronizacao (timestamps que mudam em toda sincronização, o que
// faria TODO imóvel aparecer como modificado sempre).
var CAMPOS_COMPARAVEIS_REVENDA = [
  'tipo', 'finalidade', 'bairro', 'cidade', 'endereco', 'condominio',
  'quartos', 'suites', 'banheiros', 'vagas', 'areaUtil', 'areaTerr',
  'valorVenda', 'padrao', 'estagio', 'publicadoSite', 'urlSite', 'foto',
  'latitude', 'longitude'
];
function imovelMudou_(antes, depois) {
  return CAMPOS_COMPARAVEIS_REVENDA.some(function(campo) {
    return String(antes[campo] || '') !== String(depois[campo] || '');
  });
}

// Rótulos legíveis por campo, usados por descreverMudancas_ pra montar o
// "obs:" que aparece na lista de imóveis modificados (ex: "Preço alterou de
// R$ 500.000 para R$ 550.000").
var CAMPOS_LABEL_REVENDA = {
  tipo: 'Tipo', finalidade: 'Finalidade', bairro: 'Bairro', cidade: 'Cidade',
  endereco: 'Endereço', condominio: 'Condomínio', quartos: 'Quartos', suites: 'Suítes',
  banheiros: 'Banheiros', vagas: 'Vagas', areaUtil: 'Área útil', areaTerr: 'Área do terreno',
  valorVenda: 'Preço', padrao: 'Padrão', estagio: 'Estágio', publicadoSite: 'Publicado no site',
  urlSite: 'Link do anúncio', foto: 'Foto', latitude: 'Latitude', longitude: 'Longitude'
};
// m²/vazio depois do número — valorVenda já vem formatado ("R$ 500.000") na
// própria planilha (ver formatarMoeda_ em imovelParaLinha_), não precisa
// reformatar aqui.
var CAMPOS_SUFIXO_REVENDA = { areaUtil: ' m²', areaTerr: ' m²' };
// Campos cujo valor bruto não ajuda a leitura (URL longa, coordenada) — só
// avisa QUE mudou, sem despejar o valor na tela.
var CAMPOS_SOMENTE_AVISO_REVENDA = ['urlSite', 'foto', 'latitude', 'longitude'];

function descreverMudancas_(antes, depois) {
  var mudancas = [];
  CAMPOS_COMPARAVEIS_REVENDA.forEach(function(campo) {
    var vAntes  = String(antes[campo]  || '');
    var vDepois = String(depois[campo] || '');
    if (vAntes === vDepois) return;
    var label = CAMPOS_LABEL_REVENDA[campo] || campo;
    if (CAMPOS_SOMENTE_AVISO_REVENDA.indexOf(campo) >= 0) {
      mudancas.push(label + ' foi atualizado(a)');
      return;
    }
    var sufixo = CAMPOS_SUFIXO_REVENDA[campo] || '';
    mudancas.push(label + ' alterou de ' + (vAntes || '—') + sufixo + ' para ' + (vDepois || '—') + sufixo);
  });
  return mudancas;
}

// Converte as linhas de uma aba (cabeçalho na linha 1) em objetos {coluna: valor}.
// Usado por revenda_diff para comparar REVENDA_ANTERIOR x REVENDA por código.
function linhasComoObjetos_(aba) {
  if (!aba || aba.getLastRow() < 2) return [];
  var dados = aba.getDataRange().getValues();
  var cab   = dados[0];
  var out   = [];
  for (var i = 1; i < dados.length; i++) {
    var obj = {};
    cab.forEach(function(c, j) { obj[c] = dados[i][j]; });
    out.push(obj);
  }
  return out;
}

// Janela de retenção do snapshot ANTES (item 7, 2026-07): o registro "antes"
// fica congelado por 12h mesmo que a REVENDA seja sincronizada várias vezes
// nesse meio tempo (ex: cliques manuais em "Sincronizar revenda") — só quando
// a janela expira o "depois" atual passa a ser o novo "antes" e ela reinicia.
// Sem isso, sincronizar duas vezes seguidas zerava a variação (antes = depois
// da sincronização anterior, sempre).
var JANELA_ANTES_MS = 12 * 60 * 60 * 1000;

function sincronizarRevenda() {
  Logger.log('Iniciando sincronizacao Imobzi...');
  var agora   = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var agoraMs = new Date().getTime();

  var imoveis = buscarTodosImoveis_();
  Logger.log('Imoveis para venda: ' + imoveis.length);

  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('REVENDA');
  if (!aba) { aba = ss.insertSheet('REVENDA'); Logger.log('Aba REVENDA criada.'); }

  var props    = PropertiesService.getScriptProperties();
  var ancoraMs = parseInt(props.getProperty('bi_revenda_ancora_ts') || '0', 10);
  var janelaExpirada = !ancoraMs || (agoraMs - ancoraMs) >= JANELA_ANTES_MS;

  // ── Snapshot ANTES: só é atualizado quando a janela de 12h expira — copia a
  // aba REVENDA como estava (o "depois" da sincronização anterior) para a aba
  // espelho REVENDA_ANTERIOR, com as linhas completas (não só a contagem por
  // tipo), permitindo listar exatamente quais imóveis (por código) entraram ou
  // saíram, não só o total. Dentro da janela, REVENDA_ANTERIOR não é tocada —
  // fica valendo o registro que já estava congelado.
  var abaAnt = ss.getSheetByName('REVENDA_ANTERIOR');
  if (!abaAnt) abaAnt = ss.insertSheet('REVENDA_ANTERIOR');
  if (janelaExpirada) {
    abaAnt.clearContents();
    if (aba.getLastRow() > 1) {
      var dadosAnt = aba.getDataRange().getValues();
      abaAnt.getRange(1, 1, dadosAnt.length, dadosAnt[0].length).setValues(dadosAnt);
    } else {
      abaAnt.getRange(1, 1, 1, CABECALHO_REVENDA.length).setValues([CABECALHO_REVENDA]);
    }
    props.setProperty('bi_revenda_ancora_ts', String(agoraMs));
  }

  aba.clearContents();

  if (imoveis.length === 0) {
    aba.getRange(1, 1, 1, CABECALHO_REVENDA.length).setValues([CABECALHO_REVENDA]);
    Logger.log('Nenhum imovel encontrado.');
    props.setProperty('bi_revenda_ultima_sync', agora);
    return;
  }

  var linhas = [CABECALHO_REVENDA];
  imoveis.forEach(function(p) { linhas.push(imovelParaLinha_(p, agora)); });
  aba.getRange(1, 1, linhas.length, CABECALHO_REVENDA.length).setValues(linhas);

  var cabRow = aba.getRange(1, 1, 1, CABECALHO_REVENDA.length);
  cabRow.setFontWeight('bold').setBackground('#1a1a2e').setFontColor('#ffffff');
  aba.setFrozenRows(1);
  aba.setColumnWidth(7, 220);
  aba.setColumnWidth(8, 180);

  props.setProperty('bi_revenda_ultima_sync', agora);
  Logger.log('REVENDA atualizada: ' + imoveis.length + ' imoveis em ' + agora);

  limparFavoritosObsoletos_();
}

// Remove de FAVORITOS os registros de imóveis REVENDA que não constam mais
// na aba REVENDA (saíram de venda na última sincronização). Percorre de baixo
// pra cima para não deslocar índices ao deletar linhas.
// Favoritos de LANCAMENTO e CONSTRUTORA ficam intactos.
function limparFavoritosObsoletos_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);

  // Códigos que ainda existem em REVENDA após a sync
  var abaRev = ss.getSheetByName('REVENDA');
  var codigosAtivos = {};
  if (abaRev && abaRev.getLastRow() > 1) {
    var revDados = abaRev.getDataRange().getValues();
    var revCab   = revDados[0];
    var iCod     = revCab.indexOf('codigo');
    if (iCod >= 0) {
      for (var r = 1; r < revDados.length; r++) {
        var cod = String(revDados[r][iCod] || '').trim();
        if (cod) codigosAtivos[cod] = true;
      }
    }
  }

  var abaFav = ss.getSheetByName('FAVORITOS');
  if (!abaFav || abaFav.getLastRow() < 2) return;

  var favDados = abaFav.getDataRange().getValues();
  var favCab   = favDados[0];
  var iFavCod  = favCab.indexOf('imoCodigo');
  var iFavFon  = favCab.indexOf('fonte');
  if (iFavCod < 0 || iFavFon < 0) return;

  var removidos = 0;
  for (var i = favDados.length - 1; i >= 1; i--) {
    var imoCod = String(favDados[i][iFavCod] || '').trim();
    var fonte  = String(favDados[i][iFavFon] || '').trim();
    if (fonte === 'REVENDA' && imoCod && !codigosAtivos[imoCod]) {
      abaFav.deleteRow(i + 1);
      removidos++;
    }
  }
  if (removidos > 0) Logger.log('Favoritos obsoletos removidos: ' + removidos);
}

function criarGatilhoRevenda() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'sincronizarRevenda') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sincronizarRevenda').timeBased().everyHours(6).create();
  Logger.log('Gatilho criado: sincronizarRevenda a cada 6 horas.');
}

// ═══════════════════════════════════════════════════════════════
// AUTH — Senha segura via PropertiesService + reset por e-mail
// ═══════════════════════════════════════════════════════════════

var RESET_URL = 'https://chaverleo1.github.io/base-inteligente/reset.html';
var ADM_EMAIL = 'EMAIL_REMOVIDO@exemplo.com';

function verificarSenha_(hash) {
  var props     = PropertiesService.getScriptProperties();
  var hashSalvo = props.getProperty('bi_password_hash');
  if (!hashSalvo) return ok({ ok: false, motivo: 'sem_senha' });
  if (hash !== hashSalvo) return ok({ ok: false });
  return ok({ ok: true, token: criarSessao_() });
}

function esquecerSenha_() {
  var token  = Utilities.getUuid();
  var expiry = new Date().getTime() + (60 * 60 * 1000);
  var props  = PropertiesService.getScriptProperties();
  props.setProperty('bi_reset_token',  token);
  props.setProperty('bi_reset_expiry', String(expiry));

  var link = RESET_URL + '?token=' + token;
  MailApp.sendEmail({
    to:      ADM_EMAIL,
    subject: 'Base Inteligente — Redefinição de senha',
    body:    'Clique no link abaixo para criar uma nova senha (válido por 1 hora):\n\n' + link +
             '\n\nSe não foi você quem solicitou, ignore este e-mail.'
  });
  return ok({ ok: true });
}

function validarToken_(token) {
  if (!token) return ok({ ok: false });
  var props  = PropertiesService.getScriptProperties();
  var salvo  = props.getProperty('bi_reset_token');
  var expiry = parseInt(props.getProperty('bi_reset_expiry') || '0');
  return ok({ ok: token === salvo && new Date().getTime() < expiry });
}

function salvarSenhaReset_(d) {
  var token = d.token, hash = d.hash;
  if (!token || !hash) return ok({ ok: false });
  var props  = PropertiesService.getScriptProperties();
  var salvo  = props.getProperty('bi_reset_token');
  var expiry = parseInt(props.getProperty('bi_reset_expiry') || '0');
  if (token !== salvo || new Date().getTime() >= expiry) return ok({ ok: false, motivo: 'token_invalido' });
  props.setProperty('bi_password_hash', hash);
  props.deleteProperty('bi_reset_token');
  props.deleteProperty('bi_reset_expiry');
  return ok({ ok: true });
}

// ═══════════════════════════════════════════════════════════════
// UTILITÁRIOS
// ═══════════════════════════════════════════════════════════════

function getAba() {
  return SpreadsheetApp.openById(SHEET_ID).getSheetByName('CONTATOS');
}

// ═══════════════════════════════════════════════════════════════
// SESSÃO — a tela de senha nas 5 páginas era só cosmética: o front-end
// guardava "logado = true" no sessionStorage, mas nenhuma ação do backend
// checava isso, então qualquer um com a URL do Web App (pública, já que o
// repositório é público) conseguia ler/apagar a base inteira sem senha
// nenhuma, direto pela URL. Agora o login gera um token de sessão guardado
// no CacheService (servidor), e toda ação sensível exige esse token válido.
// ═══════════════════════════════════════════════════════════════

var SESSAO_TTL_SEGUNDOS = 6 * 60 * 60; // 6h — máximo permitido pelo CacheService

function criarSessao_() {
  var token = Utilities.getUuid();
  CacheService.getScriptCache().put('sessao_' + token, '1', SESSAO_TTL_SEGUNDOS);
  return token;
}

function sessaoValida_(token) {
  if (!token) return false;
  return CacheService.getScriptCache().get('sessao_' + token) === '1';
}

function ok(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function parseBody(contents) {
  if (!contents) return {};
  // JSON puro (Content-Type: application/json)
  var trimmed = contents.trim();
  if (trimmed.charAt(0) === '{') {
    try { return JSON.parse(trimmed); } catch(e) {}
  }
  // form-encoded com chave 'dados'
  var map = {};
  contents.split('&').forEach(function(pair) {
    var idx = pair.indexOf('=');
    if (idx < 0) return;
    var k = decodeURIComponent(pair.substring(0, idx).replace(/\+/g, ' '));
    var v = decodeURIComponent(pair.substring(idx + 1).replace(/\+/g, ' '));
    map[k] = v;
  });
  try { return JSON.parse(map['dados'] || '{}'); } catch(e) { return map; }
}

// Roda a cada login (ver FUNCOES em index.html), igual migrarCabecalhoLancamentos()
// — idempotente: se as colunas novas já existem, só reescreve a linha 1 com o
// mesmo conteúdo. Reescreve apenas o cabeçalho, preservando todos os dados.
function migrarCabecalhoContatos() {
  var aba = getAba();
  if (!aba) { Logger.log('Aba CONTATOS não encontrada.'); return; }
  var cab = CABECALHO;
  var nCols = cab.length;
  var atualCols = aba.getLastColumn();
  if (atualCols < nCols) aba.insertColumnsAfter(atualCols, nCols - atualCols);
  aba.getRange(1, 1, 1, nCols).setValues([cab]);
  aba.getRange(1, 1, 1, nCols)
     .setFontWeight('bold').setBackground('#1e2335').setFontColor('#e8ecf4');
  Logger.log('Cabeçalho CONTATOS atualizado: ' + nCols + ' colunas.');
}

// ═══════════════════════════════════════════════════════════════
// MÓDULO LANCAMENTOS
// ═══════════════════════════════════════════════════════════════

// Rode UMA VEZ no editor do Apps Script após atualizar CABECALHO_LANCAMENTOS.
// Reescreve apenas a linha 1 da aba preservando todos os dados existentes.
// Grava dataUltimaVerificacao = hoje em TODAS as linhas do empreendimento.
// d.idEmpreendimento = código EMP-NNN (estável entre reimportações).
function marcarVerificadoLancamento_(d) {
  if (!d || !d.idEmpreendimento) return { ok: false, erro: 'idEmpreendimento obrigatorio' };
  try {
    var aba    = obterAbaLancamentos_();
    var lr     = aba.getLastRow();
    if (lr < 2) return { ok: false, erro: 'sem dados' };
    var idxIdEmp   = CABECALHO_LANCAMENTOS.indexOf('idEmpreendimento') + 1;
    var idxVerif   = CABECALHO_LANCAMENTOS.indexOf('dataUltimaVerificacao') + 1;
    if (idxIdEmp <= 0 || idxVerif <= 0) return { ok: false, erro: 'coluna nao encontrada — rode migrarCabecalhoLancamentos()' };
    var nCols  = Math.max(idxIdEmp, idxVerif);
    var dados  = aba.getRange(2, 1, lr - 1, nCols).getValues();
    var hoje   = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy');
    var atualizadas = 0;
    for (var i = 0; i < dados.length; i++) {
      if (String(dados[i][idxIdEmp - 1] || '') === String(d.idEmpreendimento)) {
        aba.getRange(i + 2, idxVerif).setValue(hoje);
        atualizadas++;
      }
    }
    return { ok: true, atualizadas: atualizadas, data: hoje };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

function migrarCabecalhoLancamentos() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('LANCAMENTOS');
  if (!aba) { Logger.log('Aba LANCAMENTOS não encontrada.'); return; }
  var cab = CABECALHO_LANCAMENTOS;
  var nCols = cab.length;
  var atualCols = aba.getLastColumn();
  if (atualCols < nCols) aba.insertColumnsAfter(atualCols, nCols - atualCols);
  aba.getRange(1, 1, 1, nCols).setValues([cab]);
  aba.getRange(1, 1, 1, nCols)
     .setFontWeight('bold').setBackground('#1e2335').setFontColor('#e8ecf4');
  Logger.log('Cabeçalho LANCAMENTOS atualizado: ' + nCols + ' colunas.');
}

// Rode UMA VEZ no editor do Apps Script depois de migrarCabecalhoLancamentos()
// — preenche idOferta nas linhas que já existiam antes dessa coluna existir
// (idOferta só é gerado pra linhas NOVAS em salvarLancamento_; sem rodar isso,
// as ofertas antigas ficam sem código até serem reextraídas/resalvas).
function preencherIdOfertaFaltantes() {
  var aba = obterAbaLancamentos_();
  var lr  = aba.getLastRow();
  if (lr < 2) { Logger.log('Nenhuma linha em LANCAMENTOS.'); return; }

  var idxIdLanc   = CABECALHO_LANCAMENTOS.indexOf('idLancamento') + 1;
  var idxIdOferta = CABECALHO_LANCAMENTOS.indexOf('idOferta') + 1;
  var dados = aba.getRange(2, 1, lr - 1, CABECALHO_LANCAMENTOS.length).getValues();

  var contadores = {}; // idLancamento -> maior sufixo já usado
  var preenchidos = 0;

  for (var i = 0; i < dados.length; i++) {
    var idLanc       = dados[i][idxIdLanc - 1];
    var idOfertaAtual = dados[i][idxIdOferta - 1];
    if (!idLanc) continue;

    if (idOfertaAtual) {
      // Já tem código — só atualiza o contador pra próxima linha nova não colidir.
      var m = String(idOfertaAtual).match(/-(\d+)$/);
      if (m) contadores[idLanc] = Math.max(contadores[idLanc] || 0, parseInt(m[1], 10));
      continue;
    }

    contadores[idLanc] = (contadores[idLanc] || 0) + 1;
    var novoIdOferta = idLanc + '-' + String(contadores[idLanc]).padStart(2, '0');
    aba.getRange(i + 2, idxIdOferta).setValue(novoIdOferta);
    preenchidos++;
  }

  Logger.log('idOferta preenchido em ' + preenchidos + ' de ' + dados.length + ' linhas.');
}

// Rode UMA VEZ pelo editor do Apps Script. Corrige um bug do parser (já
// consertado em lancamentos.html) que salvava o endereço inteiro no campo
// bairro em vez de só o bairro — acontecia especificamente em cidades com
// mais de uma palavra (ex: "Aparecida de Goiânia"; "Goiânia" sozinha nunca
// deu problema). Sinal do bug: bairro de verdade nunca tem ".", então
// qualquer linha com "." no bairro pega só o trecho depois do ÚLTIMO ponto.
function corrigirBairroComEnderecoJunto() {
  var aba = obterAbaLancamentos_();
  var lr  = aba.getLastRow();
  if (lr < 2) { Logger.log('Nenhuma linha em LANCAMENTOS.'); return; }

  var idxBairro = CABECALHO_LANCAMENTOS.indexOf('bairro') + 1;
  var dados = aba.getRange(2, 1, lr - 1, CABECALHO_LANCAMENTOS.length).getValues();
  var corrigidos = 0;

  for (var i = 0; i < dados.length; i++) {
    var bairroAtual = String(dados[i][idxBairro - 1] || '');
    if (bairroAtual.indexOf('.') < 0) continue; // bairro normal, sem sinal do bug

    var partes    = bairroAtual.split('.');
    var corrigido = partes[partes.length - 1].trim();
    if (corrigido && corrigido !== bairroAtual) {
      aba.getRange(i + 2, idxBairro).setValue(corrigido);
      corrigidos++;
    }
  }

  Logger.log('Bairro corrigido em ' + corrigidos + ' linhas.');
}

function obterAbaLancamentos_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('LANCAMENTOS');
  if (!aba) {
    aba = ss.insertSheet('LANCAMENTOS');
    aba.appendRow(CABECALHO_LANCAMENTOS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_LANCAMENTOS.length)
       .setFontWeight('bold')
       .setBackground('#1e2335')
       .setFontColor('#e8ecf4');
  }
  return aba;
}

function proximoIdLancamento_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var aba    = obterAbaLancamentos_();
    var lr     = aba.getLastRow();
    var maxNum = 0;
    if (lr >= 2) {
      var vals = aba.getRange(2, 1, lr - 1, 1).getValues().flat();
      vals.forEach(function(v) {
        var m = String(v || '').match(/(\d+)$/);
        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      });
    }
    return 'LAN-' + String(maxNum + 1).padStart(5, '0');
  } finally {
    lock.releaseLock();
  }
}

function listarLancamentos_() {
  try {
    var aba = obterAbaLancamentos_();
    var lr  = aba.getLastRow();
    if (lr < 2) return { lancamentos: [] };
    var dados = aba.getRange(2, 1, lr - 1, CABECALHO_LANCAMENTOS.length).getValues();
    var lancamentos = dados
      .filter(function(r) { return r[0]; })
      .map(function(r) {
        var obj = {};
        CABECALHO_LANCAMENTOS.forEach(function(col, i) { obj[col] = r[i]; });
        return obj;
      })
      // Soft-delete (ver excluirLancamento_/setStatusImovel_): sem esse filtro,
      // o botão "Excluir" gravava statusAtivo='Excluído' na planilha mas o
      // empreendimento continuava aparecendo aqui — carregarLancamentos()
      // buscava a lista de novo e o item "excluído" voltava do mesmo jeito,
      // parecendo que o botão não fazia nada (essa rota também alimenta o
      // BaseImob público, que não deve mostrar anúncio excluído de jeito nenhum).
      .filter(function(obj) { return obj.statusAtivo !== 'Excluído'; });
    return { lancamentos: lancamentos };
  } catch(e) {
    return { lancamentos: [], erro: e.message };
  }
}

// ── LISTAGEM PÚBLICA RESUMIDA (App Lançamentos v3.0, Fase 1) ────────────────
// listar_lancamentos devolve 1 linha por TIPOLOGIA (unidade) -- ~1,8MB pra
// toda a base hoje, porque repete todos os ~50 campos do empreendimento em
// cada linha. O App Lançamentos só precisa do RESUMO por empreendimento (pra
// os cards/filtros) + um array mínimo por unidade (areaUtil/precoTotal, só
// pra checar compatibilidade real de tipologia -- ver temApartamentoCompativel_
// no front). Esta rota agrega no servidor, replicando EXATAMENTE a mesma
// chave de agrupamento e as mesmas fórmulas que carregarBaseReal() montava
// no navegador antes -- só move o trabalho pro backend pra não trafegar bruto
// pelo 4G do cliente. Mantém listar_lancamentos intacta (uso interno do CRM
// continua precisando do detalhe por linha).
var CIDADES_NORM_PUB_ = {
  'goiania': 'Goiânia', 'goiânia': 'Goiânia',
  'aparecida de goiania': 'Aparecida de Goiânia', 'aparecida de goiânia': 'Aparecida de Goiânia',
  'senador canedo': 'Senador Canedo',
};
function normCidadePub_(s) {
  if (!s) return s;
  return CIDADES_NORM_PUB_[String(s).toLowerCase()] || s;
}

function tipoImovelDominantePub_(unidades) {
  var cont = {};
  (unidades || []).forEach(function(u) {
    var t = String(u.tipo || '').trim();
    if (t) cont[t] = (cont[t] || 0) + 1;
  });
  var melhor = '', max = 0;
  Object.keys(cont).forEach(function(t) { if (cont[t] > max) { max = cont[t]; melhor = t; } });
  return melhor;
}

function calcularM2MedioPub_(unidades) {
  var m2s = unidades.map(function(u) {
    var a = Number(u.areaUtil) || Number(u.areaTerr) || 0;
    var p = Number(u.precoMedio) || 0;
    return (a > 0 && p > 0) ? p / a : 0;
  }).filter(function(v) { return v > 0; });
  if (!m2s.length) return 0;
  return m2s.reduce(function(a, b) { return a + b; }, 0) / m2s.length;
}

function calcularPercentualVendidoPub_(estoque, totalUnidades) {
  var est = parseInt(estoque, 10);
  var tot = parseInt(totalUnidades, 10);
  if (!tot || tot <= 0 || isNaN(est) || est < 0) return null;
  if (est === 0) return 100;
  var vendidas = Math.max(0, tot - est);
  return Math.min(99, Math.round((vendidas / tot) * 100));
}

var MESES_PT_COMPLETO_PUB_ = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
// Mesmo parse defensivo de diasDesdeData_ (dataAtualizacao pode chegar como
// Date de verdade -- célula formatada como Data no Sheets -- ou como string
// "dd/MM/yyyy HH:mm"; new Date(string) NÃO pode ser usado direto porque o
// parser nativo do JS trata datas não-ISO como MM/DD/YYYY, embaralhando dia
// e mês sempre que o dia é <= 12).
function parseDataAtualizacaoPub_(dataStr) {
  if (!dataStr) return null;
  var d;
  if (dataStr instanceof Date) {
    d = dataStr;
  } else {
    var m = String(dataStr).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    if (!m) return null;
    d = new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10),
                 parseInt(m[4] || 0, 10), parseInt(m[5] || 0, 10));
  }
  return isNaN(d.getTime()) ? null : d;
}
// "Mês/Ano" (ex: "Julho/2026") do registro mais recentemente atualizado em
// TODA a base (qualquer tipo de tabela -- não só Condomínio Vertical) --
// pedido explícito do usuário pra Tela 1: mostrar que os dados são reais e
// atualizados, com a data de verdade da atualização mais recente.
function dataBaseMaisRecentePub_(linhas) {
  var maisRecente = null;
  linhas.forEach(function(l) {
    // dataAtualizacao é o sinal mais correto (grava toda vez que o registro
    // é editado de verdade), mas na base real ela está vazia em TODA linha
    // hoje (confirmado: 0 de 1321) -- os cadastros em massa (extração)
    // nunca passam pelo caminho que a preenche. dataCadastro, por outro
    // lado, é preenchida sempre (é isso que fez a mensagem da capa não
    // mostrar nenhuma data, ficando no fallback genérico). Usa
    // dataAtualizacao quando existir, cai pra dataCadastro senão -- ainda
    // é um sinal real de "quando esse registro entrou/foi tocado na base".
    var d = parseDataAtualizacaoPub_(l.dataAtualizacao) || parseDataAtualizacaoPub_(l.dataCadastro);
    if (d && (!maisRecente || d > maisRecente)) maisRecente = d;
  });
  return maisRecente ? (MESES_PT_COMPLETO_PUB_[maisRecente.getMonth()] + '/' + maisRecente.getFullYear()) : '';
}

function listarLancamentosResumoPublico_() {
  try {
    var linhas = listarLancamentos_().lancamentos;

    // Mesma chave de agrupamento e mesma ordem de precedência (1ª linha vista
    // vira a "info" do empreendimento) que o front usava -- se mudar aqui sem
    // mudar lá (ou vice-versa), os dois caminhos divergem silenciosamente.
    var grupos = {};
    linhas.forEach(function(l) {
      if (l.tipoEmpreendimento !== 'Condomínio Vertical') return;
      var key = l.idLancamento || l.nomeEmpreendimento;
      if (!grupos[key]) grupos[key] = { info: l, unidades: [] };
      grupos[key].unidades.push(l);
    });

    var empreendimentos = Object.keys(grupos).map(function(key) {
      var g = grupos[key].info;
      var todasUnidades = grupos[key].unidades;

      var areas  = todasUnidades.map(function(u) { return Number(u.areaUtil) || 0; }).filter(function(v) { return v > 0; });
      var precos = todasUnidades.map(function(u) { return Number(u.precoMin) || Number(u.precoMedio) || 0; }).filter(function(v) { return v > 0; });
      var total   = parseInt(g.totalUnidades, 10) || 0;
      var estoque = parseInt(g.estoque, 10) || 0;

      // Só o mínimo por tipologia -- área e preço -- pra checar compatibilidade
      // real no front (ver comentário no topo do bloco).
      var unidades = todasUnidades.map(function(u) {
        var a = Number(u.areaUtil) || 0;
        var p = Number(u.precoMedio) || 0;
        return { areaUtil: a, precoTotal: p };
      }).filter(function(u) { return u.areaUtil > 0 && u.precoTotal > 0; });

      return {
        id: g.idEmpreendimento || g.idLancamento,
        nome: g.nomeEmpreendimento || '—',
        regiao: [g.bairro, normCidadePub_(g.cidade)].filter(function(v) { return v; }).join(' · ') || 'Goiânia',
        bairro: g.bairro || '',
        tipoImovel: tipoImovelDominantePub_(todasUnidades),
        padrao: g.padrao || '',
        estagio: g.status || '—',
        entregaPrev: g.previsaoEntrega || '—',
        prazoPag: parseInt(g.prazoMaximo, 10) || 0,
        areaMin: areas.length ? Math.min.apply(null, areas) : 0,
        areaMax: areas.length ? Math.max.apply(null, areas) : 0,
        precoAPartir: precos.length ? Math.min.apply(null, precos) : 0,
        precoM2: calcularM2MedioPub_(todasUnidades),
        unidades: unidades,
        total: total, estoque: estoque,
        pctVendido: calcularPercentualVendidoPub_(estoque, total),
        temLazer: !!String(g.lazer || '').trim(),
      };
    }).filter(function(c) { return c.areaMin > 0 && c.precoAPartir > 0; });

    return { empreendimentos: empreendimentos, atualizadoEm: dataBaseMaisRecentePub_(linhas) };
  } catch (e) {
    return { empreendimentos: [], erro: e.message };
  }
}

// Chave de normalização para identificar par NOME+CONSTRUTORA de forma
// resistente a variações de capitalização, acentuação e espaços extras.
function chaveEmpreendimento_(nome, construtora) {
  function slug_(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }
  return slug_(nome) + '|' + slug_(construtora);
}

// Gera o próximo código sequencial EMP-NNN, verificando o maior já existente
// na coluna idEmpreendimento da aba (evita colisões entre sessões concorrentes).
function proximoIdEmpreendimento_(aba, lr) {
  var idxIdEmp = CABECALHO_LANCAMENTOS.indexOf('idEmpreendimento') + 1;
  var maxNum = 0;
  if (lr >= 2 && idxIdEmp > 0) {
    var vals = aba.getRange(2, idxIdEmp, lr - 1, 1).getValues().flat();
    vals.forEach(function(v) {
      var m = String(v || '').match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    });
  }
  return 'EMP-' + String(maxNum + 1).padStart(3, '0');
}

// Retorna o idEmpreendimento já existente se o par NOME+CONSTRUTORA ainda
// aparece em alguma linha da aba (chamado APÓS deleção das linhas antigas);
// caso contrário, gera o próximo código sequencial com LockService pra evitar
// colisão em saves simultâneos.
function obterOuCriarIdEmpreendimento_(nome, construtora, aba, lr) {
  var chave    = chaveEmpreendimento_(nome, construtora);
  var idxIdEmp = CABECALHO_LANCAMENTOS.indexOf('idEmpreendimento') + 1;
  var idxNome  = CABECALHO_LANCAMENTOS.indexOf('nomeEmpreendimento') + 1;
  var idxConst = CABECALHO_LANCAMENTOS.indexOf('construtora') + 1;
  if (lr >= 2 && idxIdEmp > 0) {
    var nCols = Math.max(idxIdEmp, idxNome, idxConst);
    var dados = aba.getRange(2, 1, lr - 1, nCols).getValues();
    for (var i = 0; i < dados.length; i++) {
      var idEmp = String(dados[i][idxIdEmp - 1] || '');
      if (!idEmp) continue;
      if (chaveEmpreendimento_(dados[i][idxNome - 1], dados[i][idxConst - 1]) === chave) {
        return idEmp;
      }
    }
  }
  // Novo par — gera código sequencial com lock pra evitar colisão.
  var lock = LockService.getScriptLock();
  lock.waitLock(8000);
  try {
    return proximoIdEmpreendimento_(aba, aba.getLastRow());
  } finally {
    lock.releaseLock();
  }
}

function salvarLancamento_(dados) {
  if (!dados || !dados.nomeEmpreendimento) return { ok: false, erro: 'nomeEmpreendimento obrigatorio' };
  try {
    var aba     = obterAbaLancamentos_();
    var agora   = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    var unidades = dados.unidades || [];
    if (!unidades.length) return { ok: false, erro: 'nenhuma unidade informada' };

    // Localizar o registro já salvo pra substituir (merge) — prioriza
    // dados.idLancamento (estável, mandado pela página Editar) quando vier
    // preenchido; SEM ele, cai pro dedup pelo nome (comportamento original,
    // usado pela extração em lancamentos.html, que não tem ID ainda na hora
    // de salvar). Buscar só pelo nome quebra justamente quando o usuário está
    // RENOMEANDO o empreendimento na Editar: a busca pelo nome NOVO não acha
    // o registro antigo, gera um idLancamento novo e o registro com o nome
    // velho fica órfão na planilha — por isso o idLancamento tem prioridade.
    var lr = aba.getLastRow();
    var idExistente       = '';
    var preservedStatusAtivo = '';
    var statusAtivoColIdx = CABECALHO_LANCAMENTOS.indexOf('statusAtivo') + 1;

    var idxEstoque  = CABECALHO_LANCAMENTOS.indexOf('estoque') + 1;
    var idxIdEmp    = CABECALHO_LANCAMENTOS.indexOf('idEmpreendimento') + 1;
    var idxHistEst  = CABECALHO_LANCAMENTOS.indexOf('historicoEstoque') + 1;
    var estoqueAnterior     = null;
    var idEmpAnterior       = '';
    var histEstoqueAnterior = '[]';
    var histCapturado       = false;
    var mudancas            = [];

    if (lr >= 2) {
      if (dados.idLancamento) {
        var nColsById = [statusAtivoColIdx, idxEstoque, idxIdEmp, idxHistEst]
          .reduce(function(m, v) { return v > 0 ? Math.max(m, v) : m; }, 1);
        nColsById = Math.min(nColsById, CABECALHO_LANCAMENTOS.length);
        var dadosPorId = aba.getRange(2, 1, lr - 1, nColsById).getValues();
        for (var i = dadosPorId.length - 1; i >= 0; i--) {
          if (String(dadosPorId[i][0]) !== String(dados.idLancamento)) continue;
          if (!preservedStatusAtivo && statusAtivoColIdx > 0 && statusAtivoColIdx <= nColsById)
            preservedStatusAtivo = String(dadosPorId[i][statusAtivoColIdx - 1] || '');
          if (estoqueAnterior === null && idxEstoque > 0 && idxEstoque <= nColsById)
            estoqueAnterior = dadosPorId[i][idxEstoque - 1];
          if (!idEmpAnterior && idxIdEmp > 0 && idxIdEmp <= nColsById)
            idEmpAnterior = String(dadosPorId[i][idxIdEmp - 1] || '');
          if (!histCapturado && idxHistEst > 0 && idxHistEst <= nColsById) {
            histEstoqueAnterior = String(dadosPorId[i][idxHistEst - 1] || '[]');
            histCapturado = true;
          }
          if (!idExistente) idExistente = String(dadosPorId[i][0]);
          aba.deleteRow(i + 2);
        }
      } else {
        // Dedup por NOME+CONSTRUTORA (mais robusto que só nome — empreendimentos
        // com nome igual de construtoras diferentes são distintos).
        // NUNCA preserva statusAtivo: cadastro novo sempre nasce Ativo.
        var nColsDedup = [3, idxEstoque, idxIdEmp, idxHistEst]
          .reduce(function(m, v) { return v > 0 ? Math.max(m, v) : m; }, 3);
        nColsDedup = Math.min(nColsDedup, CABECALHO_LANCAMENTOS.length);
        var deupDados = aba.getRange(2, 1, lr - 1, nColsDedup).getValues();
        var chaveNova = chaveEmpreendimento_(dados.nomeEmpreendimento, dados.construtora);
        for (var i = deupDados.length - 1; i >= 0; i--) {
          if (chaveEmpreendimento_(deupDados[i][1], deupDados[i][2]) !== chaveNova) continue;
          if (!idExistente) {
            idExistente = String(deupDados[i][0] || '');
            if (idxEstoque > 0 && idxEstoque <= nColsDedup)
              estoqueAnterior = deupDados[i][idxEstoque - 1];
            if (idxIdEmp > 0 && idxIdEmp <= nColsDedup)
              idEmpAnterior = String(deupDados[i][idxIdEmp - 1] || '');
            if (!histCapturado && idxHistEst > 0 && idxHistEst <= nColsDedup) {
              histEstoqueAnterior = String(deupDados[i][idxHistEst - 1] || '[]');
              histCapturado = true;
            }
          }
          aba.deleteRow(i + 2);
        }
      }
    }

    var statusAtivo = dados.statusAtivo !== undefined ? (dados.statusAtivo || 'Ativo') : (preservedStatusAtivo || 'Ativo');
    var id = idExistente || proximoIdLancamento_();

    // idEmpreendimento: reaproveitado se capturado antes da deleção; caso
    // contrário, obtido/criado pelo par NOME+CONSTRUTORA no que resta na aba.
    var lrAtual = aba.getLastRow();
    var idEmp = idEmpAnterior ||
                obterOuCriarIdEmpreendimento_(dados.nomeEmpreendimento, dados.construtora, aba, lrAtual);

    // Histórico de estoque (velocidade de vendas).
    var estoqueNovo = dados.estoque || '';
    var histArr = [];
    try { histArr = JSON.parse(histEstoqueAnterior); } catch(e_) {}
    if (!Array.isArray(histArr)) histArr = [];
    if (estoqueAnterior === null) {
      if (estoqueNovo) histArr.push({ data: agora, valor: estoqueNovo });
    } else if (String(estoqueAnterior) !== String(estoqueNovo)) {
      mudancas.push({ campo: 'estoque', de: String(estoqueAnterior), para: String(estoqueNovo), data: agora });
      histArr.push({ data: agora, valor: estoqueNovo });
    }
    var historicoEstoque      = JSON.stringify(histArr);
    var dataUltimaAtualizacao = idExistente ? agora : '';

    var linhas = unidades.map(function(u, idx) {
      var q  = parseInt(u.quartos)  || 0;
      var s  = parseInt(u.suites)   || 0;
      var vg = parseInt(u.vagas)    || 0;
      var idOferta = id + '-' + String(idx + 1).padStart(2, '0');
      // "Preço tabela" e "Preço máximo" passaram a ser tratados como o mesmo
      // valor (Alterações 08/07, item 5a) — o formulário de edição não manda
      // mais um campo "preco" separado, só precoMax; se vier preco explícito
      // (extração antiga) ele ainda tem prioridade.
      var precoTabela = u.preco || u.precoMax || '';
      return [
        id,
        dados.nomeEmpreendimento || '',
        dados.construtora        || '',
        // tipo (produto: Apartamento/Casa/Terreno/etc) passou a ser lido POR
        // UNIDADE — antes vinha de dados.tipo (um valor só pro empreendimento
        // inteiro). Ver tipoEmpreendimento (Condomínio Horizontal/Vertical)
        // mais abaixo, esse sim continua no nível do empreendimento.
        u.tipo                   || '',
        dados.bairro             || '',
        dados.cidade             || '',
        dados.endereco           || '',
        dados.status             || '',
        dados.previsaoEntrega    || '',
        q,
        s,
        parseInt(u.banheiros)    || '',
        vg,
        u.areaUtil               || '',
        u.areaTerr               || '',
        u.unidade                || '',
        u.escaninho              || '',
        dados.padrao             || '',
        u.precoMedio             || '',
        u.precoMin               || '',
        u.precoMax               || '',
        precoTabela,
        // dataTabela agora é POR UNIDADE (Alterações 08/07, item 5b) — antes
        // vinha de dados.dataTabela (um valor só pro empreendimento inteiro).
        u.dataTabela             || '',
        dados.statusTabela       || '',
        dados.urlSite            || '',
        dados.foto               || '',
        dados.entrada            || '',
        dados.parcelasObra       || '',
        dados.parcelasEntrega    || '',
        dados.avaliacaoBanco     || '',
        dados.fgts               || '',
        dados.planoLongo         || '',
        dados.lazer              || '',
        dados.conceito           || '',
        agora,
        dados.estado             || '',
        idOferta,
        dados.estoque            || '',
        dados.totalUnidades      || '',
        dados.dataLancamento     || '',
        u.qd                     || '',
        u.lt                     || '',
        u.atoEntrada             || '',
        u.atoEntradaQtd          || '',
        u.sinal                  || '',
        u.sinalQtd               || '',
        u.mensais                || '',
        u.mensaisQtd             || '',
        u.anuais                 || '',
        u.anuaisQtd              || '',
        u.precoTotal             || '',
        dados.tipoEmpreendimento || '',
        dados.gerenteNome        || '',
        dados.gerenteTelefone    || '',
        dados.gerenteObs         || '',
        dados.prazoMaximo        || '',
        statusAtivo,
        dados.planoSinalParcelas      || '',
        dados.planoMensaisParcelas    || '',
        dados.planoSemestraisParcelas || '',
        dados.planoUnicaData      || '',
        dados.planoFinanciamentoEm    || '',
        dados.planoAnuaisParcelas || '',
        dados.planoCaptacaoPerc   || '',
        idEmp,                     // idEmpreendimento (EMP-NNN)
        historicoEstoque,          // JSON [{data, valor}]
        dataUltimaAtualizacao,     // vazio no 1º cadastro
        dados.qtdAndares              || '',
        dados.aptoPorAndar            || '',
        dados.dataAtualizacaoOrulo    || '',
        dados.obs                     || '',
        dados.linkMaps                || '',
      ];
    });

    if (linhas.length) {
      var linhaInicio = aba.getLastRow() + 1;
      var idxUnicaData   = CABECALHO_LANCAMENTOS.indexOf('planoUnicaData') + 1;
      var idxFinancEm    = CABECALHO_LANCAMENTOS.indexOf('planoFinanciamentoEm') + 1;
      var idxDataLanc    = CABECALHO_LANCAMENTOS.indexOf('dataLancamento') + 1;
      // previsaoEntrega — mesmo motivo de dataLancamento: sem forçar texto,
      // o Sheets pode formatar a célula como Data (a string "30/12/2012"
      // "parece" data) e getValues() devolve um objeto Date, que vira ISO
      // 8601 no JSON de resposta — travava a classificação de Padrão
      // Vendedor inteira pra quem tinha esse campo preenchido assim (caso
      // real 2026-07, ver parseDataFlexivel_).
      var idxPrevisaoEntrega = CABECALHO_LANCAMENTOS.indexOf('previsaoEntrega') + 1;
      if (idxUnicaData > 0) aba.getRange(linhaInicio, idxUnicaData, linhas.length, 1).setNumberFormat('@');
      if (idxFinancEm  > 0) aba.getRange(linhaInicio, idxFinancEm,  linhas.length, 1).setNumberFormat('@');
      if (idxDataLanc  > 0) aba.getRange(linhaInicio, idxDataLanc,  linhas.length, 1).setNumberFormat('@');
      if (idxPrevisaoEntrega > 0) aba.getRange(linhaInicio, idxPrevisaoEntrega, linhas.length, 1).setNumberFormat('@');
      aba.getRange(linhaInicio, 1, linhas.length, CABECALHO_LANCAMENTOS.length)
         .setValues(linhas);
    }

    // Avalia Padrão Vendedor e registra na aba PADROES_VENDEDORES se elegível
    var resultadoPadrao = avaliarPadraoVendedor_(dados, histArr);
    if (resultadoPadrao && !resultadoPadrao.apenasAlerta) {
      registrarPadraoVendedor_(idEmp, id, dados, resultadoPadrao, agora);
    }

    return {
      ok: true, idLancamento: id, idEmpreendimento: idEmp,
      unidades: linhas.length, isUpdate: !!idExistente, mudancas: mudancas,
      padrao: resultadoPadrao || null,
    };
  } catch(e) {
    return { ok: false, erro: e.message };
  }
}

// Soft-delete: marca statusAtivo = 'Excluído' em vez de apagar a linha.
// O imóvel continua na planilha e nos resultados de busca (com badge excluído).
function excluirLancamento_(dados) {
  return setStatusImovel_({ fonte: 'LANCAMENTO', codigo: dados.idLancamento, nomeEmpreendimento: dados.nomeEmpreendimento, statusAtivo: 'Excluído' });
}

// ═══════════════════════════════════════════════════════════════
// PADRÃO VENDEDOR — empreendimentos com alta velocidade de vendas
// (critério redefinido 2026-07 — referência de tempo passa a ser a DATA DE
// ENTREGA, não mais o 1º registro de estoque; ver avaliarPadraoVendedor_)
//
// Cenário 1 — durante a obra (limiar cruzado ANTES da entrega):
//   EXTREMO   — 100% vendido em até 1 ano desde o LANÇAMENTO
//   FORTE     — 90%+ vendido antes da entrega (e não se qualificou pra EXTREMO)
//   POTENCIAL — 70%+ vendido antes da entrega
// Cenário 2 — depois da entrega:
//   MODERADO  — 80%+ vendido em até 1 ano depois da entrega
// Cenário 3 — NÃO é PADRÃO VENDEDOR, não entra neste repositório — vira só
// um alerta ao vivo no Mapa Geral (ver calcularSimilaridadePadrao_ em
// lancamentos.html):
//   SOBRA SUSPEITA — 80%+ vendido, mas isso só aconteceu mais de 2 anos
//   depois da entrega
// ═══════════════════════════════════════════════════════════════

// PADROES_VENDEDORES é o REPOSITÓRIO de características dos empreendimentos
// qualificados (EXTREMO/FORTE/POTENCIAL/MODERADO — SOBRA SUSPEITA fica de
// fora, ver acima) — não é só um painel de "quem vendeu bem", é a
// matéria-prima que a IA ASSISTENTE DE MODELOS vai ler pra construir os
// MODELOS_VENDEDORES (ver mais abaixo). Por isso captura TODAS as
// características de produto ("Sobre o Empreendimento" + "Sobre os
// apartamentos"), não só o que decide a classificação em si.
var CABECALHO_PADROES_VENDEDORES = [
  'dataCadastro', 'idEmpreendimento', 'idLancamento', 'nomeEmpreendimento',
  'construtora', 'tipoPadrao', 'classificacao', 'pctVendido',
  'totalUnidades', 'estoque', 'prazoMaximo', 'dataPrimeiroEstoque',
  'dataClassificacao', 'bairro', 'observacao',
  // "Sobre o Empreendimento" — características do projeto inteiro.
  'tipoEmpreendimento', 'cidade', 'estado', 'lazer', 'conceito',
  'qtdAndares', 'aptoPorAndar',
  // tempoObra — meses entre dataLancamento e previsaoEntrega, calculado uma
  // vez na hora de registrar (ver mesesEntreDatas_). Congelado no snapshot,
  // não recalcula sozinho depois.
  'tempoObra',
  // "Sobre os apartamentos" — JSON [{tipo, quartos, suites, banheiros, vagas,
  // escaninho, areaUtil, areaTerr, precoMedio, precoMin, precoMax}], uma
  // entrada por tipologia comercializada. Guardado bruto (não resumido em
  // faixa min-max) de propósito: a IA ASSISTENTE DE MODELOS precisa da
  // característica de CADA tipologia pra achar padrão comum entre vários
  // empreendimentos, não só a faixa de um empreendimento isolado.
  'tipologias',
];

function obterAbaPadroesVendedores_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('PADROES_VENDEDORES');
  if (!aba) {
    aba = ss.insertSheet('PADROES_VENDEDORES');
    aba.getRange(1, 1, 1, CABECALHO_PADROES_VENDEDORES.length)
       .setValues([CABECALHO_PADROES_VENDEDORES]);
  }
  return aba;
}

// Migra uma aba PADROES_VENDEDORES já existente (criada antes da expansão de
// "Sobre o Empreendimento"/"Sobre os apartamentos") anexando as colunas que
// faltarem no final — mesmo padrão de migrarCabecalhoVendedoresPerfil.
function migrarCabecalhoPadroesVendedores() {
  var aba = obterAbaPadroesVendedores_();
  var cabAtual = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(String);
  CABECALHO_PADROES_VENDEDORES.forEach(function(col) {
    if (cabAtual.indexOf(col) < 0) {
      aba.getRange(1, aba.getLastColumn() + 1).setValue(col).setFontWeight('bold');
      Logger.log('PADROES_VENDEDORES — coluna adicionada: ' + col);
    }
  });
}

// Converte "DD/MM/AAAA" ou "mês/AAAA" (abreviado, ex: "dez/2026") em
// {dia, mes, ano} -- aceita os 2 formatos que a extração já pode gerar tanto
// pra dataLancamento quanto pra previsaoEntrega.
var MESES_ABREV_NUM_BR_ = { jan:1, fev:2, mar:3, abr:4, mai:5, jun:6, jul:7, ago:8, set:9, out:10, nov:11, dez:12 };
function parseDataFlexivel_(v) {
  v = String(v || '').trim();
  var m1 = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m1) return { dia: parseInt(m1[1], 10), mes: parseInt(m1[2], 10), ano: parseInt(m1[3], 10) };
  // Formato ISO 8601 (ex: "2012-12-30T02:00:00.000Z") -- acontece quando a
  // célula no Sheets está formatada como Data em vez de texto puro:
  // getValues() devolve um objeto Date nesse caso, que o Apps Script
  // serializa nesse formato ao passar pelo JSON de resposta. Extrai
  // ano/mês/dia direto da string (sem reconstruir um Date e reinterpretar
  // o "Z", que podia mudar o dia por causa do fuso) -- caso real 2026-07:
  // previsaoEntrega de um lançamento antigo veio assim e travava a
  // classificação de Padrão Vendedor inteira (ver avaliarPadraoVendedor_).
  var m3 = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m3) return { dia: parseInt(m3[3], 10), mes: parseInt(m3[2], 10), ano: parseInt(m3[1], 10) };
  var m2 = v.match(/^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zçã]*\.?\s*(?:\/|de\s*)?\s*(\d{4})/i);
  if (m2) return { dia: 1, mes: MESES_ABREV_NUM_BR_[m2[1].toLowerCase()], ano: parseInt(m2[2], 10) };
  return null;
}

// Tempo de Obra = meses entre duas datas quaisquer (não "até hoje" como
// calcularPrazoMaximoAuto/calcularMesesAteEntrega_ no front-end) -- usado
// pra Tempo de Obra (dataLancamento -> previsaoEntrega). null se qualquer
// uma das duas datas não existir ou não for reconhecível.
function mesesEntreDatas_(dataInicioStr, dataFimStr) {
  var ini = parseDataFlexivel_(dataInicioStr);
  var fim = parseDataFlexivel_(dataFimStr);
  if (!ini || !fim) return null;
  return (fim.ano - ini.ano) * 12 + (fim.mes - ini.mes);
}

// Converte string de data (dd/MM/aaaa HH:mm) de um ponto de historicoEstoque
// pra Date. Formato diferente de parseDataFlexivel_ (que aceita mês/ano
// abreviado) porque historicoEstoque sempre grava timestamp completo -- ver
// salvarLancamento_.
function parseDataHistorico_(str) {
  var partes = String(str || '').split(/[\s\/]+/);
  var dia = parseInt(partes[0], 10), mes = parseInt(partes[1], 10) - 1, ano = parseInt(partes[2], 10);
  if (isNaN(dia) || isNaN(mes) || isNaN(ano)) return null;
  return new Date(ano, mes, dia);
}

function dataFlexivelParaDate_(v) {
  var p = parseDataFlexivel_(v);
  return p ? new Date(p.ano, p.mes - 1, p.dia) : null;
}

// Acha a primeira data (em ordem cronológica de historicoEstoque) em que o
// estoque já implicava pelo menos `limiarPct`% vendido. Precisa saber QUANDO
// cada limiar (70/80/90/100%) foi cruzado pela primeira vez -- não basta
// olhar o % vendido ATUAL, porque o critério novo compara a DATA do
// cruzamento contra a data de entrega, não o estado de hoje.
function acharCruzamentoEstoque_(histArr, totalUnidades, limiarPct) {
  for (var i = 0; i < histArr.length; i++) {
    var valor = parseInt(histArr[i].valor, 10);
    if (isNaN(valor)) continue;
    // Compara em % arredondado (não estoque bruto contra um limiar
    // calculado) -- limiarPct/100 tem imprecisão de ponto flutuante (ex:
    // 1 - 90/100 = 0.09999999999999998), o que fazia o limiar de 90% falhar
    // bem em cima da borda. Arredondar pro % inteiro (mesma conta de
    // pctVendido no resto do arquivo) evita esse erro de borda.
    var pctNessePonto = Math.round(((totalUnidades - valor) / totalUnidades) * 100);
    if (pctNessePonto < limiarPct) continue;
    var data = parseDataHistorico_(histArr[i].data);
    if (data) return data;
  }
  return null;
}

// PADRÃO VENDEDOR (critério 2026-07 — ver bloco de comentário acima desta
// seção pros 2 cenários + o alerta). Precisa do historicoEstoque pra saber
// QUANDO cada limiar foi cruzado, e da data de entrega (previsaoEntrega)
// como referência de "durante a obra" vs. "depois da entrega".
function avaliarPadraoVendedor_(dados, histArr) {
  var totalUnidades = parseInt(dados.totalUnidades, 10);
  var estoque       = parseInt(dados.estoque, 10);
  if (!totalUnidades || totalUnidades <= 0) return null;
  if (isNaN(estoque)) estoque = 0;

  var pctVendido = Math.round(((totalUnidades - estoque) / totalUnidades) * 100);
  if (pctVendido < 70) return null; // abaixo do menor limiar (POTENCIAL) -- não classifica

  var dataEntrega    = dataFlexivelParaDate_(dados.previsaoEntrega);
  var dataLancamento = dataFlexivelParaDate_(dados.dataLancamento);
  if (!dataEntrega) return null; // sem data de entrega não dá pra saber "antes/depois"

  if (!Array.isArray(histArr) || histArr.length === 0) return null;

  var primeiraData = histArr[0].data || '';
  var hoje = new Date();
  // Se o histórico não tem NENHUM ponto que já cruzava o limiar (ex: só 1
  // registro antigo com estoque alto, mas o valor ATUAL já vendeu aquilo),
  // usa hoje como aproximação de quando cruzou -- melhor esforço, não trava
  // a classificação por falta de um snapshot exato.
  var dataCruzou70  = acharCruzamentoEstoque_(histArr, totalUnidades, 70)  || (pctVendido >= 70  ? hoje : null);
  var dataCruzou80  = acharCruzamentoEstoque_(histArr, totalUnidades, 80)  || (pctVendido >= 80  ? hoje : null);
  var dataCruzou90  = acharCruzamentoEstoque_(histArr, totalUnidades, 90)  || (pctVendido >= 90  ? hoje : null);
  var dataCruzou100 = acharCruzamentoEstoque_(histArr, totalUnidades, 100) || (pctVendido >= 100 ? hoje : null);

  // Cenário 1 — durante a obra (cruzou o limiar antes da entrega). EXTREMO é
  // um subconjunto mais estrito de FORTE (100% em vez de 90%+, dentro de 1
  // ano do lançamento) -- por isso checa EXTREMO primeiro; se não bater
  // (ex: 100% só depois de 1 ano do lançamento, ou nunca chegou a 100% mas
  // chegou em 90%+), cai pro teste de FORTE.
  if (dataCruzou100 && dataCruzou100 <= dataEntrega && dataLancamento) {
    var umAnoAposLancamento = new Date(dataLancamento.getTime());
    umAnoAposLancamento.setFullYear(umAnoAposLancamento.getFullYear() + 1);
    if (dataCruzou100 <= umAnoAposLancamento) {
      return { classificacao: 'EXTREMO', pctVendido: pctVendido, dataPrimeiroEstoque: primeiraData };
    }
  }
  if (dataCruzou90 && dataCruzou90 <= dataEntrega) {
    return { classificacao: 'FORTE', pctVendido: pctVendido, dataPrimeiroEstoque: primeiraData };
  }
  if (dataCruzou70 && dataCruzou70 <= dataEntrega) {
    return { classificacao: 'POTENCIAL', pctVendido: pctVendido, dataPrimeiroEstoque: primeiraData };
  }

  // Cenário 2 — depois da entrega (80%+ em até 1 ano) / Cenário 3 — alerta
  // de SOBRA SUSPEITA (mesmo limiar de 80%, só que mais de 2 anos depois --
  // NÃO é padrão vendedor, registrarPadraoVendedor_ nunca é chamado pra esse
  // retorno, ver apenasAlerta abaixo e o call site em salvarLancamento_).
  // Entre 1 e 2 anos depois da entrega: zona cinzenta, sem classificação.
  if (dataCruzou80 && dataCruzou80 > dataEntrega) {
    var diasApos80 = Math.floor((dataCruzou80 - dataEntrega) / 86400000);
    if (diasApos80 <= 365) {
      return { classificacao: 'MODERADO', pctVendido: pctVendido, dataPrimeiroEstoque: primeiraData };
    }
    if (diasApos80 > 730) {
      return { classificacao: 'SOBRA SUSPEITA', pctVendido: pctVendido, dataPrimeiroEstoque: primeiraData, apenasAlerta: true };
    }
  }

  return null;
}

// Remove a linha de PADROES_VENDEDORES de um idEmpreendimento, se existir --
// usado por recalcularPadroesVendedores_ quando um empreendimento não se
// qualifica mais sob o critério atual. Retorna true se removeu alguma linha.
function removerPadraoVendedor_(idEmp) {
  if (!idEmp) return false;
  var aba = obterAbaPadroesVendedores_();
  var lr  = aba.getLastRow();
  if (lr < 2) return false;
  var idxIdEmp = CABECALHO_PADROES_VENDEDORES.indexOf('idEmpreendimento') + 1;
  if (idxIdEmp <= 0) return false;
  var ids = aba.getRange(2, idxIdEmp, lr - 1, 1).getValues().flat();
  var removeu = false;
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i]) === String(idEmp)) { aba.deleteRow(i + 2); removeu = true; }
  }
  return removeu;
}

// Recalcula PADROES_VENDEDORES pra TODOS os lançamentos ativos, usando o
// historicoEstoque JÁ GRAVADO (preserva a granularidade real das datas de
// cruzamento -- ao contrário de apagar e recadastrar, que perde isso e cai
// no fallback "hoje"). Precisa ser chamado manualmente sempre que o critério
// de avaliarPadraoVendedor_ mudar -- entradas já gravadas em
// PADROES_VENDEDORES NÃO se atualizam sozinhas, só quando o lançamento é
// salvo de novo (ver CHANGELOG partes 67/68). Rota: ?acao=adm_recalcular_padroes_vendedores.
function recalcularPadroesVendedores_() {
  var lista = (listarLancamentos_().lancamentos) || [];
  var porEmpreendimento = {};
  lista.forEach(function(l) {
    var key = l.idLancamento;
    if (key && !porEmpreendimento[key]) porEmpreendimento[key] = l;
  });

  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var avaliados = 0, classificados = 0, removidos = 0;

  Object.keys(porEmpreendimento).forEach(function(idLan) {
    var dados = porEmpreendimento[idLan];
    var histArr = [];
    try { histArr = JSON.parse(dados.historicoEstoque || '[]'); } catch(e_) {}
    if (!Array.isArray(histArr)) histArr = [];

    avaliados++;
    var resultado = avaliarPadraoVendedor_(dados, histArr);
    if (resultado && !resultado.apenasAlerta) {
      registrarPadraoVendedor_(dados.idEmpreendimento, idLan, dados, resultado, agora);
      classificados++;
    } else if (removerPadraoVendedor_(dados.idEmpreendimento)) {
      removidos++;
    }
  });

  return { ok: true, avaliados: avaliados, classificados: classificados, removidos: removidos };
}

function registrarPadraoVendedor_(idEmp, idLan, dados, resultado, agora) {
  var aba = obterAbaPadroesVendedores_();
  var lr  = aba.getLastRow();
  var idxIdEmp = CABECALHO_PADROES_VENDEDORES.indexOf('idEmpreendimento') + 1;
  // Atualiza se já existir linha para este empreendimento
  if (lr >= 2 && idxIdEmp > 0) {
    var existentes = aba.getRange(2, idxIdEmp, lr - 1, 1).getValues().flat();
    for (var i = existentes.length - 1; i >= 0; i--) {
      if (String(existentes[i]) === String(idEmp)) {
        aba.deleteRow(i + 2);
      }
    }
  }
  var linha = CABECALHO_PADROES_VENDEDORES.map(function(col) {
    switch (col) {
      case 'dataCadastro':         return agora;
      case 'idEmpreendimento':     return idEmp;
      case 'idLancamento':         return idLan;
      case 'nomeEmpreendimento':   return dados.nomeEmpreendimento   || '';
      case 'construtora':          return dados.construtora          || '';
      case 'tipoPadrao':           return dados.padrao               || '';
      case 'classificacao':        return resultado.classificacao    || '';
      case 'pctVendido':           return resultado.pctVendido       || 0;
      case 'totalUnidades':        return dados.totalUnidades        || '';
      case 'estoque':              return dados.estoque              || '';
      case 'prazoMaximo':          return dados.prazoMaximo          || '';
      case 'dataPrimeiroEstoque':  return resultado.dataPrimeiroEstoque || '';
      case 'dataClassificacao':    return agora;
      case 'bairro':               return dados.bairro               || '';
      case 'observacao':           return '';
      case 'tipoEmpreendimento':   return dados.tipoEmpreendimento   || '';
      case 'cidade':               return dados.cidade               || '';
      case 'estado':               return dados.estado               || '';
      case 'lazer':                return dados.lazer                || '';
      case 'conceito':             return dados.conceito             || '';
      case 'qtdAndares':           return dados.qtdAndares           || '';
      case 'aptoPorAndar':         return dados.aptoPorAndar         || '';
      case 'tempoObra':            return mesesEntreDatas_(dados.dataLancamento, dados.previsaoEntrega);
      case 'tipologias':
        return JSON.stringify((dados.unidades || []).map(function(u) {
          return {
            tipo: u.tipo || '', quartos: u.quartos || '', suites: u.suites || '',
            banheiros: u.banheiros || '', vagas: u.vagas || '', escaninho: u.escaninho || '',
            areaUtil: u.areaUtil || '', areaTerr: u.areaTerr || '',
            precoMedio: u.precoMedio || '', precoMin: u.precoMin || '', precoMax: u.precoMax || '',
          };
        }));
      default: return '';
    }
  });
  aba.appendRow(linha);
}

function listarPadroesVendedores_() {
  var aba = obterAbaPadroesVendedores_();
  var lr  = aba.getLastRow();
  if (lr < 2) return [];
  var valores = aba.getRange(2, 1, lr - 1, CABECALHO_PADROES_VENDEDORES.length).getValues();
  return valores.map(function(row) {
    var obj = {};
    CABECALHO_PADROES_VENDEDORES.forEach(function(col, idx) { obj[col] = row[idx]; });
    return obj;
  });
}

// ═══════════════════════════════════════════════════════════════
// MODELOS_VENDEDORES — repositório dos MODELOS DE COMPARAÇÃO
// ═══════════════════════════════════════════════════════════════
// Não é gerado por código aqui: um MODELO VENDEDOR é o resultado de uma
// análise comum feita por uma IA ASSISTENTE DE MODELOS separada, que lê
// TODOS os registros de PADROES_VENDEDORES (repositório de características
// dos empreendimentos já qualificados) e identifica um padrão comparativo
// -- ex: "Vertical, Médio, 2-3 quartos, 60-90m², obra até 30 meses". Este
// arquivo só guarda o repositório (ler/salvar); quem PREENCHE cada modelo é
// esse processo externo, via salvar_modelo_vendedor.
//
// A nota de SIMILARIDADE de um empreendimento (calcularSimilaridadePadrao_,
// lancamentos.html) hoje compara contra o melhor pctVendido já arquivado em
// PADROES_VENDEDORES -- ainda NÃO compara contra MODELOS_VENDEDORES, porque
// não há nenhum modelo real ainda pra validar esse recálculo contra. Fica
// como próximo passo assim que os primeiros modelos existirem.
var CABECALHO_MODELOS_VENDEDORES = [
  'idModelo', 'nomeModelo', 'dataCriacao', 'criadoPor',
  // Critérios de agrupamento -- que fatia do portfólio esse modelo representa.
  'tipoEmpreendimento', 'tipoPadrao',
  // Rastreabilidade -- de quais PADROES_VENDEDORES esse modelo foi extraído,
  // pra poder auditar/refazer a análise depois.
  'qtdEmpreendimentosBase', 'idsEmpreendimentosBase',
  // Faixas típicas do grupo (min-max observado nos empreendimentos-base) --
  // mesmas características de "Sobre o Empreendimento"/"Sobre os
  // apartamentos" que PADROES_VENDEDORES já captura bruto.
  'faixaAreaUtilMin', 'faixaAreaUtilMax',
  'faixaQuartosMin', 'faixaQuartosMax',
  'faixaPrecoMedioMin', 'faixaPrecoMedioMax',
  'faixaTempoObraMin', 'faixaTempoObraMax',
  'lazerComum',
  // criteriosComparacao — JSON livre: pesos/regras que a IA ASSISTENTE DE
  // MODELOS decidir usar pra calcular similaridade contra este modelo. Campo
  // aberto de propósito -- a estrutura exata da comparação ainda não está
  // definida, não faz sentido travar o formato agora.
  'criteriosComparacao',
  'observacao',
  // Tipo de Imóvel dominante da base (ex.: Apartamento/Casa/Terreno) -- 2º
  // critério da cascata de similaridade (1º Tipo de Empreendimento, 2º Tipo
  // de Imóvel, 3º Padrão, 4º demais características -- ver
  // calcularSimilaridadeModelo_ em lancamentos.html). Acrescentado no FIM do
  // array de propósito: migrarCabecalhoModelosVendedores só ADICIONA colunas
  // no fim da planilha, nunca reordena -- inserir no meio bagunçaria a
  // leitura posicional de linhas já gravadas.
  'tipoImovel',
];

function obterAbaModelosVendedores_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('MODELOS_VENDEDORES');
  if (!aba) {
    aba = ss.insertSheet('MODELOS_VENDEDORES');
    aba.getRange(1, 1, 1, CABECALHO_MODELOS_VENDEDORES.length)
       .setValues([CABECALHO_MODELOS_VENDEDORES]);
  }
  return aba;
}

function migrarCabecalhoModelosVendedores() {
  var aba = obterAbaModelosVendedores_();
  var cabAtual = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(String);
  CABECALHO_MODELOS_VENDEDORES.forEach(function(col) {
    if (cabAtual.indexOf(col) < 0) {
      aba.getRange(1, aba.getLastColumn() + 1).setValue(col).setFontWeight('bold');
      Logger.log('MODELOS_VENDEDORES — coluna adicionada: ' + col);
    }
  });
}

function proximoIdModeloVendedor_(aba, lr) {
  var maxNum = 0;
  if (lr >= 2) {
    var vals = aba.getRange(2, 1, lr - 1, 1).getValues().flat();
    vals.forEach(function(v) {
      var m = String(v || '').match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    });
  }
  return 'MOD-' + String(maxNum + 1).padStart(3, '0');
}

function listarModelosVendedores_() {
  var aba = obterAbaModelosVendedores_();
  var lr  = aba.getLastRow();
  if (lr < 2) return [];
  var valores = aba.getRange(2, 1, lr - 1, CABECALHO_MODELOS_VENDEDORES.length).getValues();
  return valores.map(function(row) {
    var obj = {};
    CABECALHO_MODELOS_VENDEDORES.forEach(function(col, idx) { obj[col] = row[idx]; });
    return obj;
  });
}

// Salva (cria ou atualiza por idModelo) um MODELO VENDEDOR. Chamado pela IA
// ASSISTENTE DE MODELOS depois de analisar PADROES_VENDEDORES -- não é
// chamado por nenhum fluxo automático deste arquivo.
function salvarModeloVendedor_(dados) {
  if (!dados || !dados.nomeModelo) return { ok: false, erro: 'nomeModelo obrigatorio' };
  var aba = obterAbaModelosVendedores_();
  var lr  = aba.getLastRow();
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  var idModelo = String(dados.idModelo || '').trim();
  if (idModelo && lr >= 2) {
    var idsAtuais = aba.getRange(2, 1, lr - 1, 1).getValues().flat();
    for (var i = idsAtuais.length - 1; i >= 0; i--) {
      if (String(idsAtuais[i]) === idModelo) aba.deleteRow(i + 2);
    }
  }
  if (!idModelo) idModelo = proximoIdModeloVendedor_(aba, aba.getLastRow());

  var linha = CABECALHO_MODELOS_VENDEDORES.map(function(col) {
    switch (col) {
      case 'idModelo':               return idModelo;
      case 'nomeModelo':              return dados.nomeModelo              || '';
      case 'dataCriacao':             return dados.dataCriacao             || agora;
      case 'criadoPor':               return dados.criadoPor               || '';
      case 'tipoEmpreendimento':      return dados.tipoEmpreendimento      || '';
      case 'tipoPadrao':              return dados.tipoPadrao              || '';
      case 'qtdEmpreendimentosBase':  return dados.qtdEmpreendimentosBase  || 0;
      case 'idsEmpreendimentosBase':  return dados.idsEmpreendimentosBase  || '';
      case 'faixaAreaUtilMin':        return dados.faixaAreaUtilMin        || '';
      case 'faixaAreaUtilMax':        return dados.faixaAreaUtilMax        || '';
      case 'faixaQuartosMin':         return dados.faixaQuartosMin         || '';
      case 'faixaQuartosMax':         return dados.faixaQuartosMax         || '';
      case 'faixaPrecoMedioMin':      return dados.faixaPrecoMedioMin      || '';
      case 'faixaPrecoMedioMax':      return dados.faixaPrecoMedioMax      || '';
      case 'faixaTempoObraMin':       return dados.faixaTempoObraMin       || '';
      case 'faixaTempoObraMax':       return dados.faixaTempoObraMax       || '';
      case 'lazerComum':              return dados.lazerComum              || '';
      case 'criteriosComparacao':
        return typeof dados.criteriosComparacao === 'string'
          ? dados.criteriosComparacao : JSON.stringify(dados.criteriosComparacao || {});
      case 'observacao':              return dados.observacao              || '';
      case 'tipoImovel':              return dados.tipoImovel              || '';
      default: return '';
    }
  });
  aba.appendRow(linha);
  return { ok: true, idModelo: idModelo };
}

// Exclui um MODELO VENDEDOR pelo idModelo (MOD-NNN). Usado pelo botão
// "🗑" na tabela de Modelos Vendedores (Lançamentos → Importar Modelos).
function excluirModeloVendedor_(dados) {
  var idModelo = String(dados && dados.idModelo || '').trim();
  if (!idModelo) return { ok: false, erro: 'idModelo obrigatorio' };
  var aba = obterAbaModelosVendedores_();
  var lr  = aba.getLastRow();
  if (lr < 2) return { ok: false, erro: 'nenhum modelo cadastrado' };
  var idsAtuais = aba.getRange(2, 1, lr - 1, 1).getValues().flat();
  var apagou = false;
  for (var i = idsAtuais.length - 1; i >= 0; i--) {
    if (String(idsAtuais[i]) === idModelo) { aba.deleteRow(i + 2); apagou = true; }
  }
  return apagou ? { ok: true } : { ok: false, erro: 'modelo nao encontrado: ' + idModelo };
}

// ═══════════════════════════════════════════════════════════════
// REVENDAS-CONSTRUTORAS — imóveis de revenda captados por construtoras
// parceiras, colados já organizados (CSV) na página revendas-construtoras.html
// (parser roda no front-end, igual a aba "Outros" de Lançamentos — aqui só
// chega o array já estruturado). Cadastro em lote, sem tela de edição
// individual (2026-07): cada linha vira um imóvel com código único
// (RC-NNNNN), identificado pelo seu segmento (tipo), e participa do motor
// de matching como mais uma fonte (ver rodarMatching()/revendaConstrutoraParaImovel_).
// ═══════════════════════════════════════════════════════════════

var CABECALHO_REVENDAS_CONSTRUTORAS = [
  'dataCadastro', 'idImovel', 'unidade', 'empreendimento', 'tipo',
  'areaUtil', 'areaTerreno', 'quartos', 'suites', 'vagas',
  'valorVenda', 'bairro', 'textoOriginal', 'construtora', 'status',
  'linkFotos', 'obsVisita', 'dataVisita', 'codigoFonte'
];

// Estágio de triagem do imóvel de revenda, independente de "construtora"
// (que identifica a origem). Toda importação nova entra como IMPORTADA;
// os demais estágios só mudam por ação manual do usuário (ver
// atualizarStatusRevendaConstrutora_). Linhas antigas sem valor gravado
// na coluna "status" (importadas antes desse campo existir) são tratadas
// como IMPORTADA por padrão — ver listarRevendasConstrutoras_.
var STATUS_REVENDA_CONSTRUTORA_PADRAO = 'IMPORTADA';
var STATUS_REVENDA_CONSTRUTORA_VALIDOS = ['IMPORTADA', 'VALIDA', 'POTENCIAL', 'OPORTUNIDADE'];

function obterAbaRevendasConstrutoras_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('REVENDAS_CONSTRUTORAS');
  var cab = CABECALHO_REVENDAS_CONSTRUTORAS;
  var nCols = cab.length;
  if (!aba) {
    aba = ss.insertSheet('REVENDAS_CONSTRUTORAS');
    aba.appendRow(cab);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, nCols)
       .setFontWeight('bold').setBackground('#1e2335').setFontColor('#e8ecf4');
  } else {
    // Autocorrige cabeçalho desatualizado (ex: coluna "construtora" adicionada
    // ao array depois da aba já existir na planilha) — compara o conteúdo real
    // da linha 1 com o array esperado (getLastColumn() não serve aqui, porque
    // linhas de dados já gravadas por posição podem ter mais colunas do que o
    // próprio cabeçalho rotulado). Roda sozinho na próxima vez que a aba for
    // acessada, sem precisar de função manual no editor do Apps Script.
    var headerAtual = aba.getRange(1, 1, 1, nCols).getValues()[0];
    if (headerAtual.join('|') !== cab.join('|')) {
      if (aba.getLastColumn() < nCols) aba.insertColumnsAfter(aba.getLastColumn(), nCols - aba.getLastColumn());
      aba.getRange(1, 1, 1, nCols).setValues([cab]);
      aba.getRange(1, 1, 1, nCols)
         .setFontWeight('bold').setBackground('#1e2335').setFontColor('#e8ecf4');
    }
  }
  return aba;
}

// dados.imoveis: array já parseado no front-end (ver extrairRevendasConstrutoras()
// em revendas-construtoras.html) — cada item com unidade/empreendimento/tipo/
// areaUtil/areaTerreno/quartos/suites/vagas/valorVenda. Grava tudo de uma vez
// (uma chamada de setValues) em vez de appendRow por linha, mais rápido pra
// importações de dezenas de imóveis.
//
// Numeração RC-NNNNN: o maior número já usado é lido UMA VEZ (sob lock) antes
// do loop, e cada linha do lote pega proximoNum++ localmente — gerar chamando
// "próximo código disponível" dentro do .map() (reescaneando a planilha a
// cada linha) dava o MESMO código pra todo o lote, porque nenhuma linha nova
// tinha sido gravada ainda quando a linha seguinte perguntava "qual o maior
// número atual" (bug encontrado no smoke test: 3 imóveis importados, todos
// com RC-00001).
function importarRevendasConstrutoras_(dados) {
  var imoveis = (dados && dados.imoveis) || [];
  if (!imoveis.length) return { ok: false, erro: 'nenhum imovel informado' };

  // Construtora vem uma vez só por importação (o lote inteiro colado costuma
  // ser da mesma construtora parceira, ex: "CITY") — aplicada em toda linha
  // do lote, a não ser que a própria linha já traga uma (não usado pelo
  // parser atual, mas deixa a porta aberta pra um futuro CSV com coluna própria).
  var construtoraLote = String((dados && dados.construtora) || '').trim();

  var aba   = obterAbaRevendasConstrutoras_();
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var lr     = aba.getLastRow();
    var maxNum = 0;
    if (lr >= 2) {
      var idxId = CABECALHO_REVENDAS_CONSTRUTORAS.indexOf('idImovel') + 1;
      var vals  = aba.getRange(2, idxId, lr - 1, 1).getValues().flat();
      vals.forEach(function(v) {
        var m = String(v || '').match(/(\d+)$/);
        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      });
    }
    var proximoNum = maxNum + 1;

    var linhas = imoveis.map(function(imo) {
      var id = 'RC-' + String(proximoNum++).padStart(5, '0');
      return CABECALHO_REVENDAS_CONSTRUTORAS.map(function(col) {
        if (col === 'dataCadastro') return agora;
        if (col === 'idImovel')     return id;
        if (col === 'construtora') return imo.construtora || construtoraLote;
        if (col === 'status')      return STATUS_REVENDA_CONSTRUTORA_PADRAO;
        return imo[col] !== undefined ? imo[col] : '';
      });
    });

    aba.getRange(aba.getLastRow() + 1, 1, linhas.length, CABECALHO_REVENDAS_CONSTRUTORAS.length).setValues(linhas);
    return { ok: true, importados: linhas.length };
  } finally {
    lock.releaseLock();
  }
}

function listarRevendasConstrutoras_() {
  try {
    var aba = obterAbaRevendasConstrutoras_();
    var lr  = aba.getLastRow();
    if (lr < 2) return { imoveis: [] };
    var dados = aba.getRange(2, 1, lr - 1, CABECALHO_REVENDAS_CONSTRUTORAS.length).getValues();
    var imoveis = [];
    for (var i = 0; i < dados.length; i++) {
      if (!dados[i][0]) continue; // linha vazia
      var obj = { _linha: i + 2 };
      CABECALHO_REVENDAS_CONSTRUTORAS.forEach(function(col, j) { obj[col] = dados[i][j]; });
      // Dias desde a importação — usado no front pra destacar em vermelho
      // cadastro com mais de 45 dias (ver renderListaRC em revendas-construtoras.html).
      obj.diasDesdeCadastro = diasDesdeData_(obj.dataCadastro);
      // Linha antiga sem "status" gravado (importada antes desse campo existir)
      // conta como IMPORTADA — mesmo estágio inicial de uma importação nova.
      obj.status = String(obj.status || '').trim().toUpperCase() || STATUS_REVENDA_CONSTRUTORA_PADRAO;
      imoveis.push(obj);
    }
    return { imoveis: imoveis };
  } catch(e) {
    return { imoveis: [], erro: e.message };
  }
}

function excluirRevendaConstrutora_(dados) {
  var lin = parseInt(dados && dados._linha);
  if (!lin) return { ok: false, erro: '_linha obrigatoria' };
  var aba = obterAbaRevendasConstrutoras_();
  if (lin < 2 || lin > aba.getLastRow()) return { ok: false, erro: 'linha invalida' };
  aba.deleteRow(lin);
  return { ok: true };
}

// "Excluir todos" só apaga imóveis no estágio inicial (IMPORTADA) — uma vez
// que o usuário mudou o status manualmente (Válida/Potencial/Oportunidade),
// esse imóvel só pode ser removido individualmente, na lista da construtora
// (ver excluirRevendaConstrutora_). Isso também explica por que um mesmo
// imóvel pode reaparecer como IMPORTADA numa reimportação futura: a linha
// "Válida" antiga nunca foi apagada, só deixou de ser contada aqui.
function excluirTodosRevendasConstrutora_(dados) {
  var construtora = String(dados && dados.construtora || '').trim();
  var alvoVazio = !!(dados && dados.semConstrutora);
  if (!construtora && !alvoVazio) return { ok: false, erro: 'construtora obrigatoria' };
  var nomeNorm = norm_(construtora);
  var aba = obterAbaRevendasConstrutoras_();
  var lr = aba.getLastRow();
  if (lr < 2) return { ok: true, removidas: 0 };
  var iConst  = CABECALHO_REVENDAS_CONSTRUTORAS.indexOf('construtora') + 1;
  var iStatus = CABECALHO_REVENDAS_CONSTRUTORAS.indexOf('status') + 1;
  var valsConst  = aba.getRange(2, iConst, lr - 1, 1).getValues();
  var valsStatus = aba.getRange(2, iStatus, lr - 1, 1).getValues();
  var linhas = [];
  for (var i = valsConst.length - 1; i >= 0; i--) {
    var status = String(valsStatus[i][0] || '').trim().toUpperCase() || STATUS_REVENDA_CONSTRUTORA_PADRAO;
    if (status !== STATUS_REVENDA_CONSTRUTORA_PADRAO) continue;
    if (norm_(valsConst[i][0]) === nomeNorm) linhas.push(i + 2);
  }
  for (var j = 0; j < linhas.length; j++) {
    aba.deleteRow(linhas[j]);
  }
  return { ok: true, removidas: linhas.length };
}

function atualizarStatusRevendaConstrutora_(dados) {
  var lin = parseInt(dados && dados._linha);
  var status = String(dados && dados.status || '').trim().toUpperCase();
  if (!lin) return { ok: false, erro: '_linha obrigatoria' };
  if (STATUS_REVENDA_CONSTRUTORA_VALIDOS.indexOf(status) === -1) return { ok: false, erro: 'status invalido' };
  var aba = obterAbaRevendasConstrutoras_();
  if (lin < 2 || lin > aba.getLastRow()) return { ok: false, erro: 'linha invalida' };
  var iStatus = CABECALHO_REVENDAS_CONSTRUTORAS.indexOf('status') + 1;
  aba.getRange(lin, iStatus, 1, 1).setValue(status);
  return { ok: true };
}

// Localiza a linha (1-based, com cabeçalho) de um imóvel pelo código
// idImovel (RC-NNNNN) — identificador estável, ao contrário de _linha
// (índice de posição, muda se outra linha for excluída antes dela).
// Usado pelos "Detalhes da visita" abertos a partir de um card de match
// (Contatos/Dashboard/Favoritos), onde só o código do imóvel sobrevive
// no MATCHES/FAVORITOS denormalizados — nunca o índice de linha original.
function encontrarLinhaRevendaConstrutoraPorCodigo_(aba, codigo) {
  var lr = aba.getLastRow();
  if (lr < 2) return -1;
  var iId  = CABECALHO_REVENDAS_CONSTRUTORAS.indexOf('idImovel') + 1;
  var vals = aba.getRange(2, iId, lr - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0] || '').trim() === codigo) return i + 2;
  }
  return -1;
}

// Busca "ao vivo" um imóvel específico pelo código — usada ao abrir o
// drawer de "Detalhes da visita", pra sempre carregar status/obs/link
// atuais em vez de confiar no que ficou congelado no MATCHES/FAVORITOS
// da última vez que o matching rodou (podem estar desatualizados,
// principalmente logo depois de o próprio usuário editar esses campos).
function buscarRevendaConstrutoraPorCodigo_(dados) {
  var codigo = String(dados && dados.idImovel || '').trim();
  if (!codigo) return { ok: false, erro: 'idImovel obrigatorio' };
  var imoveis = listarRevendasConstrutoras_().imoveis;
  for (var i = 0; i < imoveis.length; i++) {
    if (imoveis[i].idImovel === codigo) return { ok: true, imovel: imoveis[i] };
  }
  return { ok: false, erro: 'imovel nao encontrado' };
}

// Grava link de fotos/vídeo, observações e data da visita pra um imóvel —
// pensado pros estágios POTENCIAL/OPORTUNIDADE (pós-visita), mas não
// restringe por status: a interface é que só mostra o botão de editar
// nesses dois estágios, o backend só grava o que vier.
function atualizarDetalhesVisitaRevendaConstrutora_(dados) {
  var codigo = String(dados && dados.idImovel || '').trim();
  if (!codigo) return { ok: false, erro: 'idImovel obrigatorio' };
  var aba = obterAbaRevendasConstrutoras_();
  var lin = encontrarLinhaRevendaConstrutoraPorCodigo_(aba, codigo);
  if (lin === -1) return { ok: false, erro: 'imovel nao encontrado' };
  var iLink = CABECALHO_REVENDAS_CONSTRUTORAS.indexOf('linkFotos') + 1;
  aba.getRange(lin, iLink, 1, 3).setValues([[
    String(dados.linkFotos  || '').trim(),
    String(dados.obsVisita  || '').trim(),
    String(dados.dataVisita || '').trim()
  ]]);
  return { ok: true };
}

// Converte linha de REVENDAS_CONSTRUTORAS para o formato de produto do motor
// de matching — mesmo padrão de constutoraParaImovel_/lancamentoParaImovel_.
function revendaConstrutoraParaImovel_(row) {
  return {
    codigo:       row.idImovel      || '',
    tipo:         row.tipo          || '',
    bairro:       row.bairro        || '',
    condominio:   row.empreendimento|| '',
    quartos:      row.quartos       || '',
    suites:       row.suites        || '',
    vagas:        row.vagas         || '',
    areaUtil:     row.areaUtil      || '',
    areaTerr:     row.areaTerreno   || '',
    valorVenda:   row.valorVenda    || '',
    padrao:       '',
    estagio:      '',
    foto:         row.linkFotos    || '',
    urlSite:      '',
    construtora:  row.construtora  || '',
    statusRC:     row.status       || '',
    dataEntrega:  '',
    fonte:        'REVENDA_CONSTRUTORA'
  };
}

// ═══════════════════════════════════════════════════════════════
// CONSTRUTORAS PARCEIRAS — cadastro das construtoras que mandam revenda
// (aba "Cadastrar" em revendas-construtoras.html). Guarda dados gerais +
// contato do gerente comercial; o "total de imóveis" de cada uma é contado
// na hora, cruzando com REVENDAS_CONSTRUTORAS pelo campo "construtora"
// (texto livre, então a contagem é por igualdade normalizada — minúsculo +
// sem espaço nas pontas — pra "CITY" e "city " contarem juntos).
// ═══════════════════════════════════════════════════════════════

var CABECALHO_CONSTRUTORAS_PARCEIRAS = [
  'dataCadastro', 'idConstrutora', 'nome', 'gerenteComercial', 'fone', 'url', 'obs'
];

function obterAbaConstrutorasParceiras_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('CONSTRUTORAS_PARCEIRAS');
  if (!aba) {
    aba = ss.insertSheet('CONSTRUTORAS_PARCEIRAS');
    aba.appendRow(CABECALHO_CONSTRUTORAS_PARCEIRAS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_CONSTRUTORAS_PARCEIRAS.length)
       .setFontWeight('bold').setBackground('#1e2335').setFontColor('#e8ecf4');
  }
  return aba;
}

// Nome é a chave de dedup (uma construtora só deve existir uma vez) — se já
// existe um cadastro com o mesmo nome (comparação normalizada), atualiza em
// vez de duplicar, preservando idConstrutora e dataCadastro originais. Mesmo
// padrão de salvarLancamento_ (dedup por nome quando não vem um ID explícito).
function cadastrarConstrutoraParceira_(dados) {
  var nome = String((dados && dados.nome) || '').trim();
  if (!nome) return { ok: false, erro: 'nome obrigatorio' };

  var aba = obterAbaConstrutorasParceiras_();
  var lr  = aba.getLastRow();
  var nomeNorm = norm_(nome);
  var linhaExistente = -1;
  var idExistente = '';
  var dataCadExistente = '';

  if (lr >= 2) {
    var dadosAtuais = aba.getRange(2, 1, lr - 1, CABECALHO_CONSTRUTORAS_PARCEIRAS.length).getValues();
    var iNome = CABECALHO_CONSTRUTORAS_PARCEIRAS.indexOf('nome');
    for (var i = 0; i < dadosAtuais.length; i++) {
      if (norm_(dadosAtuais[i][iNome]) === nomeNorm) {
        linhaExistente   = i + 2;
        idExistente      = dadosAtuais[i][CABECALHO_CONSTRUTORAS_PARCEIRAS.indexOf('idConstrutora')];
        dataCadExistente = dadosAtuais[i][CABECALHO_CONSTRUTORAS_PARCEIRAS.indexOf('dataCadastro')];
        break;
      }
    }
  }

  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var id    = idExistente || proximoIdConstrutoraParceira_();

  var linha = CABECALHO_CONSTRUTORAS_PARCEIRAS.map(function(col) {
    if (col === 'dataCadastro')     return dataCadExistente || agora;
    if (col === 'idConstrutora')    return id;
    if (col === 'nome')             return nome;
    if (col === 'gerenteComercial') return String(dados.gerenteComercial || '').trim();
    if (col === 'fone')             return String(dados.fone || '').trim();
    if (col === 'url')              return String(dados.url || '').trim();
    if (col === 'obs')              return String(dados.obs || '').trim();
    return '';
  });

  if (linhaExistente > 0) {
    aba.getRange(linhaExistente, 1, 1, CABECALHO_CONSTRUTORAS_PARCEIRAS.length).setValues([linha]);
  } else {
    aba.appendRow(linha);
  }
  return { ok: true, idConstrutora: id, atualizado: linhaExistente > 0 };
}

function proximoIdConstrutoraParceira_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var aba    = obterAbaConstrutorasParceiras_();
    var lr     = aba.getLastRow();
    var maxNum = 0;
    if (lr >= 2) {
      var idxId = CABECALHO_CONSTRUTORAS_PARCEIRAS.indexOf('idConstrutora') + 1;
      var vals  = aba.getRange(2, idxId, lr - 1, 1).getValues().flat();
      vals.forEach(function(v) {
        var m = String(v || '').match(/(\d+)$/);
        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      });
    }
    return 'CP-' + String(maxNum + 1).padStart(5, '0');
  } finally {
    lock.releaseLock();
  }
}

function listarConstrutorasParceiras_() {
  try {
    // Contagem de imóveis por construtora (normalizado) — uma passada só na
    // aba REVENDAS_CONSTRUTORAS, reaproveitada pra todas as construtoras.
    // "Última atualização" = data da importação mais recente daquela
    // construtora (menor "dias desde", já que cada importação em lote grava
    // o mesmo dataCadastro pra todo o lote) — usada no front pra destacar em
    // vermelho quando passar de 45 dias sem reextração.
    //
    // semConstrutora: imóveis com a coluna "construtora" vazia — acontece com
    // lotes importados antes desse campo existir na aba Colar/Extrair. Sem
    // essa contagem, esses imóveis ficam invisíveis na UI (não aparecem no
    // total de nenhuma construtora registrada, e não tinham como ser vistos/
    // excluídos desde que a aba "Lista de Imóveis" foi removida). Calculada
    // ANTES do "if (lr < 2)" de baixo, que é só sobre a aba de construtoras
    // CADASTRADAS — precisa rodar mesmo se ainda não existir nenhuma.
    var imoveis = lerAba_('REVENDAS_CONSTRUTORAS');
    var contagem = {};
    var contagemStatus = {}; // key -> { IMPORTADA: N, VALIDA: N, POTENCIAL: N, OPORTUNIDADE: N }
    var ultimaAtualizacao = {};
    var semConstrutora = 0;
    var semConstrutoraStatus = {};
    imoveis.forEach(function(r) {
      var status = String(r.status || '').trim().toUpperCase() || STATUS_REVENDA_CONSTRUTORA_PADRAO;
      var key = norm_(r.construtora);
      if (!key) {
        semConstrutora++;
        semConstrutoraStatus[status] = (semConstrutoraStatus[status] || 0) + 1;
        return;
      }
      contagem[key] = (contagem[key] || 0) + 1;
      if (!contagemStatus[key]) contagemStatus[key] = {};
      contagemStatus[key][status] = (contagemStatus[key][status] || 0) + 1;
      var dias = diasDesdeData_(r.dataCadastro);
      if (dias !== null && (!(key in ultimaAtualizacao) || dias < ultimaAtualizacao[key].dias)) {
        ultimaAtualizacao[key] = { data: r.dataCadastro, dias: dias };
      }
    });

    var aba = obterAbaConstrutorasParceiras_();
    var lr  = aba.getLastRow();
    if (lr < 2) return { construtoras: [], semConstrutora: semConstrutora, semConstrutoraStatus: semConstrutoraStatus };
    var dados = aba.getRange(2, 1, lr - 1, CABECALHO_CONSTRUTORAS_PARCEIRAS.length).getValues();

    var construtoras = [];
    for (var i = 0; i < dados.length; i++) {
      if (!dados[i][0]) continue;
      var obj = { _linha: i + 2 };
      CABECALHO_CONSTRUTORAS_PARCEIRAS.forEach(function(col, j) { obj[col] = dados[i][j]; });
      var key      = norm_(obj.nome);
      var ua       = ultimaAtualizacao[key];
      obj.totalImoveis              = contagem[key] || 0;
      obj.contagemStatus            = contagemStatus[key] || {};
      obj.ultimaAtualizacao         = ua ? ua.data : '';
      obj.diasDesdeUltimaAtualizacao = ua ? ua.dias : null;
      construtoras.push(obj);
    }
    return { construtoras: construtoras, semConstrutora: semConstrutora, semConstrutoraStatus: semConstrutoraStatus };
  } catch(e) {
    return { construtoras: [], semConstrutora: 0, erro: e.message };
  }
}

function excluirConstrutoraParceira_(dados) {
  var lin = parseInt(dados && dados._linha);
  if (!lin) return { ok: false, erro: '_linha obrigatoria' };
  var aba = obterAbaConstrutorasParceiras_();
  if (lin < 2 || lin > aba.getLastRow()) return { ok: false, erro: 'linha invalida' };
  aba.deleteRow(lin);
  return { ok: true };
}

// ═══════════════════════════════════════════════════════════════
// STATUS ATIVO/EXCLUÍDO — rastreamento de status por imóvel
// ═══════════════════════════════════════════════════════════════
// LANCAMENTOS: coluna statusAtivo na própria aba (gerenciada).
// REVENDA/CONSTRUTORA: aba auxiliar REVENDA_STATUS (sync limpa REVENDA).
// ═══════════════════════════════════════════════════════════════

var CABECALHO_REVENDA_STATUS = ['codigo', 'fonte', 'statusAtivo', 'dataStatus'];

function obterAbaRevendaStatus_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('REVENDA_STATUS');
  if (!aba) {
    aba = ss.insertSheet('REVENDA_STATUS');
    aba.appendRow(CABECALHO_REVENDA_STATUS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_REVENDA_STATUS.length)
       .setFontWeight('bold').setBackground('#1e2335').setFontColor('#e8ecf4');
  }
  return aba;
}

// Retorna mapa { 'codigo': 'Ativo'|'Excluído' } para REVENDA/CONSTRUTORA.
function getStatusMapRevenda_() {
  var aba = obterAbaRevendaStatus_();
  var lr  = aba.getLastRow();
  var mapa = {};
  if (lr < 2) return mapa;
  var rows = aba.getRange(2, 1, lr - 1, 3).getValues(); // codigo, fonte, statusAtivo
  rows.forEach(function(r) { if (r[0]) mapa[String(r[0])] = r[2] || 'Ativo'; });
  return mapa;
}

// Remove o(s) perfil(is) de vendedor vinculado(s) a um imóvel excluído --
// sem isso, um cadastro novo que reaproveita o mesmo código (idLancamento
// reaproveitado pelo dedup por nome de salvarLancamento_, ou o mesmo código
// de revenda recadastrado) "herdava" em silêncio a nota/urgência de um
// vendedor de um anúncio que já tinha sido excluído -- confirmado pelo
// usuário: excluiu um lançamento, recadastrou com o mesmo nome, o perfil de
// vendedor antigo voltou a aparecer no card sozinho. Chamada só quando
// statusAtivo vira 'Excluído' (nunca em Ativo/outros status).
function removerPerfilVendedor_(codigo, origemImovel) {
  if (!codigo) return;
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('VENDEDORES_PERFIL');
  if (!aba) return;
  var lr = aba.getLastRow();
  if (lr < 2) return;
  var dados = aba.getRange(2, 1, lr - 1, 2).getValues(); // codigo, origemImovel
  for (var i = dados.length - 1; i >= 0; i--) {
    if (String(dados[i][0]) === String(codigo) && String(dados[i][1]) === String(origemImovel)) {
      aba.deleteRow(i + 2);
    }
  }
}

// Atualiza statusAtivo de um imóvel (LANCAMENTO ou REVENDA/CONSTRUTORA).
function setStatusImovel_(d) {
  var statusAtivo = d.statusAtivo || 'Ativo';
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  if (d.fonte === 'LANCAMENTO') {
    // LANCAMENTOS: atualiza a coluna statusAtivo de cada linha do empreendimento
    var aba = obterAbaLancamentos_();
    var lr  = aba.getLastRow();
    if (lr < 2) return { ok: true };
    var colNum = CABECALHO_LANCAMENTOS.indexOf('statusAtivo') + 1;
    if (colNum <= 0) return { ok: false, erro: 'coluna statusAtivo nao encontrada no cabecalho' };
    var ids   = aba.getRange(2, 1, lr - 1, 1).getValues().flat();
    var nomes = aba.getRange(2, 2, lr - 1, 1).getValues().flat();
    var idAlvo   = String(d.codigo || d.idLancamento || '');
    var nomeAlvo = String(d.nomeEmpreendimento || '').toLowerCase().trim();
    for (var i = 0; i < ids.length; i++) {
      var bate = idAlvo ? (String(ids[i]) === idAlvo) : (String(nomes[i] || '').toLowerCase().trim() === nomeAlvo);
      if (bate) {
        aba.getRange(i + 2, colNum).setValue(statusAtivo);
        if (statusAtivo === 'Excluído' && !idAlvo) idAlvo = String(ids[i]); // achado só pelo nome
      }
    }
    if (statusAtivo === 'Excluído') removerPerfilVendedor_(idAlvo, 'LANCAMENTOS');
    return { ok: true };
  }

  // REVENDA / CONSTRUTORA-APARTAMENTOS → aba REVENDA_STATUS
  var codigo = String(d.codigo || '');
  if (!codigo) return { ok: false, erro: 'codigo ausente' };
  var fonte  = d.fonte || 'REVENDA';
  if (statusAtivo === 'Excluído') removerPerfilVendedor_(codigo, fonteParaOrigemImovel_(fonte));
  var aba    = obterAbaRevendaStatus_();
  var lr     = aba.getLastRow();
  if (lr >= 2) {
    var existentes = aba.getRange(2, 1, lr - 1, 2).getValues();
    for (var i = 0; i < existentes.length; i++) {
      if (String(existentes[i][0]) === codigo && String(existentes[i][1]) === fonte) {
        aba.getRange(i + 2, 3).setValue(statusAtivo);
        aba.getRange(i + 2, 4).setValue(agora);
        return { ok: true };
      }
    }
  }
  aba.appendRow([codigo, fonte, statusAtivo, agora]);
  return { ok: true };
}

// ═══════════════════════════════════════════════════════════════
// MÓDULO LINKS ÚTEIS — atalhos administrativos cadastrados na aba ADM
// (dashboard.html, aba "Links Úteis") — ferramentas/painéis externos que o
// corretor usa com frequência e não quer procurar de novo toda vez.
// ═══════════════════════════════════════════════════════════════

var CABECALHO_LINKS_UTEIS = ['idLink', 'nome', 'url', 'obs', 'dataCadastro'];

function obterAbaLinksUteis_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('LINKS_UTEIS');
  if (!aba) {
    aba = ss.insertSheet('LINKS_UTEIS');
    aba.appendRow(CABECALHO_LINKS_UTEIS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_LINKS_UTEIS.length)
       .setFontWeight('bold')
       .setBackground('#1e2335')
       .setFontColor('#e8ecf4');
  }
  return aba;
}

function listarLinksUteis_() {
  try {
    var aba = obterAbaLinksUteis_();
    var lr  = aba.getLastRow();
    if (lr < 2) return { links: [] };
    var dados = aba.getRange(2, 1, lr - 1, CABECALHO_LINKS_UTEIS.length).getValues();
    var links = dados
      .filter(function(r) { return r[0]; })
      .map(function(r) {
        var obj = {};
        CABECALHO_LINKS_UTEIS.forEach(function(col, i) { obj[col] = r[i]; });
        return obj;
      });
    return { links: links };
  } catch(e) {
    return { links: [], erro: e.message };
  }
}

function salvarLinkUtil_(dados) {
  if (!dados || !dados.nome || !dados.url) return { ok: false, erro: 'nome e url são obrigatórios' };
  try {
    var aba   = obterAbaLinksUteis_();
    var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

    // Com idLink → edição de um link já cadastrado (atualiza a linha existente
    // em vez de duplicar); sem idLink → cadastro novo (mesmo comportamento de
    // sempre). dataCadastro original é preservada na edição.
    if (dados.idLink) {
      var lr  = aba.getLastRow();
      var ids = lr >= 2 ? aba.getRange(2, 1, lr - 1, 1).getValues().flat() : [];
      var idx = ids.indexOf(dados.idLink);
      if (idx >= 0) {
        var linha = idx + 2;
        var idxDataCad = CABECALHO_LINKS_UTEIS.indexOf('dataCadastro') + 1;
        var dataCadastroAtual = aba.getRange(linha, idxDataCad).getValue();
        aba.getRange(linha, 1, 1, CABECALHO_LINKS_UTEIS.length)
           .setValues([[dados.idLink, dados.nome, dados.url, dados.obs || '', dataCadastroAtual || agora]]);
        return { ok: true };
      }
    }

    aba.appendRow([Utilities.getUuid(), dados.nome, dados.url, dados.obs || '', agora]);
    return { ok: true };
  } catch(e) {
    return { ok: false, erro: e.message };
  }
}

function excluirLinkUtil_(dados) {
  if (!dados || !dados.idLink) return { ok: false, erro: 'idLink obrigatório' };
  try {
    var aba = obterAbaLinksUteis_();
    var lr  = aba.getLastRow();
    if (lr < 2) return { ok: true };
    var ids = aba.getRange(2, 1, lr - 1, 1).getValues().flat();
    var idx = ids.indexOf(dados.idLink);
    if (idx >= 0) aba.deleteRow(idx + 2);
    return { ok: true };
  } catch(e) {
    return { ok: false, erro: e.message };
  }
}

// ═══════════════════════════════════════════════════════════════
// MÓDULO BASEIMOB — funil externo de captação de leads (tráfego pago)
// ═══════════════════════════════════════════════════════════════
// Sistema separado do Base Inteligente: público externo (anúncios), abas
// próprias (LEADS_LANCAMENTOS/INTERESSES), NUNCA grava em CONTATOS. Só lê
// LANCAMENTOS (mesma aba do Base Inteligente) pra popular os cards.
// Ver baseimob-landing.html e baseimob-total.html.

// ── LEADS_IMOBZI — leads captados via webhook Imobzi ──────────────────────────
var CABECALHO_LEADS_IMOBZI = [
  'dataCadastro', 'nome', 'email', 'telefone',
  'codigoImovel', 'nomeImovel', 'precoImovel', 'tipoImovel',
  'bairro', 'finalidade', 'mensagem',
  'pipeline', 'statusBase', 'idClienteBase',
  'canal', 'obs', 'idLeadImobzi'
];

var CABECALHO_LEADS_LANCAMENTOS = [
  'dataCadastro', 'email', 'nome', 'telefone',
  'finalidade', 'quartos', 'precoLimite', 'margem',
  'pagamento', 'diferenciais', 'urgencia',
  'qtdEncontrados', 'canal', 'tipo_contato', 'score',
  'tags', 'obs', 'idCliente',
  // gclid/utmCampaign -- adicionados pro projeto de integração com Google
  // Ads (pedido explícito do usuário). Vão no FIM do array pelo motivo de
  // sempre: essa aba não tem uma função de migração de cabeçalho própria
  // ainda, então colunas novas precisam ficar no final pra não desalinhar
  // dado já gravado. Só são preenchidos na CRIAÇÃO do lead (ver
  // salvarInteresse_) -- de propósito: gclid deve refletir o clique
  // ORIGINAL que trouxe o cliente, nunca uma visita de retorno depois.
  'gclid', 'utmCampaign',
  // qualificado/dataQualificacao -- Fase 4 do projeto Google Ads (pedido
  // explícito do usuário): marcado só quando o corretor clica "Qualificado"
  // no card do lead (qualificarLeadBaseimob_), nunca automático. Ver
  // também a aba "Conversoes" na planilha separada de métricas
  // (SHEET_ID_ADS_METRICAS_), onde a conversão de fato sobe pro Ads.
  'qualificado', 'dataQualificacao',
  // convertido/dataConversaoVenda -- Fase 6 do projeto Google Ads (pedido
  // explícito do usuário, já deixado pronto): marcado só quando o
  // corretor clica "Convertido em Venda" (converterLeadVendaBaseimob_),
  // fase mais avançada que "qualificado" (venda de verdade, não só lead
  // bom). Mesma aba "Conversoes" recebe essa conversão também, com nome
  // diferente (NOME_CONVERSAO_VENDA_).
  'convertido', 'dataConversaoVenda',
  // utmSource/utmMedium -- pedido explícito do usuário: mostrar TODAS as
  // UTMs de origem no card do lead (BaseImob), não só utmCampaign. Mesmo
  // motivo/mesma ressalva do gclid: só gravado na CRIAÇÃO do lead.
  'utmSource', 'utmMedium',
];

var CABECALHO_INTERESSES = [
  'dataCadastro', 'idCliente', 'email', 'nome', 'telefone',
  'qtdInteresse', 'idsInteresse', 'tags',
  'canal', 'tipo_contato', 'score',
  'gclid', 'utmCampaign', 'utmSource', 'utmMedium',
];

// FUNIL_EVENTOS_APP — log de eventos de transição de etapa do App
// Lançamentos, uma linha por evento (beacon disparado a cada troca de
// step + no beforeunload se abandonar). Pedido explícito do usuário: sem
// isso, uma sessão que desiste no meio do funil não deixava rastro nenhum
// (o payload do lead só é enviado em submeter(), na confirmação final).
// Cada linha carrega etapaChegada (pra onde foi) E etapaSaida/tempoMsEtapaSaida
// (de onde veio + quanto tempo ficou lá) -- dá pra calcular reach/dropout E
// tempo médio por etapa da MESMA fonte, cruzando com utmSource/dispositivo,
// sem depender de o lead ter completado o funil (ver listarEstatisticasFunil_,
// listarSegmentosComportamentais_ e montarBlocoAbandonoEmail_, que agora
// usam essa aba como fonte única de verdade pro comportamento agregado).
var CABECALHO_FUNIL_EVENTOS_ = [
  'dataHora', 'sessionId', 'etapaChegada', 'etapaSaida', 'tempoMsEtapaSaida',
  'abandonou', 'canal', 'utmSource', 'dispositivo',
  // comportamental v2 (rich por etapa) — preenchido a partir de 2026-08-13
  'capaPreco', 'precoAlvo', 'areaMin', 'areaMax', 'areaE2', 'objetivo', 'padroes', 'situacoes', 'voltou', 'numClique',
  // v2.1 — utm_medium como "região" (nome da região alvo da campanha)
  'utmMedium',
  // v2.2 — utm_campaign adicionado aqui pra ser fonte secundária de atribuição
  // de campanha: quando a sessão não tem entrada em ACESSOS_APP (usuário abandonou
  // antes de clicar em Continuar na capa), esse campo evita o fallback '(direto)'.
  'utmCampaign',
  // v2.3 — utm_content (criativo/variante do anúncio, {creative} no Google Ads)
  'utmContent',
];

// MIX_SEGMENTOS_PUBLICADOS — snapshot do mix de 7 papéis (ISCA/ALVO_1-3/
// ANCORA_SUP/ANCORA_INF/COMPLEMENTAR) que o corretor "publica" a partir de
// estrategias.html pra cada Segmento (Padrão+Faixa). O GAS NÃO reimplementa
// Score de Tração/Similaridade/Modelos Vendedores (isso continua vivendo só
// no front-end, ainda em validação) — ele só lê o resultado já calculado e
// publicado aqui, junto com a faixa de preço (min/max) que esse segmento
// representava NO MOMENTO da publicação. Guardar o min/max junto evita ter
// que recalcular os cortes de percentil no servidor pra decidir "que faixa
// de preço é essa" — casar um cliente do app novo com um segmento é só
// comparar o preço dele contra esse intervalo já congelado. Upsert por
// segmentoId+situacao: cada publicação SUBSTITUI a anterior do mesmo
// segmento (não acumula histórico).
var CABECALHO_MIX_SEGMENTOS = [
  'segmentoId', 'padrao', 'situacao', 'faixaPrecoMin', 'faixaPrecoMax',
  'dataPublicacao',
  'isca_id', 'alvo1_id', 'alvo2_id', 'alvo3_id',
  'ancoraSup_id', 'ancoraInf_id', 'complementar_id',
];

// FAVORITOS — imóveis que o corretor marcou como favorito pra um cliente
// específico, na página de ofertas (drawer do dashboard). Dados do imóvel
// vêm denormalizados (mesmos campos imo* de MATCHES) porque a aba MATCHES é
// TOTALMENTE reescrita a cada rodarMatching() — guardar só uma referência
// (idCliente + imoCodigo) perderia a foto/preço/local assim que o matching
// rodasse de novo. Cada linha é auto-contida, sobrevive independente do
// recálculo de matching.
var CABECALHO_FAVORITOS = [
  'idCliente', 'cliNome',
  'imoCodigo', 'fonte', 'imoTipo', 'imoBairro', 'imoCondominio', 'imoEndereco',
  'imoQuartos', 'imoSuites', 'imoVagas', 'imoAreaUtil',
  'imoValorVenda', 'imoPadrao', 'imoEstagio', 'imoFoto', 'imoUrl',
  'imoConstrutora', 'imoEntrega',
  'dataFavoritado', 'imoStatusRC'
];

function obterAbaFavoritos_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('FAVORITOS');
  var cab = CABECALHO_FAVORITOS;
  var nCols = cab.length;
  if (!aba) {
    aba = ss.insertSheet('FAVORITOS');
    aba.setTabColor('#f5a623');
    aba.appendRow(cab);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, nCols)
       .setFontWeight('bold').setBackground('#f5a623').setFontColor('#1a1a2e');
  } else {
    // Mesma autocorreção de cabeçalho de obterAbaRevendasConstrutoras_ —
    // FAVORITOS só cresce por appendRow posicional, então a linha 1 fica
    // desatualizada quando um campo novo é adicionado a CABECALHO_FAVORITOS
    // depois da aba já existir. Leitura/escrita aqui são todas por posição
    // (não pelo nome do cabeçalho), então isso é só cosmético — mas mantém
    // a planilha legível pra quem abre direto no Google Sheets.
    var headerAtual = aba.getRange(1, 1, 1, nCols).getValues()[0];
    if (headerAtual.join('|') !== cab.join('|')) {
      if (aba.getLastColumn() < nCols) aba.insertColumnsAfter(aba.getLastColumn(), nCols - aba.getLastColumn());
      aba.getRange(1, 1, 1, nCols).setValues([cab]);
      aba.getRange(1, 1, 1, nCols)
         .setFontWeight('bold').setBackground('#f5a623').setFontColor('#1a1a2e');
    }
  }
  return aba;
}

// Toggle: se o par (idCliente + imoCodigo + fonte) já existe, remove
// (desfavoritar); senão, adiciona (favoritar). d traz os campos imo* já
// carregados no drawer (vindos de matches_cliente) — evita ter que rebuscar
// o imóvel em REVENDA/LANCAMENTOS/CONSTRUTORA só pra favoritar.
// Retorna o número da linha (1-based, com cabeçalho) de um favorito
// existente, ou -1 se não encontrado. Compartilhado por toggleFavorito_() e
// adicionarFavorito_() pra não duplicar a busca.
function encontrarLinhaFavorito_(aba, idCliente, imoCodigo, fonte) {
  var lr = aba.getLastRow();
  if (lr < 2) return -1;
  var idxId  = CABECALHO_FAVORITOS.indexOf('idCliente');
  var idxCod = CABECALHO_FAVORITOS.indexOf('imoCodigo');
  var idxFon = CABECALHO_FAVORITOS.indexOf('fonte');
  var dados  = aba.getRange(2, 1, lr - 1, CABECALHO_FAVORITOS.length).getValues();
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][idxId]) === idCliente &&
        String(dados[i][idxCod]) === imoCodigo &&
        String(dados[i][idxFon]) === fonte) {
      return i + 2;
    }
  }
  return -1;
}

function toggleFavorito_(d) {
  d = d || {};
  var idCliente = String(d.idCliente || '').trim();
  var imoCodigo = String(d.imoCodigo || '').trim();
  var fonte     = String(d.fonte || '').trim();
  if (!idCliente || !imoCodigo) return { status: 'erro', motivo: 'idCliente e imoCodigo obrigatorios' };

  var aba = obterAbaFavoritos_();
  var linhaExistente = encontrarLinhaFavorito_(aba, idCliente, imoCodigo, fonte);
  if (linhaExistente > 0) {
    aba.deleteRow(linhaExistente);
    return { status: 'removido' };
  }

  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var linha = CABECALHO_FAVORITOS.map(function(col) {
    if (col === 'idCliente') return idCliente;
    if (col === 'fonte')     return fonte;
    if (col === 'dataFavoritado') return agora;
    return d[col] !== undefined ? d[col] : '';
  });
  aba.appendRow(linha);
  return { status: 'adicionado' };
}

// Diferente de toggleFavorito_: NUNCA remove — só adiciona se ainda não
// existir. Usada em ações em lote (ex: favoritar vários imóveis marcados na
// Busca Aberta pra um cliente de uma vez), onde um toggle acidental
// removeria um favorito que o cliente já tinha antes da ação em lote.
function adicionarFavorito_(d) {
  d = d || {};
  var idCliente = String(d.idCliente || '').trim();
  var imoCodigo = String(d.imoCodigo || '').trim();
  var fonte     = String(d.fonte || '').trim();
  if (!idCliente || !imoCodigo) return { status: 'erro', motivo: 'idCliente e imoCodigo obrigatorios' };

  var aba = obterAbaFavoritos_();
  if (encontrarLinhaFavorito_(aba, idCliente, imoCodigo, fonte) > 0) {
    return { status: 'ja_existia' };
  }

  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var linha = CABECALHO_FAVORITOS.map(function(col) {
    if (col === 'idCliente') return idCliente;
    if (col === 'fonte')     return fonte;
    if (col === 'dataFavoritado') return agora;
    return d[col] !== undefined ? d[col] : '';
  });
  aba.appendRow(linha);
  return { status: 'adicionado' };
}

function listarFavoritos_(idCliente) {
  idCliente = String(idCliente || '').trim();
  if (!idCliente) return [];
  var aba = obterAbaFavoritos_();
  var lr  = aba.getLastRow();
  if (lr < 2) return [];
  var idxId = CABECALHO_FAVORITOS.indexOf('idCliente');
  var dados = aba.getRange(2, 1, lr - 1, CABECALHO_FAVORITOS.length).getValues();
  var res = [];
  dados.forEach(function(row, i) {
    if (String(row[idxId]) === idCliente) {
      var obj = { _linha: i + 2 };
      CABECALHO_FAVORITOS.forEach(function(col, j) { obj[col] = row[j]; });
      res.push(obj);
    }
  });
  return res;
}

// Ranking de imóveis por total de favoritos (1º critério) e, empatado,
// pelo melhor scoreMatch já visto pra esse imóvel em qualquer cliente (2º
// critério) — usado no dashboard, seção "Top favoritos". Pra cada imóvel do
// ranking, também devolve a lista de clientes que favoritaram, ordenada
// pelo score ATUAL do cliente (busca ao vivo em CONTATOS, não confia no
// que ficou congelado em FAVORITOS/MATCHES da última vez que rodaram).
function listarTopFavoritos_() {
  try {
    var aba = obterAbaFavoritos_();
    var lr  = aba.getLastRow();
    if (lr < 2) return { imoveis: [] };
    var dados = aba.getRange(2, 1, lr - 1, CABECALHO_FAVORITOS.length).getValues();

    var grupos = {};
    for (var i = 0; i < dados.length; i++) {
      var obj = {};
      CABECALHO_FAVORITOS.forEach(function(col, j) { obj[col] = dados[i][j]; });
      if (!obj.imoCodigo) continue;
      var key = (obj.fonte || '') + '|' + obj.imoCodigo;
      if (!grupos[key]) {
        grupos[key] = {
          imoCodigo: obj.imoCodigo, fonte: obj.fonte || '',
          imoTipo: obj.imoTipo || '', imoBairro: obj.imoBairro || '', imoCondominio: obj.imoCondominio || '',
          imoEndereco: obj.imoEndereco || '', imoQuartos: obj.imoQuartos || '', imoSuites: obj.imoSuites || '',
          imoVagas: obj.imoVagas || '', imoAreaUtil: obj.imoAreaUtil || '', imoValorVenda: obj.imoValorVenda || '',
          imoPadrao: obj.imoPadrao || '', imoEstagio: obj.imoEstagio || '', imoFoto: obj.imoFoto || '',
          imoUrl: obj.imoUrl || '', imoConstrutora: obj.imoConstrutora || '', imoEntrega: obj.imoEntrega || '',
          imoStatusRC: obj.imoStatusRC || '',
          clientes: []
        };
      }
      grupos[key].clientes.push({ idCliente: obj.idCliente, nome: obj.cliNome || '' });
    }

    var contatos = lerAba_('CONTATOS');
    var scorePorCliente = {};
    contatos.forEach(function(c) {
      if (c.idCliente) scorePorCliente[c.idCliente] = parseInt(c.score) || 0;
    });

    var ss   = SpreadsheetApp.openById(SHEET_ID);
    var abaM = ss.getSheetByName('MATCHES');
    var melhorScorePorImovel = {};
    if (abaM) {
      var lrM = abaM.getLastRow();
      if (lrM >= 2) {
        var dadosM  = abaM.getRange(1, 1, lrM, CABECALHO_MATCHES.length).getValues();
        var cabM    = dadosM[0];
        var iCod    = cabM.indexOf('imoCodigo');
        var iFonte  = cabM.indexOf('fonte');
        var iScore  = cabM.indexOf('scoreMatch');
        for (var k = 1; k < dadosM.length; k++) {
          var keyM = (dadosM[k][iFonte] || '') + '|' + dadosM[k][iCod];
          var scM  = parseInt(dadosM[k][iScore]) || 0;
          if (!(keyM in melhorScorePorImovel) || scM > melhorScorePorImovel[keyM]) melhorScorePorImovel[keyM] = scM;
        }
      }
    }

    var lista = Object.keys(grupos).map(function(key) {
      var g = grupos[key];
      g.totalFavoritos = g.clientes.length;
      g.melhorScore = melhorScorePorImovel[key] || 0;
      g.clientes = g.clientes.map(function(cl) {
        return { idCliente: cl.idCliente, nome: cl.nome, score: scorePorCliente[cl.idCliente] || 0 };
      }).sort(function(a, b) { return b.score - a.score; });
      return g;
    });

    lista.sort(function(a, b) {
      if (b.totalFavoritos !== a.totalFavoritos) return b.totalFavoritos - a.totalFavoritos;
      return b.melhorScore - a.melhorScore;
    });

    return { imoveis: lista.slice(0, 15) };
  } catch(e) {
    return { imoveis: [], erro: e.message };
  }
}

// ═══════════════════════════════════════════════════════════════
// AÇÕES PLANEJADAS — histórico completo (etapa 7: relacionamento)
// ═══════════════════════════════════════════════════════════════
// Diferente de CONTATOS.proximaAcao/proximaAcaoData (que só guarda "a ação
// atual", sobrescrita a cada edição), esta aba é um LOG: cada vez que o
// corretor define/troca a próxima ação planejada de um cliente, uma linha
// NOVA é adicionada aqui, permanentemente — nunca sobrescrita. "Desativar"
// só muda o status pra 'Inativa' (some do card do Dashboard, que só conta
// status='Ativa'), sem apagar a linha — o histórico completo continua
// visível na ficha do cliente.
var CABECALHO_ACOES_PLANEJADAS = ['idCliente', 'cliNome', 'telefone', 'acao', 'dataPlanejada', 'dataCriacao', 'status'];

function obterAbaAcoesPlanejadas_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('ACOES_PLANEJADAS');
  if (!aba) {
    aba = ss.insertSheet('ACOES_PLANEJADAS');
    aba.setTabColor('#00d4aa');
    aba.appendRow(CABECALHO_ACOES_PLANEJADAS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_ACOES_PLANEJADAS.length)
       .setFontWeight('bold').setBackground('#00d4aa').setFontColor('#0f1117');
  }
  return aba;
}

// Registra uma nova ação planejada no histórico — chamado por salvar()/
// atualizar() quando o campo proximaAcaoData muda (ver lá). Não faz nada se
// não houver data (não tem sentido logar "próxima ação" sem quando).
function registrarAcaoPlanejada_(d) {
  d = d || {};
  var idCliente = String(d.idCliente || '').trim();
  if (!idCliente || !d.dataPlanejada) return;
  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  obterAbaAcoesPlanejadas_().appendRow([
    idCliente, d.cliNome || '', d.telefone || '', d.acao || '', d.dataPlanejada, agora, 'Ativa'
  ]);
}

// Histórico completo de um cliente, mais novo primeiro. A ordem de inserção
// já é cronológica (sempre appendRow) — inverter o array basta, sem precisar
// comparar/parsear datas.
function listarAcoesPlanejadas_(idCliente) {
  idCliente = String(idCliente || '').trim();
  if (!idCliente) return [];
  var aba = obterAbaAcoesPlanejadas_();
  var lr  = aba.getLastRow();
  if (lr < 2) return [];
  var idxId = CABECALHO_ACOES_PLANEJADAS.indexOf('idCliente');
  var dados = aba.getRange(2, 1, lr - 1, CABECALHO_ACOES_PLANEJADAS.length).getValues();
  var res = [];
  dados.forEach(function(row, i) {
    if (String(row[idxId]) !== idCliente) return;
    var obj = { _linha: i + 2 };
    CABECALHO_ACOES_PLANEJADAS.forEach(function(col, j) { obj[col] = row[j]; });
    res.push(obj);
  });
  res.reverse();
  return res;
}

// "Desativar/excluir" pro card do Dashboard não conta mais essa ação — a
// linha continua existindo pra sempre no histórico da ficha do cliente.
function desativarAcaoPlanejada_(d) {
  var lin = parseInt(d && d._linha);
  if (!lin || lin < 2) return { status: 'erro', motivo: 'linha invalida' };
  var aba = obterAbaAcoesPlanejadas_();
  var iStatus = CABECALHO_ACOES_PLANEJADAS.indexOf('status');
  aba.getRange(lin, iStatus + 1).setValue('Inativa');
  return { status: 'ok' };
}

// ── LEADS_LP_EXTERNAS — leads de landing pages avulsas (imóveis fora do ────
// catálogo de lançamentos, ex: venda de ativo comercial pra cliente externo
// como a Lídder Imobiliária). Propositalmente genérica/desacoplada do schema
// de LEADS_LANCAMENTOS (que é específico do funil de apartamento — quartos,
// precoLimite etc. não fazem sentido aqui) e nunca grava em CONTATOS, mesma
// lógica do módulo BASEIMOB acima: público externo, sem sessão.
var CABECALHO_LEADS_LP_EXTERNAS = [
  'idLead', 'dataCadastro', 'nome', 'telefone',
  'interesse', 'imovel', 'canal', 'obs'
];

function obterAbaLeadsLpExternas_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('LEADS_LP_EXTERNAS');
  if (!aba) {
    aba = ss.insertSheet('LEADS_LP_EXTERNAS');
    aba.setTabColor('#F0602E');
    aba.appendRow(CABECALHO_LEADS_LP_EXTERNAS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_LEADS_LP_EXTERNAS.length)
       .setFontWeight('bold').setBackground('#F0602E').setFontColor('#ffffff');
  }
  return aba;
}

// Converte um telefone digitado em qualquer formato (com DDD, com/sem
// parênteses, traço, espaço, "+55" etc.) no formato puro que o wa.me exige
// (55 + DDD + número, só dígitos). Só prefixa "55" quando o número já não
// vem com o código do país — DDD+celular tem 11 dígitos, DDD+fixo tem 10.
function normalizarTelefoneBR_(tel) {
  var digitos = String(tel || '').replace(/\D/g, '');
  if (digitos.length === 10 || digitos.length === 11) digitos = '55' + digitos;
  return digitos;
}

// Escapa texto vindo do visitante antes de jogar dentro do htmlBody do
// e-mail de notificação — nome/interesse/imóvel/canal chegam de um form
// público, então tratamos como não confiável (evita HTML injection no
// e-mail caso alguém digite "<img>" ou similar no campo Nome).
function escaparHtml_(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Notifica o corretor por WhatsApp via CallMeBot (API gratuita de uso
// pessoal — https://www.callmebot.com/blog/free-api-whatsapp-messages/).
// Número e apikey ficam em Script Properties (Apps Script → ⚙ Configurações
// do projeto → Propriedades do script), NUNCA hardcoded aqui — assim dá pra
// trocar/testar sem precisar editar código e reimplantar:
//   WHATSAPP_TESTE_NUMERO  -> número com DDI, ex: 5562999999999
//   WHATSAPP_TESTE_APIKEY  -> apikey recebida na ativação do CallMeBot
// (nomeado "_TESTE_" de propósito: fase de teste no número do próprio
// usuário, antes de existir o rodízio real entre os 2 corretores — quando
// os apikeys deles chegarem, essa função vira a base do rodízio, só
// trocando a leitura de uma propriedade fixa por uma lista + índice
// alternando via PropertiesService, como já é feito noutros contadores do
// projeto). Se número ou apikey não estiverem configurados, não faz nada —
// silencioso, não quebra o salvamento do lead.
function enviarWhatsAppLeadLpExterna_(nome, tel, interesse, imovel) {
  try {
    var props  = PropertiesService.getScriptProperties();
    var numero = props.getProperty('WHATSAPP_TESTE_NUMERO');
    var apikey = props.getProperty('WHATSAPP_TESTE_APIKEY');
    if (!numero || !apikey) return;

    var msg = 'Novo LEAD (LP) — ' + nome + ' · ' + tel +
              (interesse ? ' · ' + interesse : '') +
              (imovel ? '\n' + imovel : '');

    var url = 'https://api.callmebot.com/whatsapp.php'
      + '?phone=' + encodeURIComponent(numero)
      + '&text=' + encodeURIComponent(msg)
      + '&apikey=' + encodeURIComponent(apikey);

    UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  } catch (e) {}
}

// Grava um lead vindo de uma landing page avulsa (fora do funil de
// lançamentos). Sem upsert por e-mail (essas LPs pedem só nome+telefone) —
// cada envio vira uma linha nova; duplicata eventual (o visitante reenviando
// o form) fica visível pro corretor filtrar, não é tratada como erro aqui.
function salvarLeadLpExterna_(d) {
  d = d || {};
  var nome = String(d.nome || '').trim();
  var tel  = String(d.telefone || '').trim();
  if (!nome || !tel) return { ok: false, erro: 'nome e telefone sao obrigatorios' };

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var aba   = obterAbaLeadsLpExternas_();
    var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    var id    = 'LPX-' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyMMddHHmmss');

    var linha = CABECALHO_LEADS_LP_EXTERNAS.map(function(col) {
      if (col === 'idLead')       return id;
      if (col === 'dataCadastro') return agora;
      return d[col] !== undefined ? d[col] : '';
    });
    aba.appendRow(linha);

    // Notifica por e-mail a cada cadastro novo (pedido do usuário, 2026-08-27:
    // "enviar os cadastro para email EMAIL_REMOVIDO@exemplo.com"). Em try/catch
    // separado do try principal: se o envio de e-mail falhar (cota do
    // MailApp, por exemplo), o lead já está salvo na planilha e a resposta
    // pro visitante do site continua sendo sucesso — não faz sentido a
    // pessoa ver erro no formulário por causa de um e-mail que não é dela.
    //
    // E-mail em HTML (2026-08-27, feedback do usuário: "está tudo
    // misturado" no corpo em texto puro) — nome/telefone/data em destaque,
    // e um botão de link direto pro WhatsApp do LEAD (não do corretor) já
    // com mensagem pronta mencionando o imóvel anunciado, pra agilizar o
    // primeiro contato (Etapa 4 do framework de compra: responder rápido).
    try {
      var telWhats = normalizarTelefoneBR_(tel);
      var msgWhats = 'Olá ' + nome + '! Aqui é da Lídder Imobiliária, sobre o seu interesse em ' +
                     (d.imovel || 'um dos nossos imóveis') + '. Podemos conversar?';
      var linkWhats = 'https://wa.me/' + telWhats + '?text=' + encodeURIComponent(msgWhats);

      var html =
        '<div style="font-family:Arial,Helvetica,sans-serif; max-width:480px; margin:0 auto;">' +
          '<div style="background:#262625; color:#fff; padding:16px 20px; border-radius:6px 6px 0 0;">' +
            '<span style="font-size:12px; letter-spacing:0.06em; text-transform:uppercase; color:#FF8656;">Novo cadastro</span><br>' +
            '<span style="font-size:15px;">' + escaparHtml_(d.imovel || 'Landing page') + '</span>' +
          '</div>' +
          '<div style="border:1px solid #e2ded6; border-top:none; padding:20px; border-radius:0 0 6px 6px;">' +
            '<div style="background:#FFF3EC; border:1px solid #FFD9BE; border-radius:4px; padding:14px 16px; margin-bottom:16px;">' +
              '<div style="font-size:20px; font-weight:bold; color:#262625;">' + escaparHtml_(nome) + '</div>' +
              '<div style="font-size:16px; color:#B2441A; font-weight:bold; margin-top:4px;">' + escaparHtml_(tel) + '</div>' +
              '<div style="font-size:12px; color:#625F58; margin-top:6px;">Cadastrado em ' + agora + '</div>' +
            '</div>' +
            '<a href="' + linkWhats + '" style="display:block; text-align:center; background:#25D366; color:#fff; ' +
              'font-weight:bold; text-decoration:none; padding:12px; border-radius:4px; margin-bottom:18px;">' +
              '💬 Falar com ' + escaparHtml_(nome) + ' no WhatsApp</a>' +
            '<table style="width:100%; border-collapse:collapse; font-size:13.5px; color:#333;">' +
              '<tr><td style="padding:6px 0; color:#625F58; width:110px;">Interesse</td><td style="padding:6px 0;">' + escaparHtml_(d.interesse || '-') + '</td></tr>' +
              '<tr><td style="padding:6px 0; color:#625F58;">Imóvel</td><td style="padding:6px 0;">' + escaparHtml_(d.imovel || '-') + '</td></tr>' +
              '<tr><td style="padding:6px 0; color:#625F58;">Canal</td><td style="padding:6px 0;">' + escaparHtml_(d.canal || '-') + '</td></tr>' +
              '<tr><td style="padding:6px 0; color:#625F58;">ID</td><td style="padding:6px 0; font-family:monospace;">' + id + '</td></tr>' +
            '</table>' +
          '</div>' +
        '</div>';

      MailApp.sendEmail({
        to:      ADM_EMAIL,
        subject: 'Novo cadastro — ' + nome + ' · ' + (d.imovel || 'Landing page'),
        body:    'Nome: ' + nome +           // fallback texto puro (clientes de e-mail sem HTML)
                 '\nTelefone: ' + tel +
                 '\nInteresse: ' + (d.interesse || '-') +
                 '\nImóvel: ' + (d.imovel || '-') +
                 '\nCanal: ' + (d.canal || '-') +
                 '\nData: ' + agora +
                 '\nID: ' + id +
                 '\nWhatsApp: ' + linkWhats,
        htmlBody: html
      });
    } catch (mailErr) {}

    // Aviso direto no WhatsApp do corretor (2026-08-27, pedido do usuário:
    // rodízio entre corretores fica pra depois — por ora só o teste no
    // número dele). Separado num try/catch próprio pelo mesmo motivo do
    // e-mail: se falhar, o lead já está salvo e o visitante do site não
    // deve ver erro por causa disso.
    enviarWhatsAppLeadLpExterna_(nome, tel, d.interesse, d.imovel);

    return { ok: true, idLead: id };
  } finally {
    lock.releaseLock();
  }
}

function obterAbaLeadsLancamentos_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('LEADS_LANCAMENTOS');
  if (!aba) {
    aba = ss.insertSheet('LEADS_LANCAMENTOS');
    aba.setTabColor('#7030A0');
    aba.appendRow(CABECALHO_LEADS_LANCAMENTOS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_LEADS_LANCAMENTOS.length)
       .setFontWeight('bold').setBackground('#7030A0').setFontColor('#ffffff');
  }
  return aba;
}

function obterAbaInteresses_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('INTERESSES');
  if (!aba) {
    aba = ss.insertSheet('INTERESSES');
    aba.setTabColor('#C55A11');
    aba.appendRow(CABECALHO_INTERESSES);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_INTERESSES.length)
       .setFontWeight('bold').setBackground('#C55A11').setFontColor('#ffffff');
  }
  return aba;
}

// ── COMENTÁRIOS DO APP LANÇAMENTOS (prova social) ────────────────────────────
// Cliente avalia (1-5 estrelas + comentário livre) direto na Tela final do
// App Lançamentos (pré-atendimento, automático) ou via link de avaliação
// pós-atendimento que o corretor envia manualmente depois do contato --
// mesma aba, campo "tipo" diferencia os dois. Todo comentário novo entra
// como "Pendente" -- só fica público (listarComentariosAprovados_, exibido
// como prova social na Tela final) depois de aprovado no painel
// (Lançamentos > App > Comentários, ver moderarComentarioApp_).
var CABECALHO_COMENTARIOS_APP_ = [
  'id', 'dataHora', 'nome', 'telefone', 'estrelas', 'comentario', 'tipo', 'status',
];

function obterAbaComentariosApp_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('COMENTARIOS_APP');
  if (!aba) {
    aba = ss.insertSheet('COMENTARIOS_APP');
    aba.setTabColor('#f5c800');
    aba.appendRow(CABECALHO_COMENTARIOS_APP_);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_COMENTARIOS_APP_.length)
       .setFontWeight('bold').setBackground('#f5c800').setFontColor('#1a1200');
  }
  return aba;
}

// Pública (sem sessão) -- qualquer visitante do App Lançamentos ou de um
// link de avaliação pós-atendimento pode enviar. Nunca fica visível direto:
// sempre entra "Pendente".
function salvarComentarioApp_(d) {
  try {
    var estrelas = Math.max(1, Math.min(5, parseInt(d.estrelas, 10) || 0));
    if (!estrelas) return { ok: false, erro: 'estrelas invalidas' };
    var aba = obterAbaComentariosApp_();
    var id = 'CMT-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    var nome = String(d.nome || '').trim() || 'Cliente';
    var comentario = String(d.comentario || '').trim();
    var tipo = (d.tipo === 'pos_atendimento') ? 'pos_atendimento' : 'pre_atendimento';
    aba.appendRow([
      id,
      Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm:ss'),
      nome,
      String(d.telefone || '').trim(),
      estrelas,
      comentario,
      tipo,
      'Pendente',
    ]);

    // Notificação por e-mail ao administrador: mostra estrelas + texto +
    // links de aprovar/rejeitar clicáveis direto do cliente de e-mail
    // (via GET com a chave do app, sem precisar de login no painel).
    try {
      var urlBase = ScriptApp.getService().getUrl();
      var aprovLink   = urlBase + '?acao=moderar_comentario_email&id=' + encodeURIComponent(id) + '&status=Aprovado&chave='  + APP_KEY_LANCAMENTOS_;
      var rejeitaLink = urlBase + '?acao=moderar_comentario_email&id=' + encodeURIComponent(id) + '&status=Rejeitado&chave=' + APP_KEY_LANCAMENTOS_;
      var excluiLink  = urlBase + '?acao=moderar_comentario_email&id=' + encodeURIComponent(id) + '&status=Excluido&chave='  + APP_KEY_LANCAMENTOS_;
      var estrelasStr = '★'.repeat(estrelas) + '☆'.repeat(5 - estrelas) + ' (' + estrelas + '/5)';
      var tipoLabel   = tipo === 'pos_atendimento' ? 'Pós-atendimento' : 'Pré-atendimento';
      var corpo = '=== NOVA AVALIAÇÃO RECEBIDA ===\n\n'
        + 'De: ' + nome + '\n'
        + 'Estrelas: ' + estrelasStr + '\n'
        + 'Tipo: ' + tipoLabel + '\n'
        + 'Comentário:\n' + (comentario || '(sem texto)') + '\n\n'
        + '// MODERAR\n\n'
        + '✅ APROVAR:\n'   + aprovLink   + '\n\n'
        + '❌ REJEITAR:\n'  + rejeitaLink + '\n\n'
        + '🗑 EXCLUIR:\n'   + excluiLink  + '\n\n'
        + '//\n'
        + '(Acesse o painel → App Lançamentos → Comentários para gerenciar todas as avaliações.)';
      MailApp.sendEmail({
        to: ADM_EMAIL,
        subject: '⭐ NOVA AVALIAÇÃO — ' + estrelasStr + ' — ' + nome,
        body: corpo,
      });
    } catch (eMail) {
      // Falha no e-mail não deve bloquear o salvamento; ignora silenciosamente.
      Logger.log('salvarComentarioApp_ email err: ' + eMail.message);
    }

    return { ok: true, id: id };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

// Pública -- alimenta a prova social na Tela final do App Lançamentos. Só
// comentários já aprovados, mais recentes primeiro.
function listarComentariosAprovados_() {
  try {
    var aba = obterAbaComentariosApp_();
    var lr = aba.getLastRow();
    if (lr < 2) return { comentarios: [] };
    var dados = aba.getRange(2, 1, lr - 1, CABECALHO_COMENTARIOS_APP_.length).getValues();
    var idxStatus = CABECALHO_COMENTARIOS_APP_.indexOf('status');
    var lista = dados
      .filter(function(r) { return r[0] && r[idxStatus] === 'Aprovado'; })
      .map(function(r) {
        var obj = {};
        CABECALHO_COMENTARIOS_APP_.forEach(function(c, i) { obj[c] = r[i]; });
        return obj;
      });
    lista.sort(function(a, b) { return parseDataHoraBR_(b.dataHora) - parseDataHoraBR_(a.dataHora); });
    return { comentarios: lista.slice(0, 30) };
  } catch (e) {
    return { comentarios: [], erro: e.message };
  }
}

// Protegida (sessão) -- todos os comentários, qualquer status, pro painel de
// moderação (Lançamentos > App > Comentários), mais recentes primeiro.
function listarComentariosAppTodos_() {
  try {
    var aba = obterAbaComentariosApp_();
    var lr = aba.getLastRow();
    if (lr < 2) return { comentarios: [] };
    var dados = aba.getRange(2, 1, lr - 1, CABECALHO_COMENTARIOS_APP_.length).getValues();
    var lista = dados.filter(function(r) { return r[0]; }).map(function(r) {
      var obj = {};
      CABECALHO_COMENTARIOS_APP_.forEach(function(c, i) { obj[c] = r[i]; });
      return obj;
    });
    lista.sort(function(a, b) { return parseDataHoraBR_(b.dataHora) - parseDataHoraBR_(a.dataHora); });
    return { comentarios: lista };
  } catch (e) {
    return { comentarios: [], erro: e.message };
  }
}

// Protegida (sessão) -- aprova/rejeita um comentário pelo id.
function moderarComentarioApp_(d) {
  try {
    var novoStatus = d.status === 'Aprovado' ? 'Aprovado' : (d.status === 'Rejeitado' ? 'Rejeitado' : null);
    if (!novoStatus) return { ok: false, erro: 'status invalido' };
    var aba = obterAbaComentariosApp_();
    var lr = aba.getLastRow();
    if (lr < 2) return { ok: false, erro: 'nao encontrado' };
    var ids = aba.getRange(2, 1, lr - 1, 1).getValues();
    var idxStatus = CABECALHO_COMENTARIOS_APP_.indexOf('status') + 1;
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(d.id)) {
        aba.getRange(i + 2, idxStatus).setValue(novoStatus);
        return { ok: true };
      }
    }
    return { ok: false, erro: 'nao encontrado' };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

// Protegida (sessão) OU via link de e-mail (chave do app) -- exclui
// definitivamente um comentário pelo id. Nenhum dado fica na planilha.
function excluirComentarioApp_(d) {
  try {
    if (!d.id) return { ok: false, erro: 'id ausente' };
    var aba = obterAbaComentariosApp_();
    var lr = aba.getLastRow();
    if (lr < 2) return { ok: false, erro: 'nao encontrado' };
    var ids = aba.getRange(2, 1, lr - 1, 1).getValues();
    for (var i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0]) === String(d.id)) {
        aba.deleteRow(i + 2);
        return { ok: true };
      }
    }
    return { ok: false, erro: 'nao encontrado' };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

function obterAbaFunilEventos_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('FUNIL_EVENTOS_APP');
  if (!aba) {
    aba = ss.insertSheet('FUNIL_EVENTOS_APP');
    aba.setTabColor('#3D5A80');
    aba.appendRow(CABECALHO_FUNIL_EVENTOS_);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_FUNIL_EVENTOS_.length)
       .setFontWeight('bold').setBackground('#3D5A80').setFontColor('#ffffff');
  }
  return aba;
}

// Apaga todos os dados de eventos do funil (mantém cabeçalho na linha 1).
// Usado pela Central de Inteligência pra zerar dados de teste antes
// de iniciar campanhas reais.
// Zera TUDO de teste: FUNIL_EVENTOS_APP + ACESSOS_APP + INTERESSES
// Chamado pelos dois botões "Limpar dados" (Inteligência) e "Zerar acessos" (App).
function limparTodosDadosTeste_() {
  try {
    var removidos = 0;

    var abaFunil = obterAbaFunilEventos_();
    var lrF = abaFunil.getLastRow();
    if (lrF > 1) {
      abaFunil.getRange(2, 1, lrF - 1, CABECALHO_FUNIL_EVENTOS_.length).clearContent();
      removidos += lrF - 1;
    }

    var abaAcessos = obterAbaAcessosApp_();
    var lrA = abaAcessos.getLastRow();
    if (lrA > 1) {
      abaAcessos.getRange(2, 1, lrA - 1, CABECALHO_ACESSOS_APP_.length).clearContent();
      removidos += lrA - 1;
    }

    var abaInt = obterAbaInteresses_();
    var lrI = abaInt.getLastRow();
    if (lrI > 1) {
      abaInt.getRange(2, 1, lrI - 1, CABECALHO_INTERESSES.length).clearContent();
      removidos += lrI - 1;
    }

    return { ok: true, removidos: removidos };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

function limparEventosFunil_() {
  return limparTodosDadosTeste_();
}

function limparAcessosApp_() {
  return limparTodosDadosTeste_();
}

// ═══════════════════════════════════════════════════════════════
// ACESSOS DA CAPA (Fase 4) — tracking antes do lead finalizar
// Captura UTMs, dispositivo, preço escolhido na capa e hora de acesso
// em cada clique em "CONTINUAR →" na step-0 do app-lancamentos.html.
// ═══════════════════════════════════════════════════════════════
var CABECALHO_ACESSOS_APP_ = [
  'dataHora', 'sessionId', 'capaPreco', 'capaBairros',
  'utmSource', 'utmMedium', 'utmCampaign', 'utmContent', 'gclid',
  'dispositivo', 'horaAcesso',
];

function obterAbaAcessosApp_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('ACESSOS_APP');
  if (!aba) {
    aba = ss.insertSheet('ACESSOS_APP');
    aba.setTabColor('#1A73E8');
    aba.appendRow(CABECALHO_ACESSOS_APP_);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_ACESSOS_APP_.length)
       .setFontWeight('bold').setBackground('#1A73E8').setFontColor('#ffffff');
  } else {
    // Sincroniza cabeçalho se a aba já existia com uma versão anterior
    // (ex: sem a coluna capaBairros, adicionada depois da criação inicial).
    try {
      var nCols = CABECALHO_ACESSOS_APP_.length;
      var cabAtual = aba.getRange(1, 1, 1, nCols).getValues()[0];
      var igual = CABECALHO_ACESSOS_APP_.every(function(col, i) { return String(cabAtual[i]) === col; });
      if (!igual) {
        aba.getRange(1, 1, 1, nCols).setValues([CABECALHO_ACESSOS_APP_]);
        aba.getRange(1, 1, 1, nCols).setFontWeight('bold').setBackground('#1A73E8').setFontColor('#ffffff');
        aba.setFrozenRows(1);
      }
    } catch(e_) {}
  }
  return aba;
}

function registrarAcessoCapa_(d) {
  try {
    var aba = obterAbaAcessosApp_();
    aba.appendRow([
      Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm:ss'),
      d.sessionId    || '',
      d.capaPreco    || 0,
      d.capaBairros  || '',
      d.utmSource    || '',
      d.utmMedium    || '',
      d.utmCampaign  || '',
      d.utmContent   || '',
      d.gclid        || '',
      d.dispositivo  || '',
      d.horaAcesso   || '',
    ]);
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

// Lista os acessos de capa para o dashboard — retorna linhas brutas
// e um resumo de distribuição de preços por faixa de R$100k.
function listarAcessosCapa_(params) {
  try {
    var aba = obterAbaAcessosApp_();
    var lr  = aba.getLastRow();
    if (lr < 2) return { ok: true, acessos: [], histograma: [] };

    var dias   = parseInt(params.dias) || 30;
    var agora  = new Date();
    var limite = new Date(agora.getTime() - dias * 86400000);

    var dados  = aba.getRange(2, 1, lr - 1, CABECALHO_ACESSOS_APP_.length).getValues();
    var idxData = CABECALHO_ACESSOS_APP_.indexOf('dataHora');
    var idxPreco = CABECALHO_ACESSOS_APP_.indexOf('capaPreco');
    var idxUtm   = CABECALHO_ACESSOS_APP_.indexOf('utmSource');
    var idxCamp  = CABECALHO_ACESSOS_APP_.indexOf('utmCampaign');
    var idxDisp  = CABECALHO_ACESSOS_APP_.indexOf('dispositivo');

    var acessos = [];
    var faixas  = {}; // { '300k-400k': N, ... }
    var utms    = {}; // { 'google': N, ... }

    dados.forEach(function(r) {
      var dt = new Date(String(r[idxData]).split('/').reverse().join('-').replace(' ', 'T'));
      if (isNaN(dt) || dt < limite) return;
      var preco = parseInt(r[idxPreco]) || 0;
      var utm   = String(r[idxUtm] || 'organico').toLowerCase() || 'organico';
      var camp  = String(r[idxCamp] || '');
      var disp  = String(r[idxDisp] || '');

      acessos.push({ dataHora: r[idxData], capaPreco: preco, utmSource: utm, utmCampaign: camp, dispositivo: disp });

      // Histograma por faixas de R$100k
      if (preco > 0) {
        var faixaMin = Math.floor(preco / 100000) * 100;
        var faixaMax = faixaMin + 100;
        var chave    = faixaMin + 'k';
        faixas[chave] = (faixas[chave] || 0) + 1;
      }

      utms[utm] = (utms[utm] || 0) + 1;
    });

    // Converter histograma em array ordenado
    var histograma = Object.keys(faixas).sort(function(a, b) {
      return parseInt(a) - parseInt(b);
    }).map(function(k) { return { faixa: k, total: faixas[k] }; });

    // Converter UTMs em array ordenado por total desc
    var utmArr = Object.keys(utms).map(function(k) {
      return { utm: k, total: utms[k] };
    }).sort(function(a, b) { return b.total - a.total; });

    return { ok: true, acessos: acessos, histograma: histograma, utms: utmArr };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

// ═══════════════════════════════════════════════════════════════
// INTEGRAÇÃO GOOGLE ADS (Fase 3) — pedido explícito do usuário
// ═══════════════════════════════════════════════════════════════
// Planilha SEPARADA da base principal (SHEET_ID acima), de propósito: a
// conta Gmail do Google Ads é DIFERENTE da conta dona do Base Inteligente,
// e um Script rodando dentro do Ads precisa de acesso de Editor pra
// escrever -- em vez de compartilhar a base inteira (com dado de cliente)
// com essa conta externa, só essa planilha de métricas fica compartilhada.
// Populada pelo Script "script_google_ads_metricas.js" (roda de dentro do
// Google Ads, agendado diário), colunas: Data, Campanha, Status,
// Investimento (R$), Cliques, Impressões, CTR (%), CPC médio (R$), Conversões.
var SHEET_ID_ADS_METRICAS_ = '15CpB8YINpwqgeBZP4n-c4yzpTIt9kL8G78MvvBzoZTg';

// Lê uma data de célula da planilha de métricas -- o Google Sheets às
// vezes converte sozinho um texto tipo "10/08/2026" (escrito pelo Script
// do Ads) num valor de DATA de verdade da célula, mesmo continuando a
// EXIBIR como texto normal -- getValues() nesse caso devolve um objeto
// Date do Apps Script, não a string original. Sem tratar os dois casos,
// linhas inteiras eram descartadas em silêncio (bug real encontrado a
// partir do relato do usuário: planilha com dado válido, painel vazio,
// sem nenhum erro reportado).
function parseDataMetricaAds_(v) {
  if (v instanceof Date) return v;
  var m = String(v || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (!m) return null;
  return new Date(+m[3], +m[2] - 1, +m[1]);
}

// Lê a planilha de métricas e agrega por campanha dentro do período pedido
// (params.dias, default 30). CTR e CPC médio são RECALCULADOS a partir dos
// totais agregados (cliques/impressões/investimento), não a média simples
// das linhas diárias -- média de percentual/razão dia a dia distorce o
// resultado quando os dias têm volume bem diferente entre si.
function listarMetricasGoogleAds_(params) {
  params = params || {};
  var dias = Number(params.dias) || 30;
  try {
    var ss  = SpreadsheetApp.openById(SHEET_ID_ADS_METRICAS_);
    var aba = ss.getSheetByName('Google Ads');
    if (!aba || aba.getLastRow() < 2) return { campanhas: [], atualizadoEm: null };

    var dados = aba.getRange(2, 1, aba.getLastRow() - 1, 9).getValues();
    var desde = new Date();
    desde.setDate(desde.getDate() - dias);

    var porCampanha = {};
    var ultimaData  = null;
    // Só campanhas com "APPLAN" no nome -- pedido explícito do usuário, a
    // conta do Google Ads tem outras campanhas sem relação com o App
    // Lançamentos/Base Inteligente. Filtro aqui também (não só no Script)
    // pra já limpar linhas antigas que ficaram gravadas antes desse ajuste,
    // sem precisar apagar nada na mão na planilha.
    var FILTRO_NOME_ = 'APPLAN';

    dados.forEach(function(r) {
      var nome = String(r[1] || '');
      if (!nome || nome.toUpperCase().indexOf(FILTRO_NOME_) === -1) return;

      var dataLinha = parseDataMetricaAds_(r[0]);
      if (!dataLinha) return;
      if (dataLinha < desde) return;
      if (!ultimaData || dataLinha > ultimaData) ultimaData = dataLinha;

      if (!porCampanha[nome]) {
        porCampanha[nome] = { campanha: nome, status: '', investimento: 0, cliques: 0, impressoes: 0, conversoes: 0 };
      }
      var c = porCampanha[nome];
      c.status       = String(r[2] || '') || c.status; // fica com o status mais recente
      c.investimento += parseFloat(r[3]) || 0;
      c.cliques      += parseInt(r[4], 10) || 0;
      c.impressoes   += parseInt(r[5], 10) || 0;
      c.conversoes   += parseFloat(r[8]) || 0;
    });

    // Cruza com leads QUALIFICADOS e CONVERTIDOS EM VENDA de verdade (Fases
    // 4 e 6) -- essas são as métricas que o usuário definiu desde o início
    // como as que mais importam: não "conversão" que o próprio Ads reporta
    // (que só sabe que o funil foi até o fim, não se o lead era bom ou
    // virou venda), e sim o que o corretor confirmou manualmente. Vínculo
    // feito por SOBREPOSIÇÃO DE PALAVRAS entre o utmCampaign gravado no
    // lead e o nome da campanha -- não dá pra assumir que um contém o
    // outro (caso real: campanha "C1-APPLAN-MORADIA-MEDIO-PRONTO-425K" ×
    // utm "moradia-medio-pronto-425k-an1" -- nenhum dos dois contém o
    // outro inteiro, mas 4 das 5 palavras do utm aparecem na campanha).
    // Ver tokenizarNomeCampanha_/contarLeadsPorCampanhaPorFlag_/
    // melhorGrupoPorNomeCampanha_.
    var gruposQualif    = contarLeadsPorCampanhaPorFlag_(dias, 'qualificado', 'dataQualificacao');
    var gruposConvertido = contarLeadsPorCampanhaPorFlag_(dias, 'convertido', 'dataConversaoVenda');

    var lista = Object.keys(porCampanha).map(function(k) {
      var c = porCampanha[k];
      c.ctr             = c.impressoes > 0 ? (c.cliques / c.impressoes * 100) : 0;
      c.cpcMedio         = c.cliques > 0 ? (c.investimento / c.cliques) : 0;
      c.custoPorConversao = c.conversoes > 0 ? (c.investimento / c.conversoes) : null;

      var grupoQualif = melhorGrupoPorNomeCampanha_(c.campanha, gruposQualif);
      c.leadsQualificados = grupoQualif ? grupoQualif.count : 0;
      c.custoPorLeadQualificado = c.leadsQualificados > 0 ? (c.investimento / c.leadsQualificados) : null;

      var grupoConvertido = melhorGrupoPorNomeCampanha_(c.campanha, gruposConvertido);
      c.leadsConvertidos = grupoConvertido ? grupoConvertido.count : 0;
      c.custoPorLeadConvertido = c.leadsConvertidos > 0 ? (c.investimento / c.leadsConvertidos) : null;
      return c;
    });

    // Ordena pela campanha mais EFICIENTE primeiro: menor custo por lead
    // qualificado (pedido explícito do usuário). Campanha sem nenhum lead
    // qualificado ainda vai pro fim -- não dá pra provar eficiência sem
    // pelo menos 1 -- desempatando pelas conversões que o próprio Ads
    // reporta, depois cliques.
    lista.sort(function(a, b) {
      var aTem = a.custoPorLeadQualificado != null, bTem = b.custoPorLeadQualificado != null;
      if (aTem && bTem) return a.custoPorLeadQualificado - b.custoPorLeadQualificado;
      if (aTem) return -1;
      if (bTem) return 1;
      return (b.conversoes - a.conversoes) || (b.cliques - a.cliques);
    });

    return {
      campanhas: lista,
      atualizadoEm: ultimaData ? Utilities.formatDate(ultimaData, 'America/Sao_Paulo', 'dd/MM/yyyy') : null,
    };
  } catch (e) {
    return { campanhas: [], atualizadoEm: null, erro: e.message };
  }
}

// Série DIÁRIA (não agregada) por campanha -- pedido explícito do usuário,
// pro gráfico de evolução (Cliques × Impressões × Conversões, depois
// ampliado pra também trazer Lead Qualificado × Lead Venda) no painel.
// Mesma fonte/filtro de listarMetricasGoogleAds_ (aba "Google Ads" da
// planilha separada, só campanhas com APPLAN no nome), mas aqui devolve
// ponto a ponto por dia em vez de somar tudo num total só.
function listarSeriesGoogleAds_(params) {
  params = params || {};
  var dias = Number(params.dias) || 30;
  try {
    var ss  = SpreadsheetApp.openById(SHEET_ID_ADS_METRICAS_);
    var aba = ss.getSheetByName('Google Ads');
    if (!aba || aba.getLastRow() < 2) return { campanhas: [] };

    var dados = aba.getRange(2, 1, aba.getLastRow() - 1, 9).getValues();
    var desde = new Date();
    desde.setDate(desde.getDate() - dias);

    // porCampanha[nome][chaveDia] = { dataObj, cliques, impressoes, conversoes }
    // (indexado por dia, não array -- precisa disso pra depois cruzar/unir
    // com os dias de qualificação/conversão, que podem não bater 1:1 com os
    // dias que têm linha de métrica do Ads).
    var porCampanha = {};
    var FILTRO_NOME_ = 'APPLAN';

    dados.forEach(function(r) {
      var nome = String(r[1] || '');
      if (!nome || nome.toUpperCase().indexOf(FILTRO_NOME_) === -1) return;

      var dataLinha = parseDataMetricaAds_(r[0]);
      if (!dataLinha || dataLinha < desde) return;

      if (!porCampanha[nome]) porCampanha[nome] = {};
      var chave = Utilities.formatDate(dataLinha, 'America/Sao_Paulo', 'dd/MM');
      porCampanha[nome][chave] = {
        dataObj:    dataLinha,
        cliques:    parseInt(r[4], 10) || 0,
        impressoes: parseInt(r[5], 10) || 0,
        conversoes: parseFloat(r[8]) || 0,
      };
    });

    // Lead Qualificado × Lead Venda por dia -- pedido explícito do usuário,
    // pra comparar no mesmo gráfico de evolução. Mesmo cruzamento por
    // sobreposição de palavras (utmCampaign do lead × nome real da
    // campanha) já usado no total agregado de listarMetricasGoogleAds_, só
    // que aqui a contagem fica quebrada por dia em vez de somada num total.
    var gruposQualifPorDia     = contarLeadsPorCampanhaPorFlagPorDia_(dias, 'qualificado', 'dataQualificacao');
    var gruposConvertidoPorDia = contarLeadsPorCampanhaPorFlagPorDia_(dias, 'convertido', 'dataConversaoVenda');

    var lista = Object.keys(porCampanha).map(function(nome) {
      var grupoQualif     = melhorGrupoPorNomeCampanha_(nome, gruposQualifPorDia);
      var grupoConvertido = melhorGrupoPorNomeCampanha_(nome, gruposConvertidoPorDia);

      // Eixo de dias = união dos dias com métrica do Ads + dias com
      // qualificação/conversão pra essa campanha -- garante que uma
      // qualificação/venda registrada num dia sem linha de métrica do Ads
      // (raro, mas possível) não some do gráfico, só fica com cliques/
      // impressões/conversões do Ads zerados naquele ponto.
      var porDiaMap = {};
      Object.keys(porCampanha[nome]).forEach(function(chave) {
        porDiaMap[chave] = porCampanha[nome][chave].dataObj;
      });
      if (grupoQualif) Object.keys(grupoQualif.porDia).forEach(function(chave) {
        if (!porDiaMap[chave]) porDiaMap[chave] = grupoQualif.porDia[chave].dataObj;
      });
      if (grupoConvertido) Object.keys(grupoConvertido.porDia).forEach(function(chave) {
        if (!porDiaMap[chave]) porDiaMap[chave] = grupoConvertido.porDia[chave].dataObj;
      });

      var chaves = Object.keys(porDiaMap).sort(function(a, b) { return porDiaMap[a] - porDiaMap[b]; });

      return {
        campanha:          nome,
        dias:              chaves,
        cliques:           chaves.map(function(c) { return porCampanha[nome][c] ? porCampanha[nome][c].cliques : 0; }),
        impressoes:        chaves.map(function(c) { return porCampanha[nome][c] ? porCampanha[nome][c].impressoes : 0; }),
        conversoes:        chaves.map(function(c) { return porCampanha[nome][c] ? porCampanha[nome][c].conversoes : 0; }),
        leadsQualificados: chaves.map(function(c) { return (grupoQualif && grupoQualif.porDia[c]) ? grupoQualif.porDia[c].count : 0; }),
        leadsConvertidos:  chaves.map(function(c) { return (grupoConvertido && grupoConvertido.porDia[c]) ? grupoConvertido.porDia[c].count : 0; }),
      };
    });
    lista.sort(function(a, b) { return a.campanha.localeCompare(b.campanha); });

    return { campanhas: lista };
  } catch (e) {
    return { campanhas: [], erro: e.message };
  }
}

// Quebra um nome de campanha/utm em palavras normalizadas (minúsculo, sem
// acento, separadas por qualquer caractere não-alfanumérico -- hífen,
// espaço, underscore). Usado pro matching por sobreposição de palavras em
// melhorGrupoPorNomeCampanha_/contarLeadsPorCampanhaPorFlag_. Palavras de
// 1 caractere só (ruído) são descartadas.
function tokenizarNomeCampanha_(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/).filter(function(t) { return t.length >= 2; });
}

// Conta leads com uma FLAG específica em LEADS_LANCAMENTOS (ex:
// qualificado='Sim' ou convertido='Sim') agrupados por utmCampaign
// (mantido cru + tokenizado, pra listarMetricasGoogleAds_ fazer o match
// por sobreposição de palavras contra o nome real da campanha -- não dá
// pra normalizar aqui e comparar string exata, ver comentário em
// listarMetricasGoogleAds_). Só os marcados dentro dos últimos `dias`.
// Reaproveitado tanto pra "Leads Qualificados" (colFlag='qualificado')
// quanto pra "Lead Venda" (colFlag='convertido') -- mesma lógica, só muda
// qual coluna de flag/data olha.
function contarLeadsPorCampanhaPorFlag_(dias, colFlag, colData) {
  var grupos = {}; // utmCampaign cru -> { utm, tokens, count }
  try {
    var abaLeads = obterAbaLeadsLancamentos_();
    var lr = abaLeads.getLastRow();
    if (lr < 2) return [];

    var idxFlag = CABECALHO_LEADS_LANCAMENTOS.indexOf(colFlag);
    var idxUtm  = CABECALHO_LEADS_LANCAMENTOS.indexOf('utmCampaign');
    var idxData = CABECALHO_LEADS_LANCAMENTOS.indexOf(colData);
    var dados = abaLeads.getRange(2, 1, lr - 1, CABECALHO_LEADS_LANCAMENTOS.length).getValues();

    var desde = new Date();
    desde.setDate(desde.getDate() - dias);

    dados.forEach(function(r) {
      if (String(r[idxFlag] || '') !== 'Sim') return;
      var utmRaw = String(r[idxUtm] || '').trim();
      if (!utmRaw) return;
      var dataFlag = parseDataMetricaAds_(r[idxData]);
      if (dataFlag && dataFlag < desde) return;
      if (!grupos[utmRaw]) grupos[utmRaw] = { utm: utmRaw, tokens: tokenizarNomeCampanha_(utmRaw), count: 0 };
      grupos[utmRaw].count++;
    });
  } catch (e) {}
  return Object.keys(grupos).map(function(k) { return grupos[k]; });
}

// Mesma coisa que contarLeadsPorCampanhaPorFlag_, mas mantém a contagem
// quebrada POR DIA (porDia: { 'dd/MM': { count, dataObj } }) em vez de somar
// tudo num total só -- usada só pelo gráfico de evolução diária
// (listarSeriesGoogleAds_), que precisa comparar Lead Qualificado × Lead
// Venda dia a dia junto com Cliques/Impressões/Conversões. O total agregado
// (painel "Google Ads" / listarMetricasGoogleAds_) continua usando a versão
// sem quebra por dia, mais simples e mais barata.
function contarLeadsPorCampanhaPorFlagPorDia_(dias, colFlag, colData) {
  var grupos = {}; // utmCampaign cru -> { utm, tokens, porDia }
  try {
    var abaLeads = obterAbaLeadsLancamentos_();
    var lr = abaLeads.getLastRow();
    if (lr < 2) return [];

    var idxFlag = CABECALHO_LEADS_LANCAMENTOS.indexOf(colFlag);
    var idxUtm  = CABECALHO_LEADS_LANCAMENTOS.indexOf('utmCampaign');
    var idxData = CABECALHO_LEADS_LANCAMENTOS.indexOf(colData);
    var dados = abaLeads.getRange(2, 1, lr - 1, CABECALHO_LEADS_LANCAMENTOS.length).getValues();

    var desde = new Date();
    desde.setDate(desde.getDate() - dias);

    dados.forEach(function(r) {
      if (String(r[idxFlag] || '') !== 'Sim') return;
      var utmRaw = String(r[idxUtm] || '').trim();
      if (!utmRaw) return;
      var dataFlag = parseDataMetricaAds_(r[idxData]);
      if (!dataFlag || dataFlag < desde) return;
      if (!grupos[utmRaw]) grupos[utmRaw] = { utm: utmRaw, tokens: tokenizarNomeCampanha_(utmRaw), porDia: {} };
      var chave = Utilities.formatDate(dataFlag, 'America/Sao_Paulo', 'dd/MM');
      if (!grupos[utmRaw].porDia[chave]) grupos[utmRaw].porDia[chave] = { count: 0, dataObj: dataFlag };
      grupos[utmRaw].porDia[chave].count++;
    });
  } catch (e) {}
  return Object.keys(grupos).map(function(k) { return grupos[k]; });
}

// Acha, dentre os grupos (contarLeadsPorCampanhaPorFlag_ ou
// contarLeadsPorCampanhaPorFlagPorDia_ -- ambos têm o campo .tokens), o que
// tem mais sobreposição de palavras com o nome da campanha -- extraído de
// dentro de listarMetricasGoogleAds_ pra ser reaproveitado tanto pra
// "qualificado" quanto pra "convertido em venda", tanto no total agregado
// quanto na série diária, sem duplicar o algoritmo de match.
function melhorGrupoPorNomeCampanha_(nomeCampanha, grupos) {
  var tokensCampanha = tokenizarNomeCampanha_(nomeCampanha);
  var melhorGrupo = null, melhorScore = 0;
  grupos.forEach(function(g) {
    var comuns = g.tokens.filter(function(t) { return tokensCampanha.indexOf(t) >= 0; }).length;
    // Score = fração das palavras do utm_campaign que aparecem no nome da
    // campanha -- o utm costuma ser mais "enxuto" (sem prefixo de
    // conta/anunciante tipo "C1-APPLAN-"), então bater a maioria das
    // palavras DELE já é sinal forte. Exige pelo menos 2 palavras em
    // comum (evita match só por uma palavra genérica tipo "pronto") e
    // pelo menos metade do utm coberta.
    var score = g.tokens.length ? comuns / g.tokens.length : 0;
    if (comuns >= 2 && score >= 0.5 && score > melhorScore) { melhorScore = score; melhorGrupo = g; }
  });
  return melhorGrupo;
}

// Handler do beacon disparado pelo App Lançamentos a cada troca de step
// (registrarEventoFunil_ no client) e no beforeunload (via sendBeacon).
// Pública (sem sessão) -- é disparada por qualquer visitante do funil,
// completando o cadastro ou não. etapaChegada/etapaSaida ficam em branco
// (não 0) quando ausentes, pra não confundir com "etapa 0" numa contagem.
function registrarEventoFunil_(d) {
  try {
    var aba = obterAbaFunilEventos_();
    aba.appendRow([
      Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm:ss'),
      String(d.sessionId || ''),
      (d.etapaChegada !== undefined && d.etapaChegada !== null) ? Number(d.etapaChegada) : '',
      (d.etapaSaida   !== undefined && d.etapaSaida   !== null) ? Number(d.etapaSaida)   : '',
      Number(d.tempoMsEtapaSaida) || 0,
      !!d.abandonou, String(d.canal || ''), String(d.utmSource || ''), String(d.dispositivo || ''),
      // campos comportamentais v2 — retrocompat: 0/'' quando ausentes (eventos antigos)
      Number(d.capaPreco)  || 0,
      Number(d.precoAlvo)  || 0,
      Number(d.areaMin)    || 0,
      Number(d.areaMax)    || 0,
      Number(d.areaE2)     || 0,
      String(d.objetivo    || ''),
      String(d.padroes     || ''),
      String(d.situacoes   || ''),
      !!d.voltou,
      Number(d.numClique)   || 1,
      String(d.utmMedium    || ''),
      // v2.2 — utmCampaign (adicionado ao CABECALHO mas faltava aqui no appendRow)
      String(d.utmCampaign  || ''),
      // v2.3 — utmContent (criativo/variante do anúncio)
      String(d.utmContent   || ''),
    ]);
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

// "Etapa N — Nome" na ordem real de navegação do cliente (ver
// ETAPA_POR_STEP_ em app-lancamentos.html). Usado por listarEstatisticasFunil_
// e por montarBlocoAbandonoEmail_/montarBlocoDadosTecnicosEmail_.
// v3.1 (2026-08): 9 etapas — Confirmação (antiga etapa 4) removida.
// Ordem: 0→5→2→6→1→4→7→9→8 (ver ETAPA_POR_STEP_ em app-lancamentos.html)
var TOTAL_ETAPAS_FUNIL_ = 9;
// Etapa 4 = Resultados (era 5); 5 = Nome (era 6); 6 = Mais Infos (era 7);
// 7 = WhatsApp (era 8); 8 = Agendamento (era 9); 9 = Concluiu (era 10).
var NOME_ETAPA_FUNIL_ = {
  1: 'Capa', 2: 'Perfil', 3: 'Simulador',
  4: 'Resultados', 5: 'Nome', 6: 'Mais Infos', 7: 'WhatsApp',
  8: 'Agendamento', 9: 'Concluiu',
};

// Reconstrói um Date a partir do formato 'dd/MM/yyyy HH:mm:ss' usado em
// TODA gravação de data neste projeto (Utilities.formatDate) -- não dá pra
// comparar strings formatadas direto por período, precisa virar Date.
function parseDataHoraBR_(str) {
  var partes = String(str || '').split(' ');
  var d = (partes[0] || '').split('/');
  var t = (partes[1] || '00:00:00').split(':');
  if (d.length < 3) return null;
  return new Date(Number(d[2]), Number(d[1]) - 1, Number(d[0]), Number(t[0]) || 0, Number(t[1]) || 0, Number(t[2]) || 0);
}

// ═══════════════════════════════════════════════════════════════
// CENTRAL DE INTELIGÊNCIA COMPORTAMENTAL — FASE 2 (API DE AGREGAÇÃO)
// ═══════════════════════════════════════════════════════════════
// Pedido explícito do usuário: transformar os sinais já capturados (Fases
// 145-153) numa camada agregada consultável, base pro painel da Fase 3
// (nova aba "Inteligência" no dashboard.html). As duas funções abaixo são
// as únicas fontes de verdade dessa agregação -- tanto o futuro painel
// quanto os blocos de e-mail (montarBlocoAbandonoEmail_) chamam ELAS, em
// vez de duplicar a lógica de "maior etapa alcançada por sessão".

// Funil de conversão + tempo médio por etapa + performance por origem,
// tudo a partir de FUNIL_EVENTOS_APP (cobre TODA sessão, completa ou não)
// -- e score/tempo médio no funil vindos de INTERESSES (só quem completou
// tem score, já que o lead só existe depois do WhatsApp confirmado).
// params.dias: janela do período (default 30; passe um valor bem alto,
// tipo 36500, pra "histórico completo").
function listarEstatisticasFunil_(params) {
  params = params || {};
  var dias = Number(params.dias) || 30;
  var desde = new Date();
  desde.setDate(desde.getDate() - dias);

  var maxPorSessao = {}, utmPorSessao = {}, dispositivoPorSessao = {};
  var tempoPorEtapaSoma = {}, tempoPorEtapaCont = {};
  var capaPrecoMap = {}, voltouSet = {}; // comportamental v2
  var precoAlvoMap = {}, situacoesMap = {}, objetivoMap = {}, areaMap = {}, areaE2Map = {}, utmMediumMap = {};
  // v2.2 — fallback de utmCampaign direto do FUNIL_EVENTOS (para sessões que
  // nunca chegaram a registrar em ACESSOS_APP por abandonar na capa)
  var utmCampaignFunilMap = {};
  // v2.3 — utmContent (criativo/variante do anúncio) da mesma fonte
  var utmContentFunilMap  = {};
  var utmContentAcessosMap = {}; // fonte primária: ACESSOS_APP

  var abaFunil = obterAbaFunilEventos_();
  var lrF = abaFunil.getLastRow();
  if (lrF >= 2) {
    var idxData    = CABECALHO_FUNIL_EVENTOS_.indexOf('dataHora');
    var idxSession = CABECALHO_FUNIL_EVENTOS_.indexOf('sessionId');
    var idxChegada = CABECALHO_FUNIL_EVENTOS_.indexOf('etapaChegada');
    var idxSaida   = CABECALHO_FUNIL_EVENTOS_.indexOf('etapaSaida');
    var idxTempo   = CABECALHO_FUNIL_EVENTOS_.indexOf('tempoMsEtapaSaida');
    var idxUtm      = CABECALHO_FUNIL_EVENTOS_.indexOf('utmSource');
    var idxDisp     = CABECALHO_FUNIL_EVENTOS_.indexOf('dispositivo');
    var idxCapaPreco  = CABECALHO_FUNIL_EVENTOS_.indexOf('capaPreco');
    var idxVoltou     = CABECALHO_FUNIL_EVENTOS_.indexOf('voltou');
    var idxPrecoAlvo  = CABECALHO_FUNIL_EVENTOS_.indexOf('precoAlvo');
    var idxSituacoes  = CABECALHO_FUNIL_EVENTOS_.indexOf('situacoes');
    var idxObjetivo   = CABECALHO_FUNIL_EVENTOS_.indexOf('objetivo');
    var idxAreaMin    = CABECALHO_FUNIL_EVENTOS_.indexOf('areaMin');
    var idxAreaE2     = CABECALHO_FUNIL_EVENTOS_.indexOf('areaE2');
    var idxUtmMedium    = CABECALHO_FUNIL_EVENTOS_.indexOf('utmMedium');
    var idxUtmCampaignF = CABECALHO_FUNIL_EVENTOS_.indexOf('utmCampaign');
    var idxUtmContentF  = CABECALHO_FUNIL_EVENTOS_.indexOf('utmContent');
    var dadosF = abaFunil.getRange(2, 1, lrF - 1, CABECALHO_FUNIL_EVENTOS_.length).getValues();

    dadosF.forEach(function(r) {
      var dh = parseDataHoraBR_(r[idxData]);
      if (dh && dh < desde) return; // fora do período pedido

      var sid = String(r[idxSession] || '');
      if (!sid) return;

      [r[idxChegada], r[idxSaida]].forEach(function(v) {
        var etapa = Number(v) || 0;
        if (!etapa) return;
        if (!maxPorSessao[sid] || etapa > maxPorSessao[sid]) maxPorSessao[sid] = etapa;
      });

      var etapaSaida = Number(r[idxSaida]) || 0;
      var tempoMs = Number(r[idxTempo]) || 0;
      if (etapaSaida && tempoMs) {
        tempoPorEtapaSoma[etapaSaida] = (tempoPorEtapaSoma[etapaSaida] || 0) + tempoMs;
        tempoPorEtapaCont[etapaSaida] = (tempoPorEtapaCont[etapaSaida] || 0) + 1;
      }

      if (r[idxUtm])  utmPorSessao[sid] = String(r[idxUtm]);
      if (r[idxDisp]) dispositivoPorSessao[sid] = String(r[idxDisp]);

      // comportamental v2 — capaPreco: guarda o 1º valor não-zero da sessão
      if (idxCapaPreco >= 0) {
        var cp = Number(r[idxCapaPreco]) || 0;
        if (cp > 0 && !capaPrecoMap[sid]) capaPrecoMap[sid] = cp;
      }
      // voltou: marca a sessão se QUALQUER evento tiver voltou=true
      if (idxVoltou >= 0) {
        var vv = r[idxVoltou];
        if (vv === true || vv === 'TRUE' || vv === 'true') voltouSet[sid] = true;
      }
      // precoAlvo — guarda o ÚLTIMO valor não-zero (mais refinado = mais próximo do fim do funil)
      if (idxPrecoAlvo >= 0) {
        var pa = Number(r[idxPrecoAlvo]) || 0;
        if (pa > 0) precoAlvoMap[sid] = pa;
      }
      // situacoes — última string não-vazia
      if (idxSituacoes >= 0) {
        var sit = String(r[idxSituacoes] || '');
        if (sit) situacoesMap[sid] = sit;
      }
      // objetivo — último valor não-vazio
      if (idxObjetivo >= 0) {
        var objV = String(r[idxObjetivo] || '');
        if (objV) objetivoMap[sid] = objV;
      }
      // areaMin — último valor não-zero
      if (idxAreaMin >= 0) {
        var am = Number(r[idxAreaMin]) || 0;
        if (am > 0) areaMap[sid] = am;
      }
      // areaE2 — área escolhida no step-5 (Etapa 2), último valor não-zero
      if (idxAreaE2 >= 0) {
        var ae2 = Number(r[idxAreaE2]) || 0;
        if (ae2 > 0) areaE2Map[sid] = ae2;
      }
      // utmMedium (região) — primeiro valor não-vazio da sessão
      if (idxUtmMedium >= 0) {
        var um = String(r[idxUtmMedium] || '');
        if (um && !utmMediumMap[sid]) utmMediumMap[sid] = um;
      }
      // utmCampaign — primeiro valor não-vazio da sessão (fonte secundária de
      // atribuição: cobre quem abandonou antes de registrarAcessoCapa_)
      if (idxUtmCampaignF >= 0) {
        var ucf = String(r[idxUtmCampaignF] || '');
        if (ucf && !utmCampaignFunilMap[sid]) utmCampaignFunilMap[sid] = ucf;
      }
      // utmContent — criativo/variante do anúncio, primeiro valor não-vazio
      if (idxUtmContentF >= 0) {
        var uctf = String(r[idxUtmContentF] || '');
        if (uctf && !utmContentFunilMap[sid]) utmContentFunilMap[sid] = uctf;
      }
    });
  }

  var sessoes = Object.keys(maxPorSessao);
  var totalSessoes = sessoes.length;

  // Histograma de orçamento da capa por faixas de R$100k (comportamental v2)
  var faixasPreco = {};
  Object.keys(capaPrecoMap).forEach(function(sid) {
    var preco = capaPrecoMap[sid];
    if (preco > 0) {
      var faixa = (Math.floor(preco / 100000) * 100).toString();
      faixasPreco[faixa] = (faixasPreco[faixa] || 0) + 1;
    }
  });
  var histogramaPreco = Object.keys(faixasPreco).sort(function(a, b) {
    return parseInt(a) - parseInt(b);
  }).map(function(k) { return { faixa: k, contagem: faixasPreco[k] }; });

  // Breakdown dispositivos e "voltou"
  var sessoesMobile = sessoes.filter(function(sid) {
    return /mobi|android|iphone/i.test(dispositivoPorSessao[sid] || '');
  }).length;
  var voltouSessoes = Object.keys(voltouSet).length;

  // Histograma Orçamento Simulador (precoAlvo) por faixas R$100k
  var faixasSimulador = {};
  Object.keys(precoAlvoMap).forEach(function(sid) {
    var preco = precoAlvoMap[sid];
    if (preco > 0) {
      var fxs = (Math.floor(preco / 100000) * 100).toString();
      faixasSimulador[fxs] = (faixasSimulador[fxs] || 0) + 1;
    }
  });
  var histogramaSimulador = Object.keys(faixasSimulador).sort(function(a,b) {
    return parseInt(a)-parseInt(b);
  }).map(function(k) { return { faixa: k, contagem: faixasSimulador[k] }; });

  // Histograma Bairros — lidos da aba ACESSOS_APP (capaBairros, múltipla escolha por sessão)
  var contBairros = {};
  var idxCapaBairros = CABECALHO_ACESSOS_APP_.indexOf('capaBairros');
  var idxDataAcessos = CABECALHO_ACESSOS_APP_.indexOf('dataHora');
  try {
    var abaAcessos = obterAbaAcessosApp_();
    var lrAc = abaAcessos.getLastRow();
    if (lrAc > 1 && idxCapaBairros >= 0) {
      var dadosAc = abaAcessos.getRange(2, 1, lrAc - 1, CABECALHO_ACESSOS_APP_.length).getValues();
      dadosAc.forEach(function(row) {
        // Usa parseDataHoraBR_ (igual ao funil); se retornar null (Date obj do Sheets),
        // inclui a linha sem filtrar por data (mesmo comportamento do funil).
        var dtRaw = row[idxDataAcessos];
        var dt = (dtRaw instanceof Date) ? dtRaw : parseDataHoraBR_(dtRaw);
        if (dt && dt < desde) return; // "limite" não existe aqui; variável correta é "desde"
        var bStr = String(row[idxCapaBairros] || '').trim();
        if (!bStr) return;
        bStr.split(',').forEach(function(b) {
          b = b.trim();
          if (b) contBairros[b] = (contBairros[b] || 0) + 1;
        });
      });
    }
  } catch(e_) {}
  var histogramaBairros = Object.keys(contBairros).sort(function(a,b) {
    return contBairros[b] - contBairros[a];
  }).map(function(k) { return { faixa: k, contagem: contBairros[k] }; });

  // Demanda por Estágio (situacoes)
  var contEstagios = { pronto: 0, obras: 0 };
  Object.keys(situacoesMap).forEach(function(sid) {
    var s = situacoesMap[sid].toLowerCase();
    if (/pront/.test(s)) contEstagios.pronto++;
    if (/obr|plant/.test(s)) contEstagios.obras++;
  });
  var histogramaEstagios = [
    { label: 'Pronto para Morar', total: contEstagios.pronto },
    { label: 'Em Obras',          total: contEstagios.obras  },
  ];

  // Demanda por Objetivo
  var contObjetivos = { moradia: 0, investimento: 0 };
  Object.keys(objetivoMap).forEach(function(sid) {
    var obj = objetivoMap[sid];
    if (obj === 'moradia') contObjetivos.moradia++;
    else if (obj === 'investimento') contObjetivos.investimento++;
  });
  var histogramaObjetivos = [
    { label: 'Moradia',     total: contObjetivos.moradia     },
    { label: 'Investimento',total: contObjetivos.investimento },
  ];

  // Demanda por Área (areaMin, faixas de 10m²)
  var contAreas = {};
  Object.keys(areaMap).forEach(function(sid) {
    var am = areaMap[sid];
    if (am > 0) {
      var fxa = (Math.floor(am / 10) * 10).toString();
      contAreas[fxa] = (contAreas[fxa] || 0) + 1;
    }
  });
  var histogramaAreas = Object.keys(contAreas).sort(function(a,b) {
    return parseInt(a)-parseInt(b);
  }).map(function(k) { return { faixa: k, contagem: contAreas[k] }; });

  // Demanda por Área E2 (areaE2 — escolha explícita no Passo 1, faixas de 10m²)
  var contAreasE2 = {};
  Object.keys(areaE2Map).forEach(function(sid) {
    var ae2 = areaE2Map[sid];
    if (ae2 > 0) {
      var fxa = (Math.floor(ae2 / 10) * 10).toString();
      contAreasE2[fxa] = (contAreasE2[fxa] || 0) + 1;
    }
  });
  var histogramaAreasE2 = Object.keys(contAreasE2).sort(function(a,b) {
    return parseInt(a)-parseInt(b);
  }).map(function(k) { return { faixa: k, contagem: contAreasE2[k] }; });

  var etapasFunil = [];
  for (var _e = 1; _e <= TOTAL_ETAPAS_FUNIL_; _e++) etapasFunil.push(_e);
  var funil = etapasFunil.map(function(etapa) {
    var alcancaram  = sessoes.filter(function(sid) { return maxPorSessao[sid] >= etapa; }).length;
    var pararamAqui = sessoes.filter(function(sid) { return maxPorSessao[sid] === etapa; }).length;
    return {
      etapa: etapa, nome: NOME_ETAPA_FUNIL_[etapa],
      alcancaram: alcancaram,
      pctTotal: totalSessoes ? Math.round(alcancaram / totalSessoes * 100) : 0,
      pararamAqui: etapa < TOTAL_ETAPAS_FUNIL_ ? pararamAqui : 0,
    };
  });

  var tempoPorEtapa = Object.keys(tempoPorEtapaSoma).map(function(etapa) {
    return {
      etapa: Number(etapa), nome: NOME_ETAPA_FUNIL_[etapa],
      tempoMedioMs: Math.round(tempoPorEtapaSoma[etapa] / tempoPorEtapaCont[etapa]),
    };
  }).sort(function(a, b) { return a.etapa - b.etapa; });

  // Origem/canal -- cruza o UTM da sessão (capturado no 1º beacon) com se
  // ela concluiu (chegou na etapa 8) e o dispositivo predominante.
  var origemAgg = {};
  sessoes.forEach(function(sid) {
    var origem = utmPorSessao[sid] || 'direto';
    if (!origemAgg[origem]) origemAgg[origem] = { sessoes: 0, concluiram: 0, dispositivos: {} };
    origemAgg[origem].sessoes++;
    if (maxPorSessao[sid] >= TOTAL_ETAPAS_FUNIL_) origemAgg[origem].concluiram++;
    var disp = dispositivoPorSessao[sid] || '—';
    origemAgg[origem].dispositivos[disp] = (origemAgg[origem].dispositivos[disp] || 0) + 1;
  });
  var origem = Object.keys(origemAgg).map(function(o) {
    var a = origemAgg[o];
    var dispPredominante = Object.keys(a.dispositivos).sort(function(x, y) {
      return a.dispositivos[y] - a.dispositivos[x];
    })[0] || '—';
    return {
      origem: o, sessoes: a.sessoes,
      taxaConclusao: a.sessoes ? Math.round(a.concluiram / a.sessoes * 100) : 0,
      dispositivoPredominante: dispPredominante,
    };
  }).sort(function(a, b) { return b.sessoes - a.sessoes; });

  // Funil por campanha -- mapeia sessionId→utmCampaign via ACESSOS_APP,
  // depois computa a curva de alcance por etapa para cada UTM Campaign ativa
  // no período. Usado pelo painel de Google Ads na aba Inteligência.
  var campanhaPorSessao = {};
  var abaAc = obterAbaAcessosApp_();
  var lrAc  = abaAc.getLastRow();
  if (lrAc >= 2) {
    var idxAcSid     = CABECALHO_ACESSOS_APP_.indexOf('sessionId');
    var idxAcCamp    = CABECALHO_ACESSOS_APP_.indexOf('utmCampaign');
    var idxAcContent = CABECALHO_ACESSOS_APP_.indexOf('utmContent');
    var idxAcDt      = CABECALHO_ACESSOS_APP_.indexOf('dataHora');
    var dadosAc = abaAc.getRange(2, 1, lrAc - 1, CABECALHO_ACESSOS_APP_.length).getValues();
    dadosAc.forEach(function(r) {
      var dh = parseDataHoraBR_(r[idxAcDt]);
      if (dh && dh < desde) return;
      var sid  = String(r[idxAcSid] || '').trim();
      var camp = String(r[idxAcCamp] || '').trim() || '(direto)';
      if (sid && !campanhaPorSessao[sid]) campanhaPorSessao[sid] = camp;
      // utmContent via ACESSOS_APP (fonte primária)
      if (idxAcContent >= 0) {
        var cnt = String(r[idxAcContent] || '').trim();
        if (sid && cnt && !utmContentAcessosMap[sid]) utmContentAcessosMap[sid] = cnt;
      }
    });
  }
  var campanhasAgg = {};
  sessoes.forEach(function(sid) {
    // Hierarquia: ACESSOS_APP (fonte primária, só existe se o usuário clicou
    // em Continuar na capa) → FUNIL_EVENTOS utmCampaign (fonte secundária,
    // capturada desde o 1º beacon, cobre quem abandonou antes) → '(direto)'.
    var camp = campanhaPorSessao[sid] || utmCampaignFunilMap[sid] || '(direto)';
    if (!campanhasAgg[camp]) campanhasAgg[camp] = { sids: [], concluiram: 0 };
    campanhasAgg[camp].sids.push(sid);
    if (maxPorSessao[sid] >= TOTAL_ETAPAS_FUNIL_) campanhasAgg[camp].concluiram++;
  });
  var _etapasArr_ = [];
  for (var _ei = 1; _ei <= TOTAL_ETAPAS_FUNIL_; _ei++) _etapasArr_.push(_ei);
  var funilPorCampanha = Object.keys(campanhasAgg).map(function(camp) {
    var c = campanhasAgg[camp];
    var total = c.sids.length;
    var campFunil = _etapasArr_.map(function(et) {
      var alc = c.sids.filter(function(sid) { return maxPorSessao[sid] >= et; }).length;
      return { etapa: et, nome: NOME_ETAPA_FUNIL_[et], alcancaram: alc,
               pct: total ? Math.round(alc / total * 100) : 0 };
    });
    return { campanha: camp, sessoes: total,
             taxaConclusao: total ? Math.round(c.concluiram / total * 100) : 0,
             funil: campFunil };
  }).sort(function(a, b) { return b.sessoes - a.sessoes; });

  // Tabela de acessos por UTM completo (source + medium + campaign) --
  // cruza TODOS os sessionIds com suas UTMs resolvidas pela mesma hierarquia
  // do funilPorCampanha. Permite ver no painel de qual combinação de
  // origem/mídia/campanha cada sessão veio, independente de ter chegado na
  // capa ou não (cobre bounces via utmCampaignFunilMap).
  var utmAgg = {};
  sessoes.forEach(function(sid) {
    var src  = utmPorSessao[sid]                                           || '(direto)';
    var med  = utmMediumMap[sid]                                           || '—';
    var camp = campanhaPorSessao[sid]    || utmCampaignFunilMap[sid]       || '—';
    var cont = utmContentAcessosMap[sid] || utmContentFunilMap[sid]        || '—';
    var key  = src + '\t' + med + '\t' + camp + '\t' + cont;
    if (!utmAgg[key]) utmAgg[key] = { source: src, medium: med, campaign: camp, content: cont, sessoes: 0, concluiram: 0 };
    utmAgg[key].sessoes++;
    if (maxPorSessao[sid] >= TOTAL_ETAPAS_FUNIL_) utmAgg[key].concluiram++;
  });
  var acessosPorUTM = Object.keys(utmAgg).map(function(k) {
    var u = utmAgg[k];
    return { source: u.source, medium: u.medium, campaign: u.campaign, content: u.content,
             sessoes: u.sessoes,
             taxaConclusao: u.sessoes ? Math.round(u.concluiram / u.sessoes * 100) : 0 };
  }).sort(function(a, b) { return b.sessoes - a.sessoes; });

  // KPIs de score/tempo total no funil -- só existem pra quem completou
  // (INTERESSES só ganha linha depois do WhatsApp confirmado).
  var scoreSoma = 0, scoreCont = 0, tempoFunilSoma = 0, tempoFunilCont = 0;
  var abaInt = obterAbaInteresses_();
  var lrI = abaInt.getLastRow();
  if (lrI >= 2) {
    var idxDataI = CABECALHO_INTERESSES.indexOf('dataCadastro');
    var idxScore = CABECALHO_INTERESSES.indexOf('score');
    var idxTagsI = CABECALHO_INTERESSES.indexOf('tags');
    var dadosI = abaInt.getRange(2, 1, lrI - 1, CABECALHO_INTERESSES.length).getValues();
    dadosI.forEach(function(r) {
      var dh = parseDataHoraBR_(r[idxDataI]);
      if (dh && dh < desde) return;
      if (r[idxScore]) { scoreSoma += Number(r[idxScore]) || 0; scoreCont++; }
      try {
        var t = JSON.parse(r[idxTagsI] || '{}');
        if (t.tempoSegundos) { tempoFunilSoma += Number(t.tempoSegundos); tempoFunilCont++; }
      } catch (e) {}
    });
  }

  var totalConcluiram = sessoes.filter(function(sid) { return maxPorSessao[sid] >= TOTAL_ETAPAS_FUNIL_; }).length;

  return {
    ok: true,
    periodo: { dias: dias },
    kpis: {
      totalSessoes: totalSessoes,
      taxaConclusao: totalSessoes ? Math.round(totalConcluiram / totalSessoes * 100) : 0,
      scoreMedio: scoreCont ? Math.round(scoreSoma / scoreCont) : null,
      tempoMedioFunilSegundos: tempoFunilCont ? Math.round(tempoFunilSoma / tempoFunilCont) : null,
      sessoesMobile: sessoesMobile,
      sessoesDesktop: totalSessoes - sessoesMobile,
      voltouSessoes: voltouSessoes,
    },
    funil: funil,
    tempoPorEtapa: tempoPorEtapa,
    origem: origem,
    histogramaPreco:     histogramaPreco,
    histogramaSimulador: histogramaSimulador,
    histogramaBairros:   histogramaBairros,
    histogramaEstagios:  histogramaEstagios,
    histogramaObjetivos: histogramaObjetivos,
    histogramaAreas:     histogramaAreas,
    histogramaAreasE2:   histogramaAreasE2,
    funilPorCampanha:    funilPorCampanha,
    acessosPorUTM:       acessosPorUTM,
  };
}

// Regras de segmentação comportamental -- pedido explícito do usuário
// (proposta da Central de Inteligência Comportamental). IMPORTANTE: só dá
// pra calcular essas regras (cardsFavoritos, tempoPorStep etc.) pra quem
// COMPLETOU o funil, porque esses sinais só chegam no payload final
// (submeter(), INTERESSES.tags) -- uma sessão abandonada nunca envia isso.
// Por isso "Abandono precoce" é tratado à parte, direto de FUNIL_EVENTOS_APP
// (única fonte que enxerga quem nunca completou). E "Fora da região" usa
// geoAprox.cidade como proxy simples -- um comparativo de padrão de bairro
// de verdade exigiria uma tabela bairro→padrão que ainda não existe no
// sistema; documentando a limitação em vez de fingir precisão que não tem.
var DEF_SEGMENTOS_COMPORTAMENTAIS_ = [
  {
    chave: 'comparador_preco', nome: 'Comparador de preço',
    teste: function(p) { return p.cardsPrecoVisto.length >= 5 && p.cardsFavoritos.length <= 1; },
  },
  {
    chave: 'decisao_rapida', nome: 'Decisão rápida',
    teste: function(p) { return p.tempoSegundos > 0 && p.tempoSegundos < 90; },
  },
  {
    chave: 'alto_engajamento_sem_favorito', nome: 'Alto engajamento sem favorito',
    teste: function(p) { return p.tempoResultadosMs >= 180000 && p.cardsFavoritos.length === 0; },
  },
  {
    chave: 'fora_da_regiao', nome: 'Fora da região (fora de Goiânia)',
    teste: function(p) {
      return !!p.geoCidade && ['goiânia', 'goiania'].indexOf(p.geoCidade.toLowerCase()) < 0;
    },
  },
  {
    // v3.0: "investidor" era um valor de necessidade que não existe mais
    // (inferência comportamental por palavra-chave). Agora existe o campo
    // objetivo explícito (Tela 2, bifurcação) -- usa ele direto, sinal
    // muito mais confiável que adivinhar pela necessidade escolhida.
    chave: 'investidor_provavel', nome: 'Investidor provável',
    teste: function(p) { return p.objetivo === 'investimento' && p.dispositivo === 'Desktop'; },
  },
];

function listarSegmentosComportamentais_() {
  var contagem = {};
  DEF_SEGMENTOS_COMPORTAMENTAIS_.forEach(function(s) {
    contagem[s.chave] = { nome: s.nome, count: 0, idClientesAmostra: [] };
  });

  var totalLeadsCompletos = 0;
  var abaInt = obterAbaInteresses_();
  var lrI = abaInt.getLastRow();
  if (lrI >= 2) {
    var idxTags = CABECALHO_INTERESSES.indexOf('tags');
    var idxId   = CABECALHO_INTERESSES.indexOf('idCliente');
    var dadosI = abaInt.getRange(2, 1, lrI - 1, CABECALHO_INTERESSES.length).getValues();
    dadosI.forEach(function(r) {
      totalLeadsCompletos++;
      var tags = {};
      try { tags = JSON.parse(r[idxTags] || '{}'); } catch (e) { return; }
      var p = {
        cardsPrecoVisto:   Array.isArray(tags.cardsPrecoVisto) ? tags.cardsPrecoVisto : [],
        cardsFavoritos:    Array.isArray(tags.cardsFavoritos)  ? tags.cardsFavoritos  : [],
        tempoSegundos:     Number(tags.tempoSegundos) || 0,
        // tempoPorStep é indexado pelo STEP-ID cru do DOM (não pela "etapa"
        // de exibição) -- resultados sempre foi step-6, não mudou com a
        // renumeração de etapas do funil.
        tempoResultadosMs: (tags.tempoPorStep && Number(tags.tempoPorStep['6'])) || 0,
        moradias:          Array.isArray(tags.moradias) ? tags.moradias : [],
        objetivo:          tags.objetivo || '',
        dispositivo:       tags.dispositivo || '',
        geoCidade:         (tags.geoAprox && tags.geoAprox.cidade) || '',
      };
      DEF_SEGMENTOS_COMPORTAMENTAIS_.forEach(function(s) {
        if (!s.teste(p)) return;
        contagem[s.chave].count++;
        if (contagem[s.chave].idClientesAmostra.length < 20) {
          contagem[s.chave].idClientesAmostra.push(String(r[idxId] || ''));
        }
      });
    });
  }

  // Abandono precoce (etapa 1-3: Capa, Objetivo/Padrão, Orçamento/Área) --
  // só dá pra ver em FUNIL_EVENTOS_APP, essas sessões nunca se
  // identificaram, não tem lead pra listar. Limiar subiu de 2 pra 3 na
  // v3.0: Objetivo/Padrão virou etapa própria (2), empurrando Orçamento/
  // Área pra 3 -- mesma faixa real de telas "abandono cedo" de antes, só
  // com a numeração nova.
  var totalSessoesFunil = 0, abandonoPrecoce = 0;
  var abaFunil = obterAbaFunilEventos_();
  var lrF = abaFunil.getLastRow();
  if (lrF >= 2) {
    var idxSession = CABECALHO_FUNIL_EVENTOS_.indexOf('sessionId');
    var idxChegada = CABECALHO_FUNIL_EVENTOS_.indexOf('etapaChegada');
    var idxSaida   = CABECALHO_FUNIL_EVENTOS_.indexOf('etapaSaida');
    var dadosF = abaFunil.getRange(2, 1, lrF - 1, CABECALHO_FUNIL_EVENTOS_.length).getValues();
    var maxPorSessao = {};
    dadosF.forEach(function(r) {
      var sid = String(r[idxSession] || '');
      if (!sid) return;
      [r[idxChegada], r[idxSaida]].forEach(function(v) {
        var etapa = Number(v) || 0;
        if (!etapa) return;
        if (!maxPorSessao[sid] || etapa > maxPorSessao[sid]) maxPorSessao[sid] = etapa;
      });
    });
    var sessoes = Object.keys(maxPorSessao);
    totalSessoesFunil = sessoes.length;
    abandonoPrecoce = sessoes.filter(function(sid) { return maxPorSessao[sid] <= 3; }).length;
  }

  var segmentos = DEF_SEGMENTOS_COMPORTAMENTAIS_.map(function(s) {
    return {
      chave: s.chave, nome: s.nome, count: contagem[s.chave].count,
      idClientesAmostra: contagem[s.chave].idClientesAmostra,
    };
  });
  segmentos.push({
    chave: 'abandono_precoce', nome: 'Abandono precoce (Capa/Orçamento)',
    count: abandonoPrecoce, idClientesAmostra: [],
  });

  return {
    ok: true, totalLeadsCompletos: totalLeadsCompletos,
    totalSessoesFunil: totalSessoesFunil, segmentos: segmentos,
  };
}

function obterAbaMixSegmentos_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('MIX_SEGMENTOS_PUBLICADOS');
  if (!aba) {
    aba = ss.insertSheet('MIX_SEGMENTOS_PUBLICADOS');
    aba.setTabColor('#375623');
    aba.appendRow(CABECALHO_MIX_SEGMENTOS);
    aba.setFrozenRows(1);
    aba.getRange(1, 1, 1, CABECALHO_MIX_SEGMENTOS.length)
       .setFontWeight('bold').setBackground('#375623').setFontColor('#ffffff');
  }
  return aba;
}

// Grava o mix de 7 papéis de um segmento (chamado por "Publicar mix" em
// estrategias.html). Upsert por segmentoId+situacao — cada publicação
// SUBSTITUI a anterior do mesmo segmento, não acumula histórico.
function publicarMixSegmento_(d) {
  d = d || {};
  var segmentoId = String(d.segmentoId || '').trim();
  if (!segmentoId) return { ok: false, erro: 'segmentoId obrigatorio' };
  var situacao = String(d.situacao || '').trim();

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var aba = obterAbaMixSegmentos_();
    var idxSeg = CABECALHO_MIX_SEGMENTOS.indexOf('segmentoId');
    var idxSit = CABECALHO_MIX_SEGMENTOS.indexOf('situacao');
    var lr = aba.getLastRow();
    var linhaExistente = -1;
    if (lr >= 2) {
      var dados = aba.getRange(2, 1, lr - 1, CABECALHO_MIX_SEGMENTOS.length).getValues();
      for (var i = 0; i < dados.length; i++) {
        if (String(dados[i][idxSeg] || '') === segmentoId && String(dados[i][idxSit] || '') === situacao) {
          linhaExistente = i + 2;
          break;
        }
      }
    }

    var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    var papeis = d.papeis || {};
    var linha = CABECALHO_MIX_SEGMENTOS.map(function(col) {
      if (col === 'segmentoId')      return segmentoId;
      if (col === 'situacao')        return situacao;
      if (col === 'padrao')          return d.padrao || '';
      if (col === 'faixaPrecoMin')   return Number(d.faixaPrecoMin) || 0;
      if (col === 'faixaPrecoMax')   return Number(d.faixaPrecoMax) || 0;
      if (col === 'dataPublicacao')  return agora;
      if (col === 'isca_id')         return papeis.ISCA || '';
      if (col === 'alvo1_id')        return papeis.ALVO_1 || '';
      if (col === 'alvo2_id')        return papeis.ALVO_2 || '';
      if (col === 'alvo3_id')        return papeis.ALVO_3 || '';
      if (col === 'ancoraSup_id')    return papeis.ANCORA_SUP || '';
      if (col === 'ancoraInf_id')    return papeis.ANCORA_INF || '';
      if (col === 'complementar_id') return papeis.COMPLEMENTAR || '';
      return '';
    });

    if (linhaExistente > 0) {
      aba.getRange(linhaExistente, 1, 1, CABECALHO_MIX_SEGMENTOS.length).setValues([linha]);
    } else {
      aba.appendRow(linha);
    }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function listarMixSegmentosPublicados_() {
  var aba = obterAbaMixSegmentos_();
  var lr  = aba.getLastRow();
  if (lr < 2) return { mixes: [] };
  var dados = aba.getRange(2, 1, lr - 1, CABECALHO_MIX_SEGMENTOS.length).getValues();
  var mixes = dados.filter(function(r) { return r[0]; }).map(function(r) {
    var obj = {};
    CABECALHO_MIX_SEGMENTOS.forEach(function(col, i) { obj[col] = r[i]; });
    return obj;
  });
  return { mixes: mixes };
}

// Agrega as linhas (uma por tipologia/unidade) de um mesmo idEmpreendimento
// num resumo público (preço a partir de, % vendido, situação, bairro/cidade,
// aceita FGTS) — mesma lógica de agruparPorEmpreendimento_/pctVendido já
// usada no front-end (estrategias.html/lancamentos.html), replicada aqui
// pra não depender do navegador do corretor estar aberto.
function resumoEmpreendimento_(idEmpreendimento, todasLinhas) {
  var linhas = todasLinhas.filter(function(l) {
    return l.idEmpreendimento === idEmpreendimento && l.statusAtivo !== 'Excluído';
  });
  if (!linhas.length) return null;

  var precos = linhas.map(function(l) {
    return Number(l.precoMin) || Number(l.precoMedio) || Number(l.preco) || 0;
  }).filter(function(v) { return v > 0; });

  var estoque       = Number(linhas[0].estoque) || 0;
  var totalUnidades = Number(linhas[0].totalUnidades) || 0;
  var pctVendido    = totalUnidades > 0 ? Math.round(((totalUnidades - estoque) / totalUnidades) * 100) : null;

  var quartosVals = linhas.map(function(l) { return Number(l.quartos) || 0; }).filter(function(v) { return v > 0; });
  var areaVals    = linhas.map(function(l) { return Number(l.areaUtil) || 0; }).filter(function(v) { return v > 0; });

  // Tipo de imóvel dominante (mesma ideia de tipoImovelDominante_ em
  // estrategias.html) -- o mais frequente entre as tipologias/unidades.
  var contTipo = {};
  linhas.forEach(function(l) {
    var t = String(l.tipo || '').trim();
    if (t) contTipo[t] = (contTipo[t] || 0) + 1;
  });
  var tipoDominante = '', maxCont = 0;
  Object.keys(contTipo).forEach(function(t) { if (contTipo[t] > maxCont) { maxCont = contTipo[t]; tipoDominante = t; } });

  return {
    idEmpreendimento:  idEmpreendimento,
    nomeEmpreendimento: linhas[0].nomeEmpreendimento || '',
    menorPreco:        precos.length ? Math.min.apply(null, precos) : 0,
    percentualVendido: pctVendido,
    situacao:          linhas[0].status || '',
    bairro:            linhas[0].bairro || '',
    cidade:            linhas[0].cidade || '',
    previsaoEntrega:   linhas[0].previsaoEntrega || '',
    aceitaFgts:        linhas.some(function(l) { return String(l.fgts).trim() === 'Sim'; }),
    quartosMin:        quartosVals.length ? Math.min.apply(null, quartosVals) : null,
    quartosMax:        quartosVals.length ? Math.max.apply(null, quartosVals) : null,
    areaUtilMin:       areaVals.length ? Math.min.apply(null, areaVals) : null,
    areaUtilMax:       areaVals.length ? Math.max.apply(null, areaVals) : null,
    tipoImovel:        tipoDominante,
    temLazer:          linhas.some(function(l) { return !!String(l.lazer || '').trim(); }),
  };
}

// Ordem de prioridade quando o cliente marca MAIS de uma motivação ao mesmo
// tempo (o simulador permite múltipla escolha) — decisão arbitrária, fácil
// de reordenar depois: segue a ordem em que a IA MENTORA listou os critérios.
var ORDEM_PRIORIDADE_MOTIVACAO_ = ['aluguel', 'investidor', 'proprio'];

// Núcleo PURO da escolha de isca — recebe só os resumos já agregados dos 7
// papéis (sem tocar planilha), pra dar pra testar isoladamente. Critério por
// motivação (ver NOVA ESTRATEGIA.txt, adaptado — sem "parcela estimada" nem
// "primeiro imóvel com FGTS", que dependem de dado que ainda não existe):
//   aluguel    -> menor preço entre os 7 (o mais acessível)
//   investidor -> maior % vendido entre os 7 (prova de demanda)
//   proprio    -> ANCORA_SUP se existir (produto de faixa acima, melhor
//                 posicionamento); senão o de maior preço entre os 7
//   default (familia, ou nenhuma motivação reconhecida) -> ISCA; na falta
//                 dela, ALVO_1; na falta dele, o primeiro papel disponível
function escolherIscaEntrePapeis_(papeis, motivacoes) {
  var presentes = ORDEM_PAPEIS_MIX_.filter(function(p) { return papeis[p]; });
  if (!presentes.length) return null;

  var motivacaoEscolhida = ORDEM_PRIORIDADE_MOTIVACAO_.filter(function(m) {
    return (motivacoes || []).indexOf(m) >= 0;
  })[0];

  function papelComMaior_(campo) {
    return presentes.reduce(function(melhor, p) {
      return (!melhor || papeis[p][campo] > papeis[melhor][campo]) ? p : melhor;
    }, null);
  }
  function papelComMenor_(campo) {
    return presentes.reduce(function(melhor, p) {
      return (!melhor || papeis[p][campo] < papeis[melhor][campo]) ? p : melhor;
    }, null);
  }

  var papelEscolhido;
  if (motivacaoEscolhida === 'aluguel') {
    papelEscolhido = papelComMenor_('menorPreco');
  } else if (motivacaoEscolhida === 'investidor') {
    papelEscolhido = papelComMaior_('percentualVendido');
  } else if (motivacaoEscolhida === 'proprio') {
    papelEscolhido = presentes.indexOf('ANCORA_SUP') >= 0 ? 'ANCORA_SUP' : papelComMaior_('menorPreco');
  } else {
    papelEscolhido = presentes.indexOf('ISCA') >= 0 ? 'ISCA'
                    : presentes.indexOf('ALVO_1') >= 0 ? 'ALVO_1'
                    : presentes[0];
  }

  return { papelEscolhido: papelEscolhido, motivacaoUsada: motivacaoEscolhida || null };
}
var ORDEM_PAPEIS_MIX_ = ['ISCA', 'ALVO_1', 'ALVO_2', 'ALVO_3', 'ANCORA_SUP', 'ANCORA_INF', 'COMPLEMENTAR'];

// Escolhe, entre os snapshots de mix já publicados, o que melhor casa com o
// preço declarado pelo cliente. Prioriza um snapshot cuja faixa [min,max]
// CONTENHA o preço; se nenhum contém (preço fora de qualquer faixa
// publicada), cai pro snapshot com a borda mais próxima -- MAS só até um
// limite. Bug real encontrado em produção: cliente com orçamento de R$3M
// (Alto Padrão/Luxo) sempre recebia o mesmo mix de ~R$400-700k, porque só
// existiam segmentos publicados nessa faixa baixa (poucos lançamentos de
// alto padrão pra formar um mix válido ainda) -- "o mais próximo
// disponível" virava sempre esse segmento errado, por mais longe que
// estivesse do pedido real. Acima de LIMIAR_DISTANCIA_RELATIVA_SEGMENTO_
// (a distância até a borda mais próxima, como fração do preço pedido), é
// melhor não achar segmento nenhum (ok:false) do que forçar um mix sem
// nada a ver com o orçamento -- o app cai pro cálculo local, que pelo
// menos respeita o preço/metragem reais declarados.
var LIMIAR_DISTANCIA_RELATIVA_SEGMENTO_ = 0.5;

function encontrarSegmentoMaisProximo_(snapshots, precoAlvo) {
  if (!snapshots.length) return null;
  var contendo = snapshots.filter(function(s) {
    return precoAlvo >= Number(s.faixaPrecoMin) && precoAlvo <= Number(s.faixaPrecoMax);
  });
  if (contendo.length) return contendo[0];

  var maisProximo = snapshots.reduce(function(atual, s) {
    var dist = precoAlvo < Number(s.faixaPrecoMin) ? Number(s.faixaPrecoMin) - precoAlvo
             : precoAlvo > Number(s.faixaPrecoMax) ? precoAlvo - Number(s.faixaPrecoMax) : 0;
    if (!atual || dist < atual._dist) { s._dist = dist; return s; }
    return atual;
  }, null);

  if (!maisProximo) return null;
  var distanciaRelativa = precoAlvo > 0 ? maisProximo._dist / precoAlvo : 0;
  if (distanciaRelativa > LIMIAR_DISTANCIA_RELATIVA_SEGMENTO_) return null;
  return maisProximo;
}

// Motor completo (impuro — lê 2 abas): dado o perfil declarado no app novo
// (motivações, preço-alvo, situação), decide a ISCA a mostrar pro cliente E
// monta o roteiro das 7 ofertas pro corretor. IMPORTANTE: o roteiro (quem é
// ALVO/ANCORA/etc) NUNCA pode ser devolvido pra o navegador do cliente —
// ver selecionarIscaPublico_, o único wrapper que o webhook público chama.
function selecionarIscaInterno_(perfil) {
  perfil = perfil || {};
  var precoAlvo  = Number(perfil.precoAlvo) || 0;
  var situacao   = String(perfil.situacao || 'todos');
  var motivacoes = perfil.motivacoes || [];

  var situacaoBucket = situacao === 'pronto_novo' ? 'NOVOS' : situacao === 'em_obras' ? 'NA_PLANTA' : null;

  var todosSnapshots = listarMixSegmentosPublicados_().mixes;
  var candidatosSnapshot = situacaoBucket
    ? todosSnapshots.filter(function(s) { return s.situacao === situacaoBucket; })
    : todosSnapshots;
  if (!candidatosSnapshot.length) candidatosSnapshot = todosSnapshots; // fallback: nenhum snapshot na situação pedida

  var snapshot = encontrarSegmentoMaisProximo_(candidatosSnapshot, precoAlvo);
  if (!snapshot) return { ok: false, erro: 'nenhum mix publicado compatível com esse orçamento' };

  var todasLinhas = listarLancamentos_().lancamentos;
  var IDS_POR_PAPEL_ = {
    ISCA: 'isca_id', ALVO_1: 'alvo1_id', ALVO_2: 'alvo2_id', ALVO_3: 'alvo3_id',
    ANCORA_SUP: 'ancoraSup_id', ANCORA_INF: 'ancoraInf_id', COMPLEMENTAR: 'complementar_id',
  };
  var papeis = {};
  ORDEM_PAPEIS_MIX_.forEach(function(p) {
    var id = snapshot[IDS_POR_PAPEL_[p]];
    papeis[p] = id ? resumoEmpreendimento_(id, todasLinhas) : null;
  });

  var escolha = escolherIscaEntrePapeis_(papeis, motivacoes);
  if (!escolha) return { ok: false, erro: 'mix publicado sem nenhum papel valido' };

  var roteiro = ORDEM_PAPEIS_MIX_.filter(function(p) { return papeis[p]; }).map(function(p) {
    return { papel: p, escolhidoComoIsca: p === escolha.papelEscolhido, resumo: papeis[p] };
  });

  return {
    ok: true,
    segmentoUsado: snapshot.segmentoId,
    motivacaoUsada: escolha.motivacaoUsada,
    isca: papeis[escolha.papelEscolhido],
    roteiro: roteiro,
  };
}

// Wrapper PÚBLICO — chamado pelo webhook sem sessão (app-lancamentos.html é
// uma landing page de captura, igual o simulador, sem login). Devolve o mix
// inteiro (até 7 ofertas, dados públicos de cada uma) SEM o campo "papel" —
// o cliente vê o conjunto de ofertas, mas nunca sabe qual delas o motor
// escolheu como isca nem que existe um alvo "melhor" sendo escondido. Ordena
// por preço (cresente) só pra dar uma ordem previsível de exibição -- não é
// a ordem de prioridade do motor (evita vazar posição=papel por padrão).
function selecionarIscaPublico_(perfil) {
  var res = selecionarIscaInterno_(perfil);
  if (!res.ok) return res;
  var ofertas = res.roteiro
    .map(function(r) { return r.resumo; })
    .sort(function(a, b) { return (a.menorPreco || 0) - (b.menorPreco || 0); });
  return { ok: true, ofertas: ofertas };
}

// ID permanente do lead BaseImob (LL-NNNNN) — mesmo mecanismo de
// proximoIdCliente_/proximoIdLancamento_, mas em contador próprio: LL nunca
// pode colidir com CLI (CONTATOS) nem com LAN (LANCAMENTOS).
function proximoIdLeadLancamento_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var aba    = obterAbaLeadsLancamentos_();
    var lr     = aba.getLastRow();
    var maxNum = 0;
    if (lr >= 2) {
      var idxId = CABECALHO_LEADS_LANCAMENTOS.indexOf('idCliente') + 1;
      var vals  = aba.getRange(2, idxId, lr - 1, 1).getValues();
      vals.forEach(function(row) {
        var m = String(row[0] || '').match(/(\d+)\s*$/);
        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      });
    }
    return 'LL-' + String(maxNum + 1).padStart(5, '0');
  } finally {
    lock.releaseLock();
  }
}

// Grava (ou atualiza) um lead do funil BaseImob. Chamado em 2 momentos da
// jornada com o MESMO email: 1) landing envia email (LEAD LANDING PAGE) —
// cria a linha; 2) BaseImob Total completa o cadastro (LEAD QUALIFICADO) —
// atualiza a MESMA linha (upsert por email) em vez de duplicar, já que é a
// mesma pessoa avançando no funil. NUNCA toca a aba CONTATOS.
function salvarLeadLancamento_(d) {
  d = d || {};
  var email = String(d.email || '').trim().toLowerCase();
  if (!email) return { ok: false, erro: 'email obrigatorio' };

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var aba   = obterAbaLeadsLancamentos_();
    var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    var idxEmail = CABECALHO_LEADS_LANCAMENTOS.indexOf('email');
    var idxId    = CABECALHO_LEADS_LANCAMENTOS.indexOf('idCliente');

    var lr = aba.getLastRow();
    var linhaExistente = -1, idExistente = '';
    if (lr >= 2) {
      var dados = aba.getRange(2, 1, lr - 1, CABECALHO_LEADS_LANCAMENTOS.length).getValues();
      for (var i = 0; i < dados.length; i++) {
        if (String(dados[i][idxEmail] || '').trim().toLowerCase() === email) {
          linhaExistente = i + 2;
          idExistente = dados[i][idxId];
          break;
        }
      }
    }

    var id = idExistente || proximoIdLeadLancamento_();
    var linha = CABECALHO_LEADS_LANCAMENTOS.map(function(col) {
      if (col === 'dataCadastro') return linhaExistente > 0 ? undefined : agora; // preserva data original no upsert
      if (col === 'idCliente')    return id;
      return d[col] !== undefined ? d[col] : '';
    });

    if (linhaExistente > 0) {
      // Upsert: mantém dataCadastro original, atualiza o resto (nome/telefone/
      // tags chegam mais completos na 2ª etapa do funil).
      var dataOriginal = aba.getRange(linhaExistente, CABECALHO_LEADS_LANCAMENTOS.indexOf('dataCadastro') + 1).getValue();
      linha[CABECALHO_LEADS_LANCAMENTOS.indexOf('dataCadastro')] = dataOriginal;
      aba.getRange(linhaExistente, 1, 1, CABECALHO_LEADS_LANCAMENTOS.length).setValues([linha]);
    } else {
      aba.appendRow(linha);
    }

    return { ok: true, idCliente: id };
  } finally {
    lock.releaseLock();
  }
}

// Grava o interesse concreto (imóveis selecionados) do lead BaseImob Total.
// Busca o idCliente (LL-NNNNN) em LEADS_LANCAMENTOS pelo email — o
// formulário de "solicitar informações" não manda esse ID diretamente.
// Dispara notificação pro corretor. NUNCA toca a aba CONTATOS.
function salvarInteresse_(d) {
  d = d || {};
  var email    = String(d.email    || '').trim().toLowerCase();
  var telefone = String(d.telefone || '').trim().replace(/\D/g, '');
  var agora    = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');

  // --- Upsert em LEADS_LANCAMENTOS para que o lead apareça no dashboard ---
  var abaLeads       = obterAbaLeadsLancamentos_();
  var lr             = abaLeads.getLastRow();
  var idCliente      = '';
  var linhaExistente = -1;

  if (lr >= 2) {
    var idxEmailLL = CABECALHO_LEADS_LANCAMENTOS.indexOf('email');
    var idxTelLL   = CABECALHO_LEADS_LANCAMENTOS.indexOf('telefone');
    var idxIdLL    = CABECALHO_LEADS_LANCAMENTOS.indexOf('idCliente');
    var dadosLL    = abaLeads.getRange(2, 1, lr - 1, CABECALHO_LEADS_LANCAMENTOS.length).getValues();
    for (var i = 0; i < dadosLL.length; i++) {
      var rowEmail = String(dadosLL[i][idxEmailLL] || '').trim().toLowerCase();
      var rowTel   = String(dadosLL[i][idxTelLL]   || '').trim().replace(/\D/g, '');
      if ((email && rowEmail === email) || (telefone && rowTel === telefone)) {
        idCliente       = String(dadosLL[i][idxIdLL] || '');
        linhaExistente  = i + 2; // 1-indexed, +1 para cabeçalho
        break;
      }
    }
  }

  var idxObs = CABECALHO_LEADS_LANCAMENTOS.indexOf('obs') + 1; // 1-based para setValues
  if (linhaExistente > 0) {
    // Atualiza rankingDetalhado na coluna obs do lead existente
    if (d.rankingDetalhado) abaLeads.getRange(linhaExistente, idxObs).setValue(d.rankingDetalhado);
  } else {
    // Novo lead vindo do funil — gera ID e cria linha em LEADS_LANCAMENTOS
    idCliente = 'BIF-' + agora.replace(/[^0-9]/g, '').slice(0, 12);
    var novaLinha = CABECALHO_LEADS_LANCAMENTOS.map(function(col) {
      if (col === 'dataCadastro')   return agora;
      if (col === 'email')          return email || '';
      if (col === 'nome')           return d.nome || '';
      if (col === 'telefone')       return d.telefone || '';
      if (col === 'canal')          return d.canal || '';
      if (col === 'tipo_contato')   return d.tipo_contato || 'LEAD QUENTE';
      if (col === 'score')          return d.score || 0;
      if (col === 'tags')           return d.tags || '';
      if (col === 'obs')            return d.rankingDetalhado || '';
      if (col === 'qtdEncontrados') return d.qtdInteresse || 0;
      if (col === 'idCliente')      return idCliente;
      if (col === 'gclid')          return d.gclid || '';
      if (col === 'utmCampaign')    return d.utmCampaign || '';
      if (col === 'utmSource')      return d.utmSource || '';
      if (col === 'utmMedium')      return d.utmMedium || '';
      return '';
    });
    abaLeads.appendRow(novaLinha);
  }

  // --- Salva em INTERESSES (histórico de cada interesse do lead) ---
  var aba   = obterAbaInteresses_();
  var linha = CABECALHO_INTERESSES.map(function(col) {
    if (col === 'dataCadastro') return agora;
    if (col === 'idCliente')    return idCliente;
    return d[col] !== undefined ? d[col] : '';
  });
  aba.appendRow(linha);

  enviarNotificacaoAtendente_(d);
  return { ok: true, idCliente: idCliente };
}

var PAPEL_LABEL_EMAIL_ = {
  ISCA: 'Isca (mostrada ao cliente)', ALVO_1: 'Alvo Primário', ALVO_2: 'Alvo Secundário 1',
  ALVO_3: 'Alvo Secundário 2', ANCORA_SUP: 'Âncora Superior', ANCORA_INF: 'Âncora Inferior',
  COMPLEMENTAR: 'Complementar',
};
function formatarMoedaEmail_(v) {
  return 'R$ ' + Math.round(Number(v) || 0).toLocaleString('pt-BR');
}

// Recalcula o roteiro completo (produto alvo real + mix com papéis) a
// partir do MESMO perfil que o cliente declarou (motivações/preço/situação,
// dentro de d.tags) -- o cliente NUNCA viu essa informação com papel/rótulo
// (ver selecionarIscaPublico_); só o corretor recebe isso aqui, por e-mail,
// no momento em que o lead chega. Falha silenciosa: se não der pra
// recalcular (tags mal formado, nenhum mix publicado pro segmento), o
// e-mail ainda sai — só sem esse bloco extra.
// "COD (Nome do empreendimento)" a partir de um objeto `resumo`
// (resumoEmpreendimento_, que já carrega nomeEmpreendimento) -- mesmo
// padrão de idComNomeEmail_, mas sem precisar de lookup num ranking (o
// resumo já vem com o nome embutido).
function idComNomeResumoEmail_(resumo) {
  if (!resumo || !resumo.idEmpreendimento) return '-';
  return resumo.nomeEmpreendimento
    ? (resumo.idEmpreendimento + ' (' + resumo.nomeEmpreendimento + ')')
    : resumo.idEmpreendimento;
}

function montarBlocoRoteiroEmail_(d) {
  try {
    var tags = JSON.parse(d.tags || '{}');
    var perfil = { motivacoes: tags.moradias || [], precoAlvo: tags.precoAlvo, situacao: tags.filtroSituacao };
    var res = selecionarIscaInterno_(perfil);
    if (!res.ok) return '\n\n(Mix estratégico indisponível: ' + res.erro + ')';

    var rankingRaw = [];
    try { rankingRaw = JSON.parse(d.rankingDetalhado || '[]'); } catch(e) {}
    var codSeqPorId = {};
    rankingRaw.forEach(function(r) { if (r.id && r.codSeq) codSeqPorId[r.id] = r.codSeq; });

    function formatarIdMix_(resumo) {
      if (!resumo || !resumo.idEmpreendimento) return '-';
      var base = resumo.nomeEmpreendimento
        ? (resumo.idEmpreendimento + ' (' + resumo.nomeEmpreendimento + ')')
        : resumo.idEmpreendimento;
      var cod = codSeqPorId[resumo.idEmpreendimento];
      return cod ? (cod + ' | ' + base) : base;
    }

    var alvo1 = res.roteiro.filter(function(r) { return r.papel === 'ALVO_1'; })[0];
    var linhas = ['', '', '═══ MIX ESTRATÉGICO (segmento ' + res.segmentoUsado + ') ═══'];
    if (alvo1) {
      linhas.push('PRODUTO ALVO: ' + formatarIdMix_(alvo1.resumo) + ' — ' +
        formatarMoedaEmail_(alvo1.resumo.menorPreco) + ' · ' + (alvo1.resumo.percentualVendido || 0) + '% vendido' +
        (alvo1.escolhidoComoIsca ? ' (é o MESMO produto mostrado ao cliente como isca)' : ''));
    }
    linhas.push('MIX MONTADO:');
    res.roteiro.forEach(function(r) {
      linhas.push('  ' + PAPEL_LABEL_EMAIL_[r.papel] + (r.escolhidoComoIsca ? ' [ISCA]' : '') + ': ' +
        formatarIdMix_(r.resumo) + ' — ' + formatarMoedaEmail_(r.resumo.menorPreco));
    });
    linhas.push('Demais opções calculadas pelo simulador: ver "IDs selecionados" acima.');
    return linhas.join('\n');
  } catch (e) {
    return '';
  }
}

function padEmail_(str, len) {
  str = String(str === undefined || str === null ? '' : str);
  return str.length >= len ? str.slice(0, len) : str + Array(len - str.length + 1).join(' ');
}

function montarTabelaEmail_(titulo, linhas, colunas) {
  if (!linhas.length) return '';
  var out = ['', titulo,
    colunas.map(function(c) { return padEmail_(c.label, c.width); }).join(' | '),
    colunas.map(function(c) { return Array(c.width + 1).join('-'); }).join('-+-')];
  linhas.forEach(function(r) {
    out.push(colunas.map(function(c) { return padEmail_(c.get(r), c.width); }).join(' | '));
  });
  return out.join('\n');
}

// Tabela chave/valor (CAMPO | VALOR) -- diferente de montarTabelaEmail_
// (que é pra listas de itens do mesmo formato, ex: ranking de imóveis).
// Aqui só a coluna CAMPO é alinhada com largura fixa; VALOR não é truncado
// (pedido explícito do usuário: nada de texto cortado tipo lista de
// "IDs selecionados" com nome de empreendimento, que pode ser longa).
function montarTabelaChaveValorEmail_(titulo, linhas) {
  if (!linhas.length) return '';
  var maxCampo = linhas.reduce(function(m, r) { return Math.max(m, String(r.campo).length); }, 5);
  var out = ['', titulo];
  linhas.forEach(function(r) {
    var valor = (r.valor === undefined || r.valor === null || r.valor === '') ? '-' : r.valor;
    out.push(padEmail_(r.campo, maxCampo) + ' | ' + valor);
  });
  return out.join('\n');
}

// Sinais comportamentais por card capturados no App Lançamentos (Etapa 6:
// clique em "Ver Preço" e favoritar ♥) -- pedido explícito do usuário:
// preferência REAL clicada é mais valiosa que a declarada, o corretor
// precisa saber ANTES de ligar quais empreendimentos específicos geraram
// interesse de verdade. Só entra aqui quem tem os campos precoVisto/
// favoritado no rankingDetalhado (exclusivo do App Lançamentos -- outros
// funis, como baseimob-funil.html, não têm esses campos e ficam de fora).
function montarBlocoInteracaoCardsEmail_(d) {
  try {
    var ranking = JSON.parse(d.rankingDetalhado || '[]');
    var comSinal = ranking.filter(function(r) { return r.precoVisto !== undefined; });
    if (!comSinal.length) return '';

    var favoritos = comSinal.filter(function(r) { return r.favoritado; });
    var naoClicou = comSinal.filter(function(r) { return !r.precoVisto; });

    function codComNome_(r) {
      var cod = r.codSeq || ('Cod. ' + String(r.rank).padStart(3,'0'));
      var emp = r.id || '-';
      var nome = r.nome ? ' (' + r.nome + ')' : '';
      return cod + ' | ' + emp + nome;
    }
    return montarTabelaEmail_('★ FAVORITOS (o cliente curtiu ♥ no app)', favoritos, [
      { label: 'APRESENTADO',  width: 46, get: codComNome_ },
      { label: 'BAIRRO',       width: 22, get: function(r) { return r.bairro || '-'; } },
      { label: 'PREÇO',        width: 14, get: function(r) { return formatarMoedaEmail_(r.precoAPartir); } },
    ]) + '\n//\n//\n//' + montarTabelaEmail_('CARDS QUE O CLIENTE NÃO CLICOU EM "VER PREÇO"', naoClicou, [
      { label: 'APRESENTADO',  width: 46, get: codComNome_ },
      { label: 'BAIRRO',       width: 22, get: function(r) { return r.bairro || '-'; } },
    ]);
  } catch (e) {
    return '';
  }
}

// "Opções extras" (App Lançamentos, Etapa 6): tudo que ficou de fora dos 7
// cards principais, atrás do botão "VER +N OPÇÕES ENCONTRADAS" -- pedido
// explícito do usuário: registrar se o cliente clicou nesse botão, e
// relatar favoritos/não-clicados dessa lista numa TABELA SEPARADA (não
// misturar com a tabela dos cards principais, montarBlocoInteracaoCardsEmail_).
// Vem embutido em d.tags (tags.rankingExtra/tags.verMaisOpcoesClicado), não
// em d.rankingDetalhado -- só existe pro App Lançamentos.
function montarBlocoExtraOpcoesEmail_(d) {
  try {
    var tags = JSON.parse(d.tags || '{}');
    if (!tags.verMaisOpcoesClicado) return '';
    var extra = Array.isArray(tags.rankingExtra) ? tags.rankingExtra : [];
    if (!extra.length) return '';

    var favoritos = extra.filter(function(r) { return r.favoritado; });
    var naoClicou = extra.filter(function(r) { return !r.precoVisto; });

    return '\n\n═══ TABELA EXTRA DE OPÇÕES (cliente clicou em "Ver +' + extra.length + ' opções") ═══' +
      montarTabelaEmail_('★ FAVORITOS', favoritos, [
        { label: 'COD',    width: 10, get: function(r) { return r.id || '-'; } },
        { label: 'BAIRRO', width: 22, get: function(r) { return r.bairro || '-'; } },
        { label: 'PREÇO',  width: 14, get: function(r) { return formatarMoedaEmail_(r.precoAPartir); } },
      ]) + montarTabelaEmail_('NÃO CLICOU EM "VER PREÇO"', naoClicou, [
        { label: 'COD',    width: 10, get: function(r) { return r.id || '-'; } },
        { label: 'BAIRRO', width: 22, get: function(r) { return r.bairro || '-'; } },
      ]);
  } catch (e) {
    return '';
  }
}

// SITUACAO_LABEL_EMAIL_/MORADIA_LABEL_EMAIL_ removidos (v3.0) -- eram pra
// traduzir valores crus (tags.filtroSituacao/tags.moradias) com um mapa que
// não acompanhou a reformulação das telas (novas necessidades por objetivo,
// situação virou multi-select). App Lançamentos agora manda o texto já
// legível pronto (tags.situacaoLabel/tags.necessidadeLabel), então o
// backend só imprime -- sem mapa de tradução pra manter em dia.
var ALTURA_LABEL_EMAIL_   = { baixo: 'Até o 5º andar', medio: 'Do 5º ao 10º andar', alto: 'Acima do 10º andar' };

// "COD (Nome do empreendimento)" -- pedido explícito do usuário: todo ID
// de empreendimento no e-mail vem acompanhado do nome, nunca só o código
// cru. `ranking` é o rankingDetalhado já parseado (tem o campo `nome`).
function idComNomeEmail_(id, ranking) {
  if (!id) return '-';
  var item = ranking.filter(function(r) { return r.id === id; })[0];
  return item && item.nome ? (id + ' (' + item.nome + ')') : id;
}

// Resumo do lead em tabela CAMPO | VALOR -- substitui o dump antigo de
// "Tags: {json cru}" (pedido explícito do usuário: nada de texto de
// formatação técnica) por campos traduzidos pro português, na mesma
// tabela dos dados de contato. Os campos mais "técnicos"/analíticos do
// payload (tempoSegundos, ajustesSlider, origemAcesso, etc.) continuam
// gravados normalmente na planilha (coluna tags, sem alteração) -- só não
// entram mais no e-mail, que é pro corretor ligar, não analisar funil.
// v3.0: objetivo (Moradia/Investimento) e necessidade viraram conceitos
// separados (antes só existia "objetivo" = o que hoje é necessidade). Perfil
// (quartos/vagas/andar vs. tipologia/prioridade) muda por objetivo -- só um
// dos dois blocos entra na tabela, o que faz sentido pro lead em questão.
// Agendamento (Step 9) entra condicionalmente também.
function montarBlocoResumoLeadEmail_(d) {
  var ranking = [];
  try { ranking = JSON.parse(d.rankingDetalhado || '[]'); } catch (e) {}
  var tags = {};
  try { tags = JSON.parse(d.tags || '{}'); } catch (e) {}

  var idsComNome = ranking.length
    ? ranking.map(function(r) { return idComNomeEmail_(r.id, ranking); }).join(', ')
    : (d.idsInteresse || '-');

  var ehInvestimento = tags.objetivo === 'investimento';
  var padroesTxt = (Array.isArray(tags.padroes) && tags.padroes.length) ? tags.padroes.join(', ') : '-';
  var metragem = tags.metragemAlvo
    ? tags.metragemAlvo + ' m²' + (Array.isArray(tags.areaRange) ? ' (considera ' + tags.areaRange[0] + '–' + tags.areaRange[1] + ' m²)' : '')
    : '-';

  var linhas = [
    { campo: 'Nome',                      valor: d.nome || '(sem nome)' },
    { campo: 'Email',                     valor: d.email },
    { campo: 'WhatsApp',                  valor: d.telefone },
    { campo: 'Score',                     valor: d.score },
    { campo: 'Qtd. imóveis de interesse', valor: d.qtdInteresse },
    { campo: 'IDs selecionados',          valor: idsComNome },
    { campo: 'Objetivo',                  valor: ehInvestimento ? 'Investimento' : 'Moradia' },
    { campo: 'Padrão buscado',            valor: padroesTxt },
    { campo: 'Necessidade',               valor: tags.necessidadeLabel || '-' },
    { campo: 'Situação buscada',          valor: tags.situacaoLabel || '-' },
  ];

  if (ehInvestimento) {
    linhas.push({ campo: 'Tipologia',  valor: tags.tipologiaLabel || '-' });
    linhas.push({ campo: 'Prioridade', valor: tags.prioridadeLabel || '-' });
  } else {
    var quartosTxt = tags.quartosPref
      ? tags.quartosPref + (tags.quartosPref >= 5 ? '+' : '') + ' quarto' + (tags.quartosPref > 1 ? 's' : '')
      : '-';
    var vagasTxt = tags.vagasPref
      ? tags.vagasPref + (tags.vagasPref >= 4 ? '+' : '') + ' vaga' + (tags.vagasPref > 1 ? 's' : '')
      : '-';
    linhas.push({ campo: 'Quartos',          valor: quartosTxt });
    linhas.push({ campo: 'Vagas de garagem', valor: vagasTxt });
    linhas.push({ campo: 'Andar preferido',  valor: ALTURA_LABEL_EMAIL_[tags.alturaPref] || '-' });
  }

  linhas.push({ campo: 'Orçamento', valor: tags.precoAlvo ? formatarMoedaEmail_(tags.precoAlvo) : '' });
  linhas.push({ campo: 'Metragem',  valor: metragem });

  linhas.push({ campo: 'Deseja agendar atendimento', valor: tags.desejaAgendar === true ? 'Sim' : (tags.desejaAgendar === false ? 'Não' : '-') });
  if (tags.desejaAgendar === true) {
    linhas.push({ campo: 'Dia do agendamento',     valor: formatarDataAgendaEmail_(tags.agendaDia) });
    linhas.push({ campo: 'Horário do agendamento', valor: tags.agendaHora || '-' });
    linhas.push({ campo: 'Modo de atendimento',    valor: tags.agendaModoLabel || '-' });
  }

  linhas.push({ campo: 'Produto mostrado (isca)', valor: idComNomeEmail_(tags.idEmpreendimentoIsca, ranking) });
  linhas.push({ campo: 'Canal', valor: d.canal });
  linhas.push({ campo: 'Data',  valor: Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') });

  return montarTabelaChaveValorEmail_('RESUMO DO LEAD', linhas);
}

function segundosParaTextoEmail_(ms) {
  var s = Math.round((Number(ms) || 0) / 1000);
  if (s < 60) return s + 's';
  return Math.floor(s / 60) + 'min ' + (s % 60) + 's';
}

// "Etapa N — Nome" na mesma ordem de navegação real do cliente (ver
// ETAPA_POR_STEP_ em app-lancamentos.html) -- chave aqui é o step-id CRU
// que chega em tags.tempoPorStep (objeto {stepId: ms}).
var NOME_ETAPA_POR_STEP_EMAIL_ = {
  0: 'Etapa 1 — Capa', 5: 'Etapa 2 — Perfil', 2: 'Etapa 3 — Simulador',
  6: 'Etapa 4 — Resultados', 1: 'Etapa 5 — Nome',
  4: 'Etapa 6 — Mais Infos', 7: 'Etapa 7 — WhatsApp', 9: 'Etapa 8 — Agendamento',
};

// Dados técnicos capturados sem perguntar nada ao cliente (pedido explícito
// do usuário): tempo por etapa, tempo na tela de resultados, dispositivo,
// horário de acesso, origem (UTM completo) e geolocalização aproximada por
// IP. Tudo já vem pronto em d.tags (app-lancamentos.html) -- aqui só
// traduz pra tabela legível.
function montarBlocoDadosTecnicosEmail_(d) {
  try {
    var tags = JSON.parse(d.tags || '{}');
    var tempoPorStep = tags.tempoPorStep || {};
    var tempoTotalMs = Object.keys(tempoPorStep).reduce(function(acc, k) { return acc + (Number(tempoPorStep[k]) || 0); }, 0);
    var geo = tags.geoAprox;
    var geoTxt = geo && (geo.cidade || geo.regiao) ? [geo.cidade, geo.regiao, geo.pais].filter(Boolean).join(', ') : '';
    var origemTxt = [tags.utmSource || tags.origemAcesso, tags.utmMedium, tags.utmCampaign].filter(Boolean).join(' / ');

    var resumo = montarTabelaChaveValorEmail_('DADOS TÉCNICOS CAPTURADOS', [
      { campo: 'Dispositivo',                 valor: tags.dispositivo },
      { campo: 'Hora de acesso',              valor: (tags.horaAcesso !== undefined && tags.horaAcesso !== null && tags.horaAcesso !== '') ? tags.horaAcesso + 'h' : '' },
      { campo: 'Origem de acesso (UTM)',      valor: origemTxt },
      { campo: 'Geolocalização aproximada',   valor: geoTxt },
      { campo: 'Tempo total no simulador',    valor: tempoTotalMs ? segundosParaTextoEmail_(tempoTotalMs) : '' },
      { campo: 'Tempo na tela de resultados', valor: tempoPorStep['6'] ? segundosParaTextoEmail_(tempoPorStep['6']) : '' },
    ]);

    // Ordem de navegação real do cliente, não a ordem crescente dos
    // step-ids crus (que pula: confirmação é step-3 mas vem antes de nome,
    // que é step-1) -- mesma ordem de ETAPA_POR_STEP_ em app-lancamentos.html.
    var ORDEM_STEP_IDS_ = [0, 5, 2, 6, 1, 4, 7, 9]; // Confirmação (step-3) removida
    var linhasTempo = ORDEM_STEP_IDS_
      .filter(function(k) { return tempoPorStep[k] !== undefined; })
      .map(function(k) { return { etapa: NOME_ETAPA_POR_STEP_EMAIL_[k], tempo: segundosParaTextoEmail_(tempoPorStep[k]) }; });
    var tabelaTempo = montarTabelaEmail_('TEMPO POR ETAPA', linhasTempo, [
      { label: 'ETAPA', width: 26, get: function(r) { return r.etapa; } },
      { label: 'TEMPO',  width: 12, get: function(r) { return r.tempo; } },
    ]);

    return resumo + '\n//\n//\n//' + tabelaTempo;
  } catch (e) {
    return '';
  }
}

// Taxa de abandono por etapa -- agregado histórico (TODAS as sessões já
// registradas em FUNIL_EVENTOS_APP, não só a deste lead). Pedido explícito
// do usuário: "essencial pra saber onde o funil vaza". Pra cada sessão,
// pega a MAIOR etapa alcançada; a partir disso calcula, por etapa: quantas
// sessões chegaram até ali (alcançaram) e quantas pararam exatamente ali
// (não avançaram mais).
// Reaproveita listarEstatisticasFunil_ (Fase 2) em vez de recalcular reach/
// dropout aqui -- histórico completo (dias bem alto), não só os últimos 30.
function montarBlocoAbandonoEmail_() {
  try {
    var stats = listarEstatisticasFunil_({ dias: 36500 });
    if (!stats.ok || !stats.kpis.totalSessoes) return '';

    var linhas = stats.funil.map(function(f) {
      return {
        etapa: 'Etapa ' + f.etapa + ' — ' + f.nome,
        alcancaram: f.alcancaram,
        pctTotal: f.pctTotal + '%',
        pararamAqui: f.pararamAqui,
      };
    });

    return montarTabelaEmail_('TAXA DE ABANDONO POR ETAPA (histórico agregado, ' + stats.kpis.totalSessoes + ' sessões)', linhas, [
      { label: 'ETAPA',        width: 24, get: function(r) { return r.etapa; } },
      { label: 'ALCANÇARAM',   width: 11, get: function(r) { return String(r.alcancaram); } },
      { label: '% DO TOTAL',   width: 11, get: function(r) { return r.pctTotal; } },
      { label: 'PARARAM AQUI', width: 13, get: function(r) { return String(r.pararamAqui); } },
    ]);
  } catch (e) {
    return '';
  }
}

// "YYYY-MM-DD" (valor cru do <input type="date">, o que o front manda) ->
// "dd/MM/yyyy" pra leitura -- usada no destaque do topo e na tabela RESUMO
// DO LEAD (as duas mostravam a data crua antes).
function formatarDataAgendaEmail_(iso) {
  var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? (m[3] + '/' + m[2] + '/' + m[1]) : (iso || '-');
}

// Destaque do agendamento logo no topo do e-mail -- pedido explícito do
// usuário: dia/horário ficavam enterrados no meio da tabela RESUMO DO LEAD,
// só visíveis rolando a mensagem inteira. Um lead que já escolheu dia/hora
// não pode depender de o corretor ler a tabela toda pra notar isso.
function montarDestaqueAgendamentoEmail_(tags) {
  if (tags.desejaAgendar !== true) return '';
  var linha = '========================================';
  return [
    linha,
    '📌 AGENDADO PARA ' + formatarDataAgendaEmail_(tags.agendaDia) + ' ÀS ' + (tags.agendaHora || '-'),
    tags.agendaModoLabel ? ('   ' + tags.agendaModoLabel) : '',
    linha,
  ].filter(Boolean).join('\n');
}

// E-mail pro corretor sempre que um lead pede atendimento — é o momento
// mais quente do funil BaseImob, não pode passar batido.
function enviarNotificacaoAtendente_(d) {
  try {
    var nome = d.nome || '(sem nome)';
    // Assunto muda por desejaAgendar (Step 9, App Lançamentos) -- pedido
    // explícito do usuário. Leads sem esse campo (ex: BaseImob, que não
    // passa pela pergunta de agendamento) mantêm o assunto genérico de sempre.
    var tagsAssunto = {};
    try { tagsAssunto = JSON.parse(d.tags || '{}'); } catch (eAssunto) {}
    // 📝 (memo/notepad) no lugar de 📆 -- pedido explícito do usuário:
    // ícones de calendário (📅 📆) mostram números em muitos clientes de
    // e-mail/celular, o que confundia com o dia real do agendamento. 📝
    // é neutro e não carrega número embutido no desenho.
    var prefixoAssunto = tagsAssunto.desejaAgendar === true  ? '📝 AGENDAMENTO DE LEAD'
                       : tagsAssunto.desejaAgendar === false ? '⚠️ LEAD NÃO AGENDADO'
                       : '🔥 LEAD QUENTE';
    var sep = '\n//\n//\n//';
    var corpo = montarDestaqueAgendamentoEmail_(tagsAssunto);
    corpo += (corpo ? sep : '') + montarBlocoResumoLeadEmail_(d);
    corpo += sep + montarBlocoRoteiroEmail_(d);
    corpo += sep + montarBlocoInteracaoCardsEmail_(d);
    corpo += montarBlocoExtraOpcoesEmail_(d);
    corpo += sep + montarBlocoDadosTecnicosEmail_(d);
    corpo += sep + montarBlocoAbandonoEmail_();
    MailApp.sendEmail({
      to: ADM_EMAIL,
      subject: prefixoAssunto + ' — ' + nome + ' solicitou informações',
      body: corpo
    });
  } catch(e) {
    Logger.log('Falha ao enviar notificacao de lead quente: ' + e.message);
  }
}

// ═══════════════════════════════════════════════════════════════
// INTEGRAÇÃO BASE INTELIGENTE ↔ BASE IMOB
// ═══════════════════════════════════════════════════════════════
// Funções que conectam os dois sistemas: listar leads capturados pelo
// funil externo e migrá-los para CONTATOS quando o corretor decidir
// qualificá-los. O corretor vê os leads no dashboard e escolhe quais
// valem cadastrar — sem contaminar CONTATOS com leads ainda frios.

// Lista todos os leads de LEADS_LANCAMENTOS cruzados com INTERESSES,
// para exibição na aba "BaseImob" do dashboard.
function listarLeadsBaseimob_() {
  var abaLeads = obterAbaLeadsLancamentos_();
  var lr = abaLeads.getLastRow();
  if (lr < 2) return { leads: [] };

  var dados = abaLeads.getRange(2, 1, lr - 1, CABECALHO_LEADS_LANCAMENTOS.length).getValues();
  var leads = [];
  dados.forEach(function(r) {
    var obj = {};
    CABECALHO_LEADS_LANCAMENTOS.forEach(function(col, i) { obj[col] = r[i]; });
    if (obj.email || obj.telefone) leads.push(obj);
  });

  // Coleta idOfertas de interesse para cada lead
  var interesses = {};
  var abaInt = obterAbaInteresses_();
  var lrInt  = abaInt.getLastRow();
  if (lrInt >= 2) {
    var idxIdInt  = CABECALHO_INTERESSES.indexOf('idCliente');
    var idxIdsInt = CABECALHO_INTERESSES.indexOf('idsInteresse');
    var idxQtd    = CABECALHO_INTERESSES.indexOf('qtdInteresse');
    var dadosInt  = abaInt.getRange(2, 1, lrInt - 1, CABECALHO_INTERESSES.length).getValues();
    dadosInt.forEach(function(r) {
      var id  = String(r[idxIdInt]  || '').trim();
      var ids = String(r[idxIdsInt] || '').trim();
      if (!id) return;
      if (!interesses[id]) interesses[id] = { ids: [], qtd: 0 };
      if (ids) ids.split(',').forEach(function(x) {
        x = x.trim();
        if (x && interesses[id].ids.indexOf(x) < 0) interesses[id].ids.push(x);
      });
      interesses[id].qtd += parseInt(r[idxQtd]) || 0;
    });
  }

  leads.forEach(function(lead) {
    var inter = interesses[lead.idCliente] || { ids: [], qtd: 0 };
    lead.idsInteresse = inter.ids.join(', ');
    lead.qtdInteresse = inter.qtd || inter.ids.length;
  });

  // Mais recentes primeiro
  leads.sort(function(a, b) {
    return String(b.dataCadastro) > String(a.dataCadastro) ? 1 : -1;
  });

  return { leads: leads };
}

// Migra um lead do BaseImob para CONTATOS.
// — Verifica duplicidade por email antes de criar.
// — Pré-preenche produtoOrigem com os idOfertas que o lead marcou em
//   INTERESSES, para o motor de matching já ter uma pista do produto certo.
// — Marca o lead em LEADS_LANCAMENTOS como "MIGRADO CONTATOS".
// ═══════════════════════════════════════════════════════════════════════════════
// LEADS IMOBZI
// ═══════════════════════════════════════════════════════════════════════════════

function obterAbaLeadsImobzi_() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('LEADS_IMOBZI');
  if (!aba) {
    aba = ss.insertSheet('LEADS_IMOBZI');
    aba.appendRow(CABECALHO_LEADS_IMOBZI);
    aba.getRange(1, 1, 1, CABECALHO_LEADS_IMOBZI.length)
       .setFontWeight('bold').setBackground('#1a1a2e').setFontColor('#ffffff');
    aba.setFrozenRows(1);
  }
  return aba;
}

function salvarLeadImobzi_(d) {
  // Aceita payload direto OU payload no formato webhook Imobzi (lead.*)
  var lead    = d.lead || d;

  // Filtra leads de outras contas: apenas processa leads onde o gestor
  // responsável seja leonardoviana@lidderimobiliaria.com.br.
  // Se o campo manager.user não vier no payload (ex: sync manual), aceita.
  var CONTA_IMOBZI = 'leonardoviana@lidderimobiliaria.com.br';
  var mgr       = lead.manager && lead.manager.user ? lead.manager.user : {};
  var mgrEmail  = String(mgr.email || mgr.login || mgr.username || '').trim().toLowerCase();
  if (mgrEmail && mgrEmail !== CONTA_IMOBZI) {
    return { ok: false, ignorado: true, motivo: 'lead de outra conta: ' + mgrEmail };
  }

  // Suporta tanto payload nativo do webhook Imobzi quanto nosso formato interno flat.
  // Imobzi usa: fullname, cellphone.number, properties[] (array), contact_id, media_source.
  var nome     = String(lead.fullname || lead.name  || lead.nome    || '').trim();
  var email    = String(lead.email    || '').trim().toLowerCase();
  var cel_     = lead.cellphone || {};
  var tel      = String(cel_.number || lead.phone || lead.telefone || '').replace(/\D/g,'');
  var msg      = String(lead.message || lead.mensagem || '').trim();
  var idImobzi = String(lead.contact_id || lead.id || lead.idLeadImobzi || '').trim();
  var canal    = String(lead.media_source || lead.source || lead.canal || 'Imobzi').trim();

  // Imóvel: Imobzi envia 'properties' (array); formato interno usa 'property' (objeto)
  var props_  = Array.isArray(lead.properties) ? lead.properties : [];
  var prop    = props_[0] || lead.property || {};
  var codIm   = String(prop.reference || prop.code || prop.codigo || lead.codigoImovel || '').trim();
  var nomeIm  = String(prop.name      || prop.nome || lead.nomeImovel   || '').trim();
  var precoIm = Number(prop.price     || lead.precoImovel || 0);
  var tipoIm  = String(prop.type      || lead.tipoImovel  || '').trim();
  var bairro  = String(prop.neighborhood || prop.bairro || lead.bairro || '').trim();
  var final   = String(prop.usage     || lead.finalidade  || '').trim();

  if (!nome) return { ok: false, erro: 'dados insuficientes' };

  // Verifica duplicidade em CONTATOS por email ou telefone
  var idClienteBase = '';
  var statusBase    = 'NOVO';
  var aba = getAba();
  if (aba.getLastRow() > 1) {
    var dados  = aba.getDataRange().getValues();
    var cab    = dados[0];
    var iEmail = cab.indexOf('email');
    var iTel   = cab.indexOf('telefone');
    var iId    = cab.indexOf('idCliente');
    for (var i = 1; i < dados.length; i++) {
      var eEx = String(dados[i][iEmail] || '').trim().toLowerCase();
      var tEx = String(dados[i][iTel]   || '').replace(/\D/g,'');
      if ((email && eEx === email) || (tel && tEx === tel)) {
        idClienteBase = String(dados[i][iId] || '');
        statusBase    = 'JÁ NA BASE';
        break;
      }
    }
  }

  // Verifica duplicidade em LEADS_IMOBZI — duplicado de VERDADE é o mesmo
  // negócio (mesmo idLeadImobzi, ex: Imobzi reenviando o webhook do mesmo
  // deal) OU o mesmo cliente manifestando interesse no MESMO imóvel de novo.
  // Achar o cliente por tel/email SOZINHO não basta: antes disso descartava
  // qualquer novo lead desse cliente pra um imóvel DIFERENTE, escondendo um
  // segundo (ou mais) pedido de interesse genuíno — o cliente que pede um
  // apto e depois pede uma casa, por exemplo, precisa aparecer com os DOIS
  // imóveis na lista de leads, não só o primeiro.
  var abaLeads = obterAbaLeadsImobzi_();
  var lr = abaLeads.getLastRow();
  if (lr > 1) {
    var ld       = abaLeads.getRange(2, 1, lr - 1, CABECALHO_LEADS_IMOBZI.length).getValues();
    var iIdIm    = CABECALHO_LEADS_IMOBZI.indexOf('idLeadImobzi');
    var iLTel    = CABECALHO_LEADS_IMOBZI.indexOf('telefone');
    var iLEm     = CABECALHO_LEADS_IMOBZI.indexOf('email');
    var iLCod    = CABECALHO_LEADS_IMOBZI.indexOf('codigoImovel');
    var iLNomeIm = CABECALHO_LEADS_IMOBZI.indexOf('nomeImovel');
    var codNovo  = codIm.trim().toLowerCase();
    var nomeNovo = nomeIm.trim().toLowerCase();
    for (var j = 0; j < ld.length; j++) {
      var tLd = String(ld[j][iLTel] || '').replace(/\D/g,'');
      var eLd = String(ld[j][iLEm]  || '').trim().toLowerCase();
      var iLd = String(ld[j][iIdIm] || '').trim();
      var mesmoNegocio = idImobzi && iLd === idImobzi;
      var mesmoCliente = (tel && tLd === tel) || (email && eLd === email);
      if (!mesmoNegocio && !mesmoCliente) continue;

      var codLd    = String(ld[j][iLCod]    || '').trim().toLowerCase();
      var nomeLdIm = String(ld[j][iLNomeIm] || '').trim().toLowerCase();
      var mesmoImovel = (codNovo && codLd === codNovo) ||
                         (!codNovo && !codLd && nomeNovo && nomeLdIm === nomeNovo);

      if (mesmoNegocio || (mesmoCliente && mesmoImovel)) {
        return { ok: true, duplicado: true, statusBase: statusBase, msg: 'lead ja existe' };
      }
      // Mesmo cliente, imóvel diferente — não é duplicado, segue o fluxo
      // normal e grava como um novo lead (nova linha) pra esse cliente.
    }
  }

  var row = new Array(CABECALHO_LEADS_IMOBZI.length).fill('');
  var put = function(col, val) {
    var idx = CABECALHO_LEADS_IMOBZI.indexOf(col);
    if (idx >= 0) row[idx] = val;
  };
  put('dataCadastro',  Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'));
  put('nome',          nome);
  put('email',         email);
  put('telefone',      tel);
  put('codigoImovel',  codIm);
  put('nomeImovel',    nomeIm);
  put('precoImovel',   precoIm);
  put('tipoImovel',    tipoIm);
  put('bairro',        bairro);
  put('finalidade',    final);
  put('mensagem',      msg);
  put('pipeline',      'LEAD');
  put('statusBase',    statusBase);
  put('idClienteBase', idClienteBase);
  put('canal',         canal);
  put('idLeadImobzi',  idImobzi);

  abaLeads.appendRow(row);

  // Email de notificação para o ADM
  try {
    var leadObj = {};
    CABECALHO_LEADS_IMOBZI.forEach(function(c, i) { leadObj[c] = row[i]; });
    enviarEmailNovoLeadImobzi_(leadObj);
  } catch(eEmail) {
    Logger.log('Email falhou: ' + eEmail);
    // Registra no WEBHOOK_LOG para diagnóstico
    try {
      var ssLog_ = SpreadsheetApp.openById(SHEET_ID);
      var logAba_ = ssLog_.getSheetByName('WEBHOOK_LOG') || ssLog_.insertSheet('WEBHOOK_LOG');
      logAba_.appendRow([Utilities.formatDate(new Date(),'America/Sao_Paulo','dd/MM/yyyy HH:mm:ss'),
                         'EMAIL_ERRO', String(eEmail), JSON.stringify(leadObj).substring(0,300)]);
    } catch(eLog_) {}
  }

  return { ok: true, statusBase: statusBase, jaExisteEmBase: statusBase === 'JÁ NA BASE', idClienteBase: idClienteBase };
}

// Extrai tipo e localização do título do deal.
// Padrão Imobzi: "Casa para compra em Residencial Olinda"
//                 ^^^^                    ^^^^^^^^^^^^^^^^^
//                 tipo                    local (bairro/condomínio)
function parseTituloDeal_(titulo) {
  if (!titulo) return { tipo: '', local: '' };
  var m = String(titulo).match(/^(\S+)\s+para\s+\S+\s+em\s+(.+)$/i);
  if (m) return { tipo: m[1].trim(), local: m[2].trim() };
  return { tipo: '', local: String(titulo).trim() };
}

// Busca imóvel na aba REVENDA pelo código — fonte de verdade para enriquecer leads.
// Compara com e sem prefixo "Cód." e caracteres não-alfanuméricos.
function buscarImovelRevenda_(codigo) {
  if (!codigo) return null;
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('REVENDA');
  if (!aba || aba.getLastRow() < 2) return null;
  var dados = aba.getRange(2, 1, aba.getLastRow() - 1, CABECALHO_REVENDA.length).getValues();
  var iCod  = CABECALHO_REVENDA.indexOf('codigo');
  var norm  = String(codigo).replace(/\W/g, '').toLowerCase();
  for (var i = 0; i < dados.length; i++) {
    var cod = String(dados[i][iCod] || '').trim();
    if (cod === codigo || String(cod).replace(/\W/g, '').toLowerCase() === norm) {
      var obj = {};
      CABECALHO_REVENDA.forEach(function(col, j) { obj[col] = dados[i][j]; });
      return obj;
    }
  }
  return null;
}

// Busca imóveis afins na REVENDA para leads Imobzi.
// Ordena por: 1º tipo igual, 2º proximidade de preço. Imóveis sem preço vão ao fim.
function buscarAfinsImovelRevenda_(cod, bairro, tipo, preco) {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('REVENDA');
  if (!aba || aba.getLastRow() < 2) return [];
  var dados = aba.getRange(2, 1, aba.getLastRow() - 1, CABECALHO_REVENDA.length).getValues();
  var norm  = function(s) { return String(s||'').toLowerCase().replace(/\s+/g,' ').trim(); };
  var nTipo = norm(tipo);
  var results = [];
  dados.forEach(function(row) {
    var obj = {};
    CABECALHO_REVENDA.forEach(function(col, j) { obj[col] = row[j]; });
    if (String(obj.codigo || '').trim() === cod) return;
    var rPreco    = Number(String(obj.valorVenda||'').replace(/\D/g,'')) || 0;
    var priceDiff = (preco && rPreco) ? Math.abs(rPreco - preco) / Math.max(rPreco, preco) : 1;
    var tipoMatch = nTipo && norm(obj.tipo) === nTipo ? 0 : 1; // 0 = mesmo tipo, 1 = tipo diferente
    results.push({ obj: obj, tipoMatch: tipoMatch, priceDiff: priceDiff });
  });
  results.sort(function(a, b) {
    if (a.tipoMatch !== b.tipoMatch) return a.tipoMatch - b.tipoMatch;
    return a.priceDiff - b.priceDiff;
  });
  return results.slice(0, 6).map(function(r) {
    var o = r.obj;
    return {
      imoCodigo:     String(o.codigo     || '').trim(),
      imoTipo:       String(o.tipo       || '').trim(),
      imoBairro:     String(o.bairro     || '').trim(),
      imoCondominio: String(o.condominio || '').trim(),
      imoEndereco:   String(o.endereco   || '').trim(),
      imoQuartos:    o.quartos   || '',
      imoSuites:     o.suites    || '',
      imoVagas:      o.vagas     || '',
      imoAreaUtil:   o.areaUtil  || '',
      imoValorVenda: String(o.valorVenda || '').trim(),
      imoPadrao:     String(o.padrao     || '').trim(),
      imoFoto:       String(o.foto       || '').trim(),
      imoUrl:        String(o.urlSite    || '').trim(),
      fonte:         'REVENDA',
      scoreMatch:    Math.round((1 - r.priceDiff) * 100)
    };
  });
}

// Lista todos os imóveis REVENDA com score do vendedor (VENDEDORES_PERFIL)
// e total de matches (MATCHES) — usado pela página revendas-lista.html.
function listarRevendaLista_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);

  // ── VENDEDORES_PERFIL (apenas origemImovel = 'REVENDA') ──
  var vendMap = {};
  var abaVend = ss.getSheetByName('VENDEDORES_PERFIL');
  if (abaVend && abaVend.getLastRow() > 1) {
    var vd = abaVend.getDataRange().getValues();
    var vc = vd[0];
    var iVCod   = vc.indexOf('codigo');
    var iVOrig  = vc.indexOf('origemImovel');
    var iVScore = vc.indexOf('scoreVendedor');
    var iVCat   = vc.indexOf('categoriaVendedor');
    for (var v = 1; v < vd.length; v++) {
      if (String(vd[v][iVOrig]||'').trim() !== 'REVENDA') continue;
      var vk = String(vd[v][iVCod]||'').trim();
      if (vk) vendMap[vk] = {
        scoreVendedor:    Number(vd[v][iVScore]||0),
        categoriaVendedor: String(vd[v][iVCat] ||'').trim()
      };
    }
  }

  // ── MATCHES (conta por imoCodigo, fonte REVENDA ou vazia) ──
  var matchCount = {};
  var matchScore = {};  // soma de scoreMatch por imovel
  var abaMat = ss.getSheetByName('MATCHES');
  if (abaMat && abaMat.getLastRow() > 1) {
    var md = abaMat.getDataRange().getValues();
    var mc = md[0];
    var iMCod   = mc.indexOf('imoCodigo');
    var iMFonte = mc.indexOf('fonte');
    var iMScore = mc.indexOf('scoreMatch');
    for (var m = 1; m < md.length; m++) {
      var mFonte = String(md[m][iMFonte]||'').trim();
      if (mFonte && mFonte !== 'REVENDA') continue;
      var mk = String(md[m][iMCod]||'').trim();
      if (!mk) continue;
      matchCount[mk] = (matchCount[mk]||0) + 1;
      matchScore[mk] = (matchScore[mk]||0) + (Number(md[m][iMScore])||0);
    }
  }

  // ── REVENDA ──
  var abaRev = ss.getSheetByName('REVENDA');
  if (!abaRev || abaRev.getLastRow() < 2) return { imoveis: [] };
  var rd = abaRev.getDataRange().getValues();
  var rc = rd[0];
  var imoveis = [];
  for (var r = 1; r < rd.length; r++) {
    var row = rd[r];
    var obj = {};
    rc.forEach(function(col, j) { obj[col] = row[j]; });
    var cod = String(obj.codigo||'').trim();
    if (!cod) continue;
    var cnt  = matchCount[cod] || 0;
    var vend = vendMap[cod] || {};
    imoveis.push({
      codigo:            cod,
      tipo:              String(obj.tipo         ||'').trim(),
      bairro:            String(obj.bairro        ||'').trim(),
      condominio:        String(obj.condominio    ||'').trim(),
      quartos:           String(obj.quartos       ||'').trim(),
      suites:            String(obj.suites        ||'').trim(),
      vagas:             String(obj.vagas         ||'').trim(),
      areaUtil:          String(obj.areaUtil      ||'').trim(),
      valorVenda:        String(obj.valorVenda    ||'').trim(),
      padrao:            String(obj.padrao        ||'').trim(),
      foto:              String(obj.foto          ||'').trim(),
      urlSite:           String(obj.urlSite       ||'').trim(),
      dataAtualizacao:   String(obj.dataAtualizacao||'').trim(),
      matchTotal:        cnt,
      scoreImovel:       cnt > 0 ? Math.round(matchScore[cod] / cnt) : 0,
      scoreVendedor:     vend.scoreVendedor    || 0,
      categoriaVendedor: vend.categoriaVendedor || ''
    });
  }
  return { imoveis: imoveis };
}

// Remove um imóvel da aba REVENDA e limpa FAVORITOS associados.
function excluirRevendaImovel_(d) {
  var codigo = String(d.codigo||'').trim();
  if (!codigo) return { erro: 'Código obrigatório' };
  var ss = SpreadsheetApp.openById(SHEET_ID);

  // Remove da REVENDA
  var abaRev = ss.getSheetByName('REVENDA');
  if (abaRev && abaRev.getLastRow() > 1) {
    var rd = abaRev.getDataRange().getValues();
    var iCod = rd[0].indexOf('codigo');
    for (var r = rd.length - 1; r >= 1; r--) {
      if (String(rd[r][iCod]||'').trim() === codigo) { abaRev.deleteRow(r + 1); break; }
    }
  }

  // Limpa FAVORITOS
  var abaFav = ss.getSheetByName('FAVORITOS');
  if (abaFav && abaFav.getLastRow() > 1) {
    var fd = abaFav.getDataRange().getValues();
    var iFC = fd[0].indexOf('imoCodigo');
    var iFF = fd[0].indexOf('fonte');
    for (var f = fd.length - 1; f >= 1; f--) {
      var fFonte = String(iFF >= 0 ? fd[f][iFF] : '').trim();
      if (String(fd[f][iFC]||'').trim() === codigo && (!fFonte || fFonte === 'REVENDA')) {
        abaFav.deleteRow(f + 1);
      }
    }
  }
  return { ok: true };
}

// Busca deal completo via /deal/{db_key} — único endpoint que retorna
// properties_presented[0].property_code (a lista não inclui esse campo).
function obterDealCompleto_(dbKey, secret) {
  if (!dbKey || !secret) return null;
  try {
    var opts = { method: 'get', headers: { 'X-Imobzi-Secret': secret }, muteHttpExceptions: true };
    var r    = UrlFetchApp.fetch(IMOBZI_BASE + '/deal/' + encodeURIComponent(dbKey), opts);
    if (r.getResponseCode() !== 200) return null;
    var data = JSON.parse(r.getContentText());
    return data.deal || data;
  } catch(e) { return null; }
}

// Extrai property_code do array properties_presented de um deal completo.
function extrairCodigoImovel_(deal) {
  var arr = Array.isArray(deal.properties_presented) ? deal.properties_presented : [];
  if (!arr.length) arr = Array.isArray(deal.properties_captured) ? deal.properties_captured : [];
  var p = arr[0] || {};
  return String(p.property_code || p.reference_code || p.code || '').trim();
}

// Busca imóvel na REVENDA por tipo + local + valor quando o código não vem no deal.
// A API de lista do Imobzi não retorna properties_captured/presented — usamos os
// dados do título e value para identificar o imóvel por correspondência.
function buscarImovelPorPerfil_(tipo, local, valor) {
  if (!tipo && !local) return null;
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('REVENDA');
  if (!aba || aba.getLastRow() < 2) return null;
  var dados = aba.getRange(2, 1, aba.getLastRow() - 1, CABECALHO_REVENDA.length).getValues();
  var norm = function(s) { return String(s||'').toLowerCase().replace(/\s+/g,' ').trim(); };
  var nTipo  = norm(tipo);
  var nLocal = norm(local);
  var matches = [];
  dados.forEach(function(row) {
    var obj = {};
    CABECALHO_REVENDA.forEach(function(col, j) { obj[col] = row[j]; });
    var rTipo  = norm(obj.tipo);
    var rCond  = norm(obj.condominio);
    var rBairro= norm(obj.bairro);
    var rPreco = Number(String(obj.valorVenda||'').replace(/\D/g,'')) || 0;
    var tipoOk  = !nTipo  || rTipo === nTipo || rTipo.indexOf(nTipo) >= 0;
    var localOk = !nLocal || rCond.indexOf(nLocal) >= 0 || rBairro.indexOf(nLocal) >= 0
                          || nLocal.indexOf(rCond)  >= 0 || nLocal.indexOf(rBairro)  >= 0;
    if (!tipoOk || !localOk) return;
    var diff = (rPreco && valor) ? Math.abs(rPreco - valor) / Math.max(rPreco, valor) : 0.5;
    matches.push({ obj: obj, diff: diff });
  });
  if (!matches.length) return null;
  matches.sort(function(a, b) { return a.diff - b.diff; });
  return matches[0].obj;
}

// Processa payload de webhook deal_created / deal_updated do Imobzi.
// Estrutura real (confirmada via debug de lista /v1/deals):
//   deal.contact.name (não fullname!), deal.contact.email (array ou string),
//   deal.contact.phone.number_plain, deal.user.email (responsável),
//   deal.title = "Casa para compra em Residencial Olinda", deal.value, deal.interest = "buy"/"rent"
// Nota: payload do webhook pode diferir da API de lista — adicionados múltiplos fallbacks.
function salvarLeadImobziDeal_(payload) {
  var deal = payload.deal || payload;
  var RESPONSAVEL_ID = PropertiesService.getScriptProperties().getProperty('IMOBZI_USER_DB_ID') || 'pFdAIcTEWta4I3476I4HkjMWaul1';
  var CONTA_IMOBZI   = 'leonardoviana@lidderimobiliaria.com.br';

  // Responsável: deal.user.email / deal.user.db_id
  var user_     = deal.user || {};
  var userEmail = String(user_.email || '').trim().toLowerCase();
  var userId    = String(deal.user_id || user_.db_id || '').trim();
  var temUser   = userEmail || userId;
  if (temUser) {
    var emailOk = userEmail && userEmail === CONTA_IMOBZI;
    var idOk    = userId    && userId    === RESPONSAVEL_ID;
    if (!emailOk && !idOk) {
      return { ok: false, ignorado: true, motivo: 'deal de outro usuario: ' + (userEmail || userId) };
    }
  }

  // Contato: múltiplos fallbacks pois payload do webhook pode diferir da API de lista
  var contato  = deal.contact || deal.person || deal.lead || {};
  var nome     = String(contato.name || contato.fullname || deal.contact_name || deal.name || '').trim();

  // Email: array (API lista) ou string (webhook) — ambos suportados
  var emailRaw = contato.email || deal.contact_email || deal.email || '';
  var emailArr = Array.isArray(emailRaw) ? emailRaw : (emailRaw ? [String(emailRaw)] : []);
  var email    = String(emailArr[0] || '').trim().toLowerCase();
  if (email.indexOf('@example.com') >= 0) email = ''; // placeholder gerado pelo Imobzi

  // Telefone: phone.number_plain (lista), cellphone.number (webhook legado), phones[] (lista)
  var phone_   = contato.phone || contato.cellphone || {};
  var phones_  = Array.isArray(contato.phones) ? contato.phones : [];
  var tel      = String(phone_.number_plain || phone_.number ||
                        (phones_[0] && (phones_[0].number_plain || phones_[0].number)) ||
                        deal.contact_phone || deal.phone || '').replace(/\D/g,'');

  var idDeal   = String(deal.db_id || deal.deal_id || deal.id || '').trim();
  var canal    = String(deal.media_source || contato.media_source || 'Imobzi').trim();
  var FMAP     = { buy: 'Compra', rent: 'Aluguel', buy_rent: 'Compra/Aluguel' };
  var final    = FMAP[deal.interest] || String(deal.interest || '').trim();

  if (!nome) return { ok: false, erro: 'deal sem nome de contato' };

  // Extrai tipo e localização do título: "Casa para compra em Residencial Olinda"
  var titulo    = String(deal.title || '').trim();
  var parsed    = parseTituloDeal_(titulo);

  // Extrai property_code do payload do webhook (deal completo já vem com properties_presented)
  var codigoImovel = extrairCodigoImovel_(deal);

  // Fallback: busca na REVENDA por tipo + local + valor se código ainda vazio
  var rev_ = buscarImovelRevenda_(codigoImovel)
          || buscarImovelPorPerfil_(parsed.tipo, parsed.local, Number(deal.value));
  if (rev_ && !codigoImovel) codigoImovel = String(rev_.codigo || '').trim();

  var nomeImovel  = String((rev_ && (rev_.condominio || rev_.endereco)) || titulo).trim();
  var precoImovel = rev_ ? (Number(String(rev_.valorVenda || '').replace(/\D/g,'')) || 0)
                         : (Number(deal.value) || 0);
  var tipoImovel  = String((rev_ && rev_.tipo)   || '').trim() || parsed.tipo;
  var bairroIm    = String((rev_ && rev_.bairro) || '').trim() || parsed.local;

  var flat = {
    nome: nome, email: email, telefone: tel,
    codigoImovel: codigoImovel,
    nomeImovel:   nomeImovel,
    precoImovel:  precoImovel,
    tipoImovel:   tipoImovel,
    bairro:       bairroIm,
    finalidade:   final,
    mensagem:     String(deal.description || '').trim(),
    idLeadImobzi: idDeal, canal: canal
  };
  return salvarLeadImobzi_(flat);
}

function enviarEmailNovoLeadImobzi_(lead) {
  var props_      = PropertiesService.getScriptProperties();
  var ADMIN_EMAIL = (props_.getProperty('ADMIN_EMAIL') || '').trim()
                 || Session.getActiveUser().getEmail()
                 || 'EMAIL_REMOVIDO@exemplo.com';
  var preco = Number(lead.precoImovel) || 0;
  var fmtBRL_ = function(v) {
    if (!v) return '—';
    return 'R$ ' + Number(v).toLocaleString('pt-BR', {minimumFractionDigits:0, maximumFractionDigits:0});
  };

  // Busca imóveis afins na base REVENDA
  var afins = [];
  try {
    var abaRev = SpreadsheetApp.openById(SHEET_ID).getSheetByName('REVENDA');
    if (abaRev && abaRev.getLastRow() > 1) {
      var revDados = abaRev.getRange(2, 1, abaRev.getLastRow() - 1, CABECALHO_REVENDA.length).getValues();
      var iCod  = CABECALHO_REVENDA.indexOf('codigo');
      var iTipo = CABECALHO_REVENDA.indexOf('tipo');
      var iBair = CABECALHO_REVENDA.indexOf('bairro');
      var iVal  = CABECALHO_REVENDA.indexOf('valorVenda');
      var iCond = CABECALHO_REVENDA.indexOf('condominio');
      var iEst  = CABECALHO_REVENDA.indexOf('estagio');
      revDados.forEach(function(r) {
        if (String(r[iEst]||'').toLowerCase().indexOf('disponível') < 0 &&
            String(r[iEst]||'').toLowerCase().indexOf('disponivel') < 0 &&
            String(r[iEst]||'') !== '') return;
        var venda = Number(r[iVal]) || 0;
        var tipoBate = !lead.tipoImovel || String(r[iTipo]||'').toLowerCase().indexOf(lead.tipoImovel.toLowerCase()) >= 0;
        var bairroBate = !lead.bairro || String(r[iBair]||'').toLowerCase().indexOf(lead.bairro.toLowerCase()) >= 0;
        var precoBate = !preco || !venda || (venda >= preco * 0.65 && venda <= preco * 1.40);
        if ((tipoBate || bairroBate) && precoBate) {
          afins.push({ codigo: r[iCod], tipo: r[iTipo], bairro: r[iBair], preco: venda, cond: r[iCond] });
        }
      });
      afins = afins.slice(0, 6);
    }
  } catch(e) { Logger.log('Afins falhou: ' + e); }

  var afinsRows = afins.length
    ? afins.map(function(a) {
        return '<tr><td style="padding:6px 10px;border-bottom:1px solid #e5e7eb;font-weight:600;color:#1d4ed8">' + (a.codigo||'—') + '</td>' +
               '<td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">' + (a.tipo||'—') + '</td>' +
               '<td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">' + (a.bairro||'—') + '</td>' +
               '<td style="padding:6px 10px;border-bottom:1px solid #e5e7eb;color:#059669;font-weight:600">' + fmtBRL_(a.preco) + '</td>' +
               '<td style="padding:6px 10px;border-bottom:1px solid #e5e7eb">' + (a.cond||'—') + '</td></tr>';
      }).join('')
    : '<tr><td colspan="5" style="padding:10px;color:#6b7280;text-align:center">Nenhum imóvel afim identificado</td></tr>';

  var jaBase = lead.statusBase === 'JÁ NA BASE'
    ? '<div style="background:#fef3c7;border:1px solid #f59e0b;border-radius:6px;padding:10px 14px;margin-bottom:16px;color:#92400e;font-weight:600">⚠ Este cliente já existe na base de contatos ('+lead.idClienteBase+')</div>'
    : '';

  var html = '<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#111827;max-width:680px;margin:0 auto;padding:20px">' +
    '<div style="background:#1e3a5f;color:#fff;padding:18px 24px;border-radius:8px 8px 0 0">' +
    '<h2 style="margin:0;font-size:18px">🎯 Novo Lead Imobzi</h2>' +
    '<p style="margin:4px 0 0;font-size:13px;opacity:.8">' + (lead.dataCadastro||'') + ' · Origem: ' + (lead.canal||'Imobzi') + '</p></div>' +

    '<div style="background:#f9fafb;border:1px solid #e5e7eb;border-top:none;padding:20px 24px">' +
    jaBase +

    '<h3 style="font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;margin:0 0 10px">Dados do cliente</h3>' +
    '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#fff;border:1px solid #e5e7eb;border-radius:6px;margin-bottom:20px">' +
    '<tr><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:12px;color:#6b7280;width:120px">Nome</td>' +
    '<td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-weight:600">' + (lead.nome||'—') + '</td></tr>' +
    '<tr><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:12px;color:#6b7280">Telefone</td>' +
    '<td style="padding:8px 12px;border-bottom:1px solid #f3f4f6">' + (lead.telefone||'—') + '</td></tr>' +
    '<tr><td style="padding:8px 12px;font-size:12px;color:#6b7280">E-mail</td>' +
    '<td style="padding:8px 12px">' + (lead.email||'—') + '</td></tr></table>' +

    '<h3 style="font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;margin:0 0 10px">Imóvel de interesse</h3>' +
    '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#fff;border:1px solid #e5e7eb;border-radius:6px;margin-bottom:20px">' +
    '<tr><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:12px;color:#6b7280;width:120px">Código</td>' +
    '<td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-weight:700;color:#1d4ed8">' + (lead.codigoImovel||'—') + '</td></tr>' +
    '<tr><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:12px;color:#6b7280">Empreendimento</td>' +
    '<td style="padding:8px 12px;border-bottom:1px solid #f3f4f6">' + (lead.nomeImovel||'—') + '</td></tr>' +
    '<tr><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:12px;color:#6b7280">Tipo</td>' +
    '<td style="padding:8px 12px;border-bottom:1px solid #f3f4f6">' + (lead.tipoImovel||'—') + '</td></tr>' +
    '<tr><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:12px;color:#6b7280">Bairro</td>' +
    '<td style="padding:8px 12px;border-bottom:1px solid #f3f4f6">' + (lead.bairro||'—') + '</td></tr>' +
    '<tr><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-size:12px;color:#6b7280">Finalidade</td>' +
    '<td style="padding:8px 12px;border-bottom:1px solid #f3f4f6">' + (lead.finalidade||'—') + '</td></tr>' +
    '<tr><td style="padding:8px 12px;font-size:12px;color:#6b7280">Preço</td>' +
    '<td style="padding:8px 12px;font-weight:700;color:#059669">' + fmtBRL_(preco) + '</td></tr></table>' +

    (lead.mensagem ? '<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:12px 16px;margin-bottom:20px;font-size:13px;color:#1e40af">💬 <em>"' + lead.mensagem + '"</em></div>' : '') +

    '<h3 style="font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#6b7280;margin:0 0 10px">Imóveis afins na base (até 6 opções)</h3>' +
    '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#fff;border:1px solid #e5e7eb;border-radius:6px;overflow:hidden">' +
    '<thead><tr style="background:#f3f4f6">' +
    '<th style="padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;color:#6b7280">Código</th>' +
    '<th style="padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;color:#6b7280">Tipo</th>' +
    '<th style="padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;color:#6b7280">Bairro</th>' +
    '<th style="padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;color:#6b7280">Valor</th>' +
    '<th style="padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;color:#6b7280">Condomínio</th>' +
    '</tr></thead><tbody>' + afinsRows + '</tbody></table>' +

    '<p style="margin-top:24px;font-size:12px;color:#9ca3af;text-align:center">BASE INTELIGENTE · Lídder Imobiliária · Goiânia</p>' +
    '</div></body></html>';

  var assunto = '🎯 Novo Lead Imobzi: ' + (lead.nome||'sem nome') + (lead.codigoImovel ? ' — ' + lead.codigoImovel : '');
  MailApp.sendEmail({ to: ADMIN_EMAIL, subject: assunto, htmlBody: html });
}

// ── Sincroniza Negócios (Deals) novos da API Imobzi (polling) ─────────────────
// Chamada manual pelo ADM ou por trigger de tempo (a cada 5 min).
// Usa IMOBZI_LAST_SYNC para filtrar somente deals criados após o último sync.
function sincronizarLeadsImobzi_() {
  var secret;
  try { secret = obterImobziToken_(); } catch(e) { return { ok: false, erro: e.message }; }

  var props = PropertiesService.getScriptProperties();
  var headers = { 'X-Imobzi-Secret': secret };
  var novos = 0, duplic = 0, totalVisto = 0;

  var RESPONSAVEL_ID = props.getProperty('IMOBZI_USER_DB_ID') || 'pFdAIcTEWta4I3476I4HkjMWaul1';
  var CONTA = 'leonardoviana@lidderimobiliaria.com.br';

  // Corte temporal: só deals criados APÓS o último sync bem-sucedido.
  // Se IMOBZI_LAST_SYNC não existe (primeiro uso), define como "agora" —
  // assume que a importação inicial já foi feita e só queremos novos.
  var agora     = new Date();
  var lastStr   = props.getProperty('IMOBZI_LAST_SYNC');
  var corteMs   = lastStr ? new Date(lastStr).getTime() : agora.getTime();

  // Resposta REAL (confirmada via debug): objeto chaveado por ID de estágio do pipeline
  // { stageId: { stage_name, deals: [...], cursor, count, total }, cursor_all_stages: "..." }
  // Cada deal: contact.name (não fullname!), contact.email (array!), contact.phone.number_plain,
  //            user.email (responsável), title (descrição do imóvel), value, interest ("buy"/"rent")
  var FMAP = { buy: 'Compra', rent: 'Aluguel', buy_rent: 'Compra/Aluguel' };
  var cursor = null, pagina = 0;
  do {
    var url = IMOBZI_BASE + '/deals?user_id=' + RESPONSAVEL_ID + '&limit=' + IMOBZI_LIMIT;
    if (cursor) url += '&cursor=' + encodeURIComponent(cursor);
    var resp;
    try { resp = UrlFetchApp.fetch(url, { method: 'get', headers: headers, muteHttpExceptions: true }); }
    catch(e) { break; }
    if (resp.getResponseCode() !== 200) {
      Logger.log('sincronizarLeadsImobzi_ /deals erro ' + resp.getResponseCode() + ': ' + resp.getContentText().substring(0,300));
      break;
    }

    var data;
    try { data = JSON.parse(resp.getContentText()); } catch(e) { break; }

    // Coleta todos os deals de todos os estágios
    var deals = [];
    var IGNORAR = ['cursor_all_stages','total_pages','total_values','total_deals'];
    Object.keys(data).forEach(function(key) {
      if (IGNORAR.indexOf(key) >= 0) return;
      var stage = data[key];
      if (stage && Array.isArray(stage.deals)) {
        stage.deals.forEach(function(d) { deals.push(d); });
      }
    });

    // cursor_all_stages para paginação global; "+++++" = sem próxima página
    cursor = (data.cursor_all_stages && data.cursor_all_stages !== '+++++') ? data.cursor_all_stages : null;
    pagina++;

    deals.forEach(function(deal) {
      // Filtro temporal: ignora deals criados antes ou igual ao último sync
      var criadoMs = deal.created_at ? new Date(deal.created_at).getTime() : 0;
      if (criadoMs <= corteMs) return;

      // Valida responsável (double-check além do filtro user_id na URL)
      var user_     = deal.user || {};
      var userEmail = String(user_.email || '').trim().toLowerCase();
      var userId_   = String(deal.user_id || user_.db_id || '').trim();
      if ((userEmail && userEmail !== CONTA) && (userId_ && userId_ !== RESPONSAVEL_ID)) return;

      totalVisto++;

      // Contato: deal.contact.name (não fullname!), email é ARRAY, phone.number_plain
      var contato  = deal.contact || {};
      var nome     = String(contato.name || contato.fullname || '').trim();
      if (!nome) return;

      var emailArr = Array.isArray(contato.email) ? contato.email : (contato.email ? [contato.email] : []);
      var email    = String(emailArr[0] || '').trim().toLowerCase();
      if (email.indexOf('@example.com') >= 0) email = ''; // placeholder gerado pelo Imobzi

      var phone_   = contato.phone || {};
      var phones_  = Array.isArray(contato.phones) ? contato.phones : [];
      var tel      = String(phone_.number_plain || phone_.number ||
                            (phones_[0] && (phones_[0].number_plain || phones_[0].number)) || '').replace(/\D/g,'');

      var idDeal   = String(deal.db_id || '').trim();
      var canal    = String(deal.media_source || contato.media_source || 'Imobzi').trim();
      var final    = FMAP[deal.interest] || String(deal.interest || '').trim();
      var titulo   = String(deal.title || '').trim();
      var parsed   = parseTituloDeal_(titulo);

      // Lista não traz properties_presented — busca deal completo via db_key
      var dbKey_  = String(deal.db_key || '').trim();
      var full_   = dbKey_ ? obterDealCompleto_(dbKey_, secret) : null;
      var codIm_  = extrairCodigoImovel_(full_ || deal);

      // Lookup por código; fallback por perfil (tipo + local + valor)
      var rev__   = buscarImovelRevenda_(codIm_)
                 || buscarImovelPorPerfil_(parsed.tipo, parsed.local, Number(deal.value));
      if (rev__ && !codIm_) codIm_ = String(rev__.codigo || '').trim();

      var nomeIm_  = String((rev__ && (rev__.condominio || rev__.endereco)) || titulo).trim();
      var precoIm_ = rev__ ? (Number(String(rev__.valorVenda || '').replace(/\D/g,'')) || 0)
                           : (Number(deal.value) || 0);
      var tipoIm_  = String((rev__ && rev__.tipo)   || '').trim() || parsed.tipo;
      var bairroI_ = String((rev__ && rev__.bairro) || '').trim() || parsed.local;

      var d_ = {
        nome: nome, email: email, telefone: tel,
        codigoImovel: codIm_,
        nomeImovel:   nomeIm_,
        precoImovel:  precoIm_,
        tipoImovel:   tipoIm_,
        bairro:       bairroI_,
        finalidade:   final,
        mensagem:     String(deal.description || '').trim(),
        canal: canal, idLeadImobzi: idDeal
      };
      var r = salvarLeadImobzi_(d_);
      if (r && r.duplicado) duplic++; else novos++;
    });

  } while (cursor && pagina < 10);

  // Salva timestamp do INÍCIO deste ciclo como nova referência.
  // Próximo sync pegará apenas deals criados após este momento.
  props.setProperty('IMOBZI_LAST_SYNC', agora.toISOString());

  return { ok: true, novos: novos, duplicados: duplic, total: totalVisto };
}

// Acionado pelo trigger de tempo — não precisa de token
function rodarSyncImobziTrigger() {
  try { sincronizarLeadsImobzi_(); } catch(e) { Logger.log('Sync Imobzi falhou: ' + e); }
}

// Debug: inspeciona estrutura de campos de imóvel no primeiro deal recente
function debugDealsImobzi() {
  var secret = obterImobziToken_();
  var opts   = { method: 'get', headers: { 'X-Imobzi-Secret': secret }, muteHttpExceptions: true };
  var RESPONSAVEL_ID = PropertiesService.getScriptProperties().getProperty('IMOBZI_USER_DB_ID') || 'pFdAIcTEWta4I3476I4HkjMWaul1';

  var r = UrlFetchApp.fetch(IMOBZI_BASE + '/deals?user_id=' + RESPONSAVEL_ID + '&limit=5', opts);
  Logger.log('status: ' + r.getResponseCode());
  var data;
  try { data = JSON.parse(r.getContentText()); } catch(e) { Logger.log('parse error: ' + e); return; }

  // Coleta o primeiro deal de qualquer stage
  var primeiroDeal = null;
  var IGNORAR = ['cursor_all_stages','total_pages','total_values','total_deals'];
  Object.keys(data).forEach(function(key) {
    if (IGNORAR.indexOf(key) >= 0 || primeiroDeal) return;
    var stage = data[key];
    if (stage && Array.isArray(stage.deals) && stage.deals.length) {
      primeiroDeal = stage.deals[0];
    }
  });

  if (!primeiroDeal) { Logger.log('Nenhum deal encontrado'); return; }

  Logger.log('=== DEAL: ' + primeiroDeal.db_id + ' | title: ' + primeiroDeal.title + ' ===');
  Logger.log('properties_captured:  ' + JSON.stringify(primeiroDeal.properties_captured));
  Logger.log('properties_presented: ' + JSON.stringify(primeiroDeal.properties_presented));
  Logger.log('field_values:         ' + JSON.stringify(primeiroDeal.field_values));
  Logger.log('profile:              ' + JSON.stringify(primeiroDeal.profile));
  Logger.log('deals_links:          ' + JSON.stringify(primeiroDeal.deals_links));
  Logger.log('media_source:         ' + primeiroDeal.media_source);
  Logger.log('value:                ' + primeiroDeal.value);
  Logger.log('interest:             ' + primeiroDeal.interest);
  Logger.log('contact.name:         ' + (primeiroDeal.contact && primeiroDeal.contact.name));
}

// Debug: busca deal específico por ID e loga properties_captured + properties_presented
function debugDealById(dealId) {
  var secret = obterImobziToken_();
  var opts   = { method: 'get', headers: { 'X-Imobzi-Secret': secret }, muteHttpExceptions: true };
  var r      = UrlFetchApp.fetch(IMOBZI_BASE + '/deal/' + dealId, opts);
  var txt    = r.getContentText();
  Logger.log('deal/' + dealId + ' [' + r.getResponseCode() + ']: ' + txt.substring(0, 5000));
  try {
    var d = JSON.parse(txt).deal || JSON.parse(txt);
    Logger.log('properties_captured: ' + JSON.stringify(d.properties_captured));
    Logger.log('properties_presented: ' + JSON.stringify(d.properties_presented));
    Logger.log('title: ' + d.title);
    Logger.log('value: ' + d.value);
  } catch(e) { Logger.log('parse error: ' + e); }
}

// Debug legado — mantido para referência
function debugSyncImobzi() {
  var secret = obterImobziToken_();
  var opts   = { method: 'get', headers: { 'X-Imobzi-Secret': secret }, muteHttpExceptions: true };
  var RESPONSAVEL_ID = 'pFdAIcTEWta4I3476I4HkjMWaul1';

  var r = UrlFetchApp.fetch(IMOBZI_BASE + '/contacts?contact_type=lead&responsible_id=' + RESPONSAVEL_ID + '&limit=5', opts);
  Logger.log('/contacts?contact_type=lead [' + r.getResponseCode() + ']: ' + r.getContentText().substring(0,1000));
}

function instalarTriggerSyncImobzi() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'rodarSyncImobziTrigger') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('rodarSyncImobziTrigger')
    .timeBased().everyMinutes(5).create();
  Logger.log('Trigger instalado: sincronizar leads Imobzi a cada 5 minutos.');
}

// ── Gerenciamento de Webhooks Imobzi ──────────────────────────────────────────
// Rodar UMA VEZ manualmente no editor do Apps Script para registrar o webhook.
// Após rodar, o Imobzi passará a chamar nossa URL a cada novo lead criado.

function listarWebhooksImobzi() {
  var secret = obterImobziToken_();
  var resp = UrlFetchApp.fetch(IMOBZI_BASE + '/webhooks', {
    method: 'get',
    headers: { 'X-Imobzi-Secret': secret },
    muteHttpExceptions: true
  });
  Logger.log('Status: ' + resp.getResponseCode());
  Logger.log(resp.getContentText());
}

function deletarWebhookImobzi(dbId) {
  var secret = obterImobziToken_();
  var resp = UrlFetchApp.fetch(IMOBZI_BASE + '/webhooks/' + dbId, {
    method: 'delete',
    headers: { 'X-Imobzi-Secret': secret },
    muteHttpExceptions: true
  });
  Logger.log(resp.getResponseCode() + ': ' + resp.getContentText());
}

function registrarWebhookImobzi() {
  var secret    = obterImobziToken_();
  // URL fixa de produção (/exec) — ScriptApp.getService().getUrl() retorna /dev
  // quando rodado no editor e o Imobzi não consegue autenticar nessa URL.
  var scriptUrl = 'https://script.google.com/macros/s/URL_REMOVIDA/exec';

  // Imobzi espera "events" (array), não "event" (string)
  var payload = JSON.stringify({
    url:    scriptUrl,
    events: ['deal_created', 'deal_updated', 'lead_created', 'lead_updated']
  });
  var resp = UrlFetchApp.fetch(IMOBZI_BASE + '/webhooks', {
    method: 'post',
    headers: {
      'X-Imobzi-Secret': secret,
      'Content-Type': 'application/json'
    },
    payload: payload,
    muteHttpExceptions: true
  });
  Logger.log(resp.getResponseCode() + ': ' + resp.getContentText());
}

function listarLeadsImobzi_(d) {
  var aba = obterAbaLeadsImobzi_();
  var lr  = aba.getLastRow();
  if (lr < 2) return { leads: [] };
  var dados = aba.getRange(2, 1, lr - 1, CABECALHO_LEADS_IMOBZI.length).getValues();
  var iCod     = CABECALHO_LEADS_IMOBZI.indexOf('codigoImovel');
  var iNome    = CABECALHO_LEADS_IMOBZI.indexOf('nomeImovel');
  var iTipo    = CABECALHO_LEADS_IMOBZI.indexOf('tipoImovel');
  var iBairro  = CABECALHO_LEADS_IMOBZI.indexOf('bairro');
  var iPreco   = CABECALHO_LEADS_IMOBZI.indexOf('precoImovel');
  var leads = dados.map(function(row) {
    var obj = {};
    CABECALHO_LEADS_IMOBZI.forEach(function(col, i) { obj[col] = row[i]; });
    obj._linha = dados.indexOf(row) + 2;
    // Enriquece com REVENDA sempre que houver código — preenche campos vazios
    // e adiciona campos extras (_foto, _urlSite, _quartos, etc.) para a UI
    var cod = String(obj.codigoImovel || '').trim();
    if (cod) {
      var rev = buscarImovelRevenda_(cod);
      if (rev) {
        if (!String(obj.nomeImovel||'').trim())  obj.nomeImovel  = String(rev.condominio || rev.endereco || '').trim();
        if (!String(obj.tipoImovel||'').trim())  obj.tipoImovel  = String(rev.tipo   || '').trim();
        if (!String(obj.bairro||'').trim())      obj.bairro      = String(rev.bairro || '').trim();
        if (!Number(obj.precoImovel))            obj.precoImovel = Number(String(rev.valorVenda||'').replace(/\D/g,'')) || 0;
        obj._foto    = String(rev.foto      || '').trim();
        obj._urlSite = String(rev.urlSite   || '').trim();
        obj._quartos = String(rev.quartos   || '').trim();
        obj._suites  = String(rev.suites    || '').trim();
        obj._vagas   = String(rev.vagas     || '').trim();
        obj._area    = String(rev.areaUtil  || '').trim();
        obj._padrao  = String(rev.padrao    || '').trim();
      }
    }
    return obj;
  }).filter(function(l) {
    // d.todos (usado pela página "Todos os Leads Imobzi") mostra tudo,
    // inclusive já migrados — a lista rápida do Dashboard continua só com
    // os pendentes de triagem.
    return (d && d.todos) ? true : String(l.pipeline || '') !== 'MIGRADO';
  });
  return { leads: leads };
}

function atualizarPipelineLeadImobzi_(d) {
  var idLeadImobzi = String(d.idLeadImobzi || '').trim();
  var novoPipeline = String(d.pipeline     || '').trim();
  if (!idLeadImobzi || !novoPipeline) return { ok: false, erro: 'parametros obrigatorios' };

  var aba  = obterAbaLeadsImobzi_();
  var lr   = aba.getLastRow();
  if (lr < 2) return { ok: false, erro: 'lead nao encontrado' };

  var dados  = aba.getRange(2, 1, lr - 1, CABECALHO_LEADS_IMOBZI.length).getValues();
  var iIdIm  = CABECALHO_LEADS_IMOBZI.indexOf('idLeadImobzi');
  var iNome  = CABECALHO_LEADS_IMOBZI.indexOf('nome');
  var iEmail = CABECALHO_LEADS_IMOBZI.indexOf('email');
  var iTel   = CABECALHO_LEADS_IMOBZI.indexOf('telefone');
  var iPip   = CABECALHO_LEADS_IMOBZI.indexOf('pipeline');
  var linhaEncontrada = -1;
  var leadObj = null;

  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][iIdIm]) === idLeadImobzi) {
      linhaEncontrada = i + 2;
      leadObj = {};
      CABECALHO_LEADS_IMOBZI.forEach(function(col, j) { leadObj[col] = dados[i][j]; });
      break;
    }
  }
  if (!leadObj) return { ok: false, erro: 'lead nao encontrado' };

  // Atualiza pipeline na sheet
  aba.getRange(linhaEncontrada, iPip + 1).setValue(novoPipeline);

  // Se saiu do estágio LEAD → migra para CONTATOS automaticamente
  if (novoPipeline !== 'LEAD') {
    var idClienteBase   = String(leadObj.idClienteBase || '').trim();
    var statusBaseAtual = String(leadObj.statusBase    || '').trim();
    // "JÁ NA BASE" (achado por telefone/email no webhook) é o único caso em
    // que o contato AINDA existe de verdade em CONTATOS — não recria. Já um
    // "RE-LEAD-IMOBZI" teve a linha original APAGADA de CONTATOS quando
    // voltou pra base de leads (ver reverterContatoParaLeadImobzi_), então
    // precisa recriar a linha sim, só que reaproveitando o mesmo idCliente
    // (idClienteBase) em vez de gerar um código novo — continua sendo o
    // mesmo cliente, só numa configuração diferente.
    if (!idClienteBase || statusBaseAtual === 'RE-LEAD-IMOBZI') {
      // Cria (ou recria) o contato em CONTATOS
      var novaLinha = new Array(CABECALHO.length).fill('');
      var putC = function(col, val) {
        var idx = CABECALHO.indexOf(col);
        if (idx >= 0) novaLinha[idx] = val;
      };
      putC('dataCadastro', Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'));
      putC('nome',         String(leadObj.nome     || '').trim());
      putC('email',        String(leadObj.email    || '').trim());
      putC('telefone',     String(leadObj.telefone || '').trim());
      // Todo lead com origem Imobzi entra primeiro no estágio "Lead Imobzi"
      // (novo, dedicado) ao ser migrado — independente do que o corretor
      // selecionou no dropdown "Estágio do pipeline" do painel de detalhe
      // (esse select só serve pra DISPARAR a migração, saindo do valor
      // especial "LEAD"). Fica visível como a 1ª coluna do funil no
      // Dashboard; o corretor move manualmente pra outro estágio depois de
      // qualificar o lead.
      putC('pipeline',     'Lead Imobzi');
      // Canal de Origem precisa bater EXATAMENTE com o texto do chip
      // "Imobzi / CRM" em formulario.html pra ativarChip() marcar o botão
      // como selecionado ao reabrir o cadastro (ver ativarChip() — só ativa
      // com igualdade exata de string, não por palavra-chave). O
      // media_source bruto que vem da Imobzi (Facebook Ads, Portal, etc.)
      // não bate com nenhum chip existente e ficava sem nenhum selecionado;
      // esse detalhe mais fino continua preservado em "observacoes" abaixo.
      putC('canal',        'Imobzi / CRM');
      putC('tipo_contato', 'LEAD IMOBZI');
      // Coluna em CONTATOS chama "observacoes", não "obs" — putC() ignora
      // silenciosamente nomes de coluna que não existem (achado ao testar
      // este fix: o texto de origem/mensagem do lead nunca era gravado).
      putC('observacoes',  'Lead Imobzi ' + (leadObj.canal ? '(' + leadObj.canal + ') ' : '') + (leadObj.codigoImovel ? '- Imóvel: ' + leadObj.codigoImovel : '') + (leadObj.mensagem ? ' | ' + leadObj.mensagem : ''));
      var novoId = idClienteBase || ('CLI-' + new Date().getTime());
      putC('idCliente', novoId);
      getAba().appendRow(novaLinha);
      idClienteBase = novoId;
      // Atualiza idClienteBase e statusBase na linha do lead
      var iIdBase  = CABECALHO_LEADS_IMOBZI.indexOf('idClienteBase');
      var iStBase  = CABECALHO_LEADS_IMOBZI.indexOf('statusBase');
      aba.getRange(linhaEncontrada, iIdBase + 1).setValue(idClienteBase);
      aba.getRange(linhaEncontrada, iStBase + 1).setValue('MIGRADO');
    }
    // Marca lead como migrado (ocultar da lista)
    aba.getRange(linhaEncontrada, iPip + 1).setValue('MIGRADO');
    return { ok: true, migrado: true, idClienteBase: idClienteBase, novoPipeline: novoPipeline };
  }
  return { ok: true, migrado: false };
}

function excluirLeadImobzi_(d) {
  var idLeadImobzi = String(d.idLeadImobzi || '').trim();
  if (!idLeadImobzi) return { ok: false, erro: 'idLeadImobzi obrigatorio' };
  var aba  = obterAbaLeadsImobzi_();
  var lr   = aba.getLastRow();
  if (lr < 2) return { ok: false, erro: 'lead nao encontrado' };
  var dados = aba.getRange(2, 1, lr - 1, CABECALHO_LEADS_IMOBZI.length).getValues();
  var iIdIm = CABECALHO_LEADS_IMOBZI.indexOf('idLeadImobzi');
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][iIdIm]) === idLeadImobzi) {
      aba.deleteRow(i + 2);
      return { ok: true };
    }
  }
  return { ok: false, erro: 'lead nao encontrado' };
}

// Corrige nome/telefone/email de um lead Imobzi direto na planilha — dados
// que vêm da sincronização com a API externa às vezes chegam incompletos ou
// com erro de digitação, e antes só dava pra corrigir abrindo a planilha na
// mão. Não mexe nos outros campos (codigoImovel, pipeline, etc.).
function atualizarLeadImobzi_(d) {
  var idLeadImobzi = String(d.idLeadImobzi || '').trim();
  if (!idLeadImobzi) return { ok: false, erro: 'idLeadImobzi obrigatorio' };
  var aba = obterAbaLeadsImobzi_();
  var lr  = aba.getLastRow();
  if (lr < 2) return { ok: false, erro: 'lead nao encontrado' };
  var dados = aba.getRange(2, 1, lr - 1, CABECALHO_LEADS_IMOBZI.length).getValues();
  var iIdIm = CABECALHO_LEADS_IMOBZI.indexOf('idLeadImobzi');
  var iNome = CABECALHO_LEADS_IMOBZI.indexOf('nome');
  var iTel  = CABECALHO_LEADS_IMOBZI.indexOf('telefone');
  var iEm   = CABECALHO_LEADS_IMOBZI.indexOf('email');
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][iIdIm]) === idLeadImobzi) {
      var linha = i + 2;
      if (d.nome     !== undefined) aba.getRange(linha, iNome + 1).setValue(String(d.nome).trim());
      if (d.telefone !== undefined) aba.getRange(linha, iTel  + 1).setValue(String(d.telefone).trim());
      if (d.email    !== undefined) aba.getRange(linha, iEm   + 1).setValue(String(d.email).trim());
      return { ok: true };
    }
  }
  return { ok: false, erro: 'lead nao encontrado' };
}

function excluirLeadBaseimob_(d) {
  var idCliente = String(d.idCliente || '').trim();
  if (!idCliente) return { ok: false, erro: 'idCliente obrigatorio' };

  var aba  = obterAbaLeadsLancamentos_();
  var lr   = aba.getLastRow();
  if (lr < 2) return { ok: false, erro: 'lead nao encontrado' };

  var idxId = CABECALHO_LEADS_LANCAMENTOS.indexOf('idCliente');
  var dados = aba.getRange(2, 1, lr - 1, CABECALHO_LEADS_LANCAMENTOS.length).getValues();
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][idxId]) === idCliente) {
      aba.deleteRow(i + 2);
      return { ok: true };
    }
  }
  return { ok: false, erro: 'lead nao encontrado' };
}

// Marca um lead do BaseImob como QUALIFICADO -- pedido explícito do
// usuário (Fase 4 do projeto Google Ads): nem todo lead que entra pelo
// funil deve virar sinal de conversão pro Google Ads otimizar em cima --
// isso puxaria a campanha pra parecido com "clicou até o fim do funil",
// não "virou cliente de verdade". Só quando o corretor confirma
// MANUALMENTE que aquele lead é bom que a conversão sobe pro Ads -- e só
// se o lead tiver gclid (veio de clique de anúncio; lead orgânico/direto
// não tem o que subir, mas ainda fica marcado como qualificado aqui
// dentro pra fins de acompanhamento interno).
//
// A conversão é gravada como LINHA na aba "Conversoes" da planilha
// SEPARADA de métricas do Ads (SHEET_ID_ADS_METRICAS_) -- nunca na base
// principal, mesmo motivo de sempre (conta do Ads não deve enxergar dado
// de cliente). Formato de coluna = o que o Google Ads espera pra
// "Importar conversões de clique" via Planilhas Google (dentro da conta
// de Ads: Conversões > Uploads > + Novo upload > Google Sheets): Google
// Click ID / Conversion Name / Conversion Time / Conversion Value /
// Conversion Currency. O nome da conversão (NOME_CONVERSAO_ADS_) precisa
// bater exatamente com uma Ação de conversão já criada lá.
var NOME_CONVERSAO_ADS_ = 'Lead Qualificado - App Lançamentos';

function qualificarLeadBaseimob_(d) {
  var idCliente = String(d.idCliente || '').trim();
  if (!idCliente) return { ok: false, erro: 'idCliente obrigatorio' };

  var abaLeads = obterAbaLeadsLancamentos_();
  var lr = abaLeads.getLastRow();
  if (lr < 2) return { ok: false, erro: 'lead nao encontrado' };

  var idxId         = CABECALHO_LEADS_LANCAMENTOS.indexOf('idCliente');
  var idxQualif     = CABECALHO_LEADS_LANCAMENTOS.indexOf('qualificado');
  var idxDataQualif = CABECALHO_LEADS_LANCAMENTOS.indexOf('dataQualificacao');
  var idxGclid      = CABECALHO_LEADS_LANCAMENTOS.indexOf('gclid');
  var dados = abaLeads.getRange(2, 1, lr - 1, CABECALHO_LEADS_LANCAMENTOS.length).getValues();

  var linhaLead = -1, gclid = '';
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][idxId]) === idCliente) {
      linhaLead = i + 2;
      gclid = String(dados[i][idxGclid] || '').trim();
      break;
    }
  }
  if (linhaLead < 0) return { ok: false, erro: 'lead nao encontrado' };

  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  abaLeads.getRange(linhaLead, idxQualif + 1).setValue('Sim');
  abaLeads.getRange(linhaLead, idxDataQualif + 1).setValue(agora);

  if (!gclid) return { ok: true, enviouConversao: false, motivo: 'sem_gclid' };

  try {
    var ssMetricas = SpreadsheetApp.openById(SHEET_ID_ADS_METRICAS_);
    var abaConv = ssMetricas.getSheetByName('Conversoes');
    if (!abaConv) {
      abaConv = ssMetricas.insertSheet('Conversoes');
      abaConv.appendRow(['Google Click ID', 'Conversion Name', 'Conversion Time', 'Conversion Value', 'Conversion Currency']);
    }
    // Formato de data exigido pelo Google Ads: "yyyy-MM-dd HH:mm:ss+HH:MM".
    var conversionTime = Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd HH:mm:ssXXX");
    abaConv.appendRow([gclid, NOME_CONVERSAO_ADS_, conversionTime, '', 'BRL']);
    return { ok: true, enviouConversao: true };
  } catch (e) {
    // Lead já ficou marcado qualificado mesmo se isso falhar -- só a parte
    // de subir a conversão pro Ads que não completou.
    return { ok: true, enviouConversao: false, motivo: 'erro_planilha', erro: e.message };
  }
}

// Marca um lead do BaseImob como CONVERTIDO EM VENDA -- Fase 6 do projeto
// Google Ads, pedido explícito do usuário (deixado pronto já nesta
// rodada, mesmo padrão da qualificação): fase mais avançada que
// "qualificado" -- não é só "lead bom", é venda de verdade fechada. Sobe
// como uma conversão SEPARADA (nome próprio, NOME_CONVERSAO_VENDA_) na
// MESMA aba "Conversoes" da planilha de métricas -- o Google Ads separa
// pela coluna "Conversion Name", então uma aba só aceita várias Ações de
// conversão diferentes sem precisar de outro upload configurado lá.
// Precisa criar essa 2ª Ação de conversão na conta do Ads (mesmo processo
// já feito pra "Lead Qualificado", categoria "Lead convertido") pra
// completar o ciclo.
var NOME_CONVERSAO_VENDA_ = 'Lead Convertido em Venda - App Lançamentos';

function converterLeadVendaBaseimob_(d) {
  var idCliente = String(d.idCliente || '').trim();
  if (!idCliente) return { ok: false, erro: 'idCliente obrigatorio' };

  var abaLeads = obterAbaLeadsLancamentos_();
  var lr = abaLeads.getLastRow();
  if (lr < 2) return { ok: false, erro: 'lead nao encontrado' };

  var idxId          = CABECALHO_LEADS_LANCAMENTOS.indexOf('idCliente');
  var idxConvertido   = CABECALHO_LEADS_LANCAMENTOS.indexOf('convertido');
  var idxDataConversao = CABECALHO_LEADS_LANCAMENTOS.indexOf('dataConversaoVenda');
  var idxGclid        = CABECALHO_LEADS_LANCAMENTOS.indexOf('gclid');
  var dados = abaLeads.getRange(2, 1, lr - 1, CABECALHO_LEADS_LANCAMENTOS.length).getValues();

  var linhaLead = -1, gclid = '';
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][idxId]) === idCliente) {
      linhaLead = i + 2;
      gclid = String(dados[i][idxGclid] || '').trim();
      break;
    }
  }
  if (linhaLead < 0) return { ok: false, erro: 'lead nao encontrado' };

  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  abaLeads.getRange(linhaLead, idxConvertido + 1).setValue('Sim');
  abaLeads.getRange(linhaLead, idxDataConversao + 1).setValue(agora);

  if (!gclid) return { ok: true, enviouConversao: false, motivo: 'sem_gclid' };

  try {
    var ssMetricas = SpreadsheetApp.openById(SHEET_ID_ADS_METRICAS_);
    var abaConv = ssMetricas.getSheetByName('Conversoes');
    if (!abaConv) {
      abaConv = ssMetricas.insertSheet('Conversoes');
      abaConv.appendRow(['Google Click ID', 'Conversion Name', 'Conversion Time', 'Conversion Value', 'Conversion Currency']);
    }
    var conversionTime = Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd HH:mm:ssXXX");
    abaConv.appendRow([gclid, NOME_CONVERSAO_VENDA_, conversionTime, '', 'BRL']);
    return { ok: true, enviouConversao: true };
  } catch (e) {
    return { ok: true, enviouConversao: false, motivo: 'erro_planilha', erro: e.message };
  }
}

function migrarLeadBaseimob_(d) {
  var idCliente = String(d.idCliente || '').trim();
  if (!idCliente) return { ok: false, erro: 'idCliente obrigatorio' };

  // Localiza o lead em LEADS_LANCAMENTOS
  var abaLeads = obterAbaLeadsLancamentos_();
  var lr = abaLeads.getLastRow();
  if (lr < 2) return { ok: false, erro: 'lead nao encontrado' };

  var idxId   = CABECALHO_LEADS_LANCAMENTOS.indexOf('idCliente');
  var idxTipo = CABECALHO_LEADS_LANCAMENTOS.indexOf('tipo_contato');
  var dados   = abaLeads.getRange(2, 1, lr - 1, CABECALHO_LEADS_LANCAMENTOS.length).getValues();
  var lead = null;
  var linhaLead = -1;
  for (var i = 0; i < dados.length; i++) {
    if (String(dados[i][idxId]) === idCliente) {
      lead = {};
      CABECALHO_LEADS_LANCAMENTOS.forEach(function(col, j) { lead[col] = dados[i][j]; });
      linhaLead = i + 2;
      break;
    }
  }
  if (!lead) return { ok: false, erro: 'lead nao encontrado' };

  // Verifica duplicidade por email em CONTATOS
  var email = String(lead.email || '').trim().toLowerCase();
  if (email) {
    var aba   = getAba();
    var lrC   = aba.getLastRow();
    var idxEM = CABECALHO.indexOf('email') + 1;
    if (lrC >= 2) {
      var emails = aba.getRange(2, idxEM, lrC - 1, 1).getValues().flat();
      for (var j = 0; j < emails.length; j++) {
        if (String(emails[j] || '').trim().toLowerCase() === email) {
          return { ok: false, erro: 'email_ja_existe', msg: 'Este e-mail já existe em CONTATOS.' };
        }
      }
    }
  }

  // Coleta idOfertas de INTERESSES para pré-preencher produtoOrigem
  var abaInt = obterAbaInteresses_();
  var lrInt  = abaInt.getLastRow();
  var idsInteresse = [];
  if (lrInt >= 2) {
    var idxIdInt  = CABECALHO_INTERESSES.indexOf('idCliente');
    var idxIdsInt = CABECALHO_INTERESSES.indexOf('idsInteresse');
    var dadosInt  = abaInt.getRange(2, 1, lrInt - 1, CABECALHO_INTERESSES.length).getValues();
    dadosInt.forEach(function(r) {
      if (String(r[idxIdInt]) !== idCliente || !r[idxIdsInt]) return;
      String(r[idxIdsInt]).split(',').forEach(function(x) {
        x = x.trim();
        if (x && idsInteresse.indexOf(x) < 0) idsInteresse.push(x);
      });
    });
  }

  // Monta o registro para CONTATOS mapeando campos do BaseImob
  var contatoData = {
    nome:          String(lead.nome         || ''),
    telefone:      String(lead.telefone     || ''),
    email:         String(lead.email        || ''),
    segmento:      String(lead.finalidade   || ''),
    quartos:       String(lead.quartos      || ''),
    precoLimite:   String(lead.precoLimite  || ''),
    canal:         String(lead.canal        || 'BaseImob'),
    urgencia:      String(lead.urgencia     || ''),
    tags:          String(lead.tags         || ''),
    observacoes:   String(lead.obs          || ''),
    // idOfertas de interesse entram aqui — o motor de matching já usa esse
    // campo pra dar pontuação de bairro/tipo quando o texto menciona o produto.
    produtoOrigem: idsInteresse.join(', '),
    tipo_contato:  'LEAD BASEIMOB'
  };

  var result = salvar(contatoData);

  // Marca o lead como migrado para não aparecer em "pendentes" no dashboard
  if (linhaLead > 0) {
    abaLeads.getRange(linhaLead, idxTipo + 1).setValue('MIGRADO CONTATOS');
  }

  return { ok: true, idClienteNovo: result.idCliente, produtoOrigem: contatoData.produtoOrigem };
}

// ═══════════════════════════════════════════════════════════════
// MÓDULO: PERFIL DO VENDEDOR — Score de Urgência (Multi-Categoria v2.0)
// Categorias: PF | PJ | CONSTRUTORA | CORRETOR
// Chave: (codigo, origemImovel) — cobre REVENDA e REVENDAS_CONSTRUTORAS
// ═══════════════════════════════════════════════════════════════

// 14 colunas comuns + camposEspecificos (JSON por categoria) + score/margem/prazo
var CABECALHO_VENDEDORES_PERFIL = [
  'codigo', 'origemImovel', 'categoriaVendedor',
  'dataCadastro', 'dataAtualizacao',
  'origemContato',
  'precoAnuncio', 'reducoes', 'diasNaMercado',
  'aceitaFGTS', 'aceitaPermuta', 'aceitaFinanciamento', 'aceitaParcelamento', 'condicoesObs',
  'camposEspecificos',
  'scoreVendedor', 'margemEstimada', 'prazoDeclarado'
];

function migrarCabecalhoVendedoresPerfil() {
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('VENDEDORES_PERFIL');
  if (!aba) {
    aba = ss.insertSheet('VENDEDORES_PERFIL');
    aba.getRange(1, 1, 1, CABECALHO_VENDEDORES_PERFIL.length).setValues([CABECALHO_VENDEDORES_PERFIL]);
    aba.getRange(1, 1, 1, CABECALHO_VENDEDORES_PERFIL.length)
       .setFontWeight('bold').setBackground('#1a1a2e').setFontColor('#ffffff');
    aba.setFrozenRows(1);
    Logger.log('Aba VENDEDORES_PERFIL v2.0 criada com ' + CABECALHO_VENDEDORES_PERFIL.length + ' colunas.');
    return;
  }
  var cabAtual = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(String);
  CABECALHO_VENDEDORES_PERFIL.forEach(function(col) {
    if (cabAtual.indexOf(col) < 0) {
      aba.getRange(1, aba.getLastColumn() + 1).setValue(col).setFontWeight('bold');
      Logger.log('VENDEDORES_PERFIL — coluna adicionada: ' + col);
    }
  });
}

// ── Helpers comuns ────────────────────────────────────────────
function parseBool_(v) { return v === true || v === 'sim'; }
function parseReducoes_(rv) {
  var r = [];
  try { if (rv) r = typeof rv === 'string' ? JSON.parse(rv) : rv; } catch(e) {}
  return Array.isArray(r) ? r : [];
}
function fonteParaOrigemImovel_(fonte) {
  fonte = String(fonte);
  if (fonte === 'REVENDA_CONSTRUTORA') return 'REVENDAS_CONSTRUTORAS';
  // LANCAMENTO (singular, valor de m.fonte em MATCHES/lancamentoParaImovel_)
  // guarda o perfil do vendedor em VENDEDORES_PERFIL com origemImovel
  // 'LANCAMENTOS' (plural, mesmo valor usado por abrirPvLanc_/
  // buscarScoreVendedorPorLancamento_ em lancamentos.html) -- sem esse
  // branch, caía no default 'REVENDA' e o Triangulo de Oportunidade nunca
  // achava o perfil de vendedor de nenhum Lançamento.
  if (fonte === 'LANCAMENTO') return 'LANCAMENTOS';
  return 'REVENDA';
}

// ── Score PF ─────────────────────────────────────────────────
// Espelha os grupos do formulário (perfil-vendedor.js, bloco `cat === 'PF'`
// + seção comum "Situação do imóvel"/"Condições aceitas", só visível pra
// PF) — reorganizado na mesma rodada de PJ/CORRETOR (2026-07). Diferente de
// PJ, aqui NÃO há duplicação com dado de produto: PF é o dono de UM imóvel
// só, então preço/dias no mercado/reduções são sinais legítimos do próprio
// vendedor, não de um produto de terceiros — por isso continuam pesando
// normalmente (ver comentário em _pvRenderForm_).
function calcularScoreVendedor_PF_(ce, ctx) {
  var score = 0;

  // ── 🏠 Situação do imóvel (campos comuns, só visíveis/pesados pra PF) ──
  if      (ctx._dias > 90)  score += 15;
  else if (ctx._dias >= 45) score += 8;
  if (ctx.prazoDeclarado) score += 10;
  if      (ctx._nr >= 2) score += 18;
  else if (ctx._nr === 1) score += 12;

  // ── ✅ Condições aceitas (+4 cada) ──
  if (parseBool_(ctx.aceitaFGTS))         score += 4;
  if (parseBool_(ctx.aceitaPermuta))      score += 4;
  if (parseBool_(ctx.aceitaParcelamento)) score += 4;

  // ── 📋 Motivação e perfil do proprietário ──
  if (String(ctx.origemContato || '') === 'Me procurou') score += 25;
  var m = String(ce.motivoVenda || '');
  if      (m === 'Dívida / liquidez')                              score += 20;
  else if (m === 'Divórcio / separação' || m === 'Inventário / herança') score += 20;
  else if (m === 'Mudança de cidade')                              score += 15;
  else if (m === 'Troca de imóvel')                                score += 10;
  else if (m === 'Investidor realizando lucro')                     score -= 8;
  var p = String(ce.perfilProprietario || '');
  if (p === 'Único (mora no imóvel)' || p === 'Único (vazio)') score += 5;
  if (p === 'Investidor grande portfólio (6+)')                  score -= 12;

  // ── ⭐ Critérios subjetivos (escala rotulada -> pontos, novo 2026-07) ──
  var pts = function(campo) { return PV_ESCALA_5_PONTOS[String(ce[campo] || '')] || 0; };
  score += pts('confiabilidadeProprietario') * 3;
  score += pts('urgenciaPercebida')           * 3;
  score += pts('facilidadeNegociacaoPF')      * 2;

  return score;
}

// ── Score PJ / Construtora-Incorporadora (perfil único, 2026-07) ───────────
// Qualifica a CONSTRUTORA COMO PARCEIRA DE NEGÓCIO (comissão, agilidade,
// relacionamento, confiabilidade) — NÃO o produto que ela vende. Dado de
// produto (unidades restantes, meses desde Habite-se, % vendido, prazo de
// entrega...) já mora no cadastro do empreendimento (lancamentos-editar.html)
// e já alimenta outros eixos do Score de Tração (Estoque/Força de Venda/
// Prazo de Pgt) — repetir aqui duplicava dado e desvirtuava o que esse eixo
// "Vendedor" deveria medir. Substitui as antigas calcularScoreVendedor_PJ_/
// _CONSTRUTORA_ (2 categorias separadas, mescladas nesta única função).
var PV_ESCALA_5_PONTOS = { 'Ruim': 0, 'Regular': 1, 'Bom': 2, 'Ótimo': 3, 'Excelente': 4 };
// Espelha os 5 grupos temáticos do formulário (perfil-vendedor.js, bloco
// `cat === 'PJ'` — cada peso abaixo bate com o badge "+N"/"peso N" mostrado
// ao lado do rótulo correspondente na tela, pra ficar transparente o quanto
// cada critério pesa no score final ("marcação intuitiva e lógica", pedido
// do usuário na 2ª reorganização, 2026-07).
function calcularScoreVendedor_PJ_(ce, ctx) {
  var score = 0;

  // ── 💰 Comercial — comissão e pagamento ──
  var comissao = parseFloat(ce.comissaoPerc) || 0;
  if      (comissao >= 8) score += 20;
  else if (comissao >= 5) score += 12;
  else if (comissao > 0)  score += 6;
  var prazoComissao = String(ce.prazoPagamentoComissao || '');
  if      (prazoComissao === 'Na assinatura') score += 15;
  else if (prazoComissao === 'No Habite-se')  score += 5;
  if (ce.comissaoNegociavel === 'sim') score += 10;

  // ── 🤝 Relacionamento e parceria ──
  var excl = String(ce.exclusividadeParceria || '');
  if      (excl === 'Exclusiva com você/sua imobiliária')    score += 20;
  else if (excl === 'Compartilhada com outras imobiliárias') score -= 5;
  else if (excl === 'Sem contrato formal')                   score -= 10;
  var tempoRelac = parseInt(ce.tempoRelacionamentoMeses) || 0;
  if      (tempoRelac > 24) score += 10;
  else if (tempoRelac >= 6) score += 5;
  var volume = parseInt(ce.volumeVendas12Meses) || 0;
  if      (volume >= 10) score += 15;
  else if (volume >= 3)  score += 8;
  var agilidade = parseInt(ce.agilidadeDocumentalDias);
  if (!isNaN(agilidade)) {
    if      (agilidade <= 5)  score += 10;
    else if (agilidade <= 15) score += 5;
    else if (agilidade > 30)  score -= 5;
  }
  if (ce.materialComercialDisponivel === 'sim') score += 5;

  // ── 📍 Logística e operação (2026-07) — proximidade do stand com a
  // imobiliária (atendimento mais ágil, menor custo logístico) e liberdade
  // pra fazer plantão no decorado (alta oportunidade de conversão direta).
  var proximidade = String(ce.proximidadeStand || '');
  if      (proximidade === 'Muito próxima') score += 10;
  else if (proximidade === 'Moderada')      score += 5;
  if (ce.permitePlantaoDecorado === 'sim') score += 15;

  // ── 🔥 Sinais de urgência e prontidão para negociar — cada um, isolado,
  // já indica que o vendedor está mais aberto a ceder em preço/condições.
  if (ce.urgenciaVendaSinalizada === 'sim')       score += 15;
  if (ce.queimandoEstoque === 'sim')              score += 15;
  if (ce.pagaEscrituraItbi === 'sim')             score += 12;
  if (ce.premiacaoPorVenda === 'sim')             score += 10;
  if (ce.promoveuProdutoNaImobiliaria === 'sim')  score += 10;
  if (ce.aceitaPermutaFacil === 'sim')            score += 10;

  // ── ⭐ Critérios subjetivos (escala rotulada -> pontos, ver PV_ESCALA_5_PONTOS) ──
  var pts = function(campo) { return PV_ESCALA_5_PONTOS[String(ce[campo] || '')] || 0; };
  score += pts('confiabilidadePrazos')    * 3;
  score += pts('reputacaoMercado')        * 3;
  score += pts('qualidadeSuporteGerente') * 2;
  score += pts('facilidadeNegociacao')    * 2;
  score += pts('climaParceria')           * 2;

  return score;
}

// ── Score CORRETOR ────────────────────────────────────────────
// Espelha os 4 grupos do formulário (perfil-vendedor.js, bloco
// `cat === 'CORRETOR'`) — reorganizado na mesma rodada de PJ (2026-07):
// Corretor também é perfil de PARCEIRO (mede o corretor/imobiliária que traz
// a oferta, não o imóvel que ele representa) — 2 campos novos espelhando os
// equivalentes de PJ (comissão %, tempo de parceria) + grupo subjetivo, que
// esse perfil não tinha nenhum antes.
function calcularScoreVendedor_CORRETOR_(ce, ctx) {
  var score = 0;

  // ── 🤝 Parceria e exclusividade ──
  var excl = String(ce.exclusividade || '');
  if      (excl === 'Exclusivo com você/sua imobiliária')    score += 20;
  else if (excl === 'Compartilhado (múltiplas imobiliárias)') score -= 10;
  var tempoParceria = parseInt(ce.tempoParceriaMeses) || 0;
  if      (tempoParceria > 24) score += 10;
  else if (tempoParceria >= 6) score += 5;
  if (ce.relacionamentoHistorico === 'sim') score += 15;

  // ── 💰 Comercial ──
  var comissaoCorretor = parseFloat(ce.comissaoPercCorretor) || 0;
  if      (comissaoCorretor >= 6) score += 15;
  else if (comissaoCorretor >= 3) score += 8;
  if (ce.comissaoNegociavel === 'sim') score += 15;

  // ── 📞 Responsividade e urgência ──
  var diasR = parseInt(ce.diasDesdeUltimaResposta);
  if (!isNaN(diasR)) {
    if (diasR < 2)  score += 15;
    if (diasR > 30) score -= 10;
  }
  if (String(ce.vendedorOriginalUrgente || '') === 'Sim (sinalizado pelo corretor)') score += 15;

  // ── ⭐ Critérios subjetivos (escala rotulada -> pontos, novo 2026-07) ──
  var pts = function(campo) { return PV_ESCALA_5_PONTOS[String(ce[campo] || '')] || 0; };
  score += pts('confiabilidadeCorretor')         * 3;
  score += pts('qualidadeComunicacao')           * 2;
  score += pts('facilidadeNegociacaoCorretor')   * 2;

  return score;
}

// ── Dispatcher — Função pura (sem I/O) ───────────────────────
// Retorna {scoreVendedor, margemEstimada, urgenciaNivel, categoriaVendedor}
function calcularScoreVendedor_(dados) {
  var cat = String(dados.categoriaVendedor || 'PF');
  // "CONSTRUTORA" era categoria separada, mesclada em "PJ" (2026-07) — ver
  // calcularScoreVendedor_PJ_. Perfis antigos salvos com essa categoria
  // continuam pontuando normalmente, só que pela régua unificada agora.
  if (cat === 'CONSTRUTORA') cat = 'PJ';
  var reducoes = parseReducoes_(dados.reducoes);
  var ce;
  try { ce = typeof dados.camposEspecificos === 'string'
    ? JSON.parse(dados.camposEspecificos) : (dados.camposEspecificos || {}); } catch(e) { ce = {}; }

  var ctx = {
    origemContato:    dados.origemContato,
    prazoDeclarado:   dados.prazoDeclarado,
    aceitaFGTS:       dados.aceitaFGTS,
    aceitaPermuta:    dados.aceitaPermuta,
    aceitaParcelamento: dados.aceitaParcelamento,
    _dias: parseInt(dados.diasNaMercado) || 0,
    _nr:   reducoes.length
  };

  var score;
  if      (cat === 'PF')       score = calcularScoreVendedor_PF_(ce, ctx);
  else if (cat === 'PJ')       score = calcularScoreVendedor_PJ_(ce, ctx);
  else if (cat === 'CORRETOR') score = calcularScoreVendedor_CORRETOR_(ce, ctx);
  else                          score = 0;

  score = Math.max(0, Math.min(100, score));

  var margem = 5;
  if (reducoes.length > 0) margem += 3;
  if (score >= 70)         margem += 3;
  if (cat === 'PF') {
    var m = String(ce.motivoVenda || '');
    if (m === 'Dívida / liquidez' || m === 'Divórcio / separação' ||
        m === 'Inventário / herança' || m === 'Mudança de cidade') margem += 2;
    if (ctx._dias > 90) margem += 2;
  } else if (cat === 'PJ') {
    if (ce.comissaoNegociavel === 'sim') margem += 2;
    if (String(ce.exclusividadeParceria||'') === 'Exclusiva com você/sua imobiliária') margem += 2;
  } else if (cat === 'CORRETOR') {
    if (String(ce.vendedorOriginalUrgente||'') === 'Sim (sinalizado pelo corretor)') margem += 2;
  }
  margem = Math.min(20, margem);

  var urgenciaNivel = score >= 70 ? 'ALTA' : score >= 40 ? 'MEDIA' : 'BAIXA';
  return { scoreVendedor: score, margemEstimada: margem, urgenciaNivel: urgenciaNivel, categoriaVendedor: cat };
}

function urgenciaCompradorParaScore_(urgencia) {
  var u = String(urgencia || '');
  if (u === 'Imediata (até 30 dias)')    return 100;
  if (u === 'Curto prazo (até 3 meses)') return 70;
  if (u === 'Médio prazo (até 6 meses)') return 40;
  if (u === 'Longo prazo / sem pressa')  return 10;
  return 20;
}

// Retorna null quando scoreVendedor não disponível (imóvel sem perfil).
function calcularScoreTriplo_(scoreMatch, scoreVendedor, urgenciaComprador) {
  if (scoreVendedor === null || scoreVendedor === undefined) return null;
  return Math.round(scoreMatch * 0.50 + scoreVendedor * 0.30 + urgenciaComprador * 0.20);
}

function obterPerfilVendedor_(codigo, origemImovel) {
  if (!codigo) return null;
  var ori = String(origemImovel || 'REVENDA');
  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('VENDEDORES_PERFIL');
  if (!aba || aba.getLastRow() < 2) return null;
  var dados  = aba.getDataRange().getValues();
  var cab    = dados[0];
  var iCod   = cab.indexOf('codigo');
  var iOri   = cab.indexOf('origemImovel');
  for (var i = 1; i < dados.length; i++) {
    if (String(dados[i][iCod]) === String(codigo) &&
        (iOri < 0 || String(dados[i][iOri]) === ori)) {
      var obj = {};
      cab.forEach(function(c, j) { obj[c] = dados[i][j]; });
      try { if (typeof obj.reducoes === 'string' && obj.reducoes) obj.reducoes = JSON.parse(obj.reducoes); } catch(e) {}
      try { if (typeof obj.camposEspecificos === 'string' && obj.camposEspecificos) obj.camposEspecificos = JSON.parse(obj.camposEspecificos); } catch(e) {}
      if (!Array.isArray(obj.reducoes)) obj.reducoes = [];
      var sv = parseInt(obj.scoreVendedor) || 0;
      obj.urgenciaNivel = sv >= 70 ? 'ALTA' : sv >= 40 ? 'MEDIA' : 'BAIXA';
      // Verifica se o imóvel ainda existe em REVENDA (só para origem REVENDA)
      if (ori === 'REVENDA') {
        var abaRev = ss.getSheetByName('REVENDA');
        var ativo  = false;
        if (abaRev && abaRev.getLastRow() > 1) {
          var revVals = abaRev.getDataRange().getValues();
          var iRCod   = revVals[0].indexOf('codigo');
          if (iRCod >= 0) {
            for (var r2 = 1; r2 < revVals.length; r2++) {
              if (String(revVals[r2][iRCod]).trim() === String(codigo).trim()) { ativo = true; break; }
            }
          }
        }
        obj.imovelExcluido = !ativo;
      }
      return obj;
    }
  }
  return null;
}

function salvarPerfilVendedor_(payload) {
  var codigo       = String(payload.codigo       || '').trim();
  var origemImovel = String(payload.origemImovel || 'REVENDA').trim();
  var cat          = String(payload.categoriaVendedor || '').trim();
  if (!codigo)  return { status: 'erro', motivo: 'codigo obrigatorio' };
  if (!cat)     return { status: 'erro', motivo: 'categoriaVendedor obrigatorio' };
  if (!payload.origemContato) return { status: 'erro', motivo: 'origemContato obrigatorio' };

  var ss  = SpreadsheetApp.openById(SHEET_ID);
  var aba = ss.getSheetByName('VENDEDORES_PERFIL');
  if (!aba) { migrarCabecalhoVendedoresPerfil(); aba = ss.getSheetByName('VENDEDORES_PERFIL'); }

  var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  var reducoes = payload.reducoes || [];
  var reducoesStr = typeof reducoes === 'string' ? reducoes : JSON.stringify(reducoes);
  var ceRaw = payload.camposEspecificos || {};
  var ceStr = typeof ceRaw === 'string' ? ceRaw : JSON.stringify(ceRaw);

  var calculado = calcularScoreVendedor_({
    categoriaVendedor: cat,
    origemContato:     payload.origemContato,
    diasNaMercado:     parseInt(payload.diasNaMercado) || 0,
    reducoes:          reducoesStr,
    prazoDeclarado:    payload.prazoDeclarado,
    aceitaFGTS:        payload.aceitaFGTS,
    aceitaPermuta:     payload.aceitaPermuta,
    aceitaParcelamento: payload.aceitaParcelamento,
    camposEspecificos: ceStr
  });

  function boolStr_(v) { return (v === true || v === 'sim') ? 'sim' : 'não'; }

  var dados = aba.getDataRange().getValues();
  var cab   = dados[0];
  var iCod  = cab.indexOf('codigo');
  var iOri  = cab.indexOf('origemImovel');
  var linhaExistente = -1;
  for (var i = 1; i < dados.length; i++) {
    if (String(dados[i][iCod]) === codigo &&
        (iOri < 0 || String(dados[i][iOri]) === origemImovel)) {
      linhaExistente = i + 1; break;
    }
  }
  var dataCriacao = linhaExistente > 0
    ? dados[linhaExistente - 1][cab.indexOf('dataCadastro')] : agora;

  var novaLinha = CABECALHO_VENDEDORES_PERFIL.map(function(col) {
    if (col === 'codigo')              return codigo;
    if (col === 'origemImovel')        return origemImovel;
    if (col === 'categoriaVendedor')   return cat;
    if (col === 'dataCadastro')        return dataCriacao;
    if (col === 'dataAtualizacao')     return agora;
    if (col === 'origemContato')       return String(payload.origemContato  || '');
    if (col === 'precoAnuncio')        return payload.precoAnuncio || '';
    if (col === 'reducoes')            return reducoesStr;
    if (col === 'diasNaMercado')       return parseInt(payload.diasNaMercado) || 0;
    if (col === 'aceitaFGTS')          return boolStr_(payload.aceitaFGTS);
    if (col === 'aceitaPermuta')       return boolStr_(payload.aceitaPermuta);
    if (col === 'aceitaFinanciamento') return boolStr_(payload.aceitaFinanciamento);
    if (col === 'aceitaParcelamento')  return boolStr_(payload.aceitaParcelamento);
    if (col === 'condicoesObs')        return String(payload.condicoesObs   || '');
    if (col === 'camposEspecificos')   return ceStr;
    if (col === 'scoreVendedor')       return calculado.scoreVendedor;
    if (col === 'margemEstimada')      return calculado.margemEstimada;
    if (col === 'prazoDeclarado')      return payload.prazoDeclarado || '';
    return '';
  });

  if (linhaExistente > 0) {
    aba.getRange(linhaExistente, 1, 1, CABECALHO_VENDEDORES_PERFIL.length).setValues([novaLinha]);
  } else {
    aba.appendRow(novaLinha);
  }

  return { status: 'ok', scoreVendedor: calculado.scoreVendedor,
           margemEstimada: calculado.margemEstimada, urgenciaNivel: calculado.urgenciaNivel,
           categoriaVendedor: calculado.categoriaVendedor };
}

// ── Helpers de listagem ───────────────────────────────────────
function construirPerfisMap_() {
  var perfis = lerAba_('VENDEDORES_PERFIL');
  var map = {};
  perfis.forEach(function(p) {
    if (!p.codigo) return;
    map[String(p.codigo) + '|' + String(p.origemImovel || 'REVENDA')] = p;
  });
  return map;
}
function perfilDoMatch_(m, perfisMap) {
  var ori = fonteParaOrigemImovel_(m.fonte);
  return perfisMap[String(m.imoCodigo || '') + '|' + ori] || null;
}

// Nível de urgência do vendedor a partir do scoreVendedor (0-100) -- mesma
// régua já usada em 3 pontos do arquivo (listarTriangulosOportunidade_,
// listarJanelaAberta_, calcularEisenhower_), agora centralizada aqui.
// scoreVendedor não persiste um "urgenciaNivel" próprio em VENDEDORES_PERFIL
// (só existe transiente na hora de salvar, ver salvarPerfilVendedor_), então
// essa é a fonte de verdade na leitura.
function vendedorUrgenciaNivel_(scoreVendedor) {
  return scoreVendedor >= 70 ? 'ALTA' : scoreVendedor >= 40 ? 'MEDIA' : 'BAIXA';
}
function vendedorUrgenciaScore_(scoreVendedor) {
  var nivel = vendedorUrgenciaNivel_(scoreVendedor);
  return nivel === 'ALTA' ? 90 : nivel === 'MEDIA' ? 55 : 20;
}

function listarTriangulosOportunidade_() {
  var contatos  = lerAba_('CONTATOS');
  var matches   = lerAba_('MATCHES');
  var perfisMap = construirPerfisMap_();

  var contatosMap = {};
  contatos.forEach(function(c) { if (c.idCliente) contatosMap[String(c.idCliente)] = c; });

  var hoje = new Date();
  var resultados = [];

  // LANCAMENTO adicionado (2026-07) -- antes só REVENDA/REVENDA_CONSTRUTORA
  // entravam no Triângulo de Oportunidade porque fonteParaOrigemImovel_ não
  // sabia mapear 'LANCAMENTO' -> 'LANCAMENTOS' (caía no default 'REVENDA' e
  // nunca achava o perfil do vendedor). Com o mapeamento corrigido, o mesmo
  // scoreTriplo passa a valer pra Lançamentos também, sem duplicar lógica.
  var fontesValidas = ['REVENDA', 'REVENDA_CONSTRUTORA', 'LANCAMENTO'];
  matches.forEach(function(m) {
    if (fontesValidas.indexOf(String(m.fonte)) < 0) return;
    var perfil = perfilDoMatch_(m, perfisMap);
    if (!perfil) return;

    var scoreVendedor = parseInt(perfil.scoreVendedor) || 0;
    var scoreMatch    = parseInt(m.scoreMatch) || 0;
    var contato       = contatosMap[String(m.cliCodigo || '')];
    var urgencia      = contato ? String(contato.urgencia || '') : '';
    var urgScore      = urgenciaCompradorParaScore_(urgencia);
    var scoreTriplo   = calcularScoreTriplo_(scoreMatch, scoreVendedor, urgScore);
    if (!scoreTriplo || scoreTriplo < 75) return;

    var diasSemContato = 9999;
    if (contato && contato.ultimoContato) {
      var uc = contato.ultimoContato instanceof Date
        ? contato.ultimoContato : new Date(String(contato.ultimoContato));
      if (!isNaN(uc.getTime())) diasSemContato = Math.round((hoje - uc) / 86400000);
    }

    resultados.push({
      scoreTriplo: scoreTriplo, scoreMatch: scoreMatch,
      scoreVendedor: scoreVendedor, urgenciaComprador: urgScore,
      categoriaVendedor: perfil.categoriaVendedor,
      imoCodigo: m.imoCodigo, imoTipo: m.imoTipo, imoBairro: m.imoBairro,
      imoCondominio: m.imoCondominio, imoValorVenda: m.imoValorVenda,
      imoFoto: m.imoFoto, imoUrl: m.imoUrl, fonte: m.fonte,
      vendedorUrgenciaNivel: vendedorUrgenciaNivel_(scoreVendedor),
      diasNaMercado: parseInt(perfil.diasNaMercado) || 0,
      margemEstimada: perfil.margemEstimada,
      aceitaFGTS: perfil.aceitaFGTS, aceitaPermuta: perfil.aceitaPermuta,
      aceitaFinanciamento: perfil.aceitaFinanciamento,
      cliCodigo: m.cliCodigo, cliNome: m.cliNome, cliScore: m.cliScore,
      urgencia: urgencia, diasSemContato: diasSemContato, detalheMatch: m.detalheMatch
    });
  });

  resultados.sort(function(a, b) { return b.scoreTriplo - a.scoreTriplo; });
  return resultados.slice(0, 10);
}

// ── EISENHOWER — classificação de atenção (2026-07) ───────────────────────
// Não recalcula nenhum score de base: só combina o que já existe (score do
// cliente, scoreMatch, scoreVendedor, urgência do comprador) em 2 eixos
// (Importância/Urgência) e devolve um quadrante. Ver MATRIZ_EISENHOWER_5D no
// estudo do usuário -- essa é a primeira fatia (dimensões Cliente/Produto/
// Vendedor); Lead e Corretor ainda não têm dado suficiente pra entrar aqui
// (leads não passam por rodarMatching(), corretor não tem check-in ainda).
//
// tipo: só 'CLIENTE' implementado por enquanto (idEntidade = idCliente de
// CONTATOS, idProduto = imoCodigo de MATCHES -- idLancamento ou código de
// revenda, tanto faz, MATCHES já guarda os dois tipos numa linha).
var EISENHOWER_LIMIAR = 70;
var EISENHOWER_PESOS_IMPORTANCIA = { cliente: 0.40, produto: 0.35, vendedor: 0.25 };
var EISENHOWER_PESOS_URGENCIA    = { comprador: 0.65, vendedor: 0.35 };

function calcularEisenhower_(tipo, idEntidade, idProduto) {
  tipo = String(tipo || '').toUpperCase();
  if (tipo === 'LEAD') {
    return { ok: false, erro: 'leads ainda não entram no motor de matching -- ver rodarMatching()' };
  }
  if (tipo !== 'CLIENTE') {
    return { ok: false, erro: 'tipo inválido (use CLIENTE -- LEAD ainda não suportado)' };
  }
  if (!idEntidade || !idProduto) return { ok: false, erro: 'idEntidade e idProduto são obrigatórios' };

  var contatos = lerAba_('CONTATOS');
  var contato = null;
  for (var i = 0; i < contatos.length; i++) {
    if (String(contatos[i].idCliente || '') === String(idEntidade)) { contato = contatos[i]; break; }
  }
  if (!contato) return { ok: false, erro: 'cliente não encontrado em CONTATOS' };

  var matches = lerAba_('MATCHES');
  var match = null;
  for (var j = 0; j < matches.length; j++) {
    if (String(matches[j].cliCodigo || '') === String(idEntidade) && String(matches[j].imoCodigo || '') === String(idProduto)) {
      match = matches[j]; break;
    }
  }
  if (!match) return { ok: false, erro: 'não há match calculado para esse par cliente/produto -- rode rodarMatching()' };

  var perfisMap     = construirPerfisMap_();
  var perfil        = perfilDoMatch_(match, perfisMap);
  var scoreVendedor = perfil ? (parseInt(perfil.scoreVendedor) || 0) : null;
  if (scoreVendedor === null) {
    return { ok: false, erro: 'sem perfil de vendedor cadastrado para esse produto' };
  }

  var scoreMatch    = parseInt(match.scoreMatch) || 0;
  var scoreCliente  = parseInt(contato.score) || 0;
  var urgenciaTexto = String(contato.urgencia || '');
  var urgComprador  = urgenciaCompradorParaScore_(urgenciaTexto);
  var urgVendedor   = vendedorUrgenciaScore_(scoreVendedor);
  var scoreTriplo   = calcularScoreTriplo_(scoreMatch, scoreVendedor, urgComprador);

  var pi = EISENHOWER_PESOS_IMPORTANCIA, pu = EISENHOWER_PESOS_URGENCIA;
  var importancia = Math.round(scoreCliente * pi.cliente + scoreMatch * pi.produto + scoreVendedor * pi.vendedor);
  var urgencia    = Math.round(urgComprador * pu.comprador + urgVendedor * pu.vendedor);

  var quadrante =
    importancia >= EISENHOWER_LIMIAR && urgencia >= EISENHOWER_LIMIAR ? 'FAZER_AGORA' :
    importancia >= EISENHOWER_LIMIAR                                  ? 'AGENDAR'     :
    urgencia    >= EISENHOWER_LIMIAR                                  ? 'DELEGAR'     :
                                                                          'ELIMINAR';

  return {
    ok: true, tipo: 'CLIENTE', idEntidade: String(idEntidade), idProduto: String(idProduto),
    fonte: match.fonte, importancia: importancia, urgencia: urgencia, quadrante: quadrante,
    scoreTriplo: scoreTriplo,
    detalhes: {
      scoreCliente: scoreCliente, scoreMatch: scoreMatch, scoreVendedor: scoreVendedor,
      urgenciaComprador: urgComprador, urgenciaTextoComprador: urgenciaTexto,
      urgenciaVendedorScore: urgVendedor, urgenciaVendedorNivel: vendedorUrgenciaNivel_(scoreVendedor),
      categoriaVendedor: perfil.categoriaVendedor
    }
  };
}

function listarFacaHoje_() {
  var contatos  = lerAba_('CONTATOS');
  var matches   = lerAba_('MATCHES');
  var perfisMap = construirPerfisMap_();
  var matchesByCli = {};
  matches.forEach(function(m) {
    var cod = String(m.cliCodigo || '');
    if (!matchesByCli[cod]) matchesByCli[cod] = [];
    matchesByCli[cod].push(m);
  });
  var hoje = new Date();
  var urgenciasAltas = ['Imediata (até 30 dias)', 'Curto prazo (até 3 meses)'];
  var fontesValidas  = ['REVENDA', 'REVENDA_CONSTRUTORA'];
  var resultados = [];
  contatos.forEach(function(c) {
    if (!c.idCliente) return;
    if ((parseInt(c.score) || 0) < 70) return;
    if (urgenciasAltas.indexOf(String(c.urgencia || '')) < 0) return;
    var uc = c.ultimoContato instanceof Date
      ? c.ultimoContato : (c.ultimoContato ? new Date(String(c.ultimoContato)) : null);
    var dias = (uc && !isNaN(uc.getTime())) ? Math.round((hoje - uc) / 86400000) : 9999;
    if (dias < 7) return;
    var cliMatches = (matchesByCli[String(c.idCliente)] || []).slice();
    if (!cliMatches.length) return;
    cliMatches.sort(function(a, b) { return (parseInt(b.scoreMatch)||0) - (parseInt(a.scoreMatch)||0); });
    var mm = cliMatches[0];
    var scoreVendedor = null, scoreTriplo = null, catVendedor = null;
    if (fontesValidas.indexOf(String(mm.fonte)) >= 0) {
      var p = perfilDoMatch_(mm, perfisMap);
      if (p) {
        scoreVendedor = parseInt(p.scoreVendedor) || 0;
        catVendedor   = p.categoriaVendedor;
        scoreTriplo   = calcularScoreTriplo_(
          parseInt(mm.scoreMatch) || 0, scoreVendedor,
          urgenciaCompradorParaScore_(String(c.urgencia || ''))
        );
      }
    }
    resultados.push({
      cliCodigo: String(c.idCliente), cliNome: c.nome,
      cliScore: parseInt(c.score) || 0, urgencia: c.urgencia, diasSemContato: dias,
      melhorMatch: {
        imoCodigo: mm.imoCodigo, imoTipo: mm.imoTipo, imoBairro: mm.imoBairro,
        imoCondominio: mm.imoCondominio, imoValorVenda: mm.imoValorVenda,
        imoFoto: mm.imoFoto, scoreMatch: parseInt(mm.scoreMatch) || 0, fonte: mm.fonte
      },
      scoreVendedor: scoreVendedor, scoreTriplo: scoreTriplo, categoriaVendedor: catVendedor
    });
  });
  resultados.sort(function(a, b) {
    var ta = a.scoreTriplo || 0, tb = b.scoreTriplo || 0;
    return ta !== tb ? tb - ta : b.cliScore - a.cliScore;
  });
  return resultados.slice(0, 5);
}

function listarJanelaAberta_() {
  var revenda  = lerAba_('REVENDA');
  var rc       = lerAba_('REVENDAS_CONSTRUTORAS');
  var matches  = lerAba_('MATCHES');
  var perfisMap = construirPerfisMap_();
  var matchesByKey = {};
  matches.forEach(function(m) {
    var fonte = String(m.fonte);
    if (fonte !== 'REVENDA' && fonte !== 'REVENDA_CONSTRUTORA') return;
    var key = String(m.imoCodigo || '') + '|' + fonte;
    if (!matchesByKey[key]) matchesByKey[key] = [];
    matchesByKey[key].push(m);
  });
  var hoje = new Date();
  var limite = new Date(hoje.getTime() - 7 * 86400000);
  var resultados = [];
  function processarItem_(codigo, tipo, bairro, condominio, valorVenda, foto, dataCad, fonteStr) {
    var dc = dataCad instanceof Date ? dataCad : (dataCad ? new Date(String(dataCad)) : null);
    if (!dc || isNaN(dc.getTime()) || dc < limite) return;
    var ori = fonteParaOrigemImovel_(fonteStr);
    var p   = perfisMap[codigo + '|' + ori];
    var sv  = p ? (parseInt(p.scoreVendedor) || 0) : null;
    var diasEntrou = Math.round((hoje - dc) / 86400000);
    var key = codigo + '|' + fonteStr;
    var imoMatches = (matchesByKey[key] || []).slice();
    imoMatches.sort(function(a, b) { return (parseInt(b.scoreMatch)||0) - (parseInt(a.scoreMatch)||0); });
    resultados.push({
      codigo: codigo, tipo: tipo, bairro: bairro, condominio: condominio,
      valorVenda: valorVenda, foto: foto, diasEntrou: diasEntrou, fonte: fonteStr,
      scoreVendedor: sv,
      urgenciaNivel: sv !== null ? vendedorUrgenciaNivel_(sv) : null,
      categoriaVendedor: p ? p.categoriaVendedor : null,
      margemEstimada: p ? p.margemEstimada : null,
      aceitaFGTS: p ? p.aceitaFGTS : null,
      topMatches: imoMatches.slice(0, 5).map(function(m) {
        return { cliCodigo: m.cliCodigo, cliNome: m.cliNome,
                 cliScore: parseInt(m.cliScore)||0, scoreMatch: parseInt(m.scoreMatch)||0 };
      }),
      totalMatches: imoMatches.length
    });
  }
  revenda.forEach(function(r) {
    processarItem_(String(r.codigo||''), r.tipo, r.bairro, r.condominio,
                   r.valorVenda, r.foto, r.dataCadastro, 'REVENDA');
  });
  rc.forEach(function(r) {
    processarItem_(String(r.idImovel||''), r.tipo, r.bairro, r.empreendimento,
                   r.valorVenda, '', r.dataCadastro, 'REVENDA_CONSTRUTORA');
  });
  resultados.sort(function(a, b) { return a.diasEntrou - b.diasEntrou; });
  return resultados.slice(0, 3);
}

// ═══════════════════════════════════════════════════════════════
// TESTES — SMOKE TEST DO MOTOR DE MATCHING
// ═══════════════════════════════════════════════════════════════
// Rode manualmente pelo editor do Apps Script (selecione testarMatching
// no dropdown de função e clique Executar) sempre que mexer em qualquer
// função de score (scoreTipo_, scorePreco_, scoreBairro_, scorePadrao_,
// calcularMatch_, calcularScoreTotal_, classificarTemperatura_). Não lê
// nem escreve na planilha — só chama as funções puras com dados fixos e
// confere o resultado, então é seguro rodar a qualquer momento.
//
// Cada caso aqui documenta um bug real já corrigido nesta sessão — se
// algum passar a falhar, é sinal de regressão numa mudança futura.
// Resultado sai no Logger (Ver > Registros de execução).

function testarMatching() {
  var resultados = [];
  function assertEqual_(nome, atual, esperado, tolerancia) {
    var tol = tolerancia || 0;
    var ok = typeof esperado === 'number'
      ? Math.abs(atual - esperado) <= tol
      : atual === esperado;
    resultados.push({ nome: nome, ok: ok, esperado: esperado, atual: atual });
  }

  // ── calcularScoreTotal_ / classificarTemperatura_ ──
  // Bug corrigido: cliente com score de cadastro alto mas ZERO matches não
  // pode virar morno/quente — o componente de produto (65% do peso) tem
  // que zerar, sobrando só 35% do score de cadastro (máx. 35 = sempre frio).
  assertEqual_(
    'scoreTotal sem matches = so 35% do score de cadastro',
    calcularScoreTotal_(100, []), 35, 0.01
  );
  assertEqual_(
    'sem matches, score de cadastro 100 ainda classifica como frio',
    classificarTemperatura_(calcularScoreTotal_(100, []), []), 'frio'
  );

  // Média ponderada por rank (pesos [5,4,3,2,1,...]) — melhor match pesa mais
  // que os seguintes, então o resultado fica mais perto do 1º match (100) do
  // que da média simples (75) entre 100 e 50.
  var stPonderado = calcularScoreTotal_(0, [100, 50]);
  assertEqual_(
    'scoreTotal pondera 1o match mais que os seguintes (rank 5,4)',
    stPonderado, (100 * 5 + 50 * 4) / 9 * 0.65, 0.01
  );

  assertEqual_(
    'scoreTotal 76 (sem match ideal) classifica como quente (>=75)',
    classificarTemperatura_(76, [70, 60]), 'quente'
  );
  assertEqual_(
    'scoreTotal 60 com 1 match >=85 sobe pra quente mesmo abaixo de 75',
    classificarTemperatura_(60, [88, 40]), 'quente'
  );
  assertEqual_(
    'scoreTotal 60 sem match ideal fica morno (50-74)',
    classificarTemperatura_(60, [60, 55]), 'morno'
  );
  assertEqual_(
    'scoreTotal 40 fica frio (<50)',
    classificarTemperatura_(40, [40]), 'frio'
  );

  // ── scorePreco_ — bandas da margem de 30% ──
  assertEqual_('preco identico ao limite = 100',         scorePreco_(600000, 600000, 30), 100);
  assertEqual_('preco 5% acima do limite = 100',         scorePreco_(630000, 600000, 30), 100);
  assertEqual_('preco 10% abaixo do limite = 95',        scorePreco_(540000, 600000, 30), 95);
  assertEqual_('preco 30% abaixo do limite (borda) = 60', scorePreco_(420000, 600000, 30), 60);
  assertEqual_('preco 31% abaixo do limite = excluido (0)', scorePreco_(414000, 600000, 30), 0);

  // ── scoreTipo_ — desqualificação por incompatibilidade de grupo ──
  // Bug corrigido: Casa aparecendo pra cliente que quer Apartamento.
  assertEqual_(
    'apartamento x casa = incompativel (grupos diferentes)',
    scoreTipo_('', 'Casa', 'Apartamento'), 0
  );
  // Bug corrigido: "Terreno" (rótulo da Imobzi) não batia com "Lote em
  // cond." (opção do formulário) por falta de normalização dos dois lados.
  assertEqual_(
    'lote em condominio x Terreno = compativel (mesmo grupo "terra")',
    scoreTipo_('', 'Terreno', 'Lote em cond.'), 25
  );
  assertEqual_(
    'sem segmento declarado = pontuacao neutra, nao desqualifica',
    scoreTipo_('', 'Casa', ''), 8
  );

  // ── calcularMatch_ — desqualificação total por tipo, e contribuição
  //    limitada do preço (ate 30 pontos, nao os 100 brutos) ──
  var contatoBase = { precoLimite: 600000, margem_preco: 30, bairroInteresse: '', padrao: '', segmento: 'Casa', conversa: '', observacoes: '', nome_bruto: '', produtoOrigem: '' };
  var imovelTipoErrado = { tipo: 'Apartamento', valorVenda: 600000, quartos: 3, bairro: '', cidade: '', padrao: '', suites: 0, vagas: 0 };
  var mResult = calcularMatch_(contatoBase, imovelTipoErrado);
  assertEqual_('tipo incompativel desqualifica o match inteiro (score 0)', mResult.score, 0);
  assertEqual_('tipo incompativel registra motivo nos detalhes', mResult.detalhes, 'tipo incompatível');

  // Bug corrigido: preço 30% fora do teto do cliente aparecia com score 100
  // (a contribuição de preço vinha em escala 0-100 igual as outras, "estourando"
  // o total e mascarando o preço ruim). Compara preço perfeito x preço na borda
  // da margem, mantendo tipo/quartos/bairro/padrao idênticos e neutros.
  var imovelBase = { tipo: 'Casa', quartos: 0, bairro: '', cidade: '', padrao: '', suites: 0, vagas: 0 };
  var imovelPrecoPerfeito = Object.assign({}, imovelBase, { valorVenda: 600000 });
  var imovelPrecoRuim     = Object.assign({}, imovelBase, { valorVenda: 420000 }); // 30% abaixo
  var scorePrecoPerfeito  = calcularMatch_(contatoBase, imovelPrecoPerfeito).score;
  var scorePrecoRuim      = calcularMatch_(contatoBase, imovelPrecoRuim).score;
  resultados.push({
    nome: 'preco 30% fora do teto pontua bem menos que preco exato (nao mascarado atras de 100)',
    ok: scorePrecoRuim < scorePrecoPerfeito,
    esperado: '< ' + scorePrecoPerfeito, atual: scorePrecoRuim
  });
  resultados.push({
    nome: 'contribuicao do preco no total e limitada a 30 pontos (nao 100)',
    ok: scorePrecoPerfeito <= 100 && (scorePrecoPerfeito - scorePrecoRuim) <= 30,
    esperado: 'diferenca <= 30', atual: scorePrecoPerfeito - scorePrecoRuim
  });

  // ── Log do resultado ──
  var falhas = resultados.filter(function(r) { return !r.ok; });
  Logger.log('════════════════════════════════════════');
  Logger.log('TESTE DO MOTOR DE MATCHING — ' + resultados.length + ' casos, ' +
             (resultados.length - falhas.length) + ' passaram, ' + falhas.length + ' falharam');
  Logger.log('════════════════════════════════════════');
  resultados.forEach(function(r) {
    Logger.log((r.ok ? '✅ PASS' : '❌ FAIL') + ' — ' + r.nome +
               (r.ok ? '' : ' (esperado: ' + r.esperado + ', obtido: ' + r.atual + ')'));
  });
  return { total: resultados.length, passou: resultados.length - falhas.length, falhou: falhas.length, falhas: falhas };
}
