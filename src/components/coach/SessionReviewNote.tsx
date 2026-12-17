import { getLocale, getTranslations } from 'next-intl/server';
import { formatGramsAsKg } from '@/lib/weight';
import { isAppLocale, intlLocale } from '@/i18n/locales';
import type { ProgressionSuggestion } from '@/lib/fitness/progression';
import type { ExerciseReview } from '@/lib/coach/session-review';
import { formatDuration, type TimeUnit } from '@/lib/fitness/duration';

/**
 * Só para o coach, debaixo de cada exercício de um treino do aluno: o alvo do programa, o que a app sugeria, como
 * ficaram as séries face à faixa de reps e a sugestão da app para a próxima vez.
 */
export async function SessionReviewNote({ review, unit = 'sec' }: { review: ExerciseReview; unit?: TimeUnit }) {
  const [t, tt, raw] = await Promise.all([getTranslations('coach.review'), getTranslations('fitness.target'), getLocale()]);
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  const kg = (g: number) => formatGramsAsKg(g, intlLocale(locale));
  const plan = (p: ProgressionSuggestion) => {
    const w = p.sets[0]?.weightGrams;
    // Cargas diferentes por série (ex.: uma primeira série mais leve): carga e reps de cada uma.
    if (p.sets.some((s) => s.weightGrams !== w)) return p.sets.map((s) => (s.weightGrams != null ? `${t('kg', { kg: kg(s.weightGrams) })} × ${s.reps}` : String(s.reps))).join(', ');
    const reps = p.sets.map((s) => s.reps).join(' · ');
    return w != null ? `${reps} × ${t('kg', { kg: kg(w) })}` : reps;
  };
  const tg = review.target;
  const what = tg
    ? tg.sec
      ? unit === 'min'
        ? tt('minutes', { n: formatDuration(tg.sec, unit, intlLocale(locale)) })
        : tt('seconds', { n: tg.sec })
      : tg.repsMin && tg.repsMax && tg.repsMin !== tg.repsMax
        ? `${tg.repsMin}–${tg.repsMax}`
        : String(tg.repsMin ?? tg.repsMax ?? '')
    : '';
  const targetText = tg ? `${what ? tt('sets', { sets: tg.sets ?? 1, what }) : tt('setsOnly', { sets: tg.sets ?? 1 })}${tg.restSec != null ? ` · ${tt('rest', { n: tg.restSec })}` : ''}` : null;
  const verdict =
    review.verdict === 'in-range'
      ? t('inRange')
      : review.verdict === 'below'
        ? t('below', { n: review.below })
        : review.verdict === 'above'
          ? t('above', { n: review.above })
          : review.verdict === 'mixed'
            ? t('mixed', { below: review.below, above: review.above })
            : null;
  return (
    <dl className="mg-session-review">
      <dt>{t('target')}</dt>
      <dd>{targetText ?? t('noTarget')}</dd>
      {review.planned && (
        <>
          <dt>{t('planned')}</dt>
          <dd>{plan(review.planned)}</dd>
        </>
      )}
      {(verdict || review.missing > 0) && (
        <>
          <dt>{t('result')}</dt>
          <dd>
            {verdict && <span className={`mg-session-review__verdict mg-session-review__verdict--${review.verdict}`}>{verdict}</span>}
            {review.missing > 0 && <span className="mg-session-review__verdict mg-session-review__verdict--below">{t('missing', { n: review.missing })}</span>}
          </dd>
        </>
      )}
      {review.next && (
        <>
          <dt>{t('next')}</dt>
          <dd>{plan(review.next)}</dd>
        </>
      )}
    </dl>
  );
}
