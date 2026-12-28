'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Search } from 'lucide-react';
import { Avatar } from '@/components/social/Avatar';
import { foldName } from '@/lib/coach/programs-home';

export interface PickerStudent {
  id: string;
  name: string;
  avatarUrl: string | null;
}

/** R63 — Escolher um aluno numa folha: procura sem acentos nem maiúsculas e uma linha de 44 px por aluno. */
export function StudentPicker({ students, onPick, disabled }: { students: PickerStudent[]; onPick: (s: PickerStudent) => void; disabled?: boolean }) {
  const t = useTranslations('coach.programsHome');
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const f = foldName(q);
    return f ? students.filter((s) => foldName(s.name).includes(f)) : students;
  }, [q, students]);
  return (
    <div className="mg-cprog-picker">
      {students.length > 6 && (
        <div className="mg-student-search">
          <Search size={18} className="mg-student-search__icon" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} className="mg-student-search__input" maxLength={60} />
        </div>
      )}
      {list.length ? (
        <ul className="mg-cprog-picker__list">
          {list.map((s) => (
            <li key={s.id}>
              <button type="button" className="mg-cprog-picker__row" disabled={disabled} onClick={() => onPick(s)}>
                <Avatar name={s.name} url={s.avatarUrl} size={36} />
                <span className="mg-cprog-picker__name">{s.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mg-coach-hint">{students.length ? t('noMatch') : t('noStudents')}</p>
      )}
    </div>
  );
}
