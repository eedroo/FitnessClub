import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { getLocale, getTranslations } from 'next-intl/server';
import { CalendarRange, ChevronRight, Dumbbell, ListChecks, Play, Rows3, StretchHorizontal, Waves } from 'lucide-react';
import { bodyPage } from '@/lib/fitness/page';
import { countCustomExercises, getProgram, getTrainingProfile, listPrograms } from '@/lib/fitness/queries';
import { getCurrentPlan } from '@/lib/fitness/today-server';
import { splitPrograms, upNext } from '@/lib/fitness/programs-home';
import { fromDbDate } from '@/lib/dates';
import { CurrentProgramCard, type CurrentProgramView } from '@/components/programs/CurrentProgramCard';
import { ProgramsCreateSheet } from '@/components/programs/ProgramsCreateSheet';
import { XpLine } from '@/components/gamification/XpLine';
import { templatesFor } from '@/lib/fitness/templates';
import { PlanNotice } from '@/components/body/PlanNotice';
import { isAdminEmail } from '@/lib/admin';
import { auth } from '@/auth';
import { BodyHeader } from '@/components/body/BodyHeader';
import { ProgramStartSheet } from '@/components/programs/ProgramStartSheet';
import { newProgramCopy, newProgramOptions } from '@/lib/fitness/new-program';
import { StartSessionButton } from '@/components/body/StartSessionButton';
import { db } from '@/lib/db';
import { getAiAccess } from '@/lib/ai/server';
import { getGamification } from '@/lib/gamification/server';
import { pendingAliveWhere } from '@/lib/ai/queue';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness');
  return { title: t('title') };
}

/**
 * Treinos (`/programs`, R50): linha de XP, programa atual com «A seguir» (o mesmo do Hoje), outros programas, novo
 * programa, treino livre, atividade, os meus exercícios e a retrospectiva; «+» com as opções de criação.
 * Antes: programas, os meus exercícios e um treino livre. Era a página inicial até à fase 2 do design
 * system; agora a inicial é o Hoje (`/`), que mantém os redireccionamentos (convites, modo coach, retrospectiva).
 */
