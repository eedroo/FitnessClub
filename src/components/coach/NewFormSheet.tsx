'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronRight, ClipboardList, FilePlus2, Plus, X } from 'lucide-react';
import { createCoachForm } from '@/actions/coach-forms';

/** R63 — O «+» de Formulários: começar do modelo base ou em branco (abre o editor do formulário criado). */
export function NewFormSheet({ variant }: { variant: 'header' | 'block' }) {
  const t = useTranslations('coach.programsHome');
  const te = useTranslations();
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const create = (mode: 'base' | 'blank') =>
    start(async () => {
      const res = await createCoachForm(mode);
      if (!res.ok) return setError(te(res.error));
      router.push(`/coach/forms/${res.data.id}`);
    });
  const open = () => {
    setError(null);
    ref.current?.showModal();
  };
  const option = (mode: 'base' | 'blank') => (
    <li>
      <button type="button" className="mg-cprog-sheet__option" disabled={pending} onClick={() => create(mode)}>
        {mode === 'base' ? <ClipboardList size={22} aria-hidden="true" className="mg-cprog-sheet__icon" /> : <FilePlus2 size={22} aria-hidden="true" className="mg-cprog-sheet__icon" />}
        <span className="mg-cprog__text">
          <span className="mg-cprog__name">{t(mode === 'base' ? 'fromBase' : 'fromBlank')}</span>
          <span className="mg-cprog__meta">{t(mode === 'base' ? 'fromBaseMeta' : 'fromBlankMeta')}</span>
        </span>
        <ChevronRight size={18} aria-hidden="true" className="mg-cprog__chevron" />
      </button>
    </li>
  );
  return (
    <>
      {variant === 'header' ? (
        <button type="button" className="mg-body-header__icon mg-header-plus" aria-label={t('newForm')} onClick={open}>
          <Plus size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : (
        <button type="button" className="mg-btn mg-btn--ghost mg-cprog__more" onClick={open}>
          <Plus size={18} aria-hidden="true" /> {t('newForm')}
        </button>
      )}
      <dialog ref={ref} className="mg-body-sheet" aria-labelledby={`new-form-${variant}`} onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="mg-sheet-head">
          <h2 id={`new-form-${variant}`} className="mg-body-sheet__title">
            {t('newForm')}
          </h2>
          <button type="button" className="mg-sheet-head__close" aria-label={t('close')} onClick={() => ref.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <ul className="mg-cprog-sheet__options">
          {option('base')}
          {option('blank')}
        </ul>
        {pending && <p className="mg-coach-hint" role="status">{t('creating')}</p>}
        {error && (
          <p className="mg-form__status mg-form__status--error" role="alert">
            {error}
          </p>
        )}
      </dialog>
    </>
  );
}
