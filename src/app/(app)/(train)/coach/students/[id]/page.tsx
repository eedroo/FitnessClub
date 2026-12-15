import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { BodyHeader } from '@/components/body/BodyHeader';
import Link from '@/components/ui/Link';
import { ChevronRight, ClipboardList } from 'lucide-react';
import { anamnesisState, healthFlags } from '@/lib/coach/anamnesis';
import { CoachPrograms } from '@/components/coach/CoachPrograms';
import { PlannedDays } from '@/components/coach/PlannedDays';
import { templatesFor } from '@/lib/fitness/templates';
import { isAdminEmail } from '@/lib/admin';
import { auth } from '@/auth';
import { coachAiAvailable } from '@/lib/coach/ai';
import { coachStudents } from '@/lib/coach/area';
import { canCoachSeeWeight } from '@/lib/coach/permissions';
import { listSessions } from '@/lib/fitness/queries';
import { addDays, formatDayMonth, fromDbDate, todayInTz } from '@/lib/dates';
import { formatGramsAsKg } from '@/lib/weight';
import { SessionRow } from '@/components/body/SessionSummary';
import { CoachStudentList } from '@/components/coach/CoachStudentList';
import { CoachNotesForm } from '@/components/coach/CoachNotesForm';
import { CoachAiButton } from '@/components/coach/CoachAiButton';
import { generateMonthlyReport } from '@/actions/coach-ai';
import { pendingSwapsForLink } from '@/lib/coach/swaps';
import { CoachSwapRequests } from '@/components/coach/CoachSwapRequests';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.student');
  return { title: t('title') };
}

