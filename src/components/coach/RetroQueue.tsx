'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { approveAllRetros, approveRetro, discardRetro } from '@/actions/coach-ai';
import { Button } from '@/components/ui/Button';
import { CheckChip } from '@/components/ui/CheckChip';

export interface RetroItem {
  id: string;
  studentName: string;
  message: string;
  week: string;
}

/**
 * Fila de aprovação das retrospetivas da IA: rever, editar, aprovar (uma ou todas) ou descartar. Com «Perguntar os dias
 * da próxima semana» (ligado por defeito), o aluno recebe o formulário logo a seguir ao relatório.
 * Com `single` (ficha do aluno): um só relatório, sem «Aprovar todas» nem o nome do aluno.
 */
export function RetroQueue({ items, single = false }: { items: RetroItem[]; single?: boolean }) {
  const t = useTranslations('coach.ai.queue');
  const te = useTranslations();
  const router = useRouter();
  const [texts, setTexts] = useState<Record<string, string>>(() => Object.fromEntries(items.map((i) => [i.id, i.message])));
  const [askDays, setAskDays] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return setError(te(res.error ?? 'common.errors.generic'));
      setError(null);
      router.refresh();
    });
  if (!items.length) return <p className="mg-coach-hint">{t('empty')}</p>;
  return (
    <div className="mg-retro-queue">
      <CheckChip icon="calendar" label={t('askDays')} checked={askDays} onCheckedChange={setAskDays} />
      {!single && (
        <Button className="mg-btn--body" loading={pending} onClick={() => run(() => approveAllRetros(Object.fromEntries(items.filter((i) => texts[i.id] !== i.message).map((i) => [i.id, texts[i.id] ?? ''])), askDays))}>
          {t('approveAll', { n: items.length })}
        </Button>
      )}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      <ul className="mg-coach-list">
        {items.map((i) => (
          <li key={i.id} className="mg-coach-list__row">
            {!single && <span className="mg-coach-list__name">{i.studentName}</span>}
            <span className="mg-coach-list__meta">{t('week', { date: i.week })}</span>
            <textarea className="mg-input mg-notes__input" rows={4} maxLength={600} value={texts[i.id] ?? ''} onChange={(e) => setTexts({ ...texts, [i.id]: e.target.value })} aria-label={t('edit', { name: i.studentName })} />
            <div className="mg-coach-list__actions">
              <Button className="mg-btn--body" disabled={pending || !(texts[i.id] ?? '').trim()} onClick={() => run(() => approveRetro(i.id, texts[i.id] ?? '', askDays))}>
                {t('approve')}
              </Button>
              <Button variant="ghost" disabled={pending} onClick={() => run(() => discardRetro(i.id))}>
                {t('discard')}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
