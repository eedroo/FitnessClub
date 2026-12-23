'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MoreHorizontal } from 'lucide-react';
import { blockUser, removeFriend } from '@/actions/social';
import type { Relationship } from '@/lib/social/rules';
import { ReportDialog } from './ReportDialog';

/**
 * R48 — «Mais opções» no topo do perfil de outra pessoa: só remover amigo, bloquear e denunciar. Os botões de
 * adicionar, cancelar, aceitar, recusar e desbloquear ficam à vista no perfil (`ProfileActions`).
 */
export function ProfileMenu({ userId, rel }: { userId: string; rel: Relationship }) {
  const t = useTranslations('social.profile');
  const te = useTranslations();
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (rel === 'self') return null;
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, confirm: string) =>
    start(async () => {
      if (!window.confirm(confirm)) return;
      const res = await fn();
      if (!res.ok && res.error) return setError(te(res.error));
      ref.current?.close();
      router.refresh();
    });
  return (
    <>
      <button type="button" className="mg-body-header__icon" aria-label={t('more')} onClick={() => ref.current?.showModal()}>
        <MoreHorizontal size={22} aria-hidden="true" />
      </button>
      <dialog ref={ref} className="mg-body-sheet" aria-labelledby="profile-menu-title" onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <h2 id="profile-menu-title" className="mg-body-sheet__title">
          {t('more')}
        </h2>
        <div className="mg-profile-menu">
          {rel === 'friends' && (
            <button type="button" className="mg-profile-menu__item" disabled={pending} onClick={() => run(() => removeFriend(userId), t('removeConfirm'))}>
              {t('remove')}
            </button>
          )}
          {rel !== 'blocked' && (
            <button type="button" className="mg-profile-menu__item mg-profile-menu__item--danger" disabled={pending} onClick={() => run(() => blockUser(userId, true), t('blockConfirm'))}>
              {t('block')}
            </button>
          )}
          <button
            type="button"
            className="mg-profile-menu__item mg-profile-menu__item--danger"
            disabled={pending}
            onClick={() => {
              ref.current?.close();
              setReporting(true);
            }}
          >
            {t('report')}
          </button>
          <button type="button" className="mg-profile-menu__item" onClick={() => ref.current?.close()}>
            {t('close')}
          </button>
        </div>
        {error && (
          <p className="mg-set-input__error" role="alert">
            {error}
          </p>
        )}
      </dialog>
      {reporting && <ReportDialog target="USER" targetId={userId} onClose={() => setReporting(false)} />}
    </>
  );
}
