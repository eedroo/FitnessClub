'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronRight, Search } from 'lucide-react';
import Link from '@/components/ui/Link';
import { Avatar } from '@/components/social/Avatar';
import { foldName } from '@/lib/coach/programs-home';

export interface ConversationRow {
  linkId: string;
  name: string;
  avatarUrl: string | null;
  unread: number;
  preview: string;
  when: string | null;
}

/** R65 — Conversas do coach: já ordenadas no servidor; procura sem acentos nem maiúsculas. */
export function ConversationList({ rows }: { rows: ConversationRow[] }) {
  const t = useTranslations('coach.inbox');
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const f = foldName(q);
    return f ? rows.filter((r) => foldName(r.name).includes(f)) : rows;
  }, [q, rows]);
  return (
    <>
      <div className="mg-student-search">
        <Search size={18} className="mg-student-search__icon" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} className="mg-student-search__input" maxLength={60} />
      </div>
      {list.length ? (
        <ul className="mg-todo-group mg-inbox__list">
          {list.map((r) => (
            <li key={r.linkId}>
              <Link href={`/chat/${r.linkId}`} className={r.unread ? 'mg-inbox__row mg-inbox__row--unread' : 'mg-inbox__row'}>
                <Avatar name={r.name} url={r.avatarUrl} size={44} />
                <span className="mg-inbox__text">
                  <span className="mg-inbox__name">{r.name}</span>
                  <span className="mg-inbox__preview">{r.preview}</span>
                </span>
                <span className="mg-inbox__side">
                  {r.when && <span className="mg-inbox__when">{r.when}</span>}
                  {r.unread > 0 ? (
                    <span className="mg-inbox__count" aria-label={t('unread', { n: r.unread })}>
                      {r.unread}
                    </span>
                  ) : (
                    <ChevronRight size={16} aria-hidden="true" className="mg-inbox__chevron" />
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mg-coach-hint">{rows.length ? t('noMatch') : t('noStudents')}</p>
      )}
    </>
  );
}
