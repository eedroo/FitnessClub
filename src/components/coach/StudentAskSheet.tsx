'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { BellRing, CalendarCheck, Camera, ClipboardList, HeartPulse, Send, X, type LucideIcon } from 'lucide-react';
import Link from '@/components/ui/Link';
import { askNextWeekDays, remindStudent, requestAnamnesisUpdate, requestProgressPhoto } from '@/actions/coach';

type Ask = 'remind' | 'days' | 'photo' | 'anamnesis';
export interface AskRow {
  sub: string;
  /** R60: título próprio (os dias: «desta semana» ao domingo e à segunda, «da próxima semana» no resto). */
  title?: string;
  /** Sem ação agora (ex.: já treinou hoje, lembretes silenciados). */
  disabled?: boolean;
}

/**
 * R58 — «Pedir» na ficha: junta o que se pede ao aluno (lembrar de treinar, dias da próxima semana, foto, formulário e
 * atualizar a anamnese). Cada linha diz quando foi pedido pela última vez. A foto só aparece com o consentimento de
 * saúde. Fecha com Escape.
 */
export function StudentAskSheet({ studentId, name, rows, formHref, formSub }: { studentId: string; name: string; rows: Partial<Record<Ask, AskRow>>; formHref: string; formSub: string }) {
  const t = useTranslations('coach.ask');
  const te = useTranslations();
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [done, setDone] = useState<Partial<Record<Ask, string>>>({});
  const [pending, start] = useTransition();
  const close = () => ref.current?.close();
  const run = (k: Ask) =>
    start(async () => {
      const res =
        k === 'remind' ? await remindStudent(studentId) : k === 'days' ? await askNextWeekDays(studentId, 'auto') : k === 'photo' ? await requestProgressPhoto(studentId) : await requestAnamnesisUpdate(studentId);
      setDone((d) => ({ ...d, [k]: res.ok ? t('sent') : te(res.error) }));
      router.refresh();
    });
  const row = (k: Ask, Icon: LucideIcon) => {
    const r = rows[k];
    if (!r) return null;
    return (
      <button type="button" className="mg-tools__row" disabled={pending || r.disabled || !!done[k]} onClick={() => run(k)}>
        <span className="mg-tools__icon" aria-hidden="true">
          <Icon size={20} strokeWidth={1.75} />
        </span>
        <span className="mg-tools__text">
          <span className="mg-tools__title">{r.title ?? t(`${k}.title`)}</span>
          <span className="mg-tools__hint" role={done[k] ? 'status' : undefined}>
            {done[k] ?? r.sub}
          </span>
        </span>
      </button>
    );
  };
  return (
    <>
      <button type="button" className="mg-btn mg-btn--ghost mg-student-head__btn" onClick={() => ref.current?.showModal()}>
        <Send size={18} aria-hidden="true" />
        {t('open')}
      </button>
      <dialog ref={ref} className="mg-body-sheet" aria-labelledby="ask-sheet-title" onClick={(e) => e.target === ref.current && close()}>
        <div className="mg-sheet-head">
          <h2 id="ask-sheet-title" className="mg-body-sheet__title">
            {t('title', { name })}
          </h2>
          <button type="button" className="mg-sheet-head__close" aria-label={t('close')} onClick={close}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="mg-tools">
          {row('remind', BellRing)}
          {row('days', CalendarCheck)}
          {row('photo', Camera)}
          <Link href={formHref} className="mg-tools__row" onClick={close}>
            <span className="mg-tools__icon" aria-hidden="true">
              <ClipboardList size={20} strokeWidth={1.75} />
            </span>
            <span className="mg-tools__text">
              <span className="mg-tools__title">{t('form.title')}</span>
              <span className="mg-tools__hint">{formSub}</span>
            </span>
          </Link>
          {row('anamnesis', HeartPulse)}
        </div>
      </dialog>
    </>
  );
}
