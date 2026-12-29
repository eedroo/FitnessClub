import type { MetadataRoute } from 'next';
import { appUrl } from '@/lib/env';

/** Só a página de entrada, o blog e os documentos legais são indexáveis; o app e a API ficam fora. A raiz (`/$`) leva à entrada, e os estilos,
 * scripts e imagens têm de se poder ler para o Google ver a página como ela é (R80). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/$', '/start', '/blog', '/privacy', '/terms', '/_next/', '/icons/', '/game/'],
      disallow: ['/'],
    },
    sitemap: `${appUrl()}/sitemap.xml`,
  };
}
