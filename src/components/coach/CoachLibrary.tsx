'use client';

import Link from '@/components/ui/Link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { assignLibraryProgram, createLibraryProgram } from '@/actions/coach';
import { Button } from '@/components/ui/Button';

const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const;

export interface LibraryRow {
  id: string;
  name: string;
  level: string | null;
  workouts: number;
}

/** Biblioteca do coach: programas-modelo por nível, criar um novo e atribuir a um aluno (fica como rascunho). */
export function CoachLibrary({ rows, students, used, max }: { rows: LibraryRow[]; students: { id: string; name: string }[]; used: number; max: number | null }) {
  const t = useTranslations('coach.library');
  const tl = useTranslations('fitness.profile.levels');
  const te = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState('');
  const [level, setLevel] = useState<string>('BEGINNER');
  const [target, setTarget] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const full = max !== null && used >= max;

  const create = () =>
    start(async () => {
      const res = await createLibraryProgram(name, level);
      if (!res.ok) return setError(te(res.error));
      router.push(`/programs/${res.data.programId}`);
    });
  const assign = (id: string) =>
    start(async () => {
      const res = await assignLibraryProgram(id, target[id] ?? students[0]?.id ?? '');
      if (!res.ok) return setError(te(res.error));
      router.push(`/programs/${res.data.programId}`);
    });

  return (
    <div className="mg-library">
      <p className="mg-coach-hint">{max === null ? t('hintPaid') : t('hintFree', { used, max })}</p>
      {LEVELS.map((lv) => {
        const list = rows.filter((r) => (r.level ?? 'BEGINNER') === lv);
        if (!list.length) return null;
        return (
          <section key={lv} className="mg-library__level">
            <h3 className="mg-library__level-title">{tl(`${lv}.name`)}</h3>
            <ul className="mg-coach-programs__list">
              {list.map((r) => (
                <li key={r.id} className="mg-library__row">
                  <Link href={`/programs/${r.id}`} className="mg-workout-row">
                    <span className="mg-workout-row__text">
                      <span className="mg-workout-row__name">{r.name}</span>
                      <span className="mg-workout-row__meta">{t('workouts', { n: r.workouts })}</span>
                    </span>
                  </Link>
                  {students.length > 0 && (
                    <div className="mg-library__assign">
                      <select className="mg-input" aria-label={t('assignTo')} value={target[r.id] ?? students[0]?.id ?? ""} onChange={(e) => setTarget((s) => ({ ...s, [r.id]: e.target.value }))}>
                        {students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <Button variant="ghost" disabled={pending || r.workouts === 0} onClick={() => assign(r.id)}>
                        {t('assign')}
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!rows.length && <p className="mg-body-empty">{t('empty')}</p>}
      <form
        className="mg-library__new"
        onSubmit={(e) => {
          e.preventDefault();
          create();
        }}
      >
        <input className="mg-input" value={name} maxLength={80} placeholder={t('namePlaceholder')} aria-label={t('name')} onChange={(e) => setName(e.target.value)} disabled={full} />
        <select className="mg-input" value={level} aria-label={t('level')} onChange={(e) => setLevel(e.target.value)} disabled={full}>
          {LEVELS.map((lv) => (
            <option key={lv} value={lv}>
              {tl(`${lv}.name`)}
            </option>
          ))}
        </select>
        <Button type="submit" className="mg-btn--body" loading={pending} disabled={full || !name.trim()}>
          {t('create')}
        </Button>
      </form>
      {full && <p className="mg-coach-status mg-coach-status--pending">{t('full')}</p>}
      {error && (
        <p className="mg-form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
