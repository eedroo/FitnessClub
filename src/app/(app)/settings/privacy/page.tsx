import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { settingsSession } from '@/lib/settings/server';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { SettingsGroup } from '@/components/settings/SettingsRow';
import { SettingsSwitch } from '@/components/settings/SettingsSwitch';
import { BlockedList } from '@/components/settings/BlockedList';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.list.rows');
  return { title: t('privacy') };
}

/**
 * R82 — O que os outros veem: força no perfil (`shareLevels`) e ranking (`inRanking`) — os mesmos interruptores que
 * continuam no Eu, nas Conquistas e no Ranking — e as pessoas bloqueadas, com «Desbloquear».
 */
export default async function SettingsPrivacyPage() {
  const s = await settingsSession();
  if (!s?.data.user) redirect('/login');
  const social = s.data.user.socialProfile;
  if (!social || !s.data.account.pro) redirect('/settings');
  const t = await getTranslations('settings');
  const blocks = await db.block.findMany({
    where: { blockerId: s.session.user.id },
    orderBy: { createdAt: 'desc' },
    select: { blocked: { select: { id: true, name: true, socialProfile: { select: { displayName: true, handle: true, avatarUrl: true } } } } },
  });
  const people = blocks.map(({ blocked: b }) => ({ id: b.id, name: b.socialProfile?.displayName ?? b.name, handle: b.socialProfile?.handle ?? null, avatarUrl: b.socialProfile?.avatarUrl ?? null }));
  return (
    <SettingsPage title={t('list.rows.privacy')}>
      <SettingsGroup id="settings-visible" title={t('privacy.profile')}>
        <SettingsSwitch kind="shareLevels" icon="trophy" label={t('privacy.shareLevels')} hint={t('privacy.shareLevelsHint')} initial={social.shareLevels} />
        <SettingsSwitch kind="inRanking" icon="star" label={t('privacy.inRanking')} hint={t('privacy.inRankingHint')} initial={social.inRanking} />
      </SettingsGroup>
      <SettingsGroup id="settings-blocked" title={t('privacy.blocked', { n: people.length })}>
        <BlockedList initial={people} />
      </SettingsGroup>
      <p className="mg-set-page__note">{t('privacy.blockedNote')}</p>
    </SettingsPage>
  );
}
