'use client';

import Link from '@/components/ui/Link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { coachNewProgram } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

export interface CoachProgramRow {
  id: string;
  name: string;
  draft: boolean;
  workouts: number;
  byStudent: boolean; // do próprio aluno (ou de outro coach): o coach vê e edita, mas não há envio
}

/** Todos os programas do aluno (os do coach, rascunhos e enviados, e os que o aluno já tinha) e «Novo programa»: pela IA, em branco ou de um modelo. */
export function CoachPrograms({
  studentId,
  programs,
  templates,
  aiPending,
  aiAvailable,
}: {
  studentId: string;
  programs: CoachProgramRow[];
  templates: { id: string; name: string }[];
  aiPending: boolean;
  aiAvailable: boolean;
}) {
  const t = useTranslations('coach.programs');
  const te = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [template, setTemplate] = useState(templates[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const [asked, setAsked] = useState(aiPending);

  const create = (mode: 'blank' | 'template') =>
    start(async () => {
      const res = await coachNewProgram(studentId, mode, mode === 'template' ? template : undefined);
      if (!res.ok) return setError(te(res.error));
      setError(null);
      if (res.data.programId) return router.push(`/programs/${res.data.programId}`);
      setAsked(true);
      router.refresh();
    });

  return (
    <div className="mg-coach-programs">
      {programs.length ? (
        <ul className="mg-coach-programs__list">
          {programs.map((p) => (
            <li key={p.id}>
              <Link href={`/programs/${p.id}`} className="mg-workout-row">
                <span className="mg-workout-row__text">
                  <span className="mg-workout-row__name">{p.name}</span>
                  <span className="mg-workout-row__meta">{t('workoutsCount', { n: p.workouts })}</span>
                </span>
                {p.byStudent ? (
                  <span className="mg-coach-status">{t('byStudent')}</span>
                ) : (
                  <span className={p.draft ? 'mg-coach-status mg-coach-status--pending' : 'mg-coach-status mg-coach-status--verified'}>{p.draft ? t('draft') : t('sent')}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mg-body-empty">{t('empty')}</p>
      )}
      {asked && <p className="mg-coach-hint">{t('aiPending')}</p>}
      <div className="mg-coach-programs__new">
        {aiAvailable && (
          <Link href={`/coach/students/${studentId}/generate`} className="mg-btn mg-btn--primary mg-btn--body">
            {t('newAi')}
          </Link>
        )}
        <Button variant="ghost" disabled={pending} onClick={() => create('blank')}>
          {t('newBlank')}
        </Button>
      </div>
      {templates.length > 0 && (
        <div className="mg-coach-programs__template">
          <select className="mg-input" value={template} aria-label={t('template')} onChange={(e) => setTemplate(e.target.value)}>
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>
          <Button variant="ghost" disabled={pending || !template} onClick={() => create('template')}>
            {t('newTemplate')}
          </Button>
        </div>
      )}
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
