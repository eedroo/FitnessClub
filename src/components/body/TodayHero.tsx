import { getLocale, getTranslations } from 'next-intl/server';
import Link from '@/components/ui/Link';
import { formatGramsAsKg } from '@/lib/weight';
import { isAppLocale, intlLocale } from '@/i18n/locales';
import type { TodayData } from '@/lib/fitness/today-server';
import { StartSessionButton } from './StartSessionButton';

/** Dia da semana por extenso, no locale (para «Próximo treino, quinta»). */
export function weekdayName(date: string, loc: string): string {
  return new Intl.DateTimeFormat(loc, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}

/**
 * Cartão principal do Hoje (vidro): responde a «o que treino hoje?» em cada situação. Os botões de começar são os
 * de sempre (`StartSessionButton`: havendo sessão activa, volta a ela).
 */
export async function TodayHero({ data }: { data: TodayData }) {
  const [t, raw] = await Promise.all([getTranslations('fitness.today'), getLocale()]);
  const loc = intlLocale(isAppLocale(raw) ? raw : 'pt-PT');
  const { card } = data;

  if (data.state === 'no-program') {
    return (
      <section data-tour="today-hero" className="mg-today-hero mg-today-hero--empty">
        <p className="mg-today-hero__text">{t('emptyText')}</p>
        <Link href="/programs" className="mg-btn mg-btn--primary mg-btn--block" data-tour="new-program">
          {t('emptyCta')}
        </Link>
      </section>
    );
  }

  if (data.state === 'in-progress' && data.active) {
    return (
      <section data-tour="today-hero" className="mg-today-hero">
        <p className="mg-today-hero__meta">
          <span className="mg-num">{t('setsDone', { n: data.active.sets })}</span>
        </p>
        <Link href="/session" className="mg-btn mg-btn--primary mg-btn--block">
          {t('continue')}
        </Link>
      </section>
    );
  }

  if (!card) return null;

  // Lista de treinos para escolher: o do cartão primeiro (marcado como o próximo), os outros e o treino livre.
  const choices = (tag: boolean, skipCard: boolean) => (
    <ul className="mg-today-hero__choices">
      {data.choices
        .filter((c) => !(skipCard && c.id === card.id))
        .map((c) => (
          <li key={c.id}>
            <StartSessionButton workoutId={c.id} label={tag && c.id === card.id ? `${c.name} · ${t('nextTag')}` : c.name} variant="subtle" />
          </li>
        ))}
      <li>
        <StartSessionButton workoutId={null} label={t('free')} variant="subtle" />
      </li>
    </ul>
  );

  const meta = (
    <p className="mg-today-hero__meta">
      <span className="mg-num">{t('exercises', { n: card.exercises })}</span>
      {card.aboutMin != null && <span className="mg-num">{t('about', { n: card.aboutMin })}</span>}
    </p>
  );

  const sugg = card.suggestion ? (
    <div className="mg-today-hero__sugg">
      {card.suggestion.weightGrams != null && (
        <p className="mg-today-hero__load">
          <span className="mg-today-hero__number mg-num">{formatGramsAsKg(card.suggestion.weightGrams, loc)}</span> <span className="mg-unit">kg</span>
        </p>
      )}
      <p className="mg-today-hero__line">
        <span>{t('suggestion', { exercise: card.suggestion.exercise, sets: card.suggestion.sets, reps: card.suggestion.reps })}</span>
        {card.suggestion.gain?.kind === 'kg' && <span className="mg-gain">{t('gainKg', { kg: formatGramsAsKg(card.suggestion.gain.grams, loc) })}</span>}
        {card.suggestion.gain?.kind === 'rep' && <span className="mg-gain">{t('gainRep')}</span>}
      </p>
    </div>
  ) : card.firstExercises.length ? (
    <div className="mg-today-hero__sugg">
      <p className="mg-today-hero__label">{t('firstExercises')}</p>
      <ul className="mg-today-hero__first">
        {card.firstExercises.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  ) : null;

  if (data.state === 'rest') {
    return (
      <section data-tour="today-hero" className="mg-today-hero">
        <p className="mg-today-hero__label">{data.nextDate ? t('next', { day: weekdayName(data.nextDate, loc) }) : t('nextNoDate')}</p>
        <h2 className="mg-today-hero__name">{card.name}</h2>
        {meta}
        <details className="mg-today-hero__swap">
          <summary className="mg-btn mg-btn--ghost mg-btn--block">{t('trainAnyway')}</summary>
          <p className="mg-today-hero__ask">
            <strong>{t('noPlanTitle')}</strong> {t('noPlanAsk')}
          </p>
          {choices(true, false)}
        </details>
      </section>
    );
  }

  // Há treino hoje, ou sem dias definidos (o próximo da rotação).
  return (
    <section data-tour="today-hero" className="mg-today-hero">
      {meta}
      {sugg}
      <StartSessionButton workoutId={card.id} label={t('start')} />
      <details className="mg-today-hero__swap">
        <summary className="mg-btn mg-btn--subtle mg-btn--block">{t('swap')}</summary>
        <p className="mg-today-hero__ask">{t('swapHint')}</p>
        {choices(false, true)}
      </details>
      {data.state === 'no-days' &&
        (data.hasCoach ? (
          <p className="mg-today-hero__text">{t('coachDays')}</p>
        ) : (
          <>
            <p className="mg-today-hero__text">{t('chooseDaysHint')}</p>
            <Link href="/training-profile" className="mg-btn mg-btn--ghost mg-btn--block">
              {t('chooseDays')}
            </Link>
          </>
        ))}
    </section>
  );
}
