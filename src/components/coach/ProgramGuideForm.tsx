'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { saveProgramGuide } from '@/actions/coach';
import { GUIDE_SECTIONS, type ProgramGuide } from '@/lib/ai/program';
import { Button } from '@/components/ui/Button';

/** O coach revê o guia do programa (cartões que o aluno lê antes dos treinos). Secções vazias não aparecem. */
export function ProgramGuideForm({ programId, initial }: { programId: string; initial: ProgramGuide | null }) {
  const t = useTranslations('fitness.guide');
  const te = useTranslations();
  const router = useRouter();
  const [guide, setGuide] = useState<ProgramGuide>(() => Object.fromEntries(GUIDE_SECTIONS.map((k) => [k, initial?.[k] ?? ''])) as ProgramGuide);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <details className="mg-guide-form">
      <summary className="mg-guide-form__summary">{initial ? t('edit') : t('add')}</summary>
      <form
        className="mg-guide-form__body"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveProgramGuide(programId, guide);
            setMsg(res.ok ? t('saved') : te(res.error));
            if (res.ok) router.refresh();
          });
        }}
      >
        {GUIDE_SECTIONS.map((k) => (
          <label key={k} className="mg-guide-form__field">
            <span className="mg-guide-form__label">{t(`sections.${k}`)}</span>
            <textarea className="mg-input" rows={k === 'overview' ? 3 : 4} maxLength={1500} value={guide[k]} onChange={(e) => setGuide((g) => ({ ...g, [k]: e.target.value }))} />
          </label>
        ))}
        <p className="mg-coach-hint">{t('formHint')}</p>
        <Button type="submit" className="mg-btn--body" loading={pending}>
          {t('save')}
        </Button>
        {msg && (
          <p className="mg-coach-hint" role="status">
            {msg}
          </p>
        )}
      </form>
    </details>
  );
}
