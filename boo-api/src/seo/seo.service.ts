import { Injectable, Logger } from '@nestjs/common';
import { readFile, stat } from 'fs/promises';
import { join } from 'path';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DESCRICAO_PADRAO,
  NOME_LOJA,
  PAGINAS_ESTATICAS,
  caminhoDoProduto,
  escaparXml,
  extrairIdDoSlug,
  injetarSeo,
  resumir,
  urlAbsoluta,
} from './seo.util';

type ProdutoSeo = {
  id: string;
  nome: string;
  descricao: string;
  sku: string | null;
  preco: { toString(): string } | number;
  estoque: number;
  tamanhos: unknown;
  categoria: string;
  esgotado: boolean;
  imgUrl: string;
  imagens: unknown;
  atualizadoEm: Date;
};

export type PaginaRenderizada =
  | { tipo: 'html'; status: number; html: string }
  | { tipo: 'redirecionar'; destino: string };

const DIAS_DEVOLUCAO = 7;

@Injectable()
export class SeoService {
  private readonly logger = new Logger(SeoService.name);
  private indexCache: { mtimeMs: number; html: string } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  private caminhoIndex() {
    return (
      process.env.SEO_INDEX_HTML ||
      join(process.cwd(), '..', 'dist', 'index.html')
    );
  }

  private async lerIndex(): Promise<string> {
    const caminho = this.caminhoIndex();
    const info = await stat(caminho);
    if (this.indexCache && this.indexCache.mtimeMs === info.mtimeMs) {
      return this.indexCache.html;
    }
    const html = await readFile(caminho, 'utf8');
    this.indexCache = { mtimeMs: info.mtimeMs, html };
    return html;
  }

  private produtosPublicos() {
    return this.prisma.produto.findMany({
      where: { oculto: false, excluidoEm: null },
      orderBy: { criadoEm: 'desc' },
    });
  }

  private imagensDoProduto(produto: ProdutoSeo): string[] {
    const lista = Array.isArray(produto.imagens) ? produto.imagens : [];
    const urls = lista
      .map((item: unknown) => {
        const url = (item as { url?: unknown } | null)?.url;
        return typeof url === 'string' ? url : '';
      })
      .filter(Boolean);
    if (produto.imgUrl) urls.unshift(produto.imgUrl);
    return [...new Set(urls)].map((url) => urlAbsoluta(url));
  }

  private emEstoque(produto: ProdutoSeo): boolean {
    if (produto.esgotado) return false;
    const tamanhos = Array.isArray(produto.tamanhos) ? produto.tamanhos : [];
    if (tamanhos.length > 0) {
      return tamanhos.some(
        (item: unknown) =>
          Number((item as { estoque?: unknown })?.estoque || 0) > 0,
      );
    }
    return Number(produto.estoque || 0) > 0;
  }

  private formatarPreco(preco: ProdutoSeo['preco']): string {
    return Number(preco.toString()).toFixed(2);
  }

  private descricaoDoProduto(produto: ProdutoSeo): string {
    if (produto.descricao?.trim()) return resumir(produto.descricao);
    const preco = this.formatarPreco(produto.preco).replace('.', ',');
    return resumir(
      `${produto.nome} da ${NOME_LOJA}, linha ${produto.categoria}. ` +
        `Moda fitness com performance e estilo por R$ ${preco}. Compre online com envio para todo o Brasil.`,
    );
  }

  private jsonLdProduto(produto: ProdutoSeo, url: string, imagens: string[]) {
    const disponivel = this.emEstoque(produto);
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: produto.nome,
        description: this.descricaoDoProduto(produto),
        image: imagens,
        sku: produto.sku || produto.id,
        category: produto.categoria,
        brand: { '@type': 'Brand', name: NOME_LOJA },
        url,
        offers: {
          '@type': 'Offer',
          url,
          priceCurrency: 'BRL',
          price: this.formatarPreco(produto.preco),
          itemCondition: 'https://schema.org/NewCondition',
          availability: disponivel
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          seller: { '@type': 'Organization', name: NOME_LOJA },
          hasMerchantReturnPolicy: {
            '@type': 'MerchantReturnPolicy',
            applicableCountry: 'BR',
            returnPolicyCategory:
              'https://schema.org/MerchantReturnFiniteReturnWindow',
            merchantReturnDays: DIAS_DEVOLUCAO,
            returnMethod: 'https://schema.org/ReturnByMail',
          },
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Loja',
            item: urlAbsoluta('/'),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: produto.categoria,
          },
          { '@type': 'ListItem', position: 3, name: produto.nome, item: url },
        ],
      },
    ];
  }

  async renderizarProduto(slugId: string): Promise<PaginaRenderizada> {
    const html = await this.lerIndex();
    const id = extrairIdDoSlug(slugId);
    const produto = id
      ? await this.prisma.produto.findFirst({
          where: { id, oculto: false, excluidoEm: null },
        })
      : null;

    if (!produto) {
      return {
        tipo: 'html',
        status: 404,
        html: injetarSeo(html, {
          titulo: `Produto não encontrado | ${NOME_LOJA}`,
          descricao: DESCRICAO_PADRAO,
          caminho: '/',
          noindex: true,
        }),
      };
    }

    const caminho = caminhoDoProduto(produto);
    if (`/produto/${slugId}` !== caminho) {
      return { tipo: 'redirecionar', destino: caminho };
    }

    const url = urlAbsoluta(caminho);
    const imagens = this.imagensDoProduto(produto);
    const disponivel = this.emEstoque(produto);
    return {
      tipo: 'html',
      status: 200,
      html: injetarSeo(html, {
        titulo: `${produto.nome} | ${NOME_LOJA}`,
        descricao: this.descricaoDoProduto(produto),
        caminho,
        imagem: imagens[0],
        tipo: 'product',
        extras: [
          `<meta property="product:price:amount" content="${this.formatarPreco(produto.preco)}" />`,
          `<meta property="product:price:currency" content="BRL" />`,
          `<meta property="product:availability" content="${disponivel ? 'in stock' : 'out of stock'}" />`,
        ],
        jsonLd: this.jsonLdProduto(produto, url, imagens),
      }),
    };
  }

  async gerarSitemap(): Promise<string> {
    const produtos = await this.produtosPublicos();
    const maisRecente = produtos.reduce<Date | null>(
      (atual, produto) =>
        !atual || produto.atualizadoEm > atual ? produto.atualizadoEm : atual,
      null,
    );

    const entradas: string[] = PAGINAS_ESTATICAS.map((caminho) => {
      const lastmod =
        caminho === '/' && maisRecente
          ? `<lastmod>${maisRecente.toISOString()}</lastmod>`
          : '';
      return `  <url><loc>${escaparXml(urlAbsoluta(caminho))}</loc>${lastmod}</url>`;
    });

    for (const produto of produtos) {
      const imagens = this.imagensDoProduto(produto)
        .slice(0, 10)
        .map(
          (url) =>
            `<image:image><image:loc>${escaparXml(url)}</image:loc></image:image>`,
        )
        .join('');
      entradas.push(
        `  <url><loc>${escaparXml(urlAbsoluta(caminhoDoProduto(produto)))}</loc>` +
          `<lastmod>${produto.atualizadoEm.toISOString()}</lastmod>${imagens}</url>`,
      );
    }

    this.logger.debug(`Sitemap gerado com ${entradas.length} URLs.`);
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
      ...entradas,
      '</urlset>',
      '',
    ].join('\n');
  }
}
