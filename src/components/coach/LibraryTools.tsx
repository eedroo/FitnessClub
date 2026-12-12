'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { saveToLibrary, setLibraryLevel } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const;

/** Programa da biblioteca: aviso e nível (muda logo). */
export function LibraryLevelSelect({ programId, level }: { programId: string; level: string | null }) {
  const t = useTranslations('coach.library');
  const tl = useTranslations('fitness.profile.levels');
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="mg-library__bar">
      <p className="mg-coach-hint">{t('programHint')}</p>
      <label className="mg-library__level-field">
        <span>{t('level')}</span>
        <select
          className="mg-input"
          defaultValue={level ?? 'BEGINNER'}
          disabled={pending}
          onChange={(e) =>
            start(async () => {
              await setLibraryLevel(programId, e.target.value);
              router.refresh();
            })
          }
        >
          {LEVELS.map((lv) => (
            <option key={lv} value={lv}>
              {tl(`${lv}.name`)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** Programa do aluno feito pelo coach: guardar uma cópia na biblioteca. */
export function SaveToLibrary({ programId, defaultLevel }: { programId: string; defaultLevel: string }) {
  const t = useTranslations('coach.library');
  const tl = useTranslations('fitness.profile.levels');
  const te = useTranslations();
  const [level, setLevel] = useState(defaultLevel);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <details className="mg-guide-form">
      <summary className="mg-guide-form__summary">{t('save')}</summary>
      <div className="mg-guide-form__body">
        <select className="mg-input" value={level} aria-label={t('level')} onChange={(e) => setLevel(e.target.value)}>
          {LEVELS.map((lv) => (
            <option key={lv} value={lv}>
              {tl(`${lv}.name`)}
            </option>
          ))}
        </select>
        <Button
          variant="ghost"
          loading={pending}
          onClick={() =>
            start(async () => {
              const res = await saveToLibrary(programId, level);
              setMsg(res.ok ? t('saved') : te(res.error));
            })
          }
        >
          {t('saveButton')}
        </Button>
        {msg && (
          <p className="mg-coach-hint" role="status">
            {msg}
          </p>
        )}
      </div>
    </details>
  );
}
