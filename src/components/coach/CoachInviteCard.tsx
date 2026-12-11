'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Copy, Share2 } from 'lucide-react';
import { renewCoachInvite } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

/**
 * Convidar alunos: link e código reutilizáveis (até revogar). Bloqueado com mensagem clara se a verificação estiver
 * pendente ou recusada, ou se o plano estiver cheio.
 */
export function CoachInviteCard({ url, code, block, used, seats }: { url: string | null; code: string | null; block: string | null; used: number; seats: number }) {
  const t = useTranslations('coach.invite');
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="mg-form">
      <p className="mg-form__status">{t('seats', { used, seats })}</p>
      {block ? (
        <p className="mg-coach-status mg-coach-status--pending" role="status">
          {t(`blocked.${block}`)}
        </p>
      ) : (
        url &&
        code && (
          <>
            <div className="mg-coach-invite">
              <span className="mg-coach-invite__label">{t('code')}</span>
              <span className="mg-coach-invite__code">{code}</span>
              <span className="mg-coach-invite__url">{url}</span>
            </div>
            <div className="mg-form__row">
              <Button
                variant="ghost"
                onClick={async () => {
                  await navigator.clipboard?.writeText(url).catch(() => undefined);
                  setCopied(true);
                }}
              >
                <Copy size={16} aria-hidden="true" /> {copied ? t('copied') : t('copy')}
              </Button>
              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <Button variant="ghost" onClick={() => navigator.share({ title: t('shareTitle'), text: t('shareText', { code }), url }).catch(() => undefined)}>
                  <Share2 size={16} aria-hidden="true" /> {t('share')}
                </Button>
              )}
            </div>
          </>
        )
      )}
      <Button
        variant="subtle"
        loading={pending}
        onClick={() => {
          if (!window.confirm(t('renewConfirm'))) return;
          start(async () => {
            await renewCoachInvite();
            router.refresh();
          });
        }}
      >
        {t('renew')}
      </Button>
      <p className="mg-coach-hint">{t('hint')}</p>
    </div>
  );
}
