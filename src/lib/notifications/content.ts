import type { Locale } from '@prisma/client';
import { translatorFor } from '@/i18n/translator';

/** Texto de um aviso push, na língua da pessoa (`messages/*.json`, `notifications.push`). */
export interface NotificationContent {
  title: string;
  body: string;
  url: string;
}

/** Fim do descanso numa sessão de treino; com o nome do exercício quando se sabe. */
export function restDoneNotification(locale: Locale, exerciseName?: string): NotificationContent {
  const t = translatorFor(locale);
  return {
    title: t('notifications.push.restDone.title'),
    body: exerciseName ? t('notifications.push.restDone.body', { exercise: exerciseName }) : t('notifications.push.restDone.bodyGeneric'),
    url: '/session',
  };
}

export function testNotification(locale: Locale): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.test.title'), body: t('notifications.push.test.body'), url: '/settings' };
}

/** Retrospectiva semanal da IA pronta. */
export function aiInsightNotification(locale: Locale, id: string): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.aiInsight.title'), body: t('notifications.push.aiInsight.body'), url: `/insights/${id}` };
}

/** Rede social: pedido de amizade, amizade aceite, comentário (os gostos ficam só no sino da app). */
export function socialNotification(
  locale: Locale,
  kind: 'FRIEND_REQUEST' | 'FRIEND_ACCEPTED' | 'COMMENT' | 'INVITE' | 'INVITE_REQUEST' | 'INVITE_ACCEPTED',
  name: string,
  url: string,
): NotificationContent {
  const t = translatorFor(locale);
  return { title: t(`notifications.push.social.${kind}.title`), body: t(`notifications.push.social.${kind}.body`, { name }), url };
}

/** Programa da IA pronto para rever. */
export function aiProgramNotification(locale: Locale, id: string): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.aiProgram.title'), body: t('notifications.push.aiProgram.body'), url: `/ai/program/${id}` };
}

/** O programa pedido à IA falhou de vez (erro do pedido ou fila esgotada): a página diz o que fazer. */
export function aiProgramFailedNotification(locale: Locale, id: string): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.aiProgramFailed.title'), body: t('notifications.push.aiProgramFailed.body'), url: `/ai/program/${id}` };
}

/** O Premium pedido no app ficou activo (o admin libertou). */
export function premiumActiveNotification(locale: Locale): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.premiumActive.title'), body: t('notifications.push.premiumActive.body'), url: '/ai/new' };
}

/** Ranking por ligas: ficou no pódio da semana que acabou. */
export function leagueWinNotification(locale: Locale, league: string, rank: number): NotificationContent {
  const t = translatorFor(locale);
  return {
    title: t('notifications.push.leagueWin.title', { rank }),
    body: t('notifications.push.leagueWin.body', { rank, league: t(`ranking.leagues.${league}`) }),
    url: '/achievements',
  };
}

/** Ranking por ligas: começou uma nova semana (domingo). */
export function leagueStartNotification(locale: Locale): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.leagueStart.title'), body: t('notifications.push.leagueStart.body'), url: '/ranking' };
}

/** Anúncio único: o ranking semanal chegou ao app (enviado pelo admin). */
export function rankingLaunchNotification(locale: Locale): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.rankingLaunch.title'), body: t('notifications.push.rankingLaunch.body'), url: '/ranking' };
}

/** Aviso geral (enviado pelo admin): o app voltou a funcionar depois de uma paragem. */
export function appBackNotification(locale: Locale): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.appBack.title'), body: t('notifications.push.appBack.body'), url: '/' };
}

/** Link de nova palavra-passe enviado pelo admin (sem email, R44). */
export function passwordResetNotification(locale: Locale, url: string): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.passwordReset.title'), body: t('notifications.push.passwordReset.body'), url };
}

/** Texto que o admin envia à pessoa (WhatsApp, email…) com o link, na língua dela. */
export function passwordResetMessage(locale: Locale, name: string | null, url: string): string {
  const t = translatorFor(locale);
  return t('account.forgot.adminMessage', { name: name ?? '', url }).replace(/\s+!/, '!');
}

/** «Ganhámos uma cara nova» (1.2): aviso geral único. */
export function newLookNotification(locale: Locale): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.newLook.title'), body: t('notifications.push.newLook.body'), url: '/' };
}

/** Um amigo terminou um treino. */
export function friendWorkoutNotification(
  locale: Locale,
  name: string,
  workout: string | null,
  sets: number,
  url: string,
  trainedToday = false,
): NotificationContent {
  const t = translatorFor(locale);
  // «Bora também?» só a quem ainda não treinou hoje; tocar no aviso dá os parabéns (confetes e XP ao amigo).
  const key = `notifications.push.friendWorkout.${workout ? 'body' : 'bodyFree'}${trainedToday ? 'Trained' : ''}`;
  return { title: t('notifications.push.friendWorkout.title', { name }), body: t(key, { workout: workout ?? '', sets }), url };
}

/** Um amigo deu os parabéns por um treino (com o XP ganho); abre o app, onde o pop-up mostra os confetes. */
export function cheerNotification(locale: Locale, name: string, xp: number): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('notifications.push.cheer.title', { name }), body: t('notifications.push.cheer.body', { xp }), url: '/' };
}

/** Fecho da semana do ranking: o pódio da liga de quem recebe (e a nova semana). */
export function leaguePodiumNotification(locale: Locale, league: string, podium: string[]): NotificationContent {
  const t = translatorFor(locale);
  const medals = ['🥇', '🥈', '🥉'];
  return {
    title: t('notifications.push.leaguePodium.title', { league: t(`ranking.leagues.${league}`) }),
    body: t('notifications.push.leaguePodium.body', { podium: podium.map((n, i) => `${medals[i]} ${n}`).join(' · ') }),
    url: '/ranking',
  };
}

/** Avisos do Módulo Coach (`notifications.push.coach.<chave>`), com nome e texto opcionais. */
export function coachNotification(locale: Locale, key: string, url: string, params: Record<string, string | number> = {}): NotificationContent {
  const t = translatorFor(locale);
  return { title: t(`notifications.push.coach.${key}.title`, params), body: t(`notifications.push.coach.${key}.body`, params), url };
}

/** R85 — Conteúdo escondido com aviso da regra quebrada. */
export function moderationWarnNotification(locale: Locale, rule: string): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('moderation.push.warnTitle'), body: t('moderation.push.warnBody', { rule: t(`moderation.rules.${rule}` as 'moderation.rules.other') }), url: '/feed' };
}

/** R85 — Suspensão da comunidade (continua a treinar e a falar com o coach). */
export function moderationSuspendNotification(locale: Locale): NotificationContent {
  const t = translatorFor(locale);
  return { title: t('moderation.push.suspendTitle'), body: t('moderation.push.suspendBody'), url: '/feed' };
}

/** R85 — Uma ideia que a pessoa pediu ficou feita. */
export function ideaDoneNotification(locale: Locale, text: string): NotificationContent {
  const t = translatorFor(locale);
  const short = text.length > 80 ? `${text.slice(0, 77)}…` : text;
  return { title: t('notifications.push.ideaDone.title'), body: t('notifications.push.ideaDone.body', { text: short }), url: '/' };
}
