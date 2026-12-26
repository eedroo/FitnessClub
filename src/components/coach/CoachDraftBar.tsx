'use client';

import { goBack } from '@/lib/go-back';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { discardDraft, finishStudentProgramEdit, regenerateDraft, sendProgram, setProgramReview, startStudentProgramEdit } from '@/actions/coach';
import { REVIEW_DEFAULT, REVIEW_WEEKS } from '@/lib/coach/review';
import { Button } from '@/components/ui/Button';

/**
 * Barra do coach no programa do aluno: enviar (ou enviar a atualização), pedir outro rascunho, descartar. Num programa
 * do próprio aluno (`byStudent`): «Editar» abre o modo de edição e «Concluir edição» fecha-o (com alterações, o aluno
 * é avisado). Aparece também nas páginas dos treinos desse programa.
 */
export function CoachDraftBar({
  programId,
  studentId,
  draft,
  byStudent = false,
  editing = false,
  review,
}: {
  /** R54: prazo de revisão já formatado («Revisão a 21 de jan»), ou null sem prazo. Só nos programas feitos pelo coach. */
  review?: { label: string | null; due?: boolean };
  programId: string;
  studentId: string;
  draft: boolean;
  byStudent?: boolean;
  editing?: boolean;
}) {
  const t = useTranslations('coach.programs');
  const te = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const tr = useTranslations('coach.programReview');
  // R54: prazo escolhido no envio (4 semanas por defeito; '' = sem prazo).
  const [weeks, setWeeks] = useState<string>(String(REVIEW_DEFAULT));
  const weekOptions = (
    <>
      {REVIEW_WEEKS.map((w) => (
        <option key={w} value={w}>
          {tr('weeks', { n: w })}
        </option>
      ))}
      <option value="">{tr('none')}</option>
    </>
  );

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done: 'refresh' | 'back', okText?: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return setStatus({ ok: false, text: te(res.error ?? 'common.errors.generic') });
      if (done === 'back') return goBack(router, `/coach/students/${studentId}`);
      setStatus(okText ? { ok: true, text: okText } : null);
      router.refresh();
    });

  const status_ = status && (
    <p className={status.ok ? 'mg-form__status' : 'mg-form__status mg-form__status--error'} role={status.ok ? 'status' : 'alert'}>
      {status.text}
    </p>
  );

  if (byStudent)
    return (
      <section className="mg-coach-draft" aria-label={t('barLabel')}>
        <p className="mg-coach-draft__state">
          <span className="mg-coach-status">{t('byStudent')}</span>
          <span className="mg-coach-hint">{t(editing ? 'editingHint' : 'studentProgramHint')}</span>
        </p>
        <div className="mg-coach-draft__actions">
          {editing ? (
            <Button
              className="mg-btn--body"
              loading={pending}
              onClick={() =>
                start(async () => {
                  const res = await finishStudentProgramEdit(programId);
                  if (!res.ok) return setStatus({ ok: false, text: te(res.error) });
                  setStatus({ ok: true, text: res.data.changed ? t('editDoneNotified') : t('editDoneNoChanges') });
                  router.refresh();
                })
              }
            >
              {t('editDone')}
            </Button>
          ) : (
            <Button className="mg-btn--body" loading={pending} onClick={() => run(() => startStudentProgramEdit(programId), 'refresh')}>
              {t('edit')}
            </Button>
          )}
        </div>
        {status_}
      </section>
    );

  return (
    <section className="mg-coach-draft" aria-label={t('barLabel')}>
      <p className="mg-coach-draft__state">
        <span className={draft ? 'mg-coach-status mg-coach-status--pending' : 'mg-coach-status mg-coach-status--verified'}>{draft ? t('draft') : t('sent')}</span>
        <span className="mg-coach-hint">{draft ? t('draftHint') : t('sentHint')}</span>
      </p>
      {/* R54: no envio, o prazo de revisão; depois, o prazo atual e a forma de o mudar (guarda logo). */}
      {draft || review?.due ? (
        <label className="mg-coach-review-pick">
          <span>{draft ? tr('weeksLabel') : tr('dueWeeksLabel', { date: review?.label ?? '' })}</span>
          <select className="mg-input" value={weeks} disabled={pending} onChange={(e) => setWeeks(e.target.value)}>
            {weekOptions}
          </select>
        </label>
      ) : review ? (
        <div className="mg-coach-review-pick">
          <span>{review.label ?? tr('noDeadline')}</span>
          <select
            className="mg-input"
            value="keep"
            aria-label={tr('change')}
            disabled={pending}
            onChange={(e) => {
              const v = e.target.value;
              if (v !== 'keep') run(() => setProgramReview(programId, v ? Number(v) : null), 'refresh', tr('saved'));
            }}
          >
            <option value="keep" disabled>
              {tr('change')}
            </option>
            {weekOptions}
          </select>
        </div>
      ) : null}
      <div className="mg-coach-draft__actions">
        <Button className="mg-btn--body" loading={pending} onClick={() => run(() => (draft || review?.due ? sendProgram(programId, weeks ? Number(weeks) : null) : sendProgram(programId)), 'refresh', draft ? t('sentOk') : t('updatedOk'))}>
          {draft ? t('send') : t('sendUpdate')}
        </Button>
        {draft && (
          <>
            <Button variant="ghost" disabled={pending} onClick={() => run(() => regenerateDraft(programId), 'back')}>
              {t('regenerate')}
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => confirm(t('discardConfirm')) && run(() => discardDraft(programId), 'back')}>
              {t('discard')}
            </Button>
          </>
        )}
      </div>
      {status_}
    </section>
  );
}
