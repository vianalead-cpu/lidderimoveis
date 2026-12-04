// Resumo PÚBLICO do mix da campanha, usado pela landing e pela página /agendar/.
// Mantenha igual ao que está cadastrado no ADM (aba PORTFOLIO): o "codigo"
// é o mesmo idImovel, e é ele que vai para a planilha e para a IA.
// Só informações que podem aparecer para o cliente (nada de "pontos de atenção").
window.LIDDER_MIX = {
  anuncio: 'EXE-01', // imóvel isca desta landing
  imoveis: [
    { codigo: 'EXE-01', titulo: 'Apartamento 3 quartos com vista para o Parque Flamboyant', preco: 949000,
      area: 98, quartos: '3 quartos (1 suíte)', vagas: 2, situacao: 'Novo', ocupacao: 'Desocupado · visita no mesmo dia',
      destaque: 'Vista definitiva para o parque e varanda gourmet' },
    { codigo: 'EXE-02', titulo: 'Apartamento 2 quartos reformado perto do Shopping Flamboyant', preco: 715000,
      area: 68, quartos: '2 quartos (1 suíte)', vagas: 1, situacao: 'Revenda', ocupacao: 'Proprietário morando · visita agendada',
      destaque: 'Reformado em 2023, com armários planejados' },
    { codigo: 'EXE-03', titulo: 'Apartamento 3 quartos com sol da manhã', preco: 845000,
      area: 87, quartos: '3 quartos (1 suíte)', vagas: 2, situacao: 'Revenda', ocupacao: 'Desocupado · visita no mesmo dia',
      destaque: 'Rua tranquila, perto de escolas e do parque' },
    { codigo: 'EXE-04', titulo: 'Apartamento 2 suítes em prédio com rooftop', preco: 779000,
      area: 74, quartos: '2 suítes', vagas: 1, situacao: 'Novo', ocupacao: 'Desocupado · visita no mesmo dia',
      destaque: 'Rooftop com piscina, coworking e academia' },
    { codigo: 'EXE-05', titulo: 'Apartamento 3 suítes a 1 quadra do parque', preco: 985000,
      area: 105, quartos: '3 suítes', vagas: 2, situacao: 'Revenda', ocupacao: 'Proprietário morando · visita agendada',
      destaque: 'Varanda gourmet com jardineira e lazer completo' },
    { codigo: 'EXE-06', titulo: 'Apartamento 2 quartos novo, nunca habitado', preco: 705000,
      area: 62, quartos: '2 quartos (1 suíte)', vagas: 1, situacao: 'Novo', ocupacao: 'Desocupado · visita agendada',
      destaque: 'Melhor preço da seleção, com varanda e churrasqueira' },
    { codigo: 'EXE-07', titulo: 'Apartamento 3 quartos amplo com 2 vagas', preco: 879000,
      area: 92, quartos: '3 quartos (1 suíte) + dependência', vagas: 2, situacao: 'Revenda', ocupacao: 'Desocupado · visita no mesmo dia',
      destaque: 'Sala ampla para 2 ambientes' }
  ],
  // Aviso exibido em todos os fluxos de agendamento.
  aviso: 'O corretor vai considerar todas as opções que você marcou e confirmará o agendamento com você antes, pelo WhatsApp informado.'
};

window.LIDDER_MIX.porCodigo = function (cod) {
  return window.LIDDER_MIX.imoveis.find(function (i) { return i.codigo === cod; }) || null;
};
window.LIDDER_MIX.preco = function (v) {
  return 'R$ ' + Number(v).toLocaleString('pt-BR');
};
