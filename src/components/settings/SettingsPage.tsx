import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';
import { BodyHeader } from '@/components/body/BodyHeader';

/** R81 — Uma página das Definições: ‹ Definições (R59: volta à anterior; sem histórico, à lista) e o conteúdo. */
export async function SettingsPage({ title, children, intro }: { title: string; children: ReactNode; intro?: string }) {
  const t = await getTranslations('settings');
  return (
    <div className="mg-set-page">
      <BodyHeader title={title} backHref="/settings" backLabel={t('title')} />
      <div className="mg-set-page__body">
        {intro && <p className="mg-set-page__intro">{intro}</p>}
        {children}
      </div>
    </div>
  );
}
