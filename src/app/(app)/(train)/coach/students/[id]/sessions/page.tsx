import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { listSessions } from '@/lib/fitness/queries';
import { BodyHeader } from '@/components/body/BodyHeader';
import { SessionRow } from '@/components/body/SessionSummary';
import Link from '@/components/ui/Link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.studentTabs');
  return { title: t('allTitle') };
}

const PAGE = 50;

/** Todos os treinos de um aluno (só com vínculo ativo e consentimento), do mais recente para trás, 50 de cada vez. */
export default async function CoachStudentSessionsPage({ params, searchParams }: { params: { id: string }; searchParams: { n?: string } }) {
  const { userId } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  await requireStudentAccess(userId, studentId);
  const take = Math.min(Math.max(Number.parseInt(searchParams.n ?? '', 10) || PAGE, PAGE), 1000);
  const [t, name, sessions] = await Promise.all([getTranslations('coach.studentTabs'), displayName(studentId), listSessions(studentId, take + 1)]);
  const more = sessions.length > take;
  return (
    <>
      <BodyHeader title={t('allTitle')} backHref={`/coach/students/${studentId}?tab=workouts`} backLabel={name} />
      <div className="mg-body-shell__main">
        {sessions.length ? (
          <div className="mg-coach-programs__list">
            {sessions.slice(0, take).map((s) => (
              <SessionRow key={s.id} session={s} href={`/coach/students/${studentId}/sessions/${s.id}`} />
            ))}
          </div>
        ) : (
          <p className="mg-coach-hint">{t('noSessions')}</p>
        )}
        {more && (
          <Link href={`/coach/students/${studentId}/sessions?n=${take + PAGE}`} replace scroll={false} className="mg-btn mg-btn--subtle mg-btn--block">
            {t('more')}
          </Link>
        )}
      </div>
    </>
  );
}
