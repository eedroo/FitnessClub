import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import Link from '@/components/ui/Link';
import { SITE_CONTACT, SITE_SECTIONS } from '@/lib/home/site';
import { SiteLanguage } from './SiteLanguage';

/** Rodapé do site público (R80). As páginas novas entram aqui e em `src/lib/home/site.ts`. */
export async function SiteFooter() {
  const [t, tc, locale] = await Promise.all([getTranslations('landing'), getTranslations('common'), getLocale()]);
  return (
    <footer className="mg-site-footer">
      <div className="mg-clp__wrap mg-site-footer__grid">
        <div className="mg-site-footer__brand">
          <span className="mg-clp__brand">
            <Image src="/icons/icon-192.png" width={32} height={32} alt="" />
            <span>{tc('appName')}</span>
          </span>
          <p>{t('footer.line')}</p>
        </div>
        <nav aria-label={t('footer.club')}>
          <h2>{t('footer.club')}</h2>
          {SITE_SECTIONS.map((s) => (
            <a key={s} href={`#${s}`}>
              {t(`nav.${s}`)}
            </a>
          ))}
        </nav>
        <nav aria-label={t('footer.more')}>
          <h2>{t('footer.more')}</h2>
          <Link href="/blog">{t('footer.blog')}</Link>
          <a href={`mailto:${SITE_CONTACT}`}>{t('footer.contact')}</a>
          <Link href="/privacy">{t('footer.privacy')}</Link>
          <Link href="/terms">{t('footer.terms')}</Link>
        </nav>
        <SiteLanguage label={t('footer.language')} current={locale} />
      </div>
      <p className="mg-clp__wrap mg-site-footer__legal">
        © {new Date().getFullYear()} {tc('appName')}
      </p>
    </footer>
  );
}
