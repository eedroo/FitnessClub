'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Search, X } from 'lucide-react';
import Link from '@/components/ui/Link';
import { searchPeople } from '@/actions/social';
import { Avatar } from '@/components/social/Avatar';
import type { FriendState } from '@/lib/social/friend-state';
import { FriendStateButton } from './FriendStateButton';

export interface FoundPerson {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  state: FriendState;
}

/**
 * R69 — Pesquisa de Amigos por nome ou @: resultados enquanto se escreve (a partir de 2 letras, com uma pequena
 * espera; uma resposta antiga nunca substitui uma mais recente). Sem JavaScript, o formulário envia `?q=`.
 * Com pesquisa, os resultados tomam o lugar do resto da página (`children`).
 */
export function FriendSearch({ initialQ, initial, highlight, children }: { initialQ: string; initial: FoundPerson[]; highlight?: boolean; children: ReactNode }) {
  const t = useTranslations('social.friendsPage');
  const [q, setQ] = useState(initialQ);
  const [found, setFound] = useState<FoundPerson[]>(initial);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  const first = useRef(true);
  const term = q.trim().replace(/^@/, '');
  const active = term.length >= 2;

  useEffect(() => {
    if (first.current) {
      first.current = false; // os resultados de `?q=` já vieram do servidor
      return;
    }
    if (!active) return;
    const id = ++seq.current;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      const rows = await searchPeople(q);
      if (id !== seq.current) return; // chegou uma pesquisa mais recente
      setFound(rows);
      setLoading(false);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [q, active]);

  useEffect(() => {
    // Mantém o endereço certo para voltar (e para partilhar) sem criar páginas novas no histórico.
    const url = new URL(window.location.href);
    if (active) url.searchParams.set('q', q);
    else url.searchParams.delete('q');
    window.history.replaceState(window.history.state, '', url);
  }, [q, active]);

  return (
    <>
      <form action="/friends" role="search" className={highlight ? 'mg-friends__search mg-friends__search--hi' : 'mg-friends__search'} onSubmit={(e) => e.preventDefault()}>
        <div className="mg-student-search">
          <Search size={18} className="mg-student-search__icon" aria-hidden="true" />
          <input type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} className="mg-student-search__input" autoCapitalize="none" autoComplete="off" maxLength={40} />
          {q && (
            <button type="button" className="mg-friends__clear" aria-label={t('clear')} onClick={() => setQ('')}>
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </form>
      {active ? (
        <section aria-live="polite" aria-busy={loading} aria-label={t('results')}>
          {found.length ? (
            <ul className="mg-todo-group mg-friends__list">
              {found.map((p) => (
                <li key={p.userId} className="mg-friends__row">
                  <Link href={`/u/${p.handle}`} className="mg-friends__who">
                    <Avatar name={p.displayName} url={p.avatarUrl} size={40} />
                    <span className="mg-friends__text">
                      <span className="mg-friends__name">{p.displayName}</span>
                      <span className="mg-friends__handle">@{p.handle}</span>
                    </span>
                  </Link>
                  <FriendStateButton key={`${p.userId}-${p.state.kind}`} userId={p.userId} name={p.displayName} state={p.state} />
                </li>
              ))}
            </ul>
          ) : (
            !loading && <p className="mg-coach-hint">{t('noResults')}</p>
          )}
        </section>
      ) : (
        children
      )}
    </>
  );
}
