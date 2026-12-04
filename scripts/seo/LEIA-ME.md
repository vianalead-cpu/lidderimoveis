# SEO automático e rastreamento

## Como funciona
1. A cada 30 min (e a cada mudança no site) o GitHub Actions roda `scripts/seo/gerar.mjs`
   (`.github/workflows/seo.yml`).
2. O script lê da planilha (Apps Script `?acao=pagina`) os imóveis **ativos**. Para cada imóvel
   **ISCA** ele cria `https://lidderimoveis.com/imovel/<código>/` com:
   título e descrição para o Google, prévia para WhatsApp/Facebook/Instagram (Open Graph, foto de capa),
   canonical, dados estruturados schema.org (RealEstateListing, Offer em BRL, Apartment/Casa,
   FAQ, empresa com CNPJ e CRECI, trilha) e os dados do imóvel já gravados na página
   (abre na hora, sem esperar a planilha).
3. A home (`/`) recebe o cabeçalho da isca principal. `sitemap.xml` e `robots.txt` são refeitos.
4. Imóvel que sai do ar tem a página apagada; o link antigo cai no `404.html`, que leva para `/?id=<código>`.
5. Códigos `EXE-…` (exemplo) ficam com `noindex` e fora do sitemap. Imóveis reais entram no Google sozinhos.

O texto vem dos campos do ADM: Título/Manchete, Local, Preço (e Preço original), Área, Quartos,
Vagas, Ocupação, Destaques, Lazer e Perguntas frequentes. Quanto mais completos, melhor o SEO.

Os links antigos `/?id=<código>` continuam funcionando (anúncios em andamento não quebram).
Para anúncios e compartilhamento novos, prefira `/imovel/<código>/` (prévia certa no WhatsApp).

## Rastreamento (Meta Pixel, GA4, Clarity)
Preencha os IDs em `config.js` → `window.LIDDER_RASTREIO`. ID vazio = ferramenta desligada.
Teste com `?debug_rastreio=1` na URL (mostra os eventos no console).

| Ação no site | Meta Pixel | GA4 | Clarity |
|---|---|---|---|
| Abriu qualquer página | PageView | page_view | sessão |
| Viu o imóvel | ViewContent | view_item | tag `imovel` |
| Abriu o formulário | AbrirFormulario (custom) | form_start | evento |
| Marcou outra opção do mix | AddToWishlist | add_to_wishlist | evento |
| Enviou pedido de visita | Lead + Schedule | generate_lead + agendar_visita | evento |
| Enviou /cadastro/ | Lead + CompleteRegistration | generate_lead + sign_up | evento |

Nenhum dado pessoal (nome, telefone, e-mail) vai para essas ferramentas. O `eventID` do Lead é o
protocolo do cadastro, pronto para deduplicar com a API de Conversões da Meta no futuro.

## Rodar à mão
`node scripts/seo/gerar.mjs` (Node 20). Teste sem rede: `SEO_DADOS=dados.json node scripts/seo/gerar.mjs`.
