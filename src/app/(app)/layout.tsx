import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { legalVersions } from '@/lib/env';
import { getConfig } from '@/lib/config/server';
import { touchActivity } from '@/lib/activity';
import { getEntitlements } from '@/lib/entitlements/server';
import { AmbientBackground } from '@/components/shell/AmbientBackground';
import { ThemeSync } from '@/components/providers/ThemeSync';
import { SentryUser } from '@/components/providers/SentryUser';
import { NavTracker } from '@/components/providers/NavTracker';
import { Suspense } from 'react';
import { EntitlementsProvider } from '@/components/premium/EntitlementsProvider';
import { VerifyEmailBanner } from '@/components/account/VerifyEmailBanner';
import { PolicyUpdateDialog } from '@/components/account/PolicyUpdateDialog';
import { OfflineBanner } from '@/components/providers/OfflineBanner';
import { PendingSync } from '@/components/providers/PendingSync';
import { WeighInPrompt } from '@/components/body/WeighInPrompt';
import { AppTour } from '@/components/body/AppTour';
import { CoachTour } from '@/components/coach/CoachTour';
import { getCoachContext } from '@/lib/coach/server';
import { NotificationsNudge } from '@/components/notifications/NotificationsNudge';
import { BadgeCelebration } from '@/components/gamification/BadgeCelebration';
import { LeagueWinCelebration } from '@/components/gamification/LeagueWinCelebration';
import { CheerCelebration } from '@/components/gamification/CheerCelebration';
import { newCheers } from '@/lib/social/cheers';
import { newBadges, newLeagueWin } from '@/lib/gamification/celebrate';
import { weighInPeriod } from '@/lib/body/weighIn';
import { formatDayMonth, formatWeekdayLong, fromDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { newCoachComment } from '@/lib/coach/comments';
import { CoachCommentSheet } from '@/components/coach/CoachCommentSheet';
import { isAppLocale } from '@/i18n/locales';
import { formatGramsAsKg } from '@/lib/weight';
import { releasePending } from '@/lib/release';
import { NewLookDialog } from '@/components/body/NewLookDialog';

/** Tudo o que precisa de sessão e de boas-vindas concluídas: treinos, definições. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  // Sem sessão aqui = token invalidado (sessionVersion mudou ou conta apagada): /api/session/end limpa o cookie.
  if (!session?.user) redirect('/api/session/end');
  if (!session.user.onboarded) redirect('/welcome');

  const [t, user, entitlements] = await Promise.all([
    getTranslations(),
    db.user.findUnique({
      where: { id: session.user.id },
      select: { lastActiveAt: true, timezone: true, emailVerifiedAt: true, termsVersion: true, privacyVersion: true, wellbeingConsentAt: true },
    }),
    getEntitlements(session.user.id),
  ]);
  // Termos/Política: versão nova (ou nunca aceite) → diálogo bloqueante.
  const legal = legalVersions();
  const policyPending = !!user && (user.termsVersion !== legal.terms || user.privacyVersion !== legal.privacy);
  // Tour de boas-vindas (uma vez por conta) e lembrete de pesagem (diário ou semanal, só com o consentimento de dados
  // de saúde). Nunca os dois na mesma abertura nem por cima dos Termos; só com o recurso `pro`.
  let weighIn: { period: DateISO; today: DateISO; weekly: boolean; lastKg: string } | null = null;
  let showTour = false;
  let celebrate: Awaited<ReturnType<typeof newBadges>> = [];
  let leagueWin: Awaited<ReturnType<typeof newLeagueWin>> = null;
  let cheers: Awaited<ReturnType<typeof newCheers>> = null;
  let release = false;
  let todayTour = false;
  let tourAi = false;
  // Guia do modo coach (R67), um por separador: enquanto o do Hoje não for visto, mais nada abre por cima.
  let coachTours: string[] | null = null;
  let coachComment: Awaited<ReturnType<typeof newCoachComment>> = null;
  if (user && entitlements.features.pro && !policyPending) {
    const [coachCtx, prefs, last] = await Promise.all([
      getCoachContext(session.user.id),
      db.fitnessPrefs.findUnique({ where: { userId: session.user.id }, select: { weighInFrequency: true, tourDoneAt: true, releaseSeen: true, todayTourAt: true, coachMode: true, coachToursSeen: true } }),
      user.wellbeingConsentAt
        ? db.bodyWeightEntry.findFirst({ where: { userId: session.user.id }, orderBy: { date: 'desc' }, select: { date: true, grams: true } })
        : null,
    ]);
    // No modo coach, o tour do atleta fica para quando mudar para o modo pessoal.
    if (coachCtx.coachMode) coachTours = prefs?.coachToursSeen ?? [];
    const coachTour = !!coachTours && !coachTours.includes('today');
    showTour = !coachTours && !prefs?.tourDoneAt;
    // Quem tem coach recebe os programas dele: o tour não apresenta o programa feito pela IA.
    if (showTour && entitlements.offered.ai) tourAi = !(await db.coachLink.findFirst({ where: { studentId: session.user.id, status: 'ACTIVE' }, select: { id: true } }));
    // Novidades da versão (uma vez por conta): nessa abertura, nada mais por cima.
    // 1.2: «cara nova», para todas as contas que já existiam (as novas nascem com a versão vista).
    release = !showTour && !coachTour && releasePending(prefs?.releaseSeen);
    // Guia do Hoje (R43): quem já tinha conta e ainda não o viu; com o pop-up «cara nova», abre logo a seguir a ele.
    // No modo coach a página inicial é outra: fica para quando voltar ao modo atleta.
    todayTour = !showTour && !prefs?.todayTourAt && !prefs?.coachMode;
    // R34: comentário novo do coach num treino: o pop-up com o treino comentado e a resposta (antes das celebrações).
    coachComment = showTour || coachTour || release || todayTour ? null : await newCoachComment(session.user.id, isAppLocale(await getLocale()) ? ((await getLocale()) as Parameters<typeof newCoachComment>[1]) : 'pt-PT');
    // Emblema novo: o pop-up de celebração (e, nessa abertura, sem o pedido de pesagem).
    celebrate = showTour || coachTour || release || todayTour || coachComment ? [] : await newBadges(session.user.id);
    // Pódio no ranking da semana (uma vez): o pop-up com a medalha da liga, se não houver emblema novo a celebrar.
    leagueWin = showTour || coachTour || release || todayTour || celebrate.length ? null : await newLeagueWin(session.user.id);
    // Parabéns de amigos por um treino: confetes e o XP ganho (um pop-up de cada vez).
    cheers = showTour || coachTour || release || todayTour || celebrate.length || leagueWin ? null : await newCheers(session.user.id);
    const freq = prefs?.weighInFrequency ?? 'OFF';
    const today = todayInTz(user.timezone);
    const period = user.wellbeingConsentAt && !showTour && !coachTour && !release && !todayTour && !coachComment && !celebrate.length && !leagueWin && !cheers ? weighInPeriod(freq, today, last ? fromDbDate(last.date) : null) : null;
    if (period) weighIn = { period, today, weekly: freq === 'WEEKLY', lastKg: last ? formatGramsAsKg(last.grams, 'pt-PT') : '' };
  }
  // Um registo por dia em que a pessoa abre o app (métricas do admin). Sem esperar.
  if (user) touchActivity(session.user.id, user.timezone, user.lastActiveAt);

  const rawLocale = await getLocale();
  const appLocale = isAppLocale(rawLocale) ? rawLocale : 'pt-PT';
  return (
    <>
      <a href="#main" className="mg-visually-hidden">
        {t('common.skipToContent')}
      </a>
      <AmbientBackground />
      <ThemeSync theme={session.user.theme} />
      <SentryUser id={session.user.id} />
      <Suspense fallback={null}>
        <NavTracker />
      </Suspense>
      <EntitlementsProvider value={entitlements}>
        <OfflineBanner />
        <PendingSync />
        {weighIn && <WeighInPrompt {...weighIn} />}
        {showTour && <AppTour ai={tourAi} />}
        {coachTours && <CoachTour seen={coachTours} />}
        {release && <NewLookDialog />}
        {todayTour && <AppTour kind="today" afterNewLook={release} />}
        {coachComment && (
          <CoachCommentSheet
            key={coachComment.id}
            {...coachComment}
            dateLabel={`${formatWeekdayLong(coachComment.date, appLocale)}, ${formatDayMonth(coachComment.date, appLocale)}`}
          />
        )}
        {celebrate.length > 0 && <BadgeCelebration key={celebrate.map((b) => b.id).join()} badges={celebrate} />}
        {leagueWin && <LeagueWinCelebration key={leagueWin.id} win={leagueWin} />}
        {cheers && <CheerCelebration key={cheers.key} cheers={cheers} />}
        {/* Notificações ainda não ativas neste dispositivo: só quando nada mais abre por cima nesta visita. */}
        {!!user && entitlements.features.pro && !policyPending && !showTour && !(coachTours && !coachTours.includes('today')) && !release && !todayTour && !coachComment && !celebrate.length && !leagueWin && !cheers && !weighIn && <NotificationsNudge />}
        {/* Só com a verificação de email ligada na configuração (precisa do envio de emails). */}
        {(await getConfig()).account.emailVerification && <VerifyEmailBanner verified={!user || user.emailVerifiedAt !== null} />}
        {children}
        {policyPending && <PolicyUpdateDialog askWellbeing={!user?.wellbeingConsentAt} />}
      </EntitlementsProvider>
    </>
  );
}
