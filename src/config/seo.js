import { useEffect } from 'react';

// Mantém <head> coerente durante a navegação da SPA.
// As páginas de produto também chegam prontas do servidor (boo-api/src/seo),
// para buscadores e prévias de WhatsApp/Instagram que não executam JavaScript.

export const NOME_LOJA = 'BOO Sportwear';
export const SITE_URL = 'https://boosportwear.com';
export const DESCRICAO_PADRAO =
  'Moda fitness BOO Sportwear: conjuntos, macaquinhos e jaquetas que unem performance e estilo. Compre online com envio para todo o Brasil.';
export const TITULO_PADRAO = `${NOME_LOJA} | Moda fitness com performance e estilo`;

const urlAbsoluta = (caminho = '/') =>
  /^https?:\/\//i.test(caminho) ? caminho : SITE_URL + (caminho.startsWith('/') ? caminho : `/${caminho}`);

function definirMeta(atributo, chave, valor) {
  let tag = document.head.querySelector(`meta[${atributo}="${chave}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(atributo, chave);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', valor);
}

function definirCanonical(url) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export function resumirTexto(texto = '', limite = 160) {
  const limpo = String(texto).replace(/\s+/g, ' ').trim();
  if (limpo.length <= limite) return limpo;
  const cortado = limpo.slice(0, limite - 1);
  const espaco = cortado.lastIndexOf(' ');
  return `${espaco > 80 ? cortado.slice(0, espaco) : cortado}…`;
}

export function aplicarSeo({
  titulo = TITULO_PADRAO,
  descricao = DESCRICAO_PADRAO,
  caminho = window.location.pathname,
  imagem = '/og-image.jpg',
  tipo = 'website',
  noindex = false,
} = {}) {
  const url = urlAbsoluta(caminho);
  const imagemAbsoluta = urlAbsoluta(imagem || '/og-image.jpg');

  document.title = titulo;
  definirMeta('name', 'description', descricao);
  definirMeta('name', 'robots', noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large');
  definirCanonical(url);
  definirMeta('property', 'og:type', tipo);
  definirMeta('property', 'og:title', titulo);
  definirMeta('property', 'og:description', descricao);
  definirMeta('property', 'og:url', url);
  definirMeta('property', 'og:image', imagemAbsoluta);
  definirMeta('name', 'twitter:title', titulo);
  definirMeta('name', 'twitter:description', descricao);
  definirMeta('name', 'twitter:image', imagemAbsoluta);
}

export function descricaoDoProduto(produto) {
  if (produto?.descricao?.trim()) return resumirTexto(produto.descricao);
  const preco = Number(produto?.preco || 0).toFixed(2).replace('.', ',');
  return resumirTexto(
    `${produto?.nome} da ${NOME_LOJA}, linha ${produto?.categoria}. ` +
      `Moda fitness com performance e estilo por R$ ${preco}. Compre online com envio para todo o Brasil.`,
  );
}

// Páginas de conta e administração não devem aparecer no Google.
export function usePaginaPrivada(titulo) {
  useEffect(() => {
    aplicarSeo({ titulo: `${titulo} | ${NOME_LOJA}`, noindex: true });
  }, [titulo]);
}
