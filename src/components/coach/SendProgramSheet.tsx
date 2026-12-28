'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Send, X } from 'lucide-react';
import { sendProgram } from '@/actions/coach';
import { REVIEW_DEFAULT } from '@/lib/coach/review';
import { Button } from '@/components/ui/Button';

/**
 * R63 — Botão fixo «Enviar a {aluno}» / «Enviar atualização» e a folha Enviar: 2, 4, 6, 8 ou 12 semanas, ou sem
 * prazo (4 já escolhidas), com a data calculada no fuso do aluno. Uma atualização só pede o prazo se o anterior já
 * chegou (R54/R56); senão a folha só confirma o envio. Sem treinos com exercícios, o botão fica desligado com o motivo.
 */
export function SendProgramSheet(props: {
  programId: string;
  draft: boolean;
  /** Pede o prazo (rascunho, ou prazo anterior vencido). */
  asksDeadline: boolean;
  name: string;
  /** Datas de revisão já calculadas no fuso do aluno, por nº de semanas. */
  dates: { weeks: number; label: string }[];
  /** Prazo atual, numa atualização que não o pede. */
  currentLabel: string | null;
  disabledReason: string | null;
}) {
  const t = useTranslations('coach.programView');
  const te = useTranslations();
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [weeks, setWeeks] = useState<number | null>(REVIEW_DEFAULT);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const label = props.draft ? t('sendTo', { name: props.name }) : t('sendUpdate');
  const picked = props.dates.find((d) => d.weeks === weeks)?.label ?? null;
  const send = () =>
    start(async () => {
      const res = await (props.asksDeadline ? sendProgram(props.programId, weeks) : sendProgram(props.programId));
      if (!res.ok) return setError(te(res.error));
      ref.current?.close();
      setDone(props.draft ? t('sentOk', { name: props.name }) : t('updatedOk', { name: props.name }));
      router.refresh();
    });
  return (
    <div className="mg-body-cta mg-cprogram__cta">
      {props.disabledReason && <p className="mg-cprogram__why">{props.disabledReason}</p>}
      {done && (
        <p className="mg-form__status mg-form__status--ok" role="status">
          {done}
        </p>
      )}
      <Button
        className="mg-btn--body"
        disabled={!!props.disabledReason}
        onClick={() => {
          setError(null);
          setWeeks(REVIEW_DEFAULT);
          ref.current?.showModal();
        }}
      >
        <Send size={18} aria-hidden="true" /> {label}
      </Button>
      <dialog ref={ref} className="mg-body-sheet" aria-labelledby={`send-${props.programId}`} onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="mg-sheet-head">
          <h2 id={`send-${props.programId}`} className="mg-body-sheet__title">
            {label}
          </h2>
          <button type="button" className="mg-sheet-head__close" aria-label={t('close')} onClick={() => ref.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {props.asksDeadline ? (
          <>
            <div>
              <p className="mg-cprogram__sheet-title">{t('reviewIn')}</p>
              <p className="mg-coach-hint">{t('reviewInHint', { name: props.name })}</p>
            </div>
            <div className="mg-cprogram__chips" role="group" aria-label={t('reviewIn')}>
              {props.dates.map((d) => (
                <button key={d.weeks} type="button" className={weeks === d.weeks ? 'mg-coach-chips__chip mg-coach-chips__chip--on' : 'mg-coach-chips__chip'} aria-pressed={weeks === d.weeks} onClick={() => setWeeks(d.weeks)}>
                  {t('weeks', { n: d.weeks })}
                </button>
              ))}
              <button type="button" className={weeks === null ? 'mg-coach-chips__chip mg-coach-chips__chip--on' : 'mg-coach-chips__chip'} aria-pressed={weeks === null} onClick={() => setWeeks(null)}>
                {t('noDeadline')}
              </button>
            </div>
            <p className="mg-cprogram__when" aria-live="polite">
              {picked ? t('reviewOnNotify', { date: picked, name: props.name }) : t('noDeadlineNotify', { name: props.name })}
            </p>
          </>
        ) : (
          <p className="mg-cprogram__when">{t('updateNotify', { name: props.name, deadline: props.currentLabel ?? t('noDeadlineShort') })}</p>
        )}
        <Button className="mg-btn--body" loading={pending} onClick={send}>
          <Send size={18} aria-hidden="true" /> {props.draft ? t('sendProgram') : t('sendUpdate')}
        </Button>
        {error && (
          <p className="mg-form__status mg-form__status--error" role="alert">
            {error}
          </p>
        )}
      </dialog>
    </div>
  );
}
