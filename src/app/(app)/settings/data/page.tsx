import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { settingsSession } from '@/lib/settings/server';
import { intlLocale, isAppLocale } from '@/i18n/locales';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { SettingsGroup } from '@/components/settings/SettingsRow';
import { WellbeingConsentCard } from '@/components/account/WellbeingConsentCard';
import { AiSettingsCard } from '@/components/ai/AiSettingsCard';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.list.rows');
  return { title: t('data') };
}

/** R81 — Dados e consentimentos: saúde, IA (só a quem a vê hoje), exportar, Política e Termos. */
export default async function SettingsDataPage() {
  const s = await settingsSession();
  if (!s?.data.user) redirect('/login');
  const [t, ta, locale] = await Promise.all([getTranslations('settings'), getTranslations('account'), getLocale()]);
  const { user, entitlements, prefs } = s.data;
  const intl = intlLocale(isAppLocale(locale) ? locale : 'pt-PT');
  const fmt = (d: Date | null) => (d ? new Intl.DateTimeFormat(intl, { dateStyle: 'long', timeZone: user.timezone }).format(d) : null);
  return (
    <SettingsPage title={t('list.rows.data')}>
      <SettingsGroup id="health" title={t('list.consents')}>
        <div className="mg-set-group__pad">
          <WellbeingConsentCard consentedOn={fmt(user.wellbeingConsentAt)} />
        </div>
      </SettingsGroup>
      {entitlements.offered.ai && (
        <SettingsGroup id="ai">
          <div className="mg-set-group__pad">
            <AiSettingsCard consentedOn={fmt(user.aiConsentAt)} feature={entitlements.features.ai} weekly={prefs.aiWeeklyInsights} />
          </div>
        </SettingsGroup>
      )}
      <SettingsGroup id="export" title={ta('export.title')}>
        <div className="mg-set-group__pad mg-form">
          <p className="mg-form__status">{ta('export.text')}</p>
          <div className="mg-form__row">
            <a href="/api/account/export" download className="mg-btn mg-btn--ghost">
              {ta('export.button')}
            </a>
          </div>
        </div>
      </SettingsGroup>
      <SettingsGroup id="legal" title={t('list.rows.legal')}>
        <div className="mg-set-group__pad">
          <p className="mg-form__row">
            <Link href="/privacy">{ta('links.privacy')}</Link>
            <Link href="/terms">{ta('links.terms')}</Link>
          </p>
        </div>
      </SettingsGroup>
    </SettingsPage>
  );
}
