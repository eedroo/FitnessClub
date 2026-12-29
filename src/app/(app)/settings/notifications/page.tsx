import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Sparkles } from 'lucide-react';
import { settingsSession } from '@/lib/settings/server';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsRow';
import { SettingsSwitch } from '@/components/settings/SettingsSwitch';
import { DevicePushCard } from '@/components/settings/DevicePushCard';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.list.rows');
  return { title: t('notifications') };
}

/**
 * R81 — Notificações: o estado deste dispositivo em cima e todos os avisos num só sítio, cada um com o campo que já
 * existia (fim do descanso, lembretes do coach, amigos, ranking, retrospetiva).
 */
export default async function SettingsNotificationsPage() {
  const s = await settingsSession();
  if (!s?.data.user) redirect('/login');
  const t = await getTranslations('settings');
  const { prefs, user, account, entitlements } = s.data;
  const social = user.socialProfile;
  const ai = entitlements.offered.ai && entitlements.features.ai;
  return (
    <SettingsPage title={t('list.rows.notifications')}>
      <DevicePushCard />
      {(account.pro || account.student) && (
        <SettingsGroup id="settings-n-training" title={t('list.groups.training')}>
          {account.pro && <SettingsSwitch kind="restAlert" icon="bell" label={t('list.n.rest')} hint={t('list.n.restHint')} initial={prefs.restAlert} />}
          {account.student && <SettingsSwitch kind="coachReminders" icon="chat" label={t('list.n.coach')} hint={t('list.n.coachHint')} initial={!prefs.muteCoachReminders} />}
        </SettingsGroup>
      )}
      {account.pro && (
        <SettingsGroup id="settings-n-friends" title={t('list.n.friends')}>
          <SettingsSwitch kind="friendWorkouts" icon="heart" label={t('list.n.friend')} hint={t('list.n.friendHint')} initial={prefs.notifyFriendWorkouts} />
        </SettingsGroup>
      )}
      {(social || ai) && (
        <SettingsGroup id="settings-n-week" title={t('list.n.week')}>
          {social && <SettingsSwitch kind="inRanking" icon="trophy" label={t('list.n.ranking')} hint={t('list.n.rankingHint')} initial={social.inRanking} />}
          {ai &&
            (user.aiConsentAt ? (
              <SettingsSwitch kind="aiWeekly" icon="sparkles" label={t('list.n.weekly')} hint={t('list.n.weeklyHint')} initial={prefs.aiWeeklyInsights} />
            ) : (
              <SettingsRow href="/settings/data#ai" icon={Sparkles} label={t('list.n.weekly')} hint={t('list.n.weeklyNoConsent')} />
            ))}
        </SettingsGroup>
      )}
    </SettingsPage>
  );
}
