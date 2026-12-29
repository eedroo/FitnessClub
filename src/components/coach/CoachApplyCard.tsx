'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FileText, ShieldCheck } from 'lucide-react';
import { applyAsCoach, saveCoachBio } from '@/actions/coach';
import { uploadPrivate } from '@/lib/media/upload';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

export interface CoachApplyState {
  status: 'NONE' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  hasDocument: boolean;
  country: 'PT' | 'BR' | null;
  bio: string;
  rejectReason: string | null;
  seats: number;
}

/**
 * Definições → «Sou coach / personal trainer»: país, documento profissional (PDF ou imagem, privado) e bio curta.
 * Mostra o estado: em análise (sem convites até verificar), verificado (selo) ou recusado (com o motivo, pode reenviar).
 * `intro` troca o texto de abertura (no convite para coach, R37); `onSent` segue em frente depois de enviar (R67).
 */
export function CoachApplyCard({ userId, initial, defaultCountry, intro, onSent }: { userId: string; initial: CoachApplyState; defaultCountry: 'PT' | 'BR'; intro?: string; onSent?: () => void }) {
  const t = useTranslations('coach.apply');
  const te = useTranslations();
  const router = useRouter();
  const [country, setCountry] = useState<'PT' | 'BR'>(initial.country ?? defaultCountry);
  const [bio, setBio] = useState(initial.bio);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const showForm = initial.status === 'NONE' || initial.status === 'REJECTED' || (initial.status === 'PENDING' && !initial.hasDocument);

  const submit = () =>
    start(async () => {
      if (!file) return;
      setError(null);
      try {
        const up = await uploadPrivate(file, 'COACH_DOC', userId, file.name);
        const res = await applyAsCoach({ country, bio, document: { ...up, name: file.name } });
        if (!res.ok) return setError(te(res.error));
        if (onSent) return onSent();
        router.refresh();
      } catch {
        setError(t('errors.upload'));
      }
    });

  return (
    <div className="mg-form">
      {/* R82: já verificado, o convite a pedir a verificação não faz sentido. */}
      {(intro || initial.status !== 'VERIFIED') && <p className="mg-form__status">{intro ?? t('intro')}</p>}
      {initial.status === 'VERIFIED' && (
        <div className="mg-coach-status mg-coach-status--verified" role="status">
          <span className="mg-coach-status__title">
            <ShieldCheck size={18} aria-hidden="true" /> {t('verified')}
          </span>
          <span>{t('verifiedText', { seats: initial.seats })}</span>
        </div>
      )}
      {initial.status === 'PENDING' && initial.hasDocument && (
        <div className="mg-coach-status mg-coach-status--pending" role="status">
          <span className="mg-coach-status__title">{t('pending')}</span>
          <span>{t('pendingText')}</span>
        </div>
      )}
      {initial.status === 'REJECTED' && (
        <div className="mg-coach-status mg-coach-status--rejected" role="status">
          <span className="mg-coach-status__title">{t('rejected')}</span>
          {initial.rejectReason && <span>{t('rejectedReason', { reason: initial.rejectReason })}</span>}
          <span>{t('rejectedText')}</span>
        </div>
      )}
      {showForm && (
        <>
          <SegmentedControl
            name="coach-country"
            legend={t('country')}
            value={country}
            onChange={setCountry}
            options={[
              { value: 'PT', label: t('countryPT') },
              { value: 'BR', label: t('countryBR') },
            ]}
          />
          <label className={file ? 'mg-coach-file mg-coach-file--chosen' : 'mg-coach-file'}>
            <FileText size={18} aria-hidden="true" />
            <span>{file ? file.name : country === 'PT' ? t('documentPT') : t('documentBR')}</span>
            <input
              ref={input}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <p className="mg-coach-hint">{t('documentHint')}</p>
        </>
      )}
      <label className="mg-activity-form__field">
        {t('bio')}
        <textarea className="mg-input mg-notes__input" rows={3} maxLength={400} placeholder={t('bioPlaceholder')} value={bio} onChange={(e) => setBio(e.target.value)} />
      </label>
      {/* R48: com o perfil verificado, a bio aparece no Sobre para toda a comunidade. R82: letras usadas. */}
      <p className="mg-coach-hint">
        {t('bioPublic')} <span className="mg-num">{t('bioCount', { n: bio.length, max: 400 })}</span>
      </p>
      {error && (
        <p className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </p>
      )}
      {showForm ? (
        <Button block loading={pending} disabled={!file} onClick={submit}>
          {t('submit')}
        </Button>
      ) : (
        <Button
          variant="ghost"
          loading={pending}
          onClick={() =>
            start(async () => {
              const res = await saveCoachBio(bio);
              setSaved(res.ok);
              if (!res.ok) setError(te(res.error));
            })
          }
        >
          {saved ? te('common.saved') : t('saveBio')}
        </Button>
      )}
    </div>
  );
}
