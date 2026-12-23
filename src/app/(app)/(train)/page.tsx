import type { Metadata } from 'next';
import Link from '@/components/ui/Link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { COACH_JOIN_COOKIE, INVITE_COOKIE } from '@/auth.config';
import { signupInviteFor } from '@/lib/coach/signup-invite-server';
import { getCoachContext } from '@/lib/coach/server';
import { getLocale, getTranslations } from 'next-intl/server';
import { bodyPage } from '@/lib/fitness/page';
import { previousByExercise } from '@/lib/fitness/queries';
import { getTodayData } from '@/lib/fitness/today-server';
import { exerciseDelta } from '@/lib/fitness/today';
import { getDayData, trainedDates } from '@/lib/body/queries';
import { db } from '@/lib/db';
import { getGamification } from '@/lib/gamification/server';
import { addDays, fromDbDate } from '@/lib/dates';
import { weekStartOf } from '@/lib/weeks';
import { isAppLocale, type AppLocale } from '@/i18n/locales';
import { TodayView } from '@/components/body/TodayView';
import { CoachTasks } from '@/components/coach/CoachTasks';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('fitness.nav');
  return { title: t('today') };
}

/**
 * Hoje: a página inicial do atleta (as PWAs instaladas abrem sempre `/`). Responde a «o que treino hoje?»; a lista de
 * programas vive em `/programs`. Os redirecionamentos de convites, modo coach e retrospectiva de domingo ficam aqui.
 */
export default async function TodayPage() {
  const { userId } = await bodyPage();
  // Convite de coach aberto antes de ter conta: volta ao ecrã de consentimento (que apaga o cookie).
  const pendingInvite = cookies().get(INVITE_COOKIE)?.value;
  if (pendingInvite && /^[\w-]{10,80}$/.test(pendingInvite)) redirect(`/c/${pendingInvite}`);
  // Convite para se tornar coach aberto antes de ter conta (ou de entrar): volta lá enquanto houver o que fazer.
  const coachJoin = cookies().get(COACH_JOIN_COOKIE)?.value;
  if (coachJoin) {
    const j = await signupInviteFor(coachJoin, userId);
    if (j.view === 'accept' || (j.view === 'apply' && !j.hasDocument)) redirect(`/coach-join/${coachJoin}`);
  }
  // Modo coach: a página inicial é o Hoje do coach (para treinar, volta-se ao modo pessoal nas Definições).
  if ((await getCoachContext(userId)).coachMode) redirect('/coach');
  const locale = await getLocale();
  const loc: AppLocale = isAppLocale(locale) ? locale : 'pt-PT';
  const [data, insight] = await Promise.all([
    getTodayData(userId, loc),
    db.aiRequest.findFirst({
      where: { userId, kind: 'INSIGHT', status: 'DONE', readAt: null },
      orderBy: { weekStart: 'desc' },
      select: { id: true, weekStart: true },
    }),
  ]);
  // Domingo é o dia da retrospectiva: se a da semana que acabou ainda não foi lida, é a primeira coisa que se vê ao
  // abrir o app (uma vez: abri-la marca-a como lida).
  if (insight?.weekStart && weekStartOf(data.today) === data.today && fromDbDate(insight.weekStart) === addDays(data.today, -7)) redirect(`/insights/${insight.id}`);
  // Programa com IA pronto para rever: o aviso aparece também aqui (o resto dos estados fica em Treinos).
  const done = data.state === 'done';
  const [day, trained, aiReady, game] = await Promise.all([
    getDayData(userId, data.today, loc),
    trainedDates(userId),
    db.aiRequest.findFirst({ where: { userId, kind: 'PROGRAM', status: 'DONE' }, orderBy: { createdAt: 'desc' }, select: { id: true } }),
    done ? getGamification(userId) : null,
  ]);
  // Depois do treino: recordes (do detalhe do dia), emblemas ganhos hoje (UserGame) e cada exercício contra a última vez.
  const prs = done
    ? day.details.flatMap((d) => {
        const g = d.groups.filter((x) => x.prs > 0 && x.weightGrams).sort((a, b) => b.weightGrams! - a.weightGrams!)[0];
        return g ? [{ exercise: d.exercise.name, weightGrams: g.weightGrams! }] : [];
      })
    : [];
  const badges = game ? game.badges.filter((b) => b.earnedOn === data.today).map((b) => b.id) : [];
  const firstStart = day.sessions[0]?.startedAt;
  const previous = done && firstStart ? await previousByExercise(userId, day.details.map((d) => d.exercise.id), new Date(firstStart)) : new Map();
  const compare = done
    ? day.details.map((d) => {
        const sets = d.groups.flatMap((g) => g.reps.map((r, i) => ({ reps: r, weightGrams: g.weightGrams, durationSec: g.durations[i] ?? null })));
        const top = [...d.groups].sort((a, b) => (b.weightGrams ?? 0) - (a.weightGrams ?? 0))[0]!;
        return { id: d.exercise.id, name: d.exercise.name, reps: top.reps, durations: top.durations, weightGrams: top.weightGrams, delta: exerciseDelta(sets, previous.get(d.exercise.id)?.sets ?? null) };
      })
    : [];
  const ta2 = await getTranslations('ai.program');

  return (
    <TodayView
      data={data}
      day={day}
      trained={trained}
      prs={prs}
      badges={badges}
      compare={compare}
      tasks={<CoachTasks userId={userId} />}
      notice={
        aiReady && (
          <Link href={`/ai/program/${aiReady.id}`} className="mg-program-form__ai-link">
            <span className="mg-ai-card__text">
              <span className="mg-ai-card__title">{ta2('card.ready.title')}</span>
              <span className="mg-ai-card__meta">{ta2('card.ready.text')}</span>
            </span>
          </Link>
        )
      }
    />
  );
}
