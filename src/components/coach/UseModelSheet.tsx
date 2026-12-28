'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { assignLibraryProgram } from '@/actions/coach';
import { Button } from '@/components/ui/Button';
import { StudentPicker, type PickerStudent } from './StudentPicker';

/** R63 — «Usar com um aluno» no modelo aberto: escolher o aluno e criar o rascunho (como «Usar» nos Modelos). */
export function UseModelSheet({ programId, name, students, disabledReason }: { programId: string; name: string; students: PickerStudent[]; disabledReason: string | null }) {
  const t = useTranslations('coach.programsHome');
  const tv = useTranslations('coach.programView');
  const te = useTranslations();
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-body-cta mg-cprogram__cta">
      {disabledReason && <p className="mg-cprogram__why">{disabledReason}</p>}
      <Button className="mg-btn--body" disabled={!!disabledReason || !students.length} onClick={() => ref.current?.showModal()}>
        {tv('useWithStudent')}
      </Button>
      <dialog ref={ref} className="mg-body-sheet" aria-labelledby={`use-${programId}`} onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="mg-sheet-head">
          <h2 id={`use-${programId}`} className="mg-body-sheet__title">
            {t('useTitle', { name })}
          </h2>
          <button type="button" className="mg-sheet-head__close" aria-label={t('close')} onClick={() => ref.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <p className="mg-coach-hint">{t('useHint')}</p>
        <StudentPicker
          students={students}
          disabled={pending}
          onPick={(s) =>
            start(async () => {
              const res = await assignLibraryProgram(programId, s.id);
              if (!res.ok) return setError(te(res.error));
              router.push(`/programs/${res.data.programId}`);
            })
          }
        />
        {pending && <p className="mg-coach-hint" role="status">{t('creating')}</p>}
        {error && (
          <p className="mg-form__status mg-form__status--error" role="alert">
            {error}
          </p>
        )}
      </dialog>
    </div>
  );
}
