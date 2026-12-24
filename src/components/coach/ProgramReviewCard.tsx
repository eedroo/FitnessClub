'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CalendarClock } from 'lucide-react';
import Link from '@/components/ui/Link';
import { Button } from '@/components/ui/Button';
import { setProgramReview } from '@/actions/coach';
import { REVIEW_DEFAULT, REVIEW_WEEKS } from '@/lib/coach/review';

export interface ReviewItem {
  programId: string;
  name: string;
  studentId: string;
  studentName: string;
  /** Data do prazo já formatada. */
  date: string;
}

/**
 * R54 — «Rever o programa de {aluno}» (Hoje do coach e ficha do aluno): Ajustar abre o programa (a barra do coach
 * edita, envia a atualização e muda o prazo), Manter pede um prazo novo a contar de hoje, Programa novo abre a criação.
 */
/** `short` (ficha): «Novo» em vez de «Programa novo», como no desenho. */
export function ProgramReviewCard({ items, short = false }: { items: ReviewItem[]; short?: boolean }) {
  const t = useTranslations('coach.programReview');
  const te = useTranslations();
  const router = useRouter();
  const [keeping, setKeeping] = useState<string | null>(null);
  const [weeks, setWeeks] = useState(String(REVIEW_DEFAULT));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!items.length) return null;
  const keep = (programId: string) =>
    start(async () => {
      const res = await setProgramReview(programId, weeks ? Number(weeks) : null);
      if (!res.ok) return setError(te(res.error ?? 'common.errors.generic'));
      setKeeping(null);
      router.refresh();
    });
  return (
    <ul className="mg-program-review">
      {items.map((r) => (
        <li key={r.programId} className="mg-program-review__item">
          <p className="mg-program-review__head">
            <CalendarClock size={20} aria-hidden="true" className="mg-program-review__icon" />
            <span className="mg-program-review__text">
              <span className="mg-program-review__title">{t('title', { name: r.studentName })}</span>
              <span className="mg-program-review__meta">{t('meta', { program: r.name, date: r.date })}</span>
            </span>
          </p>
          {keeping === r.programId ? (
            <div className="mg-program-review__keep">
              <label className="mg-coach-review-pick">
                <span>{t('keepHint')}</span>
                <select className="mg-input" value={weeks} disabled={pending} onChange={(e) => setWeeks(e.target.value)} autoFocus>
                  {REVIEW_WEEKS.map((w) => (
                    <option key={w} value={w}>
                      {t('weeks', { n: w })}
                    </option>
                  ))}
                  <option value="">{t('none')}</option>
                </select>
              </label>
              <div className="mg-program-review__actions">
                <Button className="mg-btn--body" loading={pending} onClick={() => keep(r.programId)}>
                  {t('keepConfirm')}
                </Button>
                <Button variant="ghost" disabled={pending} onClick={() => setKeeping(null)}>
                  {te('common.cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mg-program-review__actions">
              <Link href={`/programs/${r.programId}`} className="mg-btn mg-btn--body">
                {t('adjust')}
              </Link>
              <Button variant="ghost" onClick={() => (setKeeping(r.programId), setError(null))}>
                {t('keep')}
              </Button>
              <Link href={`/coach/students/${r.studentId}/generate`} className="mg-btn mg-btn--ghost">
                {short ? t('newShort') : t('newProgram')}
              </Link>
            </div>
          )}
        </li>
      ))}
      {error && (
        <li className="mg-form__status mg-form__status--error" role="alert">
          {error}
        </li>
      )}
    </ul>
  );
}
