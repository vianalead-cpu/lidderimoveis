#!/usr/bin/env node
// SEO automático da Lídder Imobiliária.
//
// Lê os imóveis ATIVOS da planilha (Apps Script, GET ?acao=pagina) e gera:
//   • /imovel/<código>/index.html  — uma página por imóvel isca, com título,
//     descrição, Open Graph (prévia no WhatsApp/Facebook/Instagram), Twitter,
//     canonical, dados estruturados (schema.org JSON-LD) e os dados do imóvel
//     já gravados na página (abre na hora, sem esperar a planilha);
//   • o cabeçalho da home (/) com os dados da isca principal;
//   • /sitemap.xml e a linha "Sitemap:" do /robots.txt.
// Imóveis de exemplo (código EXE-…) ficam fora do Google (noindex).
//
// Roda sozinho pelo GitHub Actions (.github/workflows/seo.yml) a cada 30 min.
// Local: node scripts/seo/gerar.mjs            (usa a URL do /config.js)
//        SEO_DADOS=arquivo.json node scripts/seo/gerar.mjs   (teste sem rede:
//        { "pagina": <resposta ?acao=pagina>, "porId": { "COD": <resposta> } })
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = (process.env.SEO_SITE || 'https://' + ler('CNAME', 'lidderimoveis.com').trim()).replace(/\/$/, '');
const MARCA_GERADO = 'lidder-seo-gerado';

const EMPRESA = {
  nome: 'Lídder Imobiliária',
  rua: 'Av. Ana Nunes de Morais, Qd. 194, Lt. 15',
  bairro: 'Parque Amazônia',
  cidade: 'Goiânia',
  uf: 'GO',
  cep: '74835-370',
  cnpj: '26.161.864/0001-89',
  creci: 'CRECI CJ 27357'
};

function ler(rel, padrao) { const p = join(RAIZ, rel); return existsSync(p) ? readFileSync(p, 'utf8') : padrao; }
function gravar(rel, txt) {
  const p = join(RAIZ, rel);
  if (existsSync(p) && readFileSync(p, 'utf8') === txt) return false;
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, txt);
  console.log('  atualizado: ' + rel);
  return true;
}
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonSeguro = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/\u2028|\u2029/g, '');
const corta = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…'; };
const reais = (v) => 'R$ ' + Number(v).toLocaleString('pt-BR');
const slug = (cod) => String(cod).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
const urlImovel = (cod) => SITE + '/imovel/' + slug(cod) + '/';
const absoluta = (u) => /^https?:\/\//.test(u) ? u : SITE + (u.startsWith('/') ? '' : '/') + u;
const demo = (cod) => /^EXE-/i.test(cod);

// ── Dados ────────────────────────────────────────────────
async function buscar(endpoint, id) {
  const url = endpoint + (endpoint.includes('?') ? '&' : '?') + 'acao=pagina' + (id ? '&id=' + encodeURIComponent(id) : '');
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    try {
      const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(45000) });
      const j = await r.json();
      if (j && j.ok && Array.isArray(j.imoveis)) return j;
      throw new Error('resposta inválida');
    } catch (e) {
      if (tentativa === 3) throw new Error('Falha ao ler ' + (id || 'isca principal') + ': ' + e.message);
      await new Promise((ok) => setTimeout(ok, 4000 * tentativa));
    }
  }
}

async function carregar() {
  if (process.env.SEO_DADOS) {
    const d = JSON.parse(readFileSync(process.env.SEO_DADOS, 'utf8'));
    return { principal: d.pagina, porId: (cod) => d.porId[cod] || null };
  }
  const endpoint = (ler('config.js', '').match(/LIDDER_ENDPOINT\s*=\s*'([^']+)'/) || [])[1];
  if (!endpoint) throw new Error('LIDDER_ENDPOINT não encontrado no config.js');
  const principal = await buscar(endpoint, '');
  const cache = {};
  return { principal, porId: async (cod) => (cache[cod] = cache[cod] || await buscar(endpoint, cod)) };
}

