'use client';

import { useRef } from 'react';
import Link from '@/components/ui/Link';
import { useTranslations } from 'next-intl';
import { Layers, Play, Plus, Waves } from 'lucide-react';
import { StartSessionButton } from '@/components/body/StartSessionButton';
import { NEW_PROGRAM_EVENT } from './ProgramStartSheet';

/** R50 — «+» do topo de Treinos: folha com novo programa, treino livre e registar atividade. */
export function ProgramsCreateSheet({ newHint }: { /** R74: só fala do que a pessoa pode usar. */ newHint?: string }) {
  const t = useTranslations('fitness.programsHome');
  const tf = useTranslations('fitness');
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" className="mg-body-header__icon mg-header-plus" aria-label={t('create')} onClick={() => ref.current?.showModal()}>
        <Plus size={24} strokeWidth={2} aria-hidden="true" />
      </button>
      <dialog ref={ref} className="mg-body-sheet" aria-labelledby="create-sheet-title" onClick={(e) => e.target === ref.current && close()}>
        <h2 id="create-sheet-title" className="mg-body-sheet__title">
          {t('create')}
        </h2>
        <div className="mg-tools">
          <a
            href="#novo-programa"
            className="mg-tools__row"
            onClick={(e) => {
              e.preventDefault();
              close();
              window.dispatchEvent(new Event(NEW_PROGRAM_EVENT));
            }}
          >
            <span className="mg-tools__icon" aria-hidden="true">
              <Layers size={20} strokeWidth={1.75} />
            </span>
            <span className="mg-tools__text">
              <span className="mg-tools__title">{tf('programs.new')}</span>
              <span className="mg-tools__hint">{newHint ?? t('newHint')}</span>
            </span>
          </a>
          <StartSessionButton
            workoutId={null}
            label={tf('home.freeWorkout')}
            row={{
              className: 'mg-tools__row',
              children: (
                <>
                  <span className="mg-tools__icon" aria-hidden="true">
                    <Play size={20} strokeWidth={1.75} />
                  </span>
                  <span className="mg-tools__text">
                    <span className="mg-tools__title">{tf('home.freeWorkout')}</span>
                    <span className="mg-tools__hint">{t('freeHint')}</span>
                  </span>
                </>
              ),
            }}
          />
          <Link href="/activities/new" className="mg-tools__row">
            <span className="mg-tools__icon" aria-hidden="true">
              <Waves size={20} strokeWidth={1.75} />
            </span>
            <span className="mg-tools__text">
              <span className="mg-tools__title">{t('activity')}</span>
              <span className="mg-tools__hint">{t('activityHint')}</span>
            </span>
          </Link>
        </div>
        <button type="button" className="mg-btn mg-btn--ghost mg-btn--block" onClick={close}>
          {t('close')}
        </button>
      </dialog>
    </>
  );
}
