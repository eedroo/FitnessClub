'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, FilePlus2, LayoutTemplate, Plus, Sparkles, X } from 'lucide-react';
import { assignLibraryProgram, coachNewProgram } from '@/actions/coach';
import { Button } from '@/components/ui/Button';
import { StudentPicker, type PickerStudent } from './StudentPicker';

export interface NewProgramAi {
  available: boolean;
  allowed: boolean;
  limit: number;
  /** Alunos para quem a IA já está a preparar um programa. */
  busy: string[];
}

type Step = 'student' | 'options' | 'models';

/**
 * R63 — Folha «Novo programa» (o «+» de Dos alunos e o «Criar» de quem pediu): primeiro o aluno (já escolhido quando
 * vem do «Criar»), depois Preparar com IA, Usar um modelo ou Começar do zero. Só aparece o que o coach pode usar; sem
 * quota de IA, a linha fica visível mas desligada, com o motivo. A IA abre o briefing de sempre.
 */
export function NewProgramSheet(props: {
  students: PickerStudent[];
  preset?: PickerStudent;
  variant: 'header' | 'row';
  ai: NewProgramAi;
  library: { id: string; name: string; usable: boolean }[];
  builtIns: { id: string; name: string }[];
}) {
  const t = useTranslations('coach.programsHome');
  const te = useTranslations();
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [student, setStudent] = useState<PickerStudent | null>(props.preset ?? null);
  const [step, setStep] = useState<Step>(props.preset ? 'options' : 'student');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const open = () => {
    setStudent(props.preset ?? null);
    setStep(props.preset ? 'options' : 'student');
    setError(null);
    ref.current?.showModal();
  };
  const close = () => ref.current?.close();
  const go = (fn: () => Promise<{ ok: true; data: { programId: string | null } } | { ok: false; error: string }>) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return setError(te(res.error));
      if (res.data.programId) router.push(`/programs/${res.data.programId}`);
    });
  const usable = props.library.filter((l) => l.usable).length;
  const hasModels = props.library.length + props.builtIns.length > 0;
  const aiReason = !props.ai.available ? t('aiOff') : student && props.ai.busy.includes(student.id) ? t('aiBusy') : !props.ai.allowed ? t('aiNoQuota', { limit: props.ai.limit }) : null;
  const titleId = `new-program-${props.preset?.id ?? 'any'}`;

  return (
    <>
      {props.variant === 'header' ? (
        <button type="button" className="mg-body-header__icon mg-header-plus" aria-label={t('newProgram')} onClick={open}>
          <Plus size={22} strokeWidth={2} aria-hidden="true" />
        </button>
      ) : (
        <button type="button" className="mg-btn mg-btn--ghost mg-cprog__btn" aria-label={t('createFor', { name: props.preset?.name ?? '' })} onClick={open}>
          {t('create')}
        </button>
      )}
      <dialog ref={ref} className="mg-body-sheet" aria-labelledby={titleId} onClick={(e) => e.target === ref.current && close()}>
        <div className="mg-sheet-head">
          {step === 'models' ? (
            <button type="button" className="mg-sheet-head__close" aria-label={t('back')} onClick={() => setStep('options')}>
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
          ) : null}
          <h2 id={titleId} className="mg-body-sheet__title">
            {step === 'models' ? t('chooseModel') : t('newProgram')}
          </h2>
          <button type="button" className="mg-sheet-head__close" aria-label={t('close')} onClick={close}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {step === 'student' && (
          <>
            <p className="mg-coach-hint">{t('pickStudent')}</p>
            <StudentPicker
              students={props.students}
              onPick={(s) => {
                setStudent(s);
                setStep('options');
              }}
            />
          </>
        )}
        {step !== 'student' && student && (
          <div className="mg-cprog-sheet__for">
            <span>{t('forStudent', { name: student.name })}</span>
            <button type="button" className="mg-btn mg-btn--ghost mg-cprog__btn" onClick={() => setStep('student')} disabled={pending}>
              {t('change')}
            </button>
          </div>
        )}
        {step === 'options' && student && (
          <ul className="mg-cprog-sheet__options">
            <li>
              <button type="button" className="mg-cprog-sheet__option" disabled={!!aiReason || pending} onClick={() => router.push(`/coach/students/${student.id}/generate`)}>
                <Sparkles size={22} aria-hidden="true" className="mg-cprog-sheet__icon" />
                <span className="mg-cprog__text">
                  <span className="mg-cprog__name">{t('ai')}</span>
                  <span className="mg-cprog__meta">{aiReason ?? t('aiHint')}</span>
                </span>
                <ChevronRight size={18} aria-hidden="true" className="mg-cprog__chevron" />
              </button>
            </li>
            {hasModels && (
              <li>
                <button type="button" className="mg-cprog-sheet__option" disabled={pending} onClick={() => setStep('models')}>
                  <LayoutTemplate size={22} aria-hidden="true" className="mg-cprog-sheet__icon" />
                  <span className="mg-cprog__text">
                    <span className="mg-cprog__name">{t('model')}</span>
                    <span className="mg-cprog__meta">{props.library.length ? t('modelMeta', { n: usable }) : t('builtIn')}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="mg-cprog__chevron" />
                </button>
              </li>
            )}
            <li>
              <button type="button" className="mg-cprog-sheet__option" disabled={pending} onClick={() => go(() => coachNewProgram(student.id, 'blank'))}>
                <FilePlus2 size={22} aria-hidden="true" className="mg-cprog-sheet__icon" />
                <span className="mg-cprog__text">
                  <span className="mg-cprog__name">{t('blank')}</span>
                  <span className="mg-cprog__meta">{t('blankHint')}</span>
                </span>
                <ChevronRight size={18} aria-hidden="true" className="mg-cprog__chevron" />
              </button>
            </li>
          </ul>
        )}
        {step === 'models' && student && (
          <>
            {props.library.length > 0 && (
              <>
                <h3 className="mg-cprog-sheet__group">{t('mine')}</h3>
                <ul className="mg-cprog-sheet__options">
                  {props.library.map((l) => (
                    <li key={l.id}>
                      <button type="button" className="mg-cprog-sheet__option" disabled={!l.usable || pending} onClick={() => go(() => assignLibraryProgram(l.id, student.id))}>
                        <span className="mg-cprog__text">
                          <span className="mg-cprog__name">{l.name}</span>
                          {!l.usable && <span className="mg-cprog__meta">{t('emptyModel')}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {props.builtIns.length > 0 && (
              <>
                <h3 className="mg-cprog-sheet__group">{t('builtIn')}</h3>
                <ul className="mg-cprog-sheet__options">
                  {props.builtIns.map((b) => (
                    <li key={b.id}>
                      <button type="button" className="mg-cprog-sheet__option" disabled={pending} onClick={() => go(() => coachNewProgram(student.id, 'template', b.id))}>
                        <span className="mg-cprog__text">
                          <span className="mg-cprog__name">{b.name}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        {pending && <p className="mg-coach-hint" role="status">{t('creating')}</p>}
        {error && (
          <p className="mg-form__status mg-form__status--error" role="alert">
            {error}
          </p>
        )}
        {step === 'student' && <Button variant="ghost" onClick={close}>{t('close')}</Button>}
      </dialog>
    </>
  );
}