/** Ficha do aluno (só com vínculo ativo e consentimento). */
export default async function CoachStudentPage({ params }: { params: { id: string } }) {
  const { userId, locale } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  const link = await requireStudentAccess(userId, studentId);
  const [t, tf, name, profile, health, programs, aiPending, rows, sessions, student, notes] = await Promise.all([
    getTranslations('coach.student'),
    getTranslations('fitness'),
    displayName(studentId),
    db.trainingProfile.findUnique({ where: { userId: studentId } }),
    db.coachAnamnesis.findUnique({ where: { userId: studentId } }),
    // Programas feitos por este coach neste vínculo (rascunhos e enviados).
    db.fitnessProgram.findMany({
      where: { userId: studentId, coachLinkId: link.id, archivedAt: null },
      orderBy: [{ coachDraft: 'desc' }, { order: 'asc' }],
      select: { id: true, name: true, coachDraft: true, _count: { select: { workouts: { where: { archivedAt: null } } } } },
    }),
    db.aiRequest.count({ where: { coachId: userId, kind: 'COACH_PROGRAM', status: 'PENDING', facts: { path: ['linkId'], equals: link.id } } }),
    coachStudents(userId),
    listSessions(studentId, 10),
    db.user.findUnique({ where: { id: studentId }, select: { wellbeingConsentAt: true } }),
    db.coachLink.findUnique({ where: { id: link.id }, select: { privateNotes: true } }),
  ]);
  const row = rows.find((r) => r.studentId === studentId);
  const flagged = healthFlags(health);
  const anamnesisKey = `anamnesisState.${anamnesisState(health)}`;
  const [ta, monthly, me, swaps, tsw] = await Promise.all([
    getTranslations('coach.ai'),
    db.aiRequest.findFirst({ where: { coachId: userId, userId: studentId, kind: 'COACH_MONTHLY' }, orderBy: { weekStart: 'desc' }, select: { status: true, result: true, weekStart: true } }),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    pendingSwapsForLink(link.id, userId),
    getTranslations('coach.swap'),
  ]);
  const report = monthly?.status === 'DONE' ? (monthly.result as { report: string; focus: string[] }) : null;
  // Um relatório por aluno e por mês: o botão some quando o do mês anterior já está feito (ou a ser feito).
  const today = todayInTz(me?.timezone ?? 'UTC');
  const lastMonth = addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  const monthlyTaken = !!monthly?.weekStart && monthly.status !== 'FAILED' && fromDbDate(monthly.weekStart).slice(0, 7) >= lastMonth;
  // Peso só com o consentimento de dados de saúde do aluno.
  const weights = canCoachSeeWeight(userId, studentId, link, !!student?.wellbeingConsentAt)
    ? await db.bodyWeightEntry.findMany({ where: { userId: studentId }, orderBy: { date: 'desc' }, take: 8, select: { date: true, grams: true } })
    : null;
  return (
    <>
      <BodyHeader title={name} backHref="/coach" backLabel={t('back')} />
      <div className="mg-body-shell__main">
        {row && <CoachStudentList rows={[row]} remind />}
        {link.wantsProgram !== null && (
          <p className={`mg-coach-goal${link.wantsProgram ? ' mg-coach-goal--program' : ''}`}>{t(link.wantsProgram ? 'goalProgram' : 'goalFollow')}</p>
        )}
        <Link href={`/coach/students/${studentId}/anamnesis`} className="mg-workout-row mg-coach-anamnesis-card">
          <ClipboardList size={22} aria-hidden="true" />
          <span className="mg-workout-row__text">
            <span className="mg-workout-row__name">{t('anamnesis')}</span>
            <span className="mg-workout-row__meta">{t(anamnesisKey)}</span>
          </span>
          {flagged && <span className="mg-coach-status mg-coach-status--rejected">{t('anamnesisFlag')}</span>}
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
        {swaps.length > 0 && (
          <>
            <h2 className="mg-body-section-title">{tsw('title', { n: swaps.length })}</h2>
            <CoachSwapRequests rows={swaps} />
          </>
        )}
        <h2 className="mg-body-section-title">{t('programs')}</h2>
        <CoachPrograms
          studentId={studentId}
          programs={programs.map((p) => ({ id: p.id, name: p.name, draft: p.coachDraft, workouts: p._count.workouts }))}
          templates={templatesFor(isAdminEmail((await auth())?.user?.email)).map((tpl) => ({ id: tpl.id, name: tf(`templates.${tpl.id}.name`) }))}
          aiPending={aiPending > 0}
          aiAvailable={coachAiAvailable()}
        />
        <h2 className="mg-body-section-title">{t('plannedDays')}</h2>
        <PlannedDays studentId={studentId} initial={link.plannedDays} />
        <h2 className="mg-body-section-title">{t('history')}</h2>
        {sessions.length ? (
          <div className="mg-coach-programs__list">
            {sessions.map((s) => (
              <SessionRow key={s.id} session={s} href={`/coach/students/${studentId}/sessions/${s.id}`} />
            ))}
          </div>
        ) : (
          <p className="mg-coach-hint">{t('noHistory')}</p>
        )}
        <h2 className="mg-body-section-title">{t('metrics')}</h2>
        {weights === null ? (
          <p className="mg-coach-hint">{t('weightNoConsent')}</p>
        ) : weights.length ? (
          <ul className="mg-coach-weights">
            {weights.map((w) => (
              <li key={w.date.toISOString()}>
                <span>{formatDayMonth(fromDbDate(w.date), locale)}</span>
                <strong>{formatGramsAsKg(w.grams, locale)} kg</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mg-coach-hint">{t('noWeight')}</p>
        )}
        {coachAiAvailable() && (
          <>
            <h2 className="mg-body-section-title">{ta('monthlyTitle')}</h2>
            {report ? (
              <>
                <p className="mg-coach-hint">{ta('monthlyOf', { month: monthly!.weekStart ? fromDbDate(monthly!.weekStart).slice(0, 7) : '' })}</p>
                <p className="mg-coach-ai__summary">{report.report}</p>
                <ul className="mg-coach-ai__list">
                  {report.focus.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mg-coach-hint">{monthly?.status === 'PENDING' ? ta('monthlyPending') : monthly?.status === 'FAILED' ? ta('monthlyFailed') : ta('monthlyNone')}</p>
            )}
            {!monthlyTaken && <CoachAiButton action={generateMonthlyReport.bind(null, studentId)} label={ta('generateMonthly')} />}
          </>
        )}
        <h2 className="mg-body-section-title">{t('notes.title')}</h2>
        <p className="mg-coach-hint">{t('notes.hint')}</p>
        <CoachNotesForm studentId={studentId} initial={notes?.privateNotes ?? null} />
      </div>
    </>
  );
}