// Fotos na mesma ordem de preferência do site (assets/mix.js).
function fotosDe(im) {
  let f = Array.isArray(im.fotos) && im.fotos.length ? im.fotos : null;
  if (!f) {
    const m = ler('assets/fotos.js', '');
    const bloco = m.match(new RegExp("'" + im.codigo.replace(/[-]/g, '\\-') + "':\\s*\\[([^\\]]*)\\]"));
    if (bloco) f = [...bloco[1].matchAll(/u\('([^']+)'\)/g)].map((x) => 'https://images.unsplash.com/' + x[1] + '?auto=format&fit=crop&w=1600&h=1000&q=80');
  }
  if (!f || !f.length) {
    const base = 'assets/imoveis/' + im.codigo;
    f = [existsSync(join(RAIZ, base + '.jpg')) ? '/' + base + '.jpg' : '/' + base + '.svg'];
  }
  return f.slice(0, 3).map(absoluta);
}

// ── Textos ───────────────────────────────────────────────
function textos(im) {
  const pg = im.pagina || {};
  const titulo = (pg.manchete || im.titulo || '').replace(/^EXEMPLO\s*·\s*/i, '');
  const bairro = pg.local ? pg.local.split(/\s*[·,]\s*/)[0] : '';
  const q = (im.quartos || '').match(/^(.*?)\s*\((.*)\)\s*$/);
  const specs = [im.area ? im.area + ' m²' : '', im.quartos, im.vagas ? im.vagas + (im.vagas > 1 ? ' vagas' : ' vaga') : ''].filter(Boolean).join(' · ');
  const original = im.precoOriginal && im.preco && im.precoOriginal > im.preco ? im.precoOriginal : 0;
  const preco = im.preco ? reais(im.preco) + (original ? ' (de ' + reais(original) + ')' : '') : 'Preço sob consulta';
  const tituloSeo = corta(titulo + (bairro && !titulo.includes(bairro) ? ' · ' + bairro : '') + ' | Lídder', 70);
  const descricao = corta([titulo + (bairro && !titulo.includes(bairro) ? ' no ' + bairro : ''), specs, preco, im.ocupacao, 'Veja fotos e agende sua visita'].filter(Boolean).join('. ') + '.', 160);
  return { titulo, bairro, specs, preco, tituloSeo, descricao, quartosNum: parseInt(q ? q[1] : im.quartos, 10) || 0, suites: parseInt((q && q[2]) || '', 10) || 0 };
}

function tipoSchema(im) {
  const t = (im.titulo + ' ' + ((im.pagina || {}).manchete || '')).toLowerCase();
  if (/\b(apto|apartamento|cobertura|flat|studio|kitnet)\b/.test(t)) return 'Apartment';
  if (/\b(casa|sobrado)\b/.test(t)) return 'SingleFamilyResidence';
  if (/\b(lote|terreno)\b/.test(t)) return 'Place';
  return 'Residence';
}

// ── schema.org ───────────────────────────────────────────
function organizacao() {
  return {
    '@type': 'RealEstateAgent', '@id': SITE + '/#empresa', name: EMPRESA.nome, url: SITE + '/',
    logo: SITE + '/assets/logo-lidder.webp', image: SITE + '/assets/logo-lidder.webp',
    taxID: EMPRESA.cnpj, identifier: EMPRESA.creci,
    address: { '@type': 'PostalAddress', streetAddress: EMPRESA.rua, addressLocality: EMPRESA.cidade, addressRegion: EMPRESA.uf, postalCode: EMPRESA.cep, addressCountry: 'BR' },
    areaServed: { '@type': 'City', name: 'Goiânia' }
  };
}

function jsonLd(im, t, fotos, url, mix) {
  const pg = im.pagina || {};
  const tipo = tipoSchema(im);
  const residencia = {
    '@type': tipo, name: t.titulo,
    address: { '@type': 'PostalAddress', addressLocality: EMPRESA.cidade, addressRegion: EMPRESA.uf, addressCountry: 'BR', ...(t.bairro ? { streetAddress: t.bairro } : {}) }
  };
  if (tipo !== 'Place') {
    if (im.area) residencia.floorSize = { '@type': 'QuantitativeValue', value: im.area, unitCode: 'MTK' };
    if (t.quartosNum) residencia.numberOfBedrooms = t.quartosNum;
    if (pg.lazer && pg.lazer.length) residencia.amenityFeature = pg.lazer.map((n) => ({ '@type': 'LocationFeatureSpecification', name: n, value: true }));
  }
  const oferta = {
    '@type': 'Offer', url, priceCurrency: 'BRL', availability: 'https://schema.org/InStock',
    businessFunction: 'http://purl.org/goodrelations/v1#Sell', seller: { '@id': SITE + '/#empresa' }
  };
  if (im.preco) oferta.price = im.preco;
  const grafo = [
    organizacao(),
    { '@type': 'WebSite', '@id': SITE + '/#site', url: SITE + '/', name: EMPRESA.nome, inLanguage: 'pt-BR', publisher: { '@id': SITE + '/#empresa' } },
    {
      '@type': 'RealEstateListing', '@id': url + '#anuncio', url, name: t.titulo, description: t.descricao,
      inLanguage: 'pt-BR', isPartOf: { '@id': SITE + '/#site' }, image: fotos,
      primaryImageOfPage: { '@type': 'ImageObject', url: fotos[0] },
      provider: { '@id': SITE + '/#empresa' }, about: residencia, offers: oferta,
      ...(im.codImobzi ? { identifier: { '@type': 'PropertyValue', propertyID: 'Imobzi', value: String(im.codImobzi) } } : {}),
      breadcrumb: { '@id': url + '#trilha' }
    },
    {
      '@type': 'BreadcrumbList', '@id': url + '#trilha',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: t.titulo, item: url }
      ]
    }
  ];
  if (pg.faq && pg.faq.length) {
    grafo.push({
      '@type': 'FAQPage', '@id': url + '#faq', url,
      mainEntity: pg.faq.map((f) => ({ '@type': 'Question', name: f.pergunta, acceptedAnswer: { '@type': 'Answer', text: f.resposta } }))
    });
  }
  const outros = (mix || []).filter((o) => o.codigo !== im.codigo);
  if (outros.length) {
    grafo.push({
      '@type': 'ItemList', '@id': url + '#outras-opcoes', name: 'Outras opções de imóveis',
      itemListElement: outros.slice(0, 10).map((o, i) => ({ '@type': 'ListItem', position: i + 1, name: String(o.titulo || '').replace(/^EXEMPLO\s*·\s*/i, '') }))
    });
  }
  return { '@context': 'https://schema.org', '@graph': grafo };
}

