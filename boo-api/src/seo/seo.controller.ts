import { Controller, Get, Param, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { SeoService } from './seo.service';

// O nginx encaminha /sitemap.xml e /produto/* para estas rotas.
@Controller('seo')
export class SeoController {
  constructor(private readonly seoService: SeoService) {}

  @Get('sitemap.xml')
  @SkipThrottle()
  async sitemap(@Res() res: Response) {
    const xml = await this.seoService.gerarSitemap();
    res
      .status(200)
      .type('application/xml; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  }

  @Get('produto/:slugId')
  async produto(@Param('slugId') slugId: string, @Res() res: Response) {
    const pagina = await this.seoService.renderizarProduto(slugId);
    if (pagina.tipo === 'redirecionar') {
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.redirect(301, pagina.destino);
    }
    res
      .status(pagina.status)
      .type('text/html; charset=utf-8')
      .setHeader('Cache-Control', 'no-cache');
    return res.send(pagina.html);
  }
}
