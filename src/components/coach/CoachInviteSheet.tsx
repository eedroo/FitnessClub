'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { UserPlus, X } from 'lucide-react';
import { CoachInviteCard } from './CoachInviteCard';

/** R58 — Botão de convidar no topo dos Alunos: folha com as vagas, o código, partilhar/copiar e criar um convite novo. Fecha com Escape. */
export function CoachInviteSheet(props: { url: string | null; code: string | null; block: string | null; used: number; seats: number }) {
  const t = useTranslations('coach.invite');
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" className="mg-body-header__icon mg-header-plus" aria-label={t('open')} data-tour="coach-invite" onClick={() => ref.current?.showModal()}>
        <UserPlus size={22} strokeWidth={2} aria-hidden="true" />
      </button>
      <dialog ref={ref} className="mg-body-sheet" aria-labelledby="invite-sheet-title" onClick={(e) => e.target === ref.current && close()}>
        <div className="mg-sheet-head">
          <h2 id="invite-sheet-title" className="mg-body-sheet__title">
            {t('sheetTitle')}
          </h2>
          <button type="button" className="mg-sheet-head__close" aria-label={t('close')} onClick={close}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <CoachInviteCard {...props} />
      </dialog>
    </>
  );
}
