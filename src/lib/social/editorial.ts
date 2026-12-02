import type { WorkoutSnapshot } from '@/lib/social/rules';
import { achievementArt } from '@/lib/gamification/art';
import { isActivityType } from '@/lib/activities/types';
import { formatClock } from '@/lib/fitness/session';
import { formatDayMonth, formatWeekdayLong, type DateISO } from '@/lib/dates';
import { isAppLocale } from '@/i18n/locales';

/** Um tradutor do next-intl (de um namespace), com `has`. */
export interface Tr {
  (key: string, values?: Record<string, string | number>): string;
  has(key: string): boolean;
}

export interface EditorialContent {
  kicker: string;
  title: string;
  stats: { label: string; value: string; unit?: string }[];
  list: string[];
  /** Arte da conquista (emblema, nível, medalha), ou null num treino/dia/atividade. */
  art: string | null;
}

/**
 * O conteúdo do slide editorial de uma publicação (etiqueta, título, números, lista, arte), igual no slide do Feed e
 * na imagem para o Story do Instagram. Recebe os tradutores dos namespaces `social.editorial`, `social.workout`,
 * `activities`, `game` e `ranking`.
 */
export function editorialContent(
  workout: WorkoutSnapshot,
  locale: string,
  { t, tw, ta, tg, tr }: { t: Tr; tw: Tr; ta: Tr; tg: Tr; tr: Tr },
): EditorialContent {
  const loc = isAppLocale(locale) ? locale : 'pt-PT';
  const num = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  // Números grandes sem casas decimais (6 240 kg em vez de 6240,5 kg), para caberem no slide.
  const kg = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: v >= 100 ? 0 : 1 }).format(v);
  const day = (d: string) => formatDayMonth(d as DateISO, loc);

  let kicker: string;
  let title: string;
  let stats: { label: string; value: string; unit?: string }[] = [];
  let list: string[] = [];
  let art: string | null = null;
  switch (workout.kind) {
    case 'session':
      kicker = t('session', { date: day(workout.date) });
      title = workout.name ?? tw('free');
      stats = [
        { label: t('time'), value: formatClock(workout.durationSec) },
        { label: t('sets'), value: String(workout.sets) },
        { label: t('volume'), value: kg(workout.volumeKg), unit: 'kg' },
        { label: t('prs'), value: String(workout.prs) },
      ];
      list = workout.exercises;
      break;
    case 'activity': {
      const type = isActivityType(workout.type) ? workout.type : 'other';
      kicker = t('activity', { date: day(workout.date) });
      title = ta(`types.${type}`);
      stats = [{ label: t('time'), value: formatClock(workout.durationSec) }];
      if (workout.distanceMeters != null) stats.push({ label: t('distance'), value: ta('km', { km: num.format(workout.distanceMeters / 1000) }) });
      if (workout.effort != null) stats.push({ label: t('effort'), value: `${workout.effort}/10` });
      break;
    }
    case 'day':
      kicker = t('day', { date: day(workout.date) });
      // O dia da semana ("Quarta-feira") e, em baixo, os exercícios feitos (os treinos, nas publicações antigas).
      title = formatWeekdayLong(workout.date as DateISO, loc);
      stats = [
        { label: t('minutes'), value: String(workout.minutes) },
        { label: t('sets'), value: String(workout.sets) },
        { label: t('volume'), value: kg(workout.volumeKg), unit: 'kg' },
        { label: t('prs'), value: String(workout.prs) },
      ];
      list = workout.exercises?.length ? workout.exercises : workout.names;
      break;
    case 'badge':
      kicker = t('badge', { date: day(workout.earnedOn) });
      title = tg.has(`badges.${workout.id}.name`) ? tg(`badges.${workout.id}.name`) : workout.id;
      list = tg.has(`badges.${workout.id}.how`) ? [tg(`badges.${workout.id}.how`)] : [];
      art = achievementArt({ kind: 'badge', id: workout.id });
      break;
    case 'level':
      kicker = t('level');
      title = tg('level', { n: workout.level });
      art = achievementArt({ kind: 'level', level: workout.level });
      break;
    case 'tier':
      kicker = t('tier');
      title = tg.has(`tiers.${workout.tier}`) ? tg(`tiers.${workout.tier}`) : workout.tier;
      list = [workout.exercise];
      art = achievementArt({ kind: 'tier', tier: workout.tier });
      break;
    case 'league':
      kicker = t('league', { date: day(workout.weekStart) });
      title = tw('leagueRank', { rank: workout.rank });
      stats = [{ label: t('xp'), value: String(workout.xp) }];
      list = [tr('league', { name: tr.has(`leagues.${workout.league}`) ? tr(`leagues.${workout.league}`) : workout.league })];
      art = achievementArt({ kind: 'league', tier: workout.league });
      break;
  }
  return { kicker, title, stats, list, art };
}
