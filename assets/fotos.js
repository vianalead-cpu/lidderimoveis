// Fotos de EXEMPLO por código de imóvel (até 3; a 1ª é a capa).
// Só valem enquanto a coluna "fotos" da planilha estiver vazia para o código:
// as fotos enviadas pelo ADM sempre têm prioridade.
// Fonte: Unsplash, uso livre (Unsplash License).
(function () {
  var u = function (id) { return 'https://images.unsplash.com/' + id + '?auto=format&fit=crop&w=1600&h=1000&q=80'; };
  window.FOTOS = {
    'EXE-01': [u('photo-1774685110793-e427dfa87467'), u('photo-1774311237295-a65a4c1ff38a'), u('photo-1560448075-57d0285fc59b')],
    'EXE-02': [u('photo-1759691337940-057d9cfce74c'), u('photo-1584622650111-993a426fbf0a'), u('photo-1630699375019-c334927264df')],
    'EXE-03': [u('photo-1583847268964-b28dc8f51f92'), u('photo-1652882860938-f90aa298e644'), u('photo-1694694314752-14a25e3cfdec')],
    'EXE-04': [u('photo-1759050414101-3ecfefff4f46'), u('photo-1758448756350-3d0eec02ba37'), u('photo-1613575831056-0acd5da8f085')],
    'EXE-05': [u('photo-1751885891393-086ae0f2c215'), u('photo-1771681278369-e2a5480b8c29'), u('photo-1772903192793-15561289dd67')],
    'EXE-06': [u('photo-1759691555285-74005fcf3ddf'), u('photo-1759691337957-ebc9ed54dc44'), u('photo-1771287491132-4954b32210d6')],
    'EXE-07': [u('photo-1758448511322-8bfc73daf606'), u('photo-1701789575035-e55a9ef971c6'), u('photo-1484154218962-a197022b5858')]
  };
})();
