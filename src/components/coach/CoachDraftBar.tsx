'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { finishStudentProgramEdit, startStudentProgramEdit } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/**
 * Barra do coach num programa do próprio aluno (`byStudent`): «Editar» abre o modo de edição e «Concluir edição»
 * fecha-o (com alterações, o aluno é avisado). Aparece também nas páginas dos treinos desse programa. R64: enviar,
 * o prazo, pedir outro à IA e apagar o rascunho passaram para a folha Enviar e o «…» do programa.
 */
export function CoachDraftBar({ programId, editing = false }: { programId: string; editing?: boolean }) {
  const t = useTranslations('coach.programs');
  const te = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return setStatus({ ok: false, text: te(res.error ?? 'common.errors.generic') });
      setStatus(null);
      router.refresh();
    });

  const status_ = status && (
    <p className={status.ok ? 'mg-form__status' : 'mg-form__status mg-form__status--error'} role={status.ok ? 'status' : 'alert'}>
      {status.text}
    </p>
  );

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
            <Button className="mg-btn--body" loading={pending} onClick={() => run(() => startStudentProgramEdit(programId))}>
              {t('edit')}
            </Button>
          )}
        </div>
        {status_}
      </section>
    );
}
