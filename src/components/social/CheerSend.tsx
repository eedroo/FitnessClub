'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { sendCheer } from '@/actions/social';
import { Avatar } from '@/components/social/Avatar';
import { Button } from '@/components/ui/Button';

const CONFETTI = 32;

/**
 * Dar os parabéns a um amigo (aberto pelo aviso «Fulana treinou»): ao abrir, envia os parabéns (uma vez por treino) e
 * mostra confetes, com o XP que o amigo ganhou. Sem empurrar para treinar agora: só ver o perfil ou fechar.
 */
export function CheerSend({
  sessionId,
  friend,
  already,
  xp,
}: {
  sessionId: string;
  friend: { name: string; handle: string; avatarUrl: string | null };
  already: boolean;
  xp: number;
}) {
  const t = useTranslations('social.cheer');
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const sent = useRef(false);
  const [state, setState] = useState<'sending' | 'sent' | 'already' | 'error'>(already ? 'already' : 'sending');

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    if (already || sent.current) return;
    sent.current = true;
    void sendCheer(sessionId)
      .then((r) => setState(r.ok ? (r.status ?? 'sent') : 'error'))
      .catch(() => setState('error'));
  }, [already, sessionId]);

  const go = (href: string) => {
    ref.current?.close();
    router.replace(href);
  };
  const party = state === 'sending' || state === 'sent';

  return (
    <dialog ref={ref} className="mg-celebrate mg-cheer" onCancel={() => go('/feed')} aria-labelledby="cheer-title" aria-busy={state === 'sending'}>
      {party && (
        <div className="mg-celebrate__confetti" aria-hidden="true">
          {Array.from({ length: CONFETTI }, (_, k) => (
            <span key={k} className={`mg-celebrate__bit mg-celebrate__bit--${k % 4}`} style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 8) * 0.07}s` }} />
          ))}
        </div>
      )}
      <p className="mg-celebrate__kicker">{t('kicker')}</p>
      <span className="mg-cheer__avatar">
        <Avatar name={friend.name} url={friend.avatarUrl} size={112} />
        <span className="mg-cheer__emoji" aria-hidden="true">
          🎉
        </span>
      </span>
      <h2 id="cheer-title" className="mg-celebrate__title">
        {state === 'already' ? t('alreadyTitle') : state === 'error' ? t('errorTitle') : t('title')}
      </h2>
      <p className="mg-celebrate__text">
        {state === 'already' ? t('alreadyText', { name: friend.name }) : state === 'error' ? t('errorText') : t('text', { name: friend.name, xp })}
      </p>
      <div className="mg-celebrate__actions">
        <Button onClick={() => go('/feed')}>{t('close')}</Button>
        <Button variant="ghost" onClick={() => go(`/u/${friend.handle}`)}>
          {t('profile', { name: friend.name })}
        </Button>
      </div>
    </dialog>
  );
}
