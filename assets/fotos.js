// Fotos de capa por código de imóvel (URL externa).
// Quando o código não está aqui, o site usa /assets/imoveis/<código>.jpg e depois .svg.
// Fotos de exemplo: Unsplash, uso livre (Unsplash License). Troque pelas fotos reais
// de cada imóvel quando o mix definitivo entrar na planilha.
(function () {
  var u = function (id) { return 'https://images.unsplash.com/' + id + '?auto=format&fit=crop&w=1600&h=1000&q=80'; };
  window.FOTOS = {
    'EXE-01': u('photo-1774685110793-e427dfa87467'), // varanda com vista para árvores · Hardik Panchal
    'EXE-02': u('photo-1759691337940-057d9cfce74c'), // cozinha planejada com ilha · Raphael (@akasm)
    'EXE-03': u('photo-1583847268964-b28dc8f51f92'), // sala clara com janela grande · Minh Pham
    'EXE-04': u('photo-1759050414101-3ecfefff4f46'), // rooftop com piscina · Johan Mouchet
    'EXE-05': u('photo-1751885891393-086ae0f2c215'), // prédio com varandas e árvores · Declan Sun
    'EXE-06': u('photo-1759691555285-74005fcf3ddf'), // sala compacta moderna · Raphael (@akasm)
    'EXE-07': u('photo-1758448511322-8bfc73daf606')  // sala ampla com sofá em L · Aalo Lens
  };
})();
