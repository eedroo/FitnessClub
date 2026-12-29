'use client';

import { useState, useTransition } from 'react';
import Link from '@/components/ui/Link';
import { useTranslations } from 'next-intl';
import { saveCoachGallery } from '@/actions/coach';
import { PhotoPicker } from '@/components/social/PhotoPicker';
import { Button } from '@/components/ui/Button';
import { MAX_POST_IMAGES } from '@/lib/media/blob';

/** Definições › Coach: galeria do perfil (até 4 fotos, plano pago) e o atalho «Ver o meu perfil de coach». */
export function CoachGalleryForm({ userId, paid, initial }: { userId: string; paid: boolean; initial: string[] }) {
  const t = useTranslations('coach.gallery');
  const te = useTranslations();
  const [urls, setUrls] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mg-coach-gallery">
      <h3 className="mg-body-section-title">
        {t('title')}
        {paid && <span className="mg-coach-gallery__count mg-num"> · {t('count', { n: urls.length, max: MAX_POST_IMAGES })}</span>}
      </h3>
      {paid ? (
        <>
          <p className="mg-coach-hint">{t('hint')}</p>
          <PhotoPicker userId={userId} value={urls} onChange={setUrls} onBusy={setBusy} />
          <Button
            variant="ghost"
            loading={pending}
            disabled={busy}
            onClick={() =>
              start(async () => {
                const res = await saveCoachGallery(urls);
                setStatus(res.ok ? { ok: true, text: te('common.saved') } : { ok: false, text: te(res.error) });
              })
            }
          >
            {t('save')}
          </Button>
          {status && (
            <p className={`mg-form__status${status.ok ? '' : ' mg-form__status--error'}`} role={status.ok ? 'status' : 'alert'}>
              {status.text}
            </p>
          )}
        </>
      ) : (
        <p className="mg-coach-hint">{t('paidOnly')}</p>
      )}
      <Link href={`/coaches/${userId}`} className="mg-btn mg-btn--subtle">
        {t('view')}
      </Link>
    </div>
  );
}
