'use client';

import { useTranslations } from 'next-intl';
import { TrendingUp } from 'lucide-react';
import type { SuggestionText } from '@/lib/fitness/guided';
import { useKg } from './SetRow';

/** O que a app sugere nesta série (`suggestionText`): o único bloco com cor no ecrã da série. Sem sugestão, nada. */
export function GuidedSuggestion({ text }: { text: SuggestionText | null }) {
  const t = useTranslations('fitness.guided.suggest');
  const kg = useKg();
  if (!text) return null;
  const title = text.title === 'complete' ? t('title.complete', { sets: text.sets }) : t(`title.${text.title}`);
  const body =
    text.body === 'here'
      ? text.others != null
        ? t('body.hereOthers', { reps: text.reps, others: text.others })
        : t('body.here', { reps: text.reps })
      : text.body === 'later' || text.body === 'done'
        ? t(`body.${text.body}`, { set: text.set, reps: text.reps })
        : text.body === 'missed' || text.body === 'reps'
          ? t(`body.${text.body}`, { reps: text.reps })
          : text.body === 'weight'
            ? t('body.weight', { kg: kg(text.weightGrams), reps: text.reps })
            : t('body.addLoad');
  return (
    <section className="mg-suggestion" aria-live="polite">
      <TrendingUp className="mg-suggestion__icon" size={20} strokeWidth={2} aria-hidden="true" />
      <p className="mg-suggestion__text">
        <strong className="mg-suggestion__title">{title}</strong>
        <span className="mg-suggestion__body">{body}</span>
      </p>
    </section>
  );
}
