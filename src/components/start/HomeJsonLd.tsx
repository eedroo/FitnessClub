import { appUrl } from '@/lib/env';
import { SITE_CONTACT } from '@/lib/home/site';

/** Dados estruturados da home (schema.org): a marca, o site, a app e as perguntas. Só factos que estão na página. */
export function HomeJsonLd({ name, description, locale, faq }: { name: string; description: string; locale: string; faq: { q: string; a: string }[] }) {
  const url = appUrl();
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${url}/#org`, name, url, logo: `${url}/icons/icon-512.png`, email: SITE_CONTACT },
      { '@type': 'WebSite', '@id': `${url}/#site`, name, url: `${url}/start`, inLanguage: locale, publisher: { '@id': `${url}/#org` } },
      {
        '@type': 'WebApplication',
        name,
        description,
        url: `${url}/start`,
        applicationCategory: 'HealthApplication',
        operatingSystem: 'iOS, Android, Web',
        inLanguage: ['pt-PT', 'pt-BR', 'en'],
        publisher: { '@id': `${url}/#org` },
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      },
      { '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    ],
  };
  // `<` escapado: o texto nunca fecha a etiqueta.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