// ── HTML ─────────────────────────────────────────────────
function cabecalho(im, mix, { url, indexar, ehHome }) {
  const t = textos(im);
  const fotos = fotosDe(im);
  const robots = indexar ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, nofollow';
  const pre = { ...im };
  const l = [
    '  <!-- SEO:INICIO · gerado automaticamente a partir da planilha (scripts/seo/gerar.mjs,',
    '       GitHub Actions a cada 30 min). Não edite à mão: o que estiver aqui é substituído. -->',
    `  <title>${esc(t.tituloSeo)}</title>`,
    `  <meta name="description" content="${esc(t.descricao)}">`,
    `  <meta name="robots" content="${robots}">`,
    `  <link rel="canonical" href="${esc(url)}">`,
    `  <meta name="${MARCA_GERADO}" content="${esc(im.codigo)}">`,
    `  <meta property="og:type" content="website">`,
    `  <meta property="og:locale" content="pt_BR">`,
    `  <meta property="og:site_name" content="${esc(EMPRESA.nome)}">`,
    `  <meta property="og:title" content="${esc(corta(t.titulo, 90))}">`,
    `  <meta property="og:description" content="${esc(t.descricao)}">`,
    `  <meta property="og:url" content="${esc(url)}">`,
    ...fotos.map((f, i) => `  <meta property="og:image" content="${esc(f)}">` + (i === 0 ? `\n  <meta property="og:image:alt" content="${esc('Foto: ' + t.titulo)}">` : '')),
    `  <meta name="twitter:card" content="summary_large_image">`,
    `  <meta name="twitter:title" content="${esc(corta(t.titulo, 70))}">`,
    `  <meta name="twitter:description" content="${esc(t.descricao)}">`,
    `  <meta name="twitter:image" content="${esc(fotos[0])}">`,
    `  <link rel="preconnect" href="https://script.google.com">`,
    `  <link rel="preconnect" href="https://script.googleusercontent.com" crossorigin>`,
    `  <link rel="preload" as="image" href="${esc(fotos[0])}" fetchpriority="high">`,
    `  <script type="application/ld+json">${jsonSeguro(jsonLd(im, t, fotos, url, mix))}</script>`,
    `  <script>${ehHome ? '' : `window.LIDDER_ID_PAGINA=${jsonSeguro(im.codigo)};`}window.LIDDER_PRE=${jsonSeguro(pre)};</script>`,
    '  <!-- SEO:FIM -->'
  ];
  return l.join('\n');
}

// Resumo em HTML puro para quem lê a página sem JavaScript (alguns robôs).
function corpo(im) {
  const t = textos(im);
  const pg = im.pagina || {};
  const itens = [t.specs, pg.local, t.preco, im.ocupacao, pg.custos, im.codImobzi ? 'Cód. Imobzi: ' + im.codImobzi : ''].filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join('');
  const dest = (pg.destaques || []).map((d) => `<li><b>${esc(d.titulo)}</b>: ${esc(d.texto)}</li>`).join('');
  return '<!-- SEO:CORPO --><noscript><section class="seo-estatico" style="padding:16px">' +
    `<h1>${esc(t.titulo)}</h1><ul>${itens}</ul>` + (dest ? `<h2>Destaques</h2><ul>${dest}</ul>` : '') +
    `<p>${esc(EMPRESA.nome)} · ${esc(EMPRESA.creci)}. Ative o JavaScript para ver as fotos e agendar sua visita.</p>` +
    '</section></noscript><!-- /SEO:CORPO -->';
}

const SEO_RE = /  <!-- SEO:INICIO[\s\S]*?<!-- SEO:FIM -->/;
const CORPO_RE = /<!-- SEO:CORPO -->[\s\S]*?<!-- \/SEO:CORPO -->/;

