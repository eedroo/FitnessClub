import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { db } from '@/lib/db';
import { bodyPage } from '@/lib/fitness/page';
import { requireStudentAccess } from '@/lib/coach/server';
import { displayName } from '@/lib/coach/notify';
import { BodyHeader } from '@/components/body/BodyHeader';
import Link from '@/components/ui/Link';
import { CalendarClock, CalendarDays, ChevronRight, ClipboardList, Dumbbell, MessageCircle, MessageSquareText, NotebookPen, Sparkles } from 'lucide-react';
import { StudentCard } from '@/components/coach/StudentCard';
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
import { ProgramReviewCard } from '@/components/coach/ProgramReviewCard';
import { CoachTodoList } from '@/components/coach/CoachTodoList';
import { coachTodo } from '@/lib/coach/todo-server';
import { dueReviews } from '@/lib/coach/review-server';
import { formatGramsAsKg } from '@/lib/weight';
import { SessionRow } from '@/components/body/SessionSummary';
import { Avatar } from '@/components/social/Avatar';
import { WeekDots } from '@/components/coach/WeekDots';
import { StudentAskSheet } from '@/components/coach/StudentAskSheet';
import { filePart, lastLine, weekDots } from '@/lib/coach/student-file';
import { intlLocale } from '@/i18n/locales';
import { EndLinkButton } from '@/components/coach/EndLinkButton';
import { CoachNotesForm } from '@/components/coach/CoachNotesForm';
import { CoachAiButton } from '@/components/coach/CoachAiButton';
import { generateMonthlyReport, generateStudentRetro } from '@/actions/coach-ai';
import { RetroQueue } from '@/components/coach/RetroQueue';
import { CoachReportWriter } from '@/components/coach/CoachReportWriter';
import { reportPeriod, sentReport } from '@/lib/coach/reports';
import { pendingSwapsForLink } from '@/lib/coach/swaps';
import { CoachSwapRequests } from '@/components/coach/CoachSwapRequests';
import { StudentTabs } from '@/components/coach/StudentTabs';
import { AskWeekDaysButton } from '@/components/coach/AskWeekDaysButton';
import { MuscleVolume } from '@/components/body/MuscleVolume';
import { WeightChart } from '@/components/body/WeightChart';
import { StrengthTier } from '@/components/gamification/StrengthTier';
import { doneVolume } from '@/lib/fitness/volume-done';
import { upcomingWorkouts } from '@/lib/coach/area';
import { getWeightData } from '@/lib/body/queries';
import { CoachGoalRate } from '@/components/coach/CoachGoalRate';
import { getGamification, getStrengthLevels } from '@/lib/gamification/server';
import { exerciseName, type ExerciseNames } from '@/lib/fitness/library';
import { formatDateRange, formatWeekdayShort, toDbDate } from '@/lib/dates';
import { planningWeekStart, shiftWeek, weekStartOf } from '@/lib/weeks';
import { progressPhotos } from '@/lib/body/photos';
import { ProgressCompare } from '@/components/body/ProgressCompare';
import { RequestPhotoButton } from '@/components/coach/RequestPhotoButton';
import { SendFormPicker } from '@/components/coach/SendFormPicker';
import { formsAllowed } from '@/lib/coach/permissions';
import { getCoachContext } from '@/lib/coach/server';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('coach.student');
  return { title: t('title') };
}

/**
 * Ficha do aluno (só com vínculo ativo e consentimento), R58: topo com Mensagem e Pedir e quatro partes — Resumo (por
 * tratar, semana, comentar o treino de hoje, programa, notas) · Treinos (hoje, próximos, histórico, volume, totais) ·
 * Corpo (peso, meta e fotos com o consentimento de saúde; força) · Registos (relatórios, anamnese e formulários, dias
 * de treino, terminar). Os endereços antigos `?tab=` vão à parte certa (`filePart`).
 */
