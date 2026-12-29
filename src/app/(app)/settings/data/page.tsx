import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Download, FileText, ScrollText } from 'lucide-react';
import { settingsSession } from '@/lib/settings/server';
import { intlLocale, isAppLocale } from '@/i18n/locales';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { SettingsGroup, SettingsRow, SettingsRowBody } from '@/components/settings/SettingsRow';
import { ConsentRow } from '@/components/settings/ConsentRow';
import { WellbeingConsentCard } from '@/components/account/WellbeingConsentCard';
import { AiSettingsCard } from '@/components/ai/AiSettingsCard';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.list.rows');
  return { title: t('data') };
}

/**
 * R82 — Dados e consentimentos: saúde e IA (a IA só a quem a vê hoje), cada um com o texto completo numa folha, a
 * data e «Retirar» (na saúde, com a opção de apagar as pesagens); exportar; Política e Termos.
 */
export default async function SettingsDataPage() {
  const s = await settingsSession();
  if (!s?.data.user) redirect('/login');
  const [t, ta, tai, locale] = await Promise.all([getTranslations('settings'), getTranslations('account'), getTranslations('ai.consent'), getLocale()]);
  const { user, entitlements, prefs } = s.data;
  const intl = intlLocale(isAppLocale(locale) ? locale : 'pt-PT');
  const fmt = (d: Date | null) => (d ? new Intl.DateTimeFormat(intl, { dateStyle: 'long', timeZone: user.timezone }).format(d) : null);
  const given = (d: Date | null) => (d ? t('data.given') : t('data.notGiven'));
  return (
    <SettingsPage title={t('list.rows.data')}>
      <SettingsGroup id="settings-consents" title={t('list.consents')}>
        <ConsentRow id="health" label={ta('wellbeing.title')} value={given(user.wellbeingConsentAt)} title={ta('wellbeing.title')}>
          <WellbeingConsentCard consentedOn={fmt(user.wellbeingConsentAt)} />
          <div className="mg-set-consent__legal">
            <p>{t('data.healthWhat')}</p>
            <p>{t('data.healthWho')}</p>
            <p>{t('data.healthWithdraw')}</p>
            <Link href="/privacy">{tai('policy')}</Link>
          </div>
        </ConsentRow>
        {entitlements.offered.ai && (
          <ConsentRow id="ai" label={t('data.ai')} value={given(user.aiConsentAt)} title={t('data.ai')}>
            <AiSettingsCard consentedOn={fmt(user.aiConsentAt)} feature={entitlements.features.ai} weekly={prefs.aiWeeklyInsights} />
            <div className="mg-set-consent__legal">
              <p>{tai('sends')}</p>
              <p>{tai('never')}</p>
              <p>{t('data.aiWithdraw')}</p>
              <Link href="/privacy">{tai('policy')}</Link>
            </div>
          </ConsentRow>
        )}
      </SettingsGroup>
      <SettingsGroup id="export" title={t('data.yours')}>
        <a href="/api/account/export" download className="mg-set-row">
          <SettingsRowBody icon={Download} label={ta('export.button')} hint={ta('export.text')} chevron={false} />
        </a>
      </SettingsGroup>
      <SettingsGroup id="legal" title={t('list.rows.legal')}>
        <SettingsRow href="/privacy" icon={ScrollText} label={ta('links.privacy')} />
        <SettingsRow href="/terms" icon={FileText} label={ta('links.terms')} />
      </SettingsGroup>
    </SettingsPage>
  );
}
