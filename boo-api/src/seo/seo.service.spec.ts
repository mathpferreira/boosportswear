import { mkdtemp, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { SeoService } from './seo.service';
import { extrairIdDoSlug, injetarSeo, slugificar } from './seo.util';

const ID = '3aef0302-6d7e-4566-a684-5acf02b87998';

const INDEX = `<!doctype html><html><head>
    <!--seo:inicio-->
    <title>Padrao</title>
    <!--seo:fim-->
</head><body><div id="root"></div></body></html>`;

function produto(sobrescrever: Record<string, unknown> = {}) {
  return {
    id: ID,
    nome: 'Conjunto Black Ação',
    descricao: '',
    sku: null,
    preco: 189.9,
    estoque: 3,
    tamanhos: [{ label: 'P', estoque: 2 }],
    categoria: 'Conjuntos',
    esgotado: false,
    imgUrl: '/uploads/produtos/a.webp',
    imagens: [
      { url: '/uploads/produtos/a.webp' },
      { url: '/uploads/produtos/b.webp' },
    ],
    atualizadoEm: new Date('2026-11-01T10:00:00Z'),
    ...sobrescrever,
  };
}

describe('seo.util', () => {
  it('gera o mesmo slug do frontend', () => {
    expect(slugificar('Conjunto Black Ação!')).toBe('conjunto-black-acao');
  });

  it('extrai somente UUID valido do slug', () => {
    expect(extrairIdDoSlug(`conjunto--${ID}`)).toBe(ID);
    expect(extrairIdDoSlug('conjunto--123')).toBeNull();
  });

  it('escapa conteudo injetado no HTML e no JSON-LD', () => {
    const html = injetarSeo(INDEX, {
      titulo: '<script>alert(1)</script>',
      descricao: '"x"',
      caminho: '/',
      jsonLd: [{ nome: '</script><script>alert(1)</script>' }],
    });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('\\u003c/script\\u003e');
    expect(html).not.toContain('<title>Padrao</title>');
  });
});

describe('SeoService', () => {
  let service: SeoService;
  const prisma = {
    produto: { findFirst: jest.fn(), findMany: jest.fn() },
  };

  beforeAll(async () => {
    const pasta = await mkdtemp(join(tmpdir(), 'boo-seo-'));
    const arquivo = join(pasta, 'index.html');
    await writeFile(arquivo, INDEX);
    process.env.SEO_INDEX_HTML = arquivo;
    process.env.SITE_URL = 'https://boosportwear.com';
  });

  beforeEach(() => {
    jest.resetAllMocks();
    service = new SeoService(prisma as never);
  });

  it('renderiza pagina de produto com meta tags e JSON-LD', async () => {
    prisma.produto.findFirst.mockResolvedValue(produto());
    const pagina = await service.renderizarProduto(
      `conjunto-black-acao--${ID}`,
    );
    expect(pagina.tipo).toBe('html');
    if (pagina.tipo !== 'html') return;
    expect(pagina.status).toBe(200);
    expect(pagina.html).toContain(
      '<title>Conjunto Black Ação | BOO Sportwear</title>',
    );
    expect(pagina.html).toContain(
      `<link rel="canonical" href="https://boosportwear.com/produto/conjunto-black-acao--${ID}" />`,
    );
    expect(pagina.html).toContain(
      'https://boosportwear.com/uploads/produtos/a.webp',
    );
    expect(pagina.html).toContain('"price":"189.90"');
    expect(pagina.html).toContain('https://schema.org/InStock');
  });

  it('redireciona slug desatualizado para a URL canonica', async () => {
    prisma.produto.findFirst.mockResolvedValue(produto());
    const pagina = await service.renderizarProduto(`nome-antigo--${ID}`);
    expect(pagina).toEqual({
      tipo: 'redirecionar',
      destino: `/produto/conjunto-black-acao--${ID}`,
    });
  });

  it('responde 404 com noindex para produto inexistente sem consultar UUID invalido', async () => {
    const pagina = await service.renderizarProduto('qualquer--abc');
    expect(prisma.produto.findFirst).not.toHaveBeenCalled();
    expect(pagina.tipo === 'html' && pagina.status).toBe(404);
    expect(pagina.tipo === 'html' && pagina.html).toContain('noindex');
  });

  it('marca produto esgotado como OutOfStock', async () => {
    prisma.produto.findFirst.mockResolvedValue(produto({ esgotado: true }));
    const pagina = await service.renderizarProduto(
      `conjunto-black-acao--${ID}`,
    );
    expect(pagina.tipo === 'html' && pagina.html).toContain('OutOfStock');
  });

  it('gera sitemap com paginas e produtos publicos', async () => {
    prisma.produto.findMany.mockResolvedValue([produto()]);
    const xml = await service.gerarSitemap();
    expect(prisma.produto.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { oculto: false, excluidoEm: null } }),
    );
    expect(xml).toContain('<loc>https://boosportwear.com/</loc>');
    expect(xml).toContain(`/produto/conjunto-black-acao--${ID}</loc>`);
    expect(xml).toContain(
      '<image:loc>https://boosportwear.com/uploads/produtos/b.webp</image:loc>',
    );
  });
});
