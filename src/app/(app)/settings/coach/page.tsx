import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Users, UserRound } from 'lucide-react';
import { db } from '@/lib/db';
import { settingsSession } from '@/lib/settings/server';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { SettingsGroup, SettingsRow, SettingsRowBody } from '@/components/settings/SettingsRow';
import { SettingsSwitch } from '@/components/settings/SettingsSwitch';
import { CoachApplyCard } from '@/components/coach/CoachApplyCard';
import { CoachGalleryForm } from '@/components/coach/CoachGalleryForm';
import { CoachModeSwitch } from '@/components/coach/CoachModeSwitch';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.sections');
  return { title: t('coach') };
}

/**
 * R82 — Coach. Para o coach: modo coach, estado (em análise / verificado / recusado com o motivo e reenvio), país e
 * documento quando precisos, texto do perfil, galeria com os limites de hoje e «Ver o meu perfil de coach». Para o
 * aluno: o perfil do coach e os lembretes.
 */
export default async function SettingsCoachPage() {
  const s = await settingsSession();
  if (!s?.data.user) redirect('/login');
  const { coachCtx, prefs } = s.data;
  const userId = s.session.user.id;
  const [coachProfile, students] = coachCtx.profile
    ? await Promise.all([
        db.coachProfile.findUnique({ where: { userId }, select: { status: true, documentId: true, country: true, bio: true, rejectReason: true, paid: true, gallery: true } }),
        db.coachLink.count({ where: { coachId: userId, status: 'ACTIVE' } }),
      ])
    : [null, 0];
  if (!coachProfile && !coachCtx.studentLink) redirect('/settings');
  const [t, locale] = await Promise.all([getTranslations('settings'), getLocale()]);
  const seats = coachCtx.profile?.seats ?? 0;
  return (
    <SettingsPage title={t('sections.coach')}>
      {coachProfile && (
        <>
          {coachCtx.visible && (
            <SettingsGroup id="coach-mode">
              <div className="mg-set-group__pad">
                <CoachModeSwitch initial={coachCtx.coachMode} />
              </div>
            </SettingsGroup>
          )}
          <SettingsGroup id="coach-profile" title={t('coach.profile')}>
            {coachProfile.status === 'VERIFIED' && (
              <div className="mg-set-row mg-set-row--static">
                <SettingsRowBody icon={Users} label={t('coach.students')} value={t('coach.seats', { n: students, max: seats })} chevron={false} />
              </div>
            )}
            <div className="mg-set-group__pad">
              <CoachApplyCard
                userId={userId}
                defaultCountry={locale === 'pt-BR' ? 'BR' : 'PT'}
                initial={{
                  status: coachProfile.status,
                  hasDocument: !!coachProfile.documentId,
                  country: coachProfile.country ?? null,
                  bio: coachProfile.bio ?? '',
                  rejectReason: coachProfile.rejectReason ?? null,
                  seats,
                }}
              />
            </div>
          </SettingsGroup>
          <SettingsGroup id="coach-gallery">
            <div className="mg-set-group__pad">
              <CoachGalleryForm userId={userId} paid={coachProfile.paid} initial={coachProfile.gallery} />
            </div>
          </SettingsGroup>
        </>
      )}
      {coachCtx.studentLink && (
        <SettingsGroup id="coach-mine" title={t('list.myCoach')}>
          <SettingsRow href={`/coaches/${coachCtx.studentLink.coachId}`} icon={UserRound} label={s.data.coachName ?? t('coachProfileLink')} hint={t('coachProfileLink')} />
          <SettingsSwitch kind="coachReminders" icon="chat" label={t('list.n.coach')} hint={t('list.n.coachHint')} initial={!prefs.muteCoachReminders} />
        </SettingsGroup>
      )}
    </SettingsPage>
  );
}
