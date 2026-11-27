export const NOME_LOJA = 'BOO Sportwear';

export const DESCRICAO_PADRAO =
  'Moda fitness BOO Sportwear: conjuntos, macaquinhos e jaquetas que unem performance e estilo. Compre online com envio para todo o Brasil.';

export const PAGINAS_ESTATICAS = ['/', '/politicas'];

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function urlDoSite(): string {
  const valor = (process.env.SITE_URL || 'https://boosportwear.com').trim();
  return valor.replace(/\/+$/, '');
}

// Precisa gerar exatamente o mesmo slug que o frontend (Loja.jsx > slugificarProduto).
export function slugificar(texto = ''): string {
  return String(texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function caminhoDoProduto(produto: { id: string; nome: string }) {
  return `/produto/${slugificar(produto.nome) || 'produto'}--${produto.id}`;
}

export function extrairIdDoSlug(slugId = ''): string | null {
  const partes = String(slugId).split('--');
  const id = partes[partes.length - 1] || '';
  return UUID.test(id) ? id.toLowerCase() : null;
}

export function urlAbsoluta(caminho = ''): string {
  if (!caminho) return '';
  if (/^https?:\/\//i.test(caminho)) return caminho;
  return urlDoSite() + (caminho.startsWith('/') ? caminho : '/' + caminho);
}

export function escaparHtml(valor: string | number | null | undefined): string {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const escaparXml = escaparHtml;

// JSON dentro de <script type="application/ld+json"> nao pode conter "</script>".
export function jsonParaScript(dados: unknown): string {
  return JSON.stringify(dados)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function resumir(texto: string, limite = 160): string {
  const limpo = String(texto || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (limpo.length <= limite) return limpo;
  const cortado = limpo.slice(0, limite - 1);
  const ultimoEspaco = cortado.lastIndexOf(' ');
  return (ultimoEspaco > 80 ? cortado.slice(0, ultimoEspaco) : cortado) + '…';
}

export interface MetaPagina {
  titulo: string;
  descricao: string;
  caminho: string;
  imagem?: string;
  tipo?: 'website' | 'product';
  noindex?: boolean;
  jsonLd?: unknown[];
  extras?: string[];
}

export function montarBlocoSeo(meta: MetaPagina): string {
  const url = urlAbsoluta(meta.caminho);
  const imagem = urlAbsoluta(meta.imagem || '/og-image.jpg');
  const linhas = [
    `<title>${escaparHtml(meta.titulo)}</title>`,
    `<meta name="description" content="${escaparHtml(meta.descricao)}" />`,
    `<meta name="robots" content="${meta.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}" />`,
    `<link rel="canonical" href="${escaparHtml(url)}" />`,
    `<meta property="og:site_name" content="${NOME_LOJA}" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:type" content="${meta.tipo || 'website'}" />`,
    `<meta property="og:title" content="${escaparHtml(meta.titulo)}" />`,
    `<meta property="og:description" content="${escaparHtml(meta.descricao)}" />`,
    `<meta property="og:url" content="${escaparHtml(url)}" />`,
    `<meta property="og:image" content="${escaparHtml(imagem)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escaparHtml(meta.titulo)}" />`,
    `<meta name="twitter:description" content="${escaparHtml(meta.descricao)}" />`,
    `<meta name="twitter:image" content="${escaparHtml(imagem)}" />`,
    ...(meta.extras || []),
    ...(meta.jsonLd || []).map(
      (dados) =>
        `<script type="application/ld+json">${jsonParaScript(dados)}</script>`,
    ),
  ];
  return linhas.map((linha) => '    ' + linha).join('\n');
}

const MARCADOR = /<!--seo:inicio-->[\s\S]*?<!--seo:fim-->/;

export function injetarSeo(html: string, meta: MetaPagina): string {
  if (!MARCADOR.test(html)) return html;
  const bloco = `<!--seo:inicio-->\n${montarBlocoSeo(meta)}\n    <!--seo:fim-->`;
  return html.replace(MARCADOR, () => bloco);
}
