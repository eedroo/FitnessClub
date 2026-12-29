import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { HomeLanding } from '@/components/start/HomeLanding';
import { PublicAnalytics } from '@/components/providers/PublicAnalytics';

export async function generateMetadata(): Promise<Metadata> {
  const [t, tl, locale] = await Promise.all([getTranslations('common'), getTranslations('landing'), getLocale()]);
  const title = `${tl('hero.line1')} ${tl('hero.line2')}`;
  const description = tl('metaDescription');
  const image = { url: `/icons/og-home-${locale}.jpg`, width: 1200, height: 630, alt: title };
  return {
    title: { absolute: `${t('appName')} · ${title}` },
    description,
    alternates: { canonical: '/start' },
    openGraph: { type: 'website', url: '/start', siteName: t('appName'), locale: locale.replace('-', '_'), title, description, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

/** Entrada pública (home do site, R80): quem abre o app sem sessão vem aqui (o middleware redirecciona `/`). Com sessão, vai para os treinos. */
export default async function StartPage() {
  const session = await auth();
  if (session?.user) redirect('/');
  return (
    <>
      <HomeLanding />
      <PublicAnalytics />
    </>
  );
}
