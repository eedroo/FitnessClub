'use client';

import Link from '@/components/ui/Link';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronRight, Search } from 'lucide-react';
import type { ExerciseView } from '@/lib/fitness/types';
import { applyFilters, hasFilters, NO_FILTERS, type ExerciseFilters as Filters } from '@/lib/fitness/exercise-browse';
import { ExerciseThumb } from './ExerciseThumb';
import { ExerciseFilters } from './ExerciseFilters';

const PAGE = 60;
const KEY = 'mg-exercises-list';

export interface RecentItem {
  id: string;
  /** «Último: ontem, 160 kg», já no locale. */
  line: string;
}

export function useExerciseMeta() {
  const t = useTranslations('fitness');
  return (e: ExerciseView) => {
    const muscles = e.primaryMuscles.map((m) => (t.has(`muscles.${m}`) ? t(`muscles.${m}`) : m)).join(', ');
    const equipment = e.equipment ? (t.has(`equipment.${e.equipment}`) ? t(`equipment.${e.equipment}`) : e.equipment) : null;
    return [muscles, equipment].filter(Boolean).join(' · ');
  };
}

export function ExerciseRow({ exercise, meta, onOpen }: { exercise: ExerciseView; meta?: string; onOpen?: () => void }) {
  const metaOf = useExerciseMeta();
  return (
    <Link href={`/exercises/${encodeURIComponent(exercise.id)}`} className="mg-ex-row" onClick={onOpen}>
      <ExerciseThumb src={exercise.thumb} />
      <span className="mg-ex-row__text">
        <span className="mg-ex-row__name">{exercise.name}</span>
        <span className="mg-ex-row__meta">{meta ?? metaOf(exercise)}</span>
      </span>
      <ChevronRight className="mg-ex-row__chevron" size={18} aria-hidden="true" />
    </Link>
  );
}

interface Saved {
  tab: 'all' | 'mine';
  query: string;
  filters: Filters;
  limit: number;
  y: number;
}

/**
 * R72 — Biblioteca e os meus: pesquisa, filtros em folha, «Feitos há pouco» (só na Biblioteca, sem pesquisa nem
 * filtros) e todos por ordem alfabética. Ao voltar de um exercício, pesquisa, filtros e posição mantêm-se
 * (sessionStorage); `?tab=mine` continua a abrir «Os meus».
 */
export function ExerciseList({ exercises, recent = [], initialTab }: { exercises: ExerciseView[]; recent?: RecentItem[]; initialTab: 'all' | 'mine' }) {
  const t = useTranslations('fitness.exercises');
  const [tab, setTab] = useState(initialTab);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [limit, setLimit] = useState(PAGE);
  const restoredY = useRef<number | null>(null);
  const mine = useMemo(() => exercises.filter((e) => e.source === 'CUSTOM'), [exercises]);
  const pool = tab === 'mine' ? mine : exercises;
  const results = useMemo(() => applyFilters(pool, query, filters), [pool, query, filters]);
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const showRecent = tab === 'all' && !query.trim() && !hasFilters(filters) && recent.length > 0;

  // Voltar de um exercício: repõe o que estava (só se veio desta lista, guardado ao abrir).
  useLayoutEffect(() => {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return;
    sessionStorage.removeItem(KEY);
    try {
      const s = JSON.parse(raw) as Saved;
      if (initialTab === 'mine' && s.tab !== 'mine') return;
      setTab(s.tab);
      setQuery(s.query);
      setFilters({ ...NO_FILTERS, ...s.filters });
      setLimit(s.limit);
      restoredY.current = s.y;
    } catch {
      /* ignora */
    }
  }, [initialTab]);
  useEffect(() => {
    if (restoredY.current == null) return;
    const y = restoredY.current;
    restoredY.current = null;
    requestAnimationFrame(() => window.scrollTo(0, y));
  });

  const remember = () => sessionStorage.setItem(KEY, JSON.stringify({ tab, query, filters, limit, y: window.scrollY } satisfies Saved));
  const pickTab = (k: 'all' | 'mine') => {
    setTab(k);
    const url = new URL(window.location.href);
    if (k === 'mine') url.searchParams.set('tab', 'mine');
    else url.searchParams.delete('tab');
    window.history.replaceState(window.history.state, '', url);
  };

  return (
    <div className="mg-ex-browse">
      <div className="mg-student-search">
        <Search className="mg-student-search__icon" size={18} aria-hidden="true" />
        <input type="search" className="mg-student-search__input" value={query} placeholder={t('search')} aria-label={t('search')} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="mg-ex-tabs" role="tablist" aria-label={t('title')}>
        {(['all', 'mine'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className="mg-ex-tabs__tab" onClick={() => pickTab(k)}>
            {k === 'all' ? t('tabAll') : t('tabMineN', { n: mine.length })}
          </button>
        ))}
      </div>
      <ExerciseFilters exercises={pool} query={query} value={filters} onChange={setFilters} />
      {showRecent && (
        <section className="mg-todo-group" aria-labelledby="ex-recent">
          <h2 id="ex-recent" className="mg-todo-group__title">
            {t('recent')}
          </h2>
          <ul className="mg-ex-list">
            {recent.map((r) => (
              <li key={r.id}>
                <ExerciseRow exercise={byId.get(r.id)!} meta={r.line} onOpen={remember} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {results.length ? (
        <section className="mg-todo-group" aria-labelledby="ex-all">
          <h2 id="ex-all" className="mg-todo-group__title">
            {showRecent ? t('allAz') : t('resultsN', { n: results.length })}
          </h2>
          <ul className="mg-ex-list">
            {results.slice(0, limit).map((e) => (
              <li key={e.id}>
                <ExerciseRow exercise={e} onOpen={remember} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <div className="mg-body-empty">
          <p>{t(tab === 'mine' && !pool.length ? 'mineEmpty' : 'none')}</p>
          {tab === 'mine' && !pool.length && (
            <Link href="/exercises/new" className="mg-btn mg-btn--primary">
              {t('createFirst')}
            </Link>
          )}
        </div>
      )}
      {results.length > limit && (
        <button type="button" className="mg-btn mg-btn--subtle" onClick={() => setLimit(limit + PAGE)}>
          {t('more', { n: results.length - limit })}
        </button>
      )}
    </div>
  );
}