export default async function CoachStudentPage({ params, searchParams }: { params: { id: string }; searchParams: { tab?: string } }) {
  const { userId, locale } = await bodyPage();
  const studentId = params.id.slice(0, 40);
  const link = await requireStudentAccess(userId, studentId);
  const [t, tf, name, profile, health, programs, aiPending, rows, sessions, student, notes] = await Promise.all([
    getTranslations('coach.student'),
    getTranslations('fitness'),
    displayName(studentId),
    db.trainingProfile.findUnique({ where: { userId: studentId } }),
    db.coachAnamnesis.findUnique({ where: { userId: studentId } }),
    // Todos os programas do aluno: os deste coach (rascunhos e enviados) e os que o aluno já tinha (dele ou de outro coach).
    db.fitnessProgram.findMany({
      where: { userId: studentId, archivedAt: null, library: false, OR: [{ coachDraft: false }, { coachLinkId: link.id }] },
      orderBy: [{ coachDraft: 'desc' }, { order: 'asc' }],
      select: { id: true, name: true, coachDraft: true, coachLinkId: true, _count: { select: { workouts: { where: { archivedAt: null } } } } },
    }),
    db.aiRequest.count({ where: { coachId: userId, kind: 'COACH_PROGRAM', status: 'PENDING', facts: { path: ['linkId'], equals: link.id } } }),
    coachStudents(userId),
    listSessions(studentId, 30),
    db.user.findUnique({ where: { id: studentId }, select: { wellbeingConsentAt: true, socialProfile: { select: { shareLevels: true } } } }),
    db.coachLink.findUnique({ where: { id: link.id }, select: { privateNotes: true } }),
  ]);
  const row = rows.find((r) => r.studentId === studentId);
  const flagged = healthFlags(health);
  const anamnesisKey = `anamnesisState.${anamnesisState(health)}`;
  const [ta, monthly, me, swaps, tps, retro, reviews, tdo, todo] = await Promise.all([
    getTranslations('coach.ai'),
    db.aiRequest.findFirst({ where: { coachId: userId, userId: studentId, kind: 'COACH_MONTHLY' }, orderBy: { weekStart: 'desc' }, select: { status: true, result: true, weekStart: true, approvedAt: true } }),
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    pendingSwapsForLink(link.id, userId),
    getTranslations('social.profileStats'),
    db.aiRequest.findFirst({
      where: { coachId: userId, userId: studentId, kind: 'COACH_RETRO' },
      orderBy: { weekStart: 'desc' },
      select: { id: true, status: true, result: true, weekStart: true, approvedAt: true },
    }),
    dueReviews(userId, studentId),
    getTranslations('coach.todo'),
    coachTodo(userId, studentId, rows),
  ]);
  const today = todayInTz(me?.timezone ?? 'UTC');
  const lastMonth = addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  // R34: o relatório de que se fala hoje (semana em curso de segunda a sábado, ao domingo a que acabou; o mês anterior).
  const reportWeek = reportPeriod('WEEKLY', today);
  const [weeklySent, monthlySent] = await Promise.all([sentReport(userId, studentId, 'WEEKLY', reportWeek), sentReport(userId, studentId, 'MONTHLY', `${lastMonth}-01`)]);
  // Relatório da semana: o coach escreve-o ou pede um rascunho à IA, revê e envia. Nada vai sozinho ao aluno.
  const retroWeek = retro?.weekStart ? fromDbDate(retro.weekStart) : null;
  const retroText = (retro?.result as { message?: string } | null)?.message ?? '';
  // Um rascunho por rever (desta semana ou de uma anterior, por exemplo o de domingo) aparece sempre; o estado é o da semana atual.
  const retroDraft = retro && retro.status === 'DONE' && !retro.approvedAt ? retro : null;
  const retroState = weeklySent ? 'sent' : retroDraft && retroWeek === reportWeek ? 'review' : retro?.status === 'PENDING' && retroWeek === reportWeek ? 'pending' : 'none';
  const retroCanAsk = retroState === 'none' && coachAiAvailable();
  // Relatório do mês: rascunho da IA por enviar, a ser feito, enviado, ou nada (escrever ou pedir à IA).
  const monthlyOfLast = !!monthly?.weekStart && fromDbDate(monthly.weekStart).slice(0, 7) === lastMonth;
  const report = monthly?.status === 'DONE' && !monthly.approvedAt && monthlyOfLast ? (monthly.result as { report: string; focus: string[] }) : null;
  const monthState = monthlySent ? 'sent' : report ? 'review' : monthlyOfLast && monthly?.status === 'PENDING' ? 'pending' : 'none';
  // Um pedido à IA por aluno e por mês: o botão some quando o do mês anterior já foi feito (ou está a ser feito).
  const monthlyTaken = monthlyOfLast && monthly!.status !== 'FAILED';
  // Peso só com o consentimento de dados de saúde do aluno.
  const healthOk = canCoachSeeWeight(userId, studentId, link, !!student?.wellbeingConsentAt);
  const weights = healthOk
    ? await db.bodyWeightEntry.findMany({ where: { userId: studentId }, orderBy: { date: 'desc' }, take: 8, select: { date: true, grams: true } })
    : null;
  // Volume feito nos últimos 7 dias (no dia local do aluno), próximos treinos, fecho semanal, peso, força.
  const studentToday = row?.today ?? today;
  // R60: a secção «próxima semana» dos Registos é sempre a seguinte; o Pedir pergunta pela semana a planear.
  const nextWeek = shiftWeek(weekStartOf(studentToday), -1);
  const thisWeek = weekStartOf(studentToday);
  const [tt, td, volume, upcoming, weekPlan, nowPlan, sessionCount, weightData, photos, photoAsk, myForms, sentForms, strength, game, tfm] = await Promise.all([
    getTranslations('coach.studentTabs'),
    getTranslations('fitness.profile.days'),
    doneVolume(studentId, addDays(studentToday, -6), studentToday),
    row ? upcomingWorkouts([row], 7, true) : Promise.resolve([]),
    db.coachWeekPlan.findUnique({ where: { linkId_weekStart: { linkId: link.id, weekStart: toDbDate(nextWeek) } }, select: { days: true, answeredAt: true, note: true, askedAt: true } }),
    // R34: planeamento da semana em curso (para quem chegou a meio da semana).
    db.coachWeekPlan.findUnique({ where: { linkId_weekStart: { linkId: link.id, weekStart: toDbDate(thisWeek) } }, select: { days: true, answeredAt: true, note: true, askedAt: true } }),
    db.fitnessSession.count({ where: { userId: studentId, endedAt: { not: null } } }),
    healthOk ? getWeightData(studentId) : Promise.resolve(null),
    healthOk ? progressPhotos(studentId) : Promise.resolve(null),
    db.coachLink.findUnique({ where: { id: link.id }, select: { photoRequestedAt: true } }),
    // Formulários: os modelos do coach (plano pago) e os enviados a este aluno.
    getCoachContext(userId).then((c) => (formsAllowed(c.profile) ? db.coachForm.findMany({ where: { coachId: userId, archivedAt: null }, orderBy: { updatedAt: 'desc' }, select: { id: true, name: true } }) : null)),
    db.coachFormResponse.findMany({ where: { linkId: link.id }, orderBy: { sentAt: 'desc' }, take: 20, select: { id: true, name: true, answeredAt: true } }),
    // A força é relativa ao peso do corpo: só com o consentimento de saúde ou se o aluno a mostra no perfil.
    healthOk || student?.socialProfile?.shareLevels ? getStrengthLevels(studentId) : Promise.resolve(null),
    getGamification(studentId),
    getTranslations('coach.forms'),
  ]);
  const [tw, tk] = await Promise.all([getTranslations('coach.file'), getTranslations('coach.ask')]);
  const tiers = (strength?.levels.filter((l) => l.tier) ?? []).sort((a, b) => b.progress - a.progress);
  const exNames = tiers.length
    ? new Map((await db.exercise.findMany({ where: { id: { in: tiers.map((l) => l.exerciseId) } }, select: { id: true, names: true } })).map((e) => [e.id, exerciseName(e.names as ExerciseNames, locale)]))
    : new Map<string, string>();
  const commented = new Set(
    (await db.coachComment.findMany({ where: { sessionId: { in: sessions.filter((x) => x.date === studentToday).map((x) => x.id) } }, select: { sessionId: true } })).map((c) => c.sessionId),
  );
  const dayList = (days: number[]) => (days.length ? days.map((d) => td(`short.${d}`)).join(' · ') : t('weekPlanNone'));
  const weekState = weekPlan?.answeredAt ? 'answered' : weekPlan ? 'waiting' : 'notAsked';
  const formsWaiting = sentForms.filter((f) => !f.answeredAt).length;
  const dots = row ? weekDots(row.today, row.plannedDays, row.weekTrained) : [];
  // R58: o último treino de hoje ainda sem comentário do coach (atalho no Resumo, como no desenho).
  const toComment = sessions.find((s) => s.date === studentToday && !commented.has(s.id)) ?? null;
  const overview = (
    <div className="mg-student-overview">
      {/* R56: «Por tratar» deste aluno (a mesma função do Hoje): prazo de revisão (Ajustar / Manter / Novo) e trocas
          decidem-se aqui; o resto abre a página certa. */}
      {todo.waiting.length > 0 && (
        <StudentCard icon={CalendarClock} title={tdo('title')} meta={tdo('count', { n: todo.waiting.length })} tone="alert">
          {reviews.length > 0 && <ProgramReviewCard short items={reviews.map((r) => ({ ...r, date: formatDayMonth(r.reviewAt, locale) }))} />}
          {swaps.length > 0 && <CoachSwapRequests rows={swaps} />}
          <CoachTodoList items={todo.waiting.filter((i) => i.kind !== 'review' && i.kind !== 'swap')} mode="student" locale={locale} tz={me?.timezone ?? 'UTC'} />
        </StudentCard>
      )}
      {/* R58: esta semana em sete pontos, com treinos feitos e planeados, média e sequência (antes na linha do topo). */}
      {row && (
        <StudentCard icon={CalendarDays} title={tw('weekTitle')} meta={tw('weekMeta', { done: row.weekTrained.length, planned: dots.filter((d) => d.state !== 'rest').length })}>
          <WeekDots dots={dots} label={tw('weekMeta', { done: row.weekTrained.length, planned: dots.filter((d) => d.state !== 'rest').length })} />
          <p className="mg-coach-hint">
            {tw('weekStats', { avg: row.stats.perWeek, streak: row.stats.streak })}
            {row.plannedConfirmed ? ` · ${tw('confirmed')}` : ''}
          </p>
        </StudentCard>
      )}
      {toComment && (
        <Link href={`/coach/students/${studentId}/sessions/${toComment.id}`} className="mg-coach-today__row mg-student-comment">
          <span className="mg-coach-today__icon" aria-hidden="true">
            <MessageSquareText size={20} />
          </span>
          <span className="mg-todo__body">
            <span className="mg-todo__title">{tw('commentToday')}</span>
            <span className="mg-todo__sub">{toComment.name ?? tf('sessions.free')}</span>
          </span>
          <ChevronRight size={20} className="mg-coach-today__chevron" aria-hidden="true" />
        </Link>
      )}
      <StudentCard icon={Dumbbell} title={t('programs')} meta={programs.length ? tt('cards.programsCount', { n: programs.length }) : null}>
        {link.wantsProgram !== null && (
          <p className={`mg-coach-goal${link.wantsProgram ? ' mg-coach-goal--program' : ''}`}>{t(link.wantsProgram ? 'goalProgram' : 'goalFollow')}</p>
        )}
        <CoachPrograms
          studentId={studentId}
          programs={programs.map((p) => ({ id: p.id, name: p.name, draft: p.coachDraft, workouts: p._count.workouts, byStudent: p.coachLinkId !== link.id }))}
          templates={templatesFor(isAdminEmail((await auth())?.user?.email)).map((tpl) => ({ id: tpl.id, name: tf(`templates.${tpl.id}.name`) }))}
          aiPending={aiPending > 0}
          aiAvailable={coachAiAvailable()}
        />
      </StudentCard>
      <StudentCard icon={NotebookPen} title={t('notes.title')} meta={notes?.privateNotes ? tt('cards.hasNotes') : tt('cards.private')} fold open={!!notes?.privateNotes}>
        <CoachNotesForm studentId={studentId} initial={notes?.privateNotes ?? null} />
      </StudentCard>
    </div>
  );
  const todayPlanned = upcoming.find((u) => u.today) ?? null;
  const upcomingNext = upcoming.filter((u) => !u.today);
  const todayDone = sessions.filter((s) => s.date === studentToday);
  const todayLabel = `${formatWeekdayShort(studentToday, locale)} ${formatDayMonth(studentToday, locale)}`;
  const workoutsTab = (
    <>
      <h2 className="mg-body-section-title">{tt('today')}</h2>
      {todayDone.length || todayPlanned ? (
        <ul className="mg-coach-upcoming">
          {todayDone.map((s) => (
            <li key={s.id}>
              <Link href={`/coach/students/${studentId}/sessions/${s.id}`} className="mg-coach-upcoming__row">
                <span className="mg-coach-upcoming__day">{todayLabel}</span>
                <span className="mg-coach-upcoming__what">{s.name ?? tf('sessions.free')}</span>
                <span className="mg-coach-list__confirmed">{tt('done')}</span>
              </Link>
            </li>
          ))}
          {todayPlanned && (
            <li className="mg-coach-upcoming__row">
              <span className="mg-coach-upcoming__day">{todayLabel}</span>
              <span className="mg-coach-upcoming__what">{todayPlanned.workout ?? tt('planned')}</span>
              <span className="mg-coach-upcoming__todo">{tt('todo')}</span>
            </li>
          )}
        </ul>
      ) : (
        <p className="mg-coach-hint">{tt('noToday')}</p>
      )}
      <h2 className="mg-body-section-title">{tt('upcoming')}</h2>
      {upcomingNext.length ? (
        <ul className="mg-coach-upcoming">
          {upcomingNext.map((u) => (
            <li key={u.date} className="mg-coach-upcoming__row">
              <span className="mg-coach-upcoming__day">
                {formatWeekdayShort(u.date, locale)} {formatDayMonth(u.date, locale)}
              </span>
              <span className="mg-coach-upcoming__what">{u.workout ?? tt('planned')}</span>
              {u.confirmed && <span className="mg-coach-list__confirmed">{tt('confirmed')}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mg-coach-hint">{tt('noUpcoming')}</p>
      )}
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
      {sessionCount > sessions.length && (
        <Link href={`/coach/students/${studentId}/sessions`} className="mg-btn mg-btn--subtle mg-btn--block">
          {tt('allSessions', { n: sessionCount })}
        </Link>
      )}
      {/* R58: o volume (antes separador próprio) e os totais (antes em Força) passaram para Treinos. */}
      <h2 className="mg-body-section-title">{tt('volume')}</h2>
      <p className="mg-coach-hint">
        {formatDateRange(addDays(studentToday, -6), studentToday, locale)} · {tt('volumeMeta', { sessions: volume.sessions, sets: volume.totalSets })}
      </p>
      <MuscleVolume volume={volume} emptyText={tt('volumeEmpty')} caption={tt('volumeCaption')} />
      <h2 className="mg-body-section-title">{tw('totals')}</h2>
      <ul className="mg-profile-stats">
        {(
          [
            ['sessions', game.summary.sessions],
            ['sets', game.summary.sets],
            ['prs', game.summary.prs],
            ['weeks', game.summary.weeks.weeks.length],
          ] as const
        ).map(([key, n]) => (
          <li key={key} className="mg-profile-stats__item">
            <span className="mg-profile-stats__value">{new Intl.NumberFormat(locale).format(n)}</span>
            <span className="mg-profile-stats__label">{tps(key, { n })}</span>
          </li>
        ))}
      </ul>
    </>
  );
  const weightPart =
    weights === null ? (
      <p className="mg-coach-hint">{t('weightNoConsent')}</p>
    ) : weights.length && weightData ? (
      <>
        <h2 className="mg-body-section-title">{tt('photos')}</h2>
        <RequestPhotoButton studentId={studentId} pending={!!photoAsk?.photoRequestedAt} />
        <ProgressCompare photos={photos ?? []} mode="coach" userId={userId} studentId={studentId} />
        <h2 className="mg-body-section-title">{t('metrics')}</h2>
        {weightData.goal && (
          <CoachGoalRate
            studentId={studentId}
            direction={weightData.goal.direction}
            rate={weightData.goal.weeklyRateGrams}
            target={weightData.goal.targetGrams != null ? formatGramsAsKg(weightData.goal.targetGrams, locale) : null}
          />
        )}
        <WeightChart points={weightData.points} today={weightData.today} targetGrams={weightData.goal?.targetGrams ?? null} />
        <ul className="mg-coach-weights">
          {weights.map((w) => (
            <li key={w.date.toISOString()}>
              <span>{formatDayMonth(fromDbDate(w.date), locale)}</span>
              <strong>{formatGramsAsKg(w.grams, locale)} kg</strong>
            </li>
          ))}
        </ul>
      </>
    ) : (
      <>
        <p className="mg-coach-hint">{t('noWeight')}</p>
        <RequestPhotoButton studentId={studentId} pending={!!photoAsk?.photoRequestedAt} />
      </>
    );
  // R58: Corpo = peso, meta, fotos (só com o consentimento de saúde) e força (antes separador próprio).
  const bodyTab = (
    <>
      {weightPart}
      <h2 className="mg-body-section-title">{tt('strength')}</h2>
      {strength === null ? (
        <p className="mg-coach-hint">{tt('strengthHidden')}</p>
      ) : tiers.length ? (
        <ul className="mg-program-list">
          {tiers.map((l) => (
            <li key={l.exerciseId} className="mg-program-row">
              <span className="mg-program-row__name">{exNames.get(l.exerciseId) ?? l.exerciseId}</span>
              <StrengthTier tier={l.tier} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mg-coach-hint">{tt('strengthEmpty')}</p>
      )}
    </>
  );
  // R58: Registos = relatórios, anamnese e formulários, dias de treino e, no fim, terminar o acompanhamento.
  const recordsTab = (
    <div className="mg-student-overview">
      <StudentCard
        icon={Sparkles}
        title={ta('weeklyReportTitle')}
        meta={retroDraft ? ta('retro.toReview') : retroState === 'sent' ? ta('retro.sent') : retroState === 'pending' ? tt('cards.pending') : null}
        tone={retroDraft || retroState === 'pending' ? 'wait' : undefined}
        fold
        open={!!retroDraft}
      >
        {retroState === 'sent' && <p className="mg-coach-hint">{ta('weekOf', { date: formatDayMonth(reportWeek, locale) })}</p>}
        {retroWeek && retroState === 'pending' && <p className="mg-coach-hint">{ta('weekOf', { date: formatDayMonth(retroWeek, locale) })}</p>}
        {retroDraft && (
          <>
            <p className="mg-coach-hint">{ta('retro.reviewHint')}</p>
            <RetroQueue single items={[{ id: retroDraft.id, studentName: name, message: retroText, week: retroWeek ? formatDayMonth(retroWeek, locale) : '' }]} />
            {retroState === 'none' && <hr className="mg-student-card__divider" />}
          </>
        )}
        {retroState === 'sent' && weeklySent && (
          <>
            <p className="mg-coach-ai__summary">{weeklySent.text}</p>
            <p className="mg-coach-hint">{ta('retro.sentOn', { date: formatDayMonth(weeklySent.sentAt.toISOString().slice(0, 10), locale) })}</p>
          </>
        )}
        {retroState === 'pending' && <p className="mg-coach-hint">{ta('monthlyPending')}</p>}
        {retroState === 'none' && (
          <>
            <p className="mg-coach-hint">
              {ta('weekOf', { date: formatDayMonth(reportWeek, locale) })} · {coachAiAvailable() ? ta('retro.write') : ta('retro.writeNoAi')}
            </p>
            {retro?.status === 'FAILED' && <p className="mg-coach-hint">{ta('monthlyFailed')}</p>}
            <CoachReportWriter studentId={studentId} kind="WEEKLY" />
          </>
        )}
        {retroCanAsk && <CoachAiButton action={generateStudentRetro.bind(null, studentId)} label={ta('generateWeeklyReport')} />}
      </StudentCard>
      <StudentCard
        icon={Sparkles}
        title={ta('monthlyTitle')}
        meta={monthState === 'sent' ? ta('retro.sent') : monthState === 'review' ? ta('retro.toReview') : monthState === 'pending' ? tt('cards.pending') : lastMonth}
        tone={monthState === 'pending' || monthState === 'review' ? 'wait' : undefined}
        fold
        open={monthState === 'review'}
      >
        {monthState === 'sent' && monthlySent && (
          <>
            <p className="mg-coach-ai__summary">{monthlySent.text}</p>
            <p className="mg-coach-hint">{ta('retro.sentOn', { date: formatDayMonth(monthlySent.sentAt.toISOString().slice(0, 10), locale) })}</p>
          </>
        )}
        {monthState === 'review' && report && (
          <>
            <p className="mg-coach-hint">{ta('monthlyReviewHint')}</p>
            {report.focus.length > 0 && (
              <ul className="mg-coach-ai__list">
                {report.focus.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
            <CoachReportWriter studentId={studentId} kind="MONTHLY" initial={report.report} fromAi />
          </>
        )}
        {monthState === 'pending' && <p className="mg-coach-hint">{ta('monthlyPending')}</p>}
        {monthState === 'none' && (
          <>
            <p className="mg-coach-hint">{coachAiAvailable() ? ta('monthlyWrite') : ta('monthlyWriteNoAi')}</p>
            {monthlyOfLast && monthly?.status === 'FAILED' && <p className="mg-coach-hint">{ta('monthlyFailed')}</p>}
            <CoachReportWriter studentId={studentId} kind="MONTHLY" />
          </>
        )}
        {monthState === 'none' && coachAiAvailable() && !monthlyTaken && <CoachAiButton action={generateMonthlyReport.bind(null, studentId)} label={ta('generateMonthly')} />}
      </StudentCard>
      <StudentCard
        id="forms"
        icon={ClipboardList}
        title={tt('cards.forms')}
        meta={flagged ? t('anamnesisFlag') : formsWaiting ? tt('cards.formsWaiting', { n: formsWaiting }) : null}
        tone={flagged ? 'alert' : formsWaiting ? 'wait' : undefined}
      >
        <Link href={`/coach/students/${studentId}/anamnesis`} className="mg-workout-row mg-coach-anamnesis-card">
          <span className="mg-workout-row__text">
            <span className="mg-workout-row__name">{t('anamnesis')}</span>
            <span className="mg-workout-row__meta">{t(anamnesisKey)}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
        {sentForms.length > 0 && (
          <ul className="mg-coach-programs__list">
            {sentForms.map((f) => (
              <li key={f.id}>
                <Link href={`/coach/students/${studentId}/forms/${f.id}`} className="mg-workout-row">
                  <span className="mg-workout-row__text">
                    <span className="mg-workout-row__name">{f.name}</span>
                    <span className="mg-workout-row__meta">{f.answeredAt ? tfm('stateAnswered') : tfm('stateWaiting')}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {myForms ? (
          myForms.length ? (
            <SendFormPicker studentId={studentId} forms={myForms} />
          ) : (
            <Link href="/coach/programs?view=forms" className="mg-btn mg-btn--ghost">
              {tfm('createFirst')}
            </Link>
          )
        ) : (
          <p className="mg-coach-hint">{tfm('paidOnly')}</p>
        )}
      </StudentCard>
      {/* Dias habituais e, por baixo, a resposta do fecho semanal para a próxima semana. */}
      <StudentCard
        icon={CalendarDays}
        title={tt('cards.days')}
        meta={tt(`cards.week.${weekState}`)}
        tone={weekState === 'answered' ? 'ok' : weekState === 'waiting' ? 'wait' : undefined}
      >
        <p className="mg-student-card__sub">{t('plannedDays')}</p>
        <PlannedDays studentId={studentId} initial={link.plannedDays} />
        <hr className="mg-student-card__divider" />
        <p className="mg-student-card__sub">{t('weekPlanNowTitle', { week: formatDateRange(thisWeek, addDays(thisWeek, 6), locale) })}</p>
        {nowPlan?.answeredAt ? (
          <div className="mg-coach-week-plan">
            <p className="mg-coach-week-plan__days">{dayList(nowPlan.days)}</p>
            {nowPlan.note && <p className="mg-coach-hint">«{nowPlan.note}»</p>}
          </div>
        ) : nowPlan ? (
          <p className="mg-coach-hint">{t('weekPlanWaiting')}</p>
        ) : (
          <AskWeekDaysButton studentId={studentId} which="current" />
        )}
        <hr className="mg-student-card__divider" />
        <p className="mg-student-card__sub">{t('weekPlanTitle', { week: formatDateRange(nextWeek, addDays(nextWeek, 6), locale) })}</p>
        {weekPlan?.answeredAt ? (
          <div className="mg-coach-week-plan">
            <p className="mg-coach-week-plan__days">{dayList(weekPlan.days)}</p>
            {weekPlan.note && <p className="mg-coach-hint">«{weekPlan.note}»</p>}
          </div>
        ) : (
          <>
            <p className="mg-coach-hint">{weekPlan ? t('weekPlanWaiting') : t('weekPlanHint')}</p>
            <AskWeekDaysButton studentId={studentId} />
          </>
        )}
      </StudentCard>
      {/* R36: encerrar o vínculo só aqui, como último botão da ficha. */}
      <section className="mg-student-end" aria-label={t('endTitle')}>
        <p className="mg-coach-hint">{t('endHint')}</p>
        <EndLinkButton linkId={link.id} side="coach" name={name} afterHref="/coach/students" leavePrefix={`/coach/students/${studentId}`} />
      </section>
    </div>
  );
  const tz = me?.timezone ?? 'UTC';
  const on = (d: Date | null | undefined) => (d ? formatDayMonth(todayInTz(tz, d), locale) : '');
  const remindState = row?.stats.trainedToday ? 'trained' : row?.muted ? 'muted' : row?.remindedToday ? 'sent' : 'ready';
  const lastPhoto = photos?.at(-1)?.date ?? null;
  const planNow = planningWeekStart(studentToday) === thisWeek;
  const askPlan = planNow ? nowPlan : weekPlan;
  const askRows = {
    remind: { sub: tk(`remind.${remindState}`), disabled: remindState !== 'ready' },
    days: {
      title: tk(planNow ? 'days.titleNow' : 'days.title'),
      sub: askPlan?.answeredAt ? tk('days.answered', { days: dayList(askPlan.days) }) : askPlan ? tk('days.waiting', { date: on(askPlan.askedAt) }) : tk('days.none'),
    },
    ...(healthOk
      ? { photo: { sub: photoAsk?.photoRequestedAt ? tk('photo.waiting', { date: on(photoAsk.photoRequestedAt) }) : lastPhoto ? tk('photo.last', { date: formatDayMonth(lastPhoto, locale) }) : tk('photo.none') } }
      : {}),
    anamnesis: { sub: health?.updateRequestedAt ? tk('anamnesis.waiting', { date: on(health.updateRequestedAt) }) : health?.completedAt ? tk('anamnesis.answered', { date: on(health.updatedAt) }) : tk('anamnesis.none') },
  };
  const since = link.acceptedAt ? new Intl.DateTimeFormat(intlLocale(locale), { month: 'long', year: 'numeric', timeZone: tz }).format(link.acceptedAt) : null;
  const last = row ? lastLine(row.stats, locale) : null;
  const part = filePart(searchParams.tab);
  return (
    <>
      <BodyHeader title="" backHref="/coach/students" backLabel={t('back')} historyBack eyebrow />
      <div className="mg-body-shell__main">
        {/* R58: topo sempre igual (nome, estado, Mensagem e Pedir); a ficha em quatro partes. */}
        <section className="mg-student-head" aria-label={name}>
          <Avatar name={name} url={row?.avatarUrl ?? null} size={64} />
          <div className="mg-student-head__text">
            <h1 className="mg-student-head__name">{name}</h1>
            <p className="mg-student-head__sub">
              {[since ? tw('since', { date: since }) : null, last ? tw(`last.${last.key}`, last.params) : null].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="mg-student-head__actions">
            <Link href={`/chat/${link.id}`} className="mg-btn mg-btn--primary mg-student-head__btn">
              <MessageCircle size={18} aria-hidden="true" />
              {row?.unread ? tw('messageUnread', { n: row.unread }) : tw('message')}
            </Link>
            <StudentAskSheet
              studentId={studentId}
              name={name}
              rows={askRows}
              formHref={`/coach/students/${studentId}?tab=records#forms`}
              formSub={myForms ? (myForms.length ? tk('form.pick') : tfm('createFirst')) : tfm('paidOnly')}
            />
          </div>
        </section>
        <StudentTabs
          key={part}
          label={tt('label')}
          initial={part}
          tabs={[
            { id: 'summary', label: tw('parts.summary'), content: overview },
            { id: 'workouts', label: tw('parts.workouts'), content: workoutsTab },
            { id: 'body', label: tw('parts.body'), content: bodyTab },
            { id: 'records', label: tw('parts.records'), content: recordsTab },
          ]}
        />
      </div>
    </>
  );
}