function montar(modelo, im, mix, opts) {
  if (!SEO_RE.test(modelo) || !CORPO_RE.test(modelo)) throw new Error('index.html sem as marcas SEO:INICIO/SEO:FIM e SEO:CORPO');
  return modelo.replace(SEO_RE, () => cabecalho(im, mix, opts)).replace(CORPO_RE, () => corpo(im));
}

// ── Sitemap ──────────────────────────────────────────────
function sitemap(paginas) {
  const anterior = ler('sitemap.xml', '');
  const hoje = new Date().toISOString().slice(0, 10);
  const linhas = paginas.map(({ loc, hash, imagens }) => {
    // lastmod só muda quando o conteúdo da página muda.
    const m = anterior.match(new RegExp('<loc>' + loc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</loc>\\s*<lastmod>([^<]+)</lastmod>\\s*<!-- h:([a-f0-9]+) -->'));
    const lastmod = m && m[2] === hash ? m[1] : hoje;
    return `  <url>\n    <loc>${esc(loc)}</loc>\n    <lastmod>${lastmod}</lastmod> <!-- h:${hash} -->\n` +
      (imagens || []).map((i) => `    <image:image><image:loc>${esc(i)}</image:loc></image:image>\n`).join('') + '  </url>';
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n<!-- Gerado automaticamente por scripts/seo/gerar.mjs. Não edite à mão. -->\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    linhas.join('\n') + '\n</urlset>\n';
}
const hashDe = (s) => createHash('sha1').update(s).digest('hex').slice(0, 12);

// ── Principal ────────────────────────────────────────────
async function main() {
  const dados = await carregar();
  const principal = dados.principal;
  const mix = principal.imoveis || [];
  const codIscas = mix.filter((i) => i.papel === 'ISCA').map((i) => i.codigo);
  console.log('Imóveis ativos: ' + mix.length + ' · iscas: ' + (codIscas.join(', ') || 'nenhuma'));

  const modelo = ler('index.html');
  const iscas = [];
  for (const cod of codIscas) {
    const r = principal.imovel && principal.imovel.codigo === cod ? principal : await dados.porId(cod);
    if (r && r.imovel && r.imovel.codigo === cod) iscas.push(r.imovel);
    else console.warn('  aviso: sem dados de página para ' + cod);
  }

  const paginas = [];
  const feitas = new Set();
  for (const im of iscas) {
    const url = urlImovel(im.codigo);
    const indexar = !demo(im.codigo);
    const html = montar(modelo, im, mix, { url, indexar, ehHome: false });
    gravar('imovel/' + slug(im.codigo) + '/index.html', html);
    feitas.add(slug(im.codigo));
    if (indexar) paginas.push({ loc: url, hash: hashDe(JSON.stringify(im)), imagens: fotosDe(im) });
  }

  // Home: dados da isca principal; canonical aponta para a página dela.
  if (principal.imovel) {
    const im = principal.imovel;
    gravar('index.html', montar(modelo, im, mix, { url: urlImovel(im.codigo), indexar: !demo(im.codigo), ehHome: true }));
  }

  // Páginas de imóveis que saíram do ar (inativos/excluídos): apaga.
  // Quem chegar pelo link antigo cai no 404.html, que leva para /?id=<código>.
  const dir = join(RAIZ, 'imovel');
  if (existsSync(dir)) {
    for (const nome of readdirSync(dir)) {
      const arq = join(dir, nome, 'index.html');
      if (feitas.has(nome) || !existsSync(arq) || !readFileSync(arq, 'utf8').includes(MARCA_GERADO)) continue;
      rmSync(join(dir, nome), { recursive: true });
      console.log('  removido: imovel/' + nome + '/ (imóvel fora do ar)');
    }
  }

  if (ler('cadastro/index.html', '') && !/noindex/.test(ler('cadastro/index.html', ''))) {
    paginas.push({ loc: SITE + '/cadastro/', hash: hashDe(ler('cadastro/index.html', '')) });
  }
  gravar('sitemap.xml', sitemap(paginas));

  let robots = ler('robots.txt', 'User-agent: *\n').replace(/\n*Sitemap:.*$/gm, '').trimEnd();
  gravar('robots.txt', robots + '\n\nSitemap: ' + SITE + '/sitemap.xml\n');
  console.log('Pronto. Páginas no Google: ' + paginas.length + (iscas.some((i) => demo(i.codigo)) ? ' (imóveis EXE-… são exemplo e ficam fora do Google)' : ''));
}

main().catch((e) => {
  // Falha de rede/planilha: não mexe em nada e avisa no GitHub Actions.
  console.log('::warning::SEO não atualizado: ' + e.message);
  process.exit(process.env.SEO_ESTRITO ? 1 : 0);
});
