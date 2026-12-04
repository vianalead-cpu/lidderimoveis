// Configuração compartilhada do site (formulário da home e página /adm).
// URL do App da Web do Apps Script (termina em /exec).
// Se o Apps Script ganhar uma URL nova, troque SÓ aqui.
window.LIDDER_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxMvimwHMs0QmELlab4uwQQVPisfp-6tmblHZ3zxV9R-yTP_x7i8EmTLB1KuxpPYcNwwA/exec';

// ── Rastreamento (Meta Pixel, Google Analytics 4, Microsoft Clarity) ──
// Cole os IDs entre as aspas. Vazio = desligado (nada é carregado).
//   metaPixel: só números, ex.: '123456789012345'  (Gerenciador de Eventos da Meta)
//   ga4:       ex.: 'G-ABC123XYZ9'                 (Analytics → Fluxos de dados)
//   clarity:   ex.: 'abcd1234ef'                   (clarity.microsoft.com → Configurações)
// Teste: abra o site com ?debug_rastreio=1 e veja o console do navegador.
window.LIDDER_RASTREIO = {
  metaPixel: '',
  ga4: '',
  clarity: ''
};
