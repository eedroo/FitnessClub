import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { settingsSession } from '@/lib/settings/server';
import { SettingsList } from '@/components/settings/SettingsList';
import { SettingsFrame } from '@/components/settings/SettingsFrame';

/** R81 — Definições: a lista fica no layout (no computador, sempre à esquerda) e cada página abre no seu endereço. */
export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const s = await settingsSession();
  if (!s) redirect('/login');
  return (
    <main className="mg-body-shell mg-settings-shell" id="main">
      <SettingsFrame list={<SettingsList data={s.data} />}>{children}</SettingsFrame>
    </main>
  );
}
