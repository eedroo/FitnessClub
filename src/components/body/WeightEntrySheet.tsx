'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { goBack } from '@/lib/go-back';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { logWeight } from '@/actions/body';
import { addDays, type DateISO } from '@/lib/dates';
import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { uploadPrivate } from '@/lib/media/upload';

/**
 * "Novo registo": data (hoje por defeito), kg e, opcional, uma foto de acompanhamento (privada; o coach vê-a com o
 * consentimento de saúde). Abre sozinho com `?new=1` (lembrete de pesagem ou pedido de foto do coach).
 */
export function WeightEntrySheet({ today, autoOpen, lastKg, userId, photoHint }: { today: DateISO; autoOpen: boolean; lastKg: string; userId: string; photoHint?: string | null }) {
  const t = useTranslations('body.weight');
  const te = useTranslations();
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(autoOpen);
  const [date, setDate] = useState(today);
  const [kg, setKg] = useState(lastKg);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const save = () =>
    start(async () => {
      let up: { url: string; contentType: string; size: number } | null = null;
      if (photo) {
        try {
          up = await uploadPrivate(photo, 'PROGRESS', userId, 'progresso.jpg');
        } catch {
          return setError(t('photoFailed'));
        }
      }
      const res = await logWeight({ date, kg, photo: up });
      if (!res.ok) return setError(te(res.error));
      setError(null);
      setPhoto(null);
      setPreview(null);
      setOpen(false);
      // R49: aberto por um pedido (?new=1, p. ex. a foto pedida pelo coach no Hoje), volta para onde se estava.
      if (autoOpen) return goBack(router, '/weight');
      router.refresh();
    });

  return (
    <>
      <Button className="mg-btn--body" onClick={() => setOpen(true)}>
        {t('new')}
      </Button>
      <dialog ref={ref} className="mg-body-sheet mg-weight-entry" onClose={() => setOpen(false)} aria-labelledby="weight-entry-title">
        <h2 id="weight-entry-title" className="mg-body-sheet__title">
          {t('new')}
        </h2>
        <div className="mg-body-sheet__form">
          <label>
            {t('date')}
            <TextInput type="date" value={date} min={addDays(today, -365)} max={today} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            {t('kgLabel')}
            <TextInput
              className="mg-weight-entry__kg"
              inputMode="decimal"
              autoComplete="off"
              value={kg}
              placeholder="0,0"
              onChange={(e) => setKg(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7))}
              autoFocus
            />
          </label>
          {photoHint && <p className="mg-coach-hint">{photoHint}</p>}
          <label className="mg-weight-entry__photo">
            {t('photo')}
            {/* O campo nativo fica escondido: o botão da app abre a câmara/galeria. */}
            <span className="mg-btn mg-btn--subtle mg-weight-entry__pick">{photo ? t('photoChange') : t('photoPick')}</span>
            <input
              type="file"
              className="mg-visually-hidden"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setPhoto(f);
                setPreview(f ? URL.createObjectURL(f) : null);
              }}
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- pré-visualização local (blob:) */}
            {preview && <img src={preview} alt="" className="mg-weight-entry__preview" />}
            <span className="mg-coach-hint">{t('photoHint')}</span>
          </label>
          {error && (
            <p className="mg-set-input__error" role="alert">
              {error}
            </p>
          )}
          <div className="mg-body-sheet__actions">
            <Button className="mg-btn--body" loading={pending} disabled={!kg.trim()} onClick={save}>
              {t('save')}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