export default async function ProgramsPage() {
  const { userId } = await bodyPage();
  const [t, ti, ta2, programs, custom, profile, ai, insight, game] = await Promise.all([
    getTranslations('fitness'),
    getTranslations('ai.insights'),
    getTranslations('ai.program'),
    listPrograms(userId),
    countCustomExercises(userId),
    getTrainingProfile(userId),
    getAiAccess(userId),
    db.aiRequest.findFirst({
      where: { userId, kind: 'INSIGHT', status: 'DONE' },
      orderBy: { weekStart: 'desc' },
      select: { id: true, result: true, readAt: true, weekStart: true },
    }),
    getGamification(userId),
  ]);
  // Programa com IA pronto para rever, a ser gerado, na fila (IA sobrecarregada) ou que falhou de vez (até a pessoa
  // pedir outro ou descartar): leva à página do pedido. Nunca some sem dizer o que aconteceu.
  const now = new Date();
  const aiLatest = await db.aiRequest.findFirst({
    where: {
      userId,
      kind: 'PROGRAM',
      OR: [{ status: 'DONE' }, pendingAliveWhere(now, 10 * 60_000), { status: 'FAILED', finishedAt: { gte: new Date(now.getTime() - 7 * 24 * 3600_000) } }],
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, status: true, retryAt: true },
  });
  const aiReady = aiLatest && { ...aiLatest, key: aiLatest.status === 'DONE' ? 'ready' : aiLatest.status === 'FAILED' ? 'failed' : aiLatest.retryAt ? 'queued' : 'pending' };
  const premiumRequested = !ai.feature && !!(await db.user.findUnique({ where: { id: userId }, select: { premiumRequestedAt: true } }))?.premiumRequestedAt;
  const insightHeadline = (insight?.result as { headline?: string } | null)?.headline;
  const templates = templatesFor(isAdminEmail((await auth())?.user?.email)).map((tpl) => ({ id: tpl.id, name: t(`templates.${tpl.id}.name`), description: t(`templates.${tpl.id}.description`), workouts: tpl.workouts.length }));
  // R74: formas de começar um programa desta conta (a IA só se o admin a ligou aos utilizadores).
  const startOptions = newProgramOptions({ templates: templates.length, aiOffered: ai.offered });
  const startCopy = newProgramCopy(startOptions);

  // R50: programa atual e «A seguir» com a mesma regra do Hoje; os treinos com a última vez (uma consulta) e a nota.
  const { program: cur, plan, today } = await getCurrentPlan(userId);
  const { current, others } = splitPrograms(programs, cur?.id ?? null);
  const [full, lastByWorkout] = current
    ? await Promise.all([
        getProgram(userId, current.id),
        db.fitnessSession.groupBy({ by: ['workoutId'], where: { userId, endedAt: { not: null }, workoutId: { in: cur!.workouts.map((w) => w.id) } }, _max: { date: true } }),
      ])
    : [null, []];
  const coachAuthor = full?.authorId && full.authorId !== userId
    ? await db.user.findUnique({ where: { id: full.authorId }, select: { name: true, socialProfile: { select: { displayName: true, avatarUrl: true } } } })
    : null;
  const lastMap = new Map(lastByWorkout.map((r) => [r.workoutId, r._max.date ? fromDbDate(r._max.date) : null]));
  const currentView: CurrentProgramView | null = full
    ? {
        id: full.id,
        name: full.name,
        coach: coachAuthor ? { name: coachAuthor.socialProfile?.displayName || coachAuthor.name || '—', avatarUrl: coachAuthor.socialProfile?.avatarUrl ?? null } : null,
        workouts: full.workouts.map((w) => ({ id: w.id, name: w.name, notes: w.notes, last: lastMap.get(w.id) ?? null })),
      }
    : null;
  const tp = await getTranslations('fitness.programsHome');
  const locale = await getLocale();
  const programForm = (
    <ProgramStartSheet
      options={startOptions}
      templates={templates}
      ai={{ feature: ai.feature, available: ai.feature && ai.configured, premiumRequested }}
      subtle={programs.length > 0}
    />
  );
  const KIND_ICON = { STRENGTH: Dumbbell, STRETCH: StretchHorizontal, MIXED: Rows3 } as const;
  return (
    <>
      <BodyHeader title={t('title')} actions={<ProgramsCreateSheet newHint={tp(`newHintBy.${startCopy}`)} />} settings={false} />
      <div className="mg-body-shell__main">
        {/* Avisos só quando existem: plano e programa com IA (pronto, falhou, em fila, a gerar). */}
        <PlanNotice userId={userId} />
        {aiReady && (
          <Link href={`/ai/program/${aiReady.id}`} className="mg-program-form__ai-link">
            <span className="mg-ai-card__text">
              <span className="mg-ai-card__title">{ta2(`card.${aiReady.key}.title`)}</span>
              <span className="mg-ai-card__meta">{ta2(`card.${aiReady.key}.text`)}</span>
            </span>
          </Link>
        )}
        <XpLine summary={game.summary} />
        {programs.length === 0 && (
          <div className="mg-programs-empty">
            <h2 className="mg-programs-empty__title">{tp('emptyTitle')}</h2>
            <p className="mg-programs-empty__text">{tp(`emptyTextBy.${startCopy}`)}</p>
          </div>
        )}
        {currentView && <CurrentProgramCard program={currentView} upNextId={upNext(plan)} today={today} locale={locale} />}
        {others.length > 0 && (
          <section className="mg-tools" aria-labelledby="other-programs-title">
            <h2 id="other-programs-title" className="mg-tools__heading">
              {tp(currentView ? 'others' : 'programs')}
            </h2>
            {others.map((p) => {
              const Icon = KIND_ICON[p.kind as keyof typeof KIND_ICON] ?? Dumbbell;
              return (
                <Link key={p.id} href={`/programs/${p.id}`} className="mg-tools__row">
                  <span className="mg-tools__icon" aria-hidden="true">
                    <Icon size={20} strokeWidth={1.75} />
                  </span>
                  <span className="mg-tools__text">
                    <span className="mg-tools__title">{p.name}</span>
                    <span className="mg-tools__hint mg-tools__hint--clip">
                      {t('programs.workoutsCount', { n: p.workouts })}
                      {p.description ? ` · ${p.description}` : ''}
                    </span>
                  </span>
                  <ChevronRight size={18} className="mg-tools__chevron" aria-hidden="true" />
                </Link>
              );
            })}
          </section>
        )}
        {programForm}
        {/* Treino livre, atividade, os meus exercícios e a retrospectiva (só com acesso à IA, ponto azul se por ler). */}
        <section className="mg-tools" aria-label={tp('more')}>
          <StartSessionButton
            workoutId={null}
            label={t('home.freeWorkout')}
            row={{
              className: 'mg-tools__row',
              children: (
                <>
                  <span className="mg-tools__icon" aria-hidden="true">
                    <Play size={20} strokeWidth={1.75} />
                  </span>
                  <span className="mg-tools__text">
                    <span className="mg-tools__title">{t('home.freeWorkout')}</span>
                    <span className="mg-tools__hint">{tp('freeHint')}</span>
                  </span>
                  <ChevronRight size={18} className="mg-tools__chevron" aria-hidden="true" />
                </>
              ),
            }}
          />
          <Link href="/activities/new" className="mg-tools__row">
            <span className="mg-tools__icon" aria-hidden="true">
              <Waves size={20} strokeWidth={1.75} />
            </span>
            <span className="mg-tools__text">
              <span className="mg-tools__title">{tp('activity')}</span>
              <span className="mg-tools__hint">{tp('activityHint')}</span>
            </span>
            <ChevronRight size={18} className="mg-tools__chevron" aria-hidden="true" />
          </Link>
          <Link href="/exercises?tab=mine" className="mg-tools__row">
            <span className="mg-tools__icon" aria-hidden="true">
              <ListChecks size={20} strokeWidth={1.75} />
            </span>
            <span className="mg-tools__text">
              <span className="mg-tools__title">{tp('myExercises')}</span>
              <span className="mg-tools__hint">{custom ? tp('myExercisesCount', { n: custom }) : t('home.myExercisesHint')}</span>
            </span>
            <ChevronRight size={18} className="mg-tools__chevron" aria-hidden="true" />
          </Link>
          {ai.feature && (
            <Link href={insight && !insight.readAt ? `/insights/${insight.id}` : '/insights'} className="mg-tools__row">
              <span className="mg-tools__icon" aria-hidden="true">
                <CalendarRange size={20} strokeWidth={1.75} />
              </span>
              <span className="mg-tools__text">
                <span className="mg-tools__title">
                  {insight && !insight.readAt && <span className="mg-ai-dot" aria-label={ti('unread')} />}
                  {ti('title')}
                </span>
                <span className="mg-tools__hint mg-tools__hint--clip">{insightHeadline ?? ti('homeText')}</span>
              </span>
              <ChevronRight size={18} className="mg-tools__chevron" aria-hidden="true" />
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
