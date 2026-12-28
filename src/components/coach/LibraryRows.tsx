'use client';

import Link from '@/components/ui/Link';
import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Plus, X } from 'lucide-react';
import { assignLibraryProgram, createLibraryProgram, setLibraryLevel } from '@/actions/coach';
import { archiveProgram } from '@/actions/fitness';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/Button';
import { StudentPicker, type PickerStudent } from './StudentPicker';

export const LIBRARY_LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const;

export interface LibraryModel {
  id: string;
  name: string;
  level: string | null;
  workouts: number;
  exercises: number;
  usable: boolean;
}

/**
 * R62 — Modelos do coach por nível: tocar abre o modelo; «Usar» escolhe o aluno numa folha (com procura) e cria o
 * rascunho; no «…», editar, mudar o nível e arquivar (com confirmação). Um modelo sem treinos não se usa e diz porquê.
 * No grátis, «Usados X de Y» e, no limite, o aviso em vez de «Novo modelo».
 */
export function LibraryRows({ rows, students, used, max }: { rows: LibraryModel[]; students: PickerStudent[]; used: number; max: number | null }) {
  const t = useTranslations('coach.programsHome');
  const tl = useTranslations('fitness.profile.levels');
  const te = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<LibraryModel | null>(null);
  const [name, setName] = useState('');
  const [level, setLevel] = useState<string>('BEGINNER');
  const useRef_ = useRef<HTMLDialogElement>(null);
  const levelRef = useRef<HTMLDialogElement>(null);
  const newRef = useRef<HTMLDialogElement>(null);
  const full = max !== null && used >= max;

  const openUse = (r: LibraryModel) => {
    setCurrent(r);
    setError(null);
    useRef_.current?.showModal();
  };
  const openLevel = (r: LibraryModel) => {
    setCurrent(r);
    setError(null);
    levelRef.current?.showModal();
  };
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return setError(te(res.error ?? 'common.errors.generic'));
      after();
    });
  const sheetHead = (id: string, title: string, ref: React.RefObject<HTMLDialogElement>) => (
    <div className="mg-sheet-head">
      <h2 id={id} className="mg-body-sheet__title">
        {title}
      </h2>
      <button type="button" className="mg-sheet-head__close" aria-label={t('close')} onClick={() => ref.current?.close()}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>
  );
  const errorLine = error && (
    <p className="mg-form__status mg-form__status--error" role="alert">
      {error}
    </p>
  );

  return (
    <>
      <p className="mg-coach-hint mg-cprog__intro">{t('libraryIntro')}</p>
      {LIBRARY_LEVELS.map((lv) => {
        const list = rows.filter((r) => (r.level ?? 'BEGINNER') === lv);
        if (!list.length) return null;
        return (
          <section key={lv} className="mg-todo-group" aria-labelledby={`lib-${lv}`}>
            <h2 id={`lib-${lv}`} className="mg-todo-group__title">
              {tl(`${lv}.name`)}
            </h2>
            <ul className="mg-cprog__list">
              {list.map((r) => (
                <li key={r.id} className="mg-cprog__row">
                  <Link href={`/programs/${r.id}`} className="mg-cprog__link">
                    <span className="mg-cprog__text">
                      <span className="mg-cprog__name">{r.name}</span>
                      <span className="mg-cprog__meta">{r.usable ? t('libraryMeta', { w: r.workouts, e: r.exercises }) : t('emptyModel')}</span>
                    </span>
                  </Link>
                  <button type="button" className="mg-btn mg-btn--ghost mg-cprog__btn" disabled={!r.usable || !students.length} aria-label={t('useOf', { name: r.name })} onClick={() => openUse(r)}>
                    {t('use')}
                  </button>
                  <ActionMenu
                    variant="row"
                    label={t('optionsOf', { name: r.name })}
                    items={[
                      { key: 'edit', label: t('edit'), href: `/programs/${r.id}` },
                      { key: 'level', label: t('changeLevel'), onSelect: () => openLevel(r) },
                      { key: 'archive', label: t('archive'), danger: true, onSelect: () => confirm(t('archiveConfirm', { name: r.name })) && run(() => archiveProgram(r.id), () => router.refresh()) },
                    ]}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!rows.length && <p className="mg-coach-hint mg-todo-page__empty">{t('libraryEmpty')}</p>}
      {max !== null && <p className="mg-coach-hint mg-cprog__usage">{t('usage', { used, max })}</p>}
      {full ? (
        <p className="mg-coach-status mg-coach-status--pending mg-cprog__full">{t('libraryFull')}</p>
      ) : (
        <button
          type="button"
          className="mg-btn mg-btn--ghost mg-cprog__more"
          onClick={() => {
            setError(null);
            newRef.current?.showModal();
          }}
        >
          <Plus size={18} aria-hidden="true" /> {t('newLibrary')}
        </button>
      )}
      {errorLine && !current && errorLine}

      <dialog ref={useRef_} className="mg-body-sheet" aria-labelledby="use-model-title" onClick={(e) => e.target === useRef_.current && useRef_.current?.close()}>
        {sheetHead('use-model-title', t('useTitle', { name: current?.name ?? '' }), useRef_)}
        <p className="mg-coach-hint">{t('useHint')}</p>
        {current && <StudentPicker students={students} disabled={pending} onPick={(s) => run(() => assignLibraryProgram(current.id, s.id).then((r) => (r.ok ? (router.push(`/programs/${r.data.programId}`), r) : r)), () => undefined)} />}
        {pending && <p className="mg-coach-hint" role="status">{t('creating')}</p>}
        {errorLine}
      </dialog>

      <dialog ref={levelRef} className="mg-body-sheet" aria-labelledby="level-model-title" onClick={(e) => e.target === levelRef.current && levelRef.current?.close()}>
        {sheetHead('level-model-title', t('levelTitle', { name: current?.name ?? '' }), levelRef)}
        <ul className="mg-cprog-sheet__options">
          {LIBRARY_LEVELS.map((lv) => (
            <li key={lv}>
              <button
                type="button"
                className="mg-cprog-sheet__option"
                aria-pressed={(current?.level ?? 'BEGINNER') === lv}
                disabled={pending}
                onClick={() =>
                  current &&
                  run(
                    () => setLibraryLevel(current.id, lv),
                    () => {
                      levelRef.current?.close();
                      router.refresh();
                    },
                  )
                }
              >
                <span className="mg-cprog__text">
                  <span className="mg-cprog__name">{tl(`${lv}.name`)}</span>
                </span>
                {(current?.level ?? 'BEGINNER') === lv && <span className="mg-cprog__meta">{t('currentLevel')}</span>}
              </button>
            </li>
          ))}
        </ul>
        {errorLine}
      </dialog>

      <dialog ref={newRef} className="mg-body-sheet" aria-labelledby="new-model-title" onClick={(e) => e.target === newRef.current && newRef.current?.close()}>
        {sheetHead('new-model-title', t('newLibrary'), newRef)}
        <form
          className="mg-cprog-sheet__form"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => createLibraryProgram(name, level).then((r) => (r.ok ? (router.push(`/programs/${r.data.programId}`), r) : r)),
              () => undefined,
            );
          }}
        >
          <label className="mg-field">
            <span className="mg-field__label">{t('modelName')}</span>
            <input className="mg-input" value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
          </label>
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
          <Button type="submit" className="mg-btn--body" loading={pending} disabled={!name.trim()}>
            {t('createModel')}
          </Button>
          {errorLine}
        </form>
      </dialog>
    </>
  );
}
