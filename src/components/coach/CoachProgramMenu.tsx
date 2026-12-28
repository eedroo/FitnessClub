'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { discardDraft, regenerateDraft, saveToLibrary, setProgramReview } from '@/actions/coach';
import { archiveProgram } from '@/actions/fitness';
import { leaveDeleted } from '@/lib/go-back';
import { REVIEW_DEFAULT } from '@/lib/coach/review';
import type { CoachProgramAction } from '@/lib/coach/program-view';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/Button';
import { LIBRARY_LEVELS } from './LibraryRows';

/**
 * R63 — «…» do programa aberto pelo coach: só as ações possíveis no estado (`coachProgramActions`). Editar e
 * reordenar abrem o mesmo endereço com `?edit=1` / `?reorder=1`; o prazo e os modelos abrem uma folha; pedir outro à
 * IA e apagar o rascunho pedem confirmação.
 */
export function CoachProgramMenu(props: {
  programId: string;
  studentId: string | null;
  name: string;
  actions: CoachProgramAction[];
  base: string;
  /** Sem quota de IA: «Pedir outro à IA» fica visível mas desligado, com o motivo. */
  aiBlocked: string | null;
  dates: { weeks: number; label: string }[];
}) {
  const t = useTranslations('coach.programView');
  const tl = useTranslations('fitness.profile.levels');
  const te = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [weeks, setWeeks] = useState<number | null>(REVIEW_DEFAULT);
  const [level, setLevel] = useState<string>('BEGINNER');
  const deadlineRef = useRef<HTMLDialogElement>(null);
  const libraryRef = useRef<HTMLDialogElement>(null);
  const back = props.studentId ? `/coach/students/${props.studentId}` : '/coach/programs?view=library';
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        const text = te(res.error ?? 'common.errors.generic');
        // Fora das folhas (pedir outro à IA, apagar, arquivar), o erro aparece num alerta: o menu fica no topo.
        if (!deadlineRef.current?.open && !libraryRef.current?.open) return window.alert(text);
        return setMsg({ ok: false, text });
      }
      after();
    });
  const open = (ref: React.RefObject<HTMLDialogElement>) => {
    setMsg(null);
    ref.current?.showModal();
  };
  const label: Record<CoachProgramAction, string> = {
    edit: t('menu.edit'),
    reorder: t('menu.reorder'),
    deadline: t('menu.deadline'),
    saveLibrary: t('menu.saveLibrary'),
    regenerate: t('menu.regenerate'),
    discard: t('menu.discard'),
    archive: t('menu.archive'),
  };
  const head = (id: string, title: string, ref: React.RefObject<HTMLDialogElement>) => (
    <div className="mg-sheet-head">
      <h2 id={id} className="mg-body-sheet__title">
        {title}
      </h2>
      <button type="button" className="mg-sheet-head__close" aria-label={t('close')} onClick={() => ref.current?.close()}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>
  );
  const status = msg && (
    <p className={msg.ok ? 'mg-form__status mg-form__status--ok' : 'mg-form__status mg-form__status--error'} role={msg.ok ? 'status' : 'alert'}>
      {msg.text}
    </p>
  );
  return (
    <>
      <ActionMenu
        label={t('menu.label')}
        items={props.actions.map((a) => {
          if (a === 'edit' || a === 'reorder') return { key: a, label: label[a], href: `${props.base}?${a}=1` };
          if (a === 'deadline') return { key: a, label: label[a], onSelect: () => open(deadlineRef) };
          if (a === 'saveLibrary') return { key: a, label: label[a], onSelect: () => open(libraryRef) };
          if (a === 'regenerate')
            return {
              key: a,
              label: label[a],
              disabled: !!props.aiBlocked,
              hint: props.aiBlocked ?? undefined,
              onSelect: () => window.confirm(t('regenerateConfirm')) && run(() => regenerateDraft(props.programId), () => leaveDeleted(router, props.base, back)),
            };
          if (a === 'discard')
            return { key: a, label: label[a], danger: true, onSelect: () => window.confirm(t('discardConfirm')) && run(() => discardDraft(props.programId), () => leaveDeleted(router, props.base, back)) };
          return { key: a, label: label[a], danger: true, onSelect: () => window.confirm(t('archiveConfirm', { name: props.name })) && run(() => archiveProgram(props.programId), () => leaveDeleted(router, props.base, back)) };
        })}
      />

      <dialog ref={deadlineRef} className="mg-body-sheet" aria-labelledby="deadline-title" onClick={(e) => e.target === deadlineRef.current && deadlineRef.current?.close()}>
        {head('deadline-title', t('menu.deadline'), deadlineRef)}
        <p className="mg-coach-hint">{t('deadlineHint')}</p>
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
          {props.dates.find((d) => d.weeks === weeks) ? t('reviewOn', { date: props.dates.find((d) => d.weeks === weeks)!.label }) : t('noDeadlineShort')}
        </p>
        <Button
          className="mg-btn--body"
          loading={pending}
          onClick={() =>
            run(
              () => setProgramReview(props.programId, weeks),
              () => {
                deadlineRef.current?.close();
                router.refresh();
              },
            )
          }
        >
          {t('saveDeadline')}
        </Button>
        {status}
      </dialog>

      <dialog ref={libraryRef} className="mg-body-sheet" aria-labelledby="save-lib-title" onClick={(e) => e.target === libraryRef.current && libraryRef.current?.close()}>
        {head('save-lib-title', t('menu.saveLibrary'), libraryRef)}
        <p className="mg-coach-hint">{t('saveLibraryHint')}</p>
        <label className="mg-field">
          <span className="mg-field__label">{t('level')}</span>
          <select className="mg-input" value={level} onChange={(e) => setLevel(e.target.value)}>
            {LIBRARY_LEVELS.map((lv) => (
              <option key={lv} value={lv}>
                {tl(`${lv}.name`)}
              </option>
            ))}
          </select>
        </label>
        <Button className="mg-btn--body" loading={pending} onClick={() => run(() => saveToLibrary(props.programId, level), () => setMsg({ ok: true, text: t('savedLibrary') }))}>
          {t('saveLibraryButton')}
        </Button>
        {status}
      </dialog>
    </>
  );
}
