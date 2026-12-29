'use client';

import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { saveSettings } from '@/actions/settings';
import { DB_LOCALES, type DbLocale } from '@/i18n/locales';
import { ChoiceList } from './ChoiceList';

/** R81 — Língua: as três, cada uma escrita na própria língua. Os textos mudam sem recarregar (cookie + refresh). */
export function LanguageChoice({ initial }: { initial: DbLocale }) {
  const t = useTranslations('settings');
  const router = useRouter();
  const { update } = useSession();
  return (
    <ChoiceList<DbLocale>
      name="locale"
      legend={t('language')}
      initial={initial}
      options={DB_LOCALES.map((value) => ({ value, label: t(`languageOptions.${value}`) }))}
      save={(locale) => saveSettings({ locale })}
      onApplied={async () => {
        // Com argumento → POST → jwt({ trigger: "update" }) relê a DB.
        await update({});
        router.refresh();
      }}
    />
  );
}
