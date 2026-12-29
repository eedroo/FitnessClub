import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { settingsSession } from '@/lib/settings/server';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { SettingsGroup } from '@/components/settings/SettingsRow';
import { CoachApplyCard } from '@/components/coach/CoachApplyCard';
import { CoachGalleryForm } from '@/components/coach/CoachGalleryForm';
import { CoachModeSwitch } from '@/components/coach/CoachModeSwitch';
import { CoachReminderMute } from '@/components/coach/CoachReminderMute';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.sections');
  return { title: t('coach') };
}

/** R81 — Coach: o que estava no cartão Coach das Definições, na sua página (a fase B redesenha-a). */
export default async function SettingsCoachPage() {
  const s = await settingsSession();
  if (!s?.data.user) redirect('/login');
  const { coachCtx, prefs } = s.data;
  const userId = s.session.user.id;
  const coachProfile = coachCtx.profile
    ? await db.coachProfile.findUnique({ where: { userId }, select: { status: true, documentId: true, country: true, bio: true, rejectReason: true, paid: true, gallery: true } })
    : null;
  if (!coachProfile && !coachCtx.studentLink) redirect('/settings');
  const [t, locale] = await Promise.all([getTranslations('settings'), getLocale()]);
  return (
    <SettingsPage title={t('sections.coach')}>
      {coachProfile && (
        <SettingsGroup id="coach-me">
          <div className="mg-set-group__pad mg-form">
            {coachCtx.visible && <CoachModeSwitch initial={coachCtx.coachMode} />}
            <CoachApplyCard
              userId={userId}
              defaultCountry={locale === 'pt-BR' ? 'BR' : 'PT'}
              initial={{
                status: coachProfile.status,
                hasDocument: !!coachProfile.documentId,
                country: coachProfile.country ?? null,
                bio: coachProfile.bio ?? '',
                rejectReason: coachProfile.rejectReason ?? null,
                seats: coachCtx.profile?.seats ?? 0,
              }}
            />
            <CoachGalleryForm userId={userId} paid={coachProfile.paid} initial={coachProfile.gallery} />
          </div>
        </SettingsGroup>
      )}
      {coachCtx.studentLink && (
        <SettingsGroup id="coach-mine" title={t('list.myCoach')}>
          <div className="mg-set-group__pad mg-form">
            <CoachReminderMute initial={prefs.muteCoachReminders} />
            <Link href={`/coaches/${coachCtx.studentLink.coachId}`} className="mg-btn mg-btn--subtle">
              {t('coachProfileLink')}
            </Link>
          </div>
        </SettingsGroup>
      )}
    </SettingsPage>
  );
}
