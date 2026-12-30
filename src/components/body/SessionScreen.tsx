'use client';

import { finishFlow } from '@/lib/go-back';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ListChecks, X } from 'lucide-react';
import Link from '@/components/ui/Link';
import {
  addRest,
  addSessionExercise,
  deleteSet,
  discardSession,
  skipRest,
  updateSet,
} from '@/actions/fitness';
import { elapsed, focusExercise, prefillSet, validateSet } from '@/lib/fitness/session';
import { guidedFocus, itemState, nextStep, suggestionText } from '@/lib/fitness/guided';
import { canSave, panelCompare, type PanelExercise } from '@/lib/fitness/session-panel';
import { suggestProgression, weightIncrementGrams, workingSets } from '@/lib/fitness/progression';
import { freeWeightLoad } from '@/lib/fitness/load';
import { timeUnit } from '@/lib/fitness/duration';
import { mergeBest, strengthLevel } from '@/lib/gamification/strength';
import type { ActiveSessionView, ExerciseView } from '@/lib/fitness/types';
import { Button } from '@/components/ui/Button';
import { ExercisePicker } from './ExercisePicker';
import type { ShownSet } from './SessionExerciseCard';
import { ExerciseHeader } from './ExerciseHeader';
import { GuidedSuggestion } from './GuidedSuggestion';
import { GuidedSet } from './GuidedSet';
import { SetBlocks } from './SetBlocks';
import { SessionPanel } from './SessionPanel';
import { SessionSheet } from './SessionSheet';
import { PrTrophy } from './PrTrophy';
import type { StrengthBest } from '@/lib/gamification/strength';
import { canSync, newSetId, postSession, readEnd, readQueue, syncSession, writeEnd, writeQueue, type QueuedSet } from './sessionQueue';
import { useKg, useLoc, type SetValues } from './SetRow';
import { formatClock, useNow } from './useNow';

/** Cronómetro total, sempre a partir de `startedAt`. */
export function SessionTimer({ startedAt }: { startedAt: string }) {
  const t = useTranslations('fitness.session');
  const now = useNow();
  const time = formatClock(elapsed(new Date(startedAt), now));
  return (
    // O segundo pode mudar entre o HTML do servidor e o browser.
    <span className="mg-session-timer" role="timer" aria-label={t('elapsed', { time })} suppressHydrationWarning>
      {time}
    </span>
  );
}

/** Ecrã mantido aceso durante a sessão (quando o browser deixa). */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    const request = async () => {
      try {
        if (document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
        if (!alive) void lock?.release();
      } catch {
        // recusado (bateria, permissões): segue sem
      }
    };
    void request();
    const onVisible = () => document.visibilityState === 'visible' && void request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, [on]);
}

/** A sessão activa: tudo o que se faz no ginásio, com fila sem rede. */
export function SessionScreen({
  session,
  exercises,
  keepAwake,
  strength,
  askCoach = false,
}: {
  session: ActiveSessionView;
  exercises: ExerciseView[];
  keepAwake: boolean;
  /** Melhores marcas e peso do corpo para o selo de nível de força em cada exercício (Fase D). */
  strength?: { bodyGrams: number | null; best: Record<string, StrengthBest> };
  /** Com coach ativo: «Dúvida para o coach» em cada exercício. */
  askCoach?: boolean;
}) {
  const t = useTranslations('fitness.session');
  const te = useTranslations();
  const router = useRouter();
  const [queue, setQueue] = useState<QueuedSet[]>([]);
  const [rest, setRest] = useState<{ endsAt: string; total: number; exerciseId: string | null } | null>(() => {
    // Descanso que já acabou (reabrir a app muito depois) não volta a aparecer.
    if (!session.restEndsAt || new Date(session.restEndsAt).getTime() <= Date.now()) return null;
    const item = session.items.find((i) => i.exercise.id === session.restExerciseId);
    return { endsAt: session.restEndsAt, total: item?.target.restSec ?? 90, exerciseId: session.restExerciseId };
  });
  const tg = useTranslations('fitness.guided');
  const toff = useTranslations('common.offline');
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(navigator.onLine === false);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const trec = useTranslations('fitness.records');
  const kg = useKg();
  const loc = useLoc();
  // Exercício escolhido em «Ver tudo» (máquina ocupada), até se guardar uma série.
  const [picked, setPicked] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  // Última série guardada nesta visita (recorde no descanso e no fim).
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  // Fim do descanso (R51): o painel fica na face em que está; a face 1 volta ao tempo previsto.
  const endRest = useCallback(() => setRest(null), []);
  const [picker, setPicker] = useState(false);
  const [notes, setNotes] = useState(session.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  // Terminado sem rede: o fim (com a hora real) espera no dispositivo e segue quando a rede voltar.
  const [ended, setEnded] = useState(false);
  const flushing = useRef(false);
  // recordes batidos nesta visita (o troféu aparece logo, com animação).
  const [freshPrs, setFreshPrs] = useState<Record<string, string[]>>({});

  useWakeLock(keepAwake);

  // A fila vive numa ref (lida já pelo envio) e é espelhada no dispositivo e no ecrã.
  const queueRef = useRef<QueuedSet[]>([]);
  const saveQueue = useCallback(
    (fn: (q: QueuedSet[]) => QueuedSet[]) => {
      const next = fn(queueRef.current);
      queueRef.current = next;
      writeQueue(session.id, next);
      setQueue(next);
    },
    [session.id],
  );

  const serverIds = useMemo(() => new Set(session.items.flatMap((i) => i.doneSets.map((s) => s.id))), [session]);
  // O que o servidor já tem sai da fila.
  useEffect(() => {
    if (queue.some((q) => serverIds.has(q.id))) saveQueue((q) => q.filter((x) => !serverIds.has(x.id)));
  }, [serverIds, queue, saveQueue]);

  const flush = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      for (const q of [...queueRef.current]) {
        type SetResult = { ok: true; data: { setId: string; restEndsAt: string | null; prKinds: string[] } } | { ok: false; error: string };
        const res = await postSession<SetResult>(session.id, { op: 'set', set: q });
        if (!res) break; // sem rede (ou a app a ser suspensa): tenta outra vez quando voltar
        if (!res.ok) {
          saveQueue((list) => list.filter((x) => x.id !== q.id));
          setError(te(res.error));
          continue;
        }
        if (res.data.prKinds.length) setFreshPrs((m) => ({ ...m, [q.id]: res.data.prKinds }));
        if (res.data.restEndsAt) {
          const item = session.items.find((i) => i.exercise.id === q.exerciseId);
          setRest({ endsAt: res.data.restEndsAt, total: item?.target.restSec ?? 90, exerciseId: q.exerciseId });
        }
      }
      if (canSync()) router.refresh();
    } finally {
      flushing.current = false;
    }
  }, [router, saveQueue, session.id, session.items, te]);

  useEffect(() => {
    // Fila guardada no dispositivo (de uma visita anterior sem rede).
    if (!queueRef.current.length) {
      queueRef.current = readQueue(session.id);
      setQueue(queueRef.current);
    }
    void flush();
    const onOnline = () => void flush();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flush, session.id]);

  // Em segundo plano: o fim do descanso vai por push; com a app à vista, só o aviso no ecrã.
  useEffect(() => {
    const onVis = () => {
      const hidden = document.visibilityState === 'hidden';
      void postSession(session.id, { op: 'hidden', hidden }, hidden);
      // Ao voltar: envia o que ficou na fila e actualiza (só quando houver rede).
      if (!hidden) void flush();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [session.id, flush]);

  // Toque duplo (R51): ignora «Guardar série» durante 1 s depois de guardar. Fica aqui (e não no botão) porque, na
  // última série de um exercício, o segundo toque já cairia no botão do exercício seguinte.
  const savedAt = useRef<number | null>(null);
  const log = (exerciseId: string, restSec: number, v: SetValues): string | null => {
    const item = session.items.find((i) => i.exercise.id === exerciseId);
    if (!item) return null;
    if (!canSave(savedAt.current, Date.now())) return null;
    const check = validateSet(item.exercise.measure, { exerciseId, ...v });
    if (!check.ok) return te(`fitness.errors.${check.reason}`);
    const now = new Date();
    // Depois da última série do treino não há descanso: aparece «Terminar treino» (e o servidor não avisa por push).
    const after = session.items.map((i) => ({ id: i.exercise.id, targetSets: i.target.sets, done: shown(i.exercise.id).length + (i.exercise.id === exerciseId ? 1 : 0) }));
    const last = nextStep(after, exerciseId).kind === 'finish';
    const id = newSetId();
    savedAt.current = now.getTime();
    saveQueue((q) => [...q, { id, exerciseId, completedAt: now.toISOString(), ...v, ...(last && { noRest: true }) }]);
    setPicked(null);
    setLastSaved(id);
    if (last) setRest(null);
    else setRest({ endsAt: new Date(now.getTime() + restSec * 1000).toISOString(), total: restSec, exerciseId });
    setError(null);
    void flush();
    return null;
  };

  const shown = (exerciseId: string): ShownSet[] => {
    const item = session.items.find((i) => i.exercise.id === exerciseId);
    const done = (item?.doneSets ?? []).map((s) => ({
      id: s.id,
      pending: false,
      prKinds: s.prKinds,
      fresh: s.id in freshPrs,
      at: s.completedAt,
      ...(s.reps != null && { reps: s.reps }),
      ...(s.weightGrams != null && { weightGrams: s.weightGrams }),
      ...(s.durationSec != null && { durationSec: s.durationSec }),
    }));
    const queued = queue
      .filter((q) => q.exerciseId === exerciseId && !serverIds.has(q.id))
      .map(({ id, reps, weightGrams, durationSec, completedAt }) => ({ id, pending: !(id in freshPrs), prKinds: freshPrs[id] ?? [], fresh: id in freshPrs, at: completedAt, reps, weightGrams, durationSec }));
    return [...done, ...queued];
  };

  // Exercício em foco: o último com série registada; cumpridas as séries do alvo, passa logo ao seguinte.
  const lastLogged = (() => {
    const recent = [...queue].reverse().find((q) => !serverIds.has(q.id))?.exerciseId;
    if (recent) return recent;
    const done = session.items.flatMap((i) => i.doneSets.map((s) => ({ id: i.exercise.id, at: s.completedAt })));
    return rest?.exerciseId ?? done.sort((a, b) => b.at.localeCompare(a.at))[0]?.id ?? null;
  })();
  const counts = session.items.map((i) => ({ id: i.exercise.id, targetSets: i.target.sets, done: shown(i.exercise.id).length }));
  const natural = focusExercise(counts, lastLogged);
  const focusId = guidedFocus(counts, lastLogged, picked);
  const totalSets = session.items.reduce((n, i) => n + i.doneSets.length, 0) + queue.filter((q) => !serverIds.has(q.id)).length;

  /** Envia as séries e o fim; sem rede fica tudo no dispositivo e o ecrã diz que o treino está terminado. */
  const sendEnd = useCallback(async () => {
    const res = await syncSession(session.id).catch(() => null);
    if (!res) return;
    if (!res.ok) {
      setEnded(false);
      return setError(te(res.error));
    }
    finishFlow(router, res.data ? res.data.next : '/');
  }, [router, session.id, te]);

  useEffect(() => {
    if (readEnd(session.id)) setEnded(true);
  }, [session.id]);

  useEffect(() => {
    if (!ended) return;
    void sendEnd();
    const onOnline = () => void sendEnd();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [ended, sendEnd]);

  const finish = async (confirm = true) => {
    if (confirm && !window.confirm(t('finishConfirm'))) return;
    writeEnd(session.id, new Date().toISOString());
    setEnded(true);
  };

  if (ended) {
    return (
      <div className="mg-session">
        <section className="mg-session-ended" role="status">
          <h1 className="mg-session-ended__title">{t('endedOffline.title')}</h1>
          <p className="mg-session-ended__text">{t('endedOffline.text')}</p>
          {/* Link normal: sem rede, o service worker abre a página guardada. */}
          <a href="/" className="mg-btn mg-btn--subtle">
            {t('endedOffline.home')}
          </a>
        </section>
      </div>
    );
  }

  // ── O exercício em foco e o que o ecrã da série precisa dele ───────────────────────────────────────────
  const item = session.items.find((i) => i.exercise.id === focusId) ?? null;
  const sets = item ? shown(item.exercise.id) : [];
  const unit = item ? timeUnit(item.exercise) : 'sec';
  const load = item ? freeWeightLoad(item.exercise) : null;
  const suggestion = item ? suggestProgression({ measure: item.exercise.measure, equipment: item.exercise.equipment, load, last: item.last, target: item.target }) : null;
  const plannedValue = (k: number): SetValues | undefined => {
    if (!item) return undefined;
    const s = suggestion?.sets[k];
    if (s) return { reps: s.reps, ...(s.weightGrams != null && { weightGrams: s.weightGrams }) };
    const l = item.last?.sets[k];
    if (l) return { ...(l.reps != null && { reps: l.reps }), ...(l.weightGrams != null && { weightGrams: l.weightGrams }), ...(l.durationSec != null && { durationSec: l.durationSec }) };
    return undefined;
  };
  const prefill: SetValues = item
    ? (plannedValue(sets.length) ?? prefillSet({ doneInSession: sets.map((x) => ({ exerciseId: item.exercise.id, ...x })), last: item.last, target: item.target }))
    : {};
  const total = item ? Math.max(item.target.sets ?? 0, sets.length + 1) : 0;
  const upcoming = Array.from({ length: total }, (_, k) => (k === sets.length ? prefill : k > sets.length ? (plannedValue(k) ?? prefill) : undefined));
  const tier =
    item && strength
      ? (strengthLevel(item.exercise.id, sets.reduce<StrengthBest>((b, x) => mergeBest(b, { reps: x.reps ?? null, weightGrams: x.weightGrams ?? null, durationSec: x.durationSec ?? null }), strength.best[item.exercise.id] ?? { e1rmGrams: null, maxReps: null }), strength.bodyGrams)?.tier ?? null)
      : null;
  // Treino livre (sem nº de séries): passa-se ao exercício seguinte à mão.
  const idx = item ? session.items.indexOf(item) : -1;
  const following = item && item.target.sets == null && sets.length > 0 ? [...session.items.slice(idx + 1), ...session.items.slice(0, idx)].find((i) => itemState(counts.find((c) => c.id === i.exercise.id)!, focusId) !== 'done') : undefined;

  // ── Painel (R51): descanso e comparação; depois da última série de um exercício compara o que acabou ──
  const restItem = rest?.exerciseId ? session.items.find((i) => i.exercise.id === rest.exerciseId) : undefined;
  const panelEx = (i: (typeof session.items)[number] | undefined): PanelExercise | null =>
    i ? { id: i.exercise.id, name: i.exercise.name, measure: i.exercise.measure, done: shown(i.exercise.id), last: i.last } : null;
  const restCounting = !!rest && new Date(rest.endsAt).getTime() > Date.now();
  const compare = panelCompare({ current: panelEx(item ?? undefined), resting: panelEx(restItem), counting: restCounting });
  const lastPrs = lastSaved ? (freshPrs[lastSaved] ?? []) : [];

  const addRestSec = async (sec: number) => {
    if (!rest) return;
    const optimistic = new Date(Math.max(Date.now(), new Date(rest.endsAt).getTime() + sec * 1000)).toISOString();
    setRest({ ...rest, endsAt: optimistic, total: Math.max(rest.total, rest.total + sec) });
    const res = await addRest(session.id, sec).catch(() => null);
    if (res?.ok && res.data.restEndsAt) setRest((r) => (r ? { ...r, endsAt: res.data.restEndsAt as string } : r));
  };

  const discard = async () => {
    if (!window.confirm(t('discardConfirm'))) return;
    const res = await discardSession(session.id);
    if (!res.ok) return setError(te(res.error));
    writeQueue(session.id, []);
    finishFlow(router, '/');
  };

  const status = (
    <>
      {(offline || queue.length > 0) && (
        <p className="mg-guided__queue" role="status">
          {offline ? toff('banner') : t('queued', { n: queue.length })}
        </p>
      )}
      {error && (
        <p className="mg-set-input__error" role="alert">
          {error}
        </p>
      )}
    </>
  );

  return (
    <div className="mg-guided">
      <header className="mg-guided__top">
        {/* Sair: a sessão continua ativa (o Hoje mostra «Continuar treino»). */}
        <Link href="/" className="mg-guided__icon-btn" aria-label={tg('exit')}>
          <X size={22} strokeWidth={2} aria-hidden="true" />
        </Link>
        <SessionTimer startedAt={session.startedAt} />
        <button type="button" className="mg-guided__all" onClick={() => setSheet(true)}>
          <ListChecks size={20} strokeWidth={2} aria-hidden="true" /> {tg('seeAll')}
        </button>
      </header>

      {session.items.length > 0 && (
        <ol className="mg-guided__progress" aria-label={tg('progress', { n: Math.max(1, idx + 1), total: session.items.length })}>
          {counts.map((c) => (
            <li key={c.id} className={`mg-guided__seg mg-guided__seg--${itemState(c, focusId)}`} />
          ))}
        </ol>
      )}
      {status}

      {item ? (
        <div className="mg-guided__body">
          <ExerciseHeader id={item.exercise.id} name={item.exercise.name} thumb={item.exercise.thumb} setNo={sets.length + 1} totalSets={item.target.sets} tier={tier} target={item.target} />
          {(item.note || load || askCoach) && (
            <div className="mg-guided__extras">
              {item.note && (
                <details className="mg-guided__note">
                  <summary>{tg('note')}</summary>
                  <p>{item.note}</p>
                </details>
              )}
              {load && (
                <details className="mg-guided__note">
                  <summary>{t(`load.${load}`).split(':')[0]}</summary>
                  <p>{t(`load.${load}`)}</p>
                </details>
              )}
              {askCoach && (
                <Link href={`/tickets/new?exercise=${encodeURIComponent(item.exercise.id)}&session=${session.id}`} className="mg-guided__ask">
                  {t('askCoach')}
                </Link>
              )}
            </div>
          )}
          <GuidedSuggestion text={suggestionText(suggestion, sets.length, sets, item.last ? (item.exercise.measure === 'REPS_WEIGHT' ? workingSets(item.last.sets) : item.last.sets) : null)} />
          <div className="mg-guided__spacer" />
          <SessionPanel
            rest={rest}
            restKey={lastSaved}
            plannedSec={item.target.restSec}
            compare={compare}
            prKinds={lastPrs}
            onAdd={(sec) => void addRestSec(sec)}
            onSkip={() => {
              setRest(null);
              void skipRest(session.id).catch(() => {});
            }}
            onEnd={endRest}
          />
          <GuidedSet
            key={item.exercise.id}
            measure={item.exercise.measure}
            unit={unit}
            prefill={prefill}
            stepGrams={weightIncrementGrams(item.exercise.equipment, load)}
            onSave={(v) => log(item.exercise.id, item.target.restSec, v)}
            blocks={
              <SetBlocks
                measure={item.exercise.measure}
                unit={unit}
                sets={sets}
                last={item.last}
                planned={item.target.sets}
                upcoming={upcoming}
                onUpdate={async (setId, v) => {
                  const res = await updateSet(setId, { reps: v.reps ?? null, weightGrams: v.weightGrams ?? null, durationSec: v.durationSec ?? null });
                  if (!res.ok) return te(res.error);
                  router.refresh();
                  return null;
                }}
                onDelete={async (setId) => {
                  await deleteSet(setId);
                  router.refresh();
                }}
              />
            }
          />
          {following && (
            <button type="button" className="mg-guided__link" onClick={() => setPicked(following.exercise.id)}>
              {tg('nextExercise')}
            </button>
          )}
        </div>
      ) : session.items.length ? (
        // Todas as séries planeadas feitas: «Terminar treino» (sem descanso), ou acrescentar mais uma série.
        <section className="mg-guided__finish">
          <h1 className="mg-guided__finish-title">{tg('finish.title')}</h1>
          {lastPrs.length > 0 && (
            <p className="mg-rest-screen__pr">
              <PrTrophy kinds={lastPrs} fresh size={28} /> {tg('rest.pr', { kinds: lastPrs.map((k) => (trec.has(`kinds.${k}`) ? trec(`kinds.${k}`) : k)).join(', ') })}
            </p>
          )}
          <p className="mg-guided__finish-text">{tg('finish.text')}</p>
          <div className="mg-guided__spacer" />
          <Button block onClick={() => void finish(false)}>
            {tg('finish.cta')}
          </Button>
          <Button variant="subtle" block onClick={() => setPicked(lastLogged ?? session.items[session.items.length - 1]!.exercise.id)}>
            {tg('finish.addSet')}
          </Button>
        </section>
      ) : (
        // Treino livre ainda sem exercícios.
        <section className="mg-guided__finish">
          <h1 className="mg-guided__finish-title">{tg('empty.title')}</h1>
          <p className="mg-guided__finish-text">{tg('empty.text')}</p>
          <div className="mg-guided__spacer" />
          <Button block onClick={() => setPicker(true)}>
            {tg('empty.cta')}
          </Button>
        </section>
      )}

      {sheet && (
        <SessionSheet
          items={session.items.map((i) => ({ id: i.exercise.id, name: i.exercise.name, thumb: i.exercise.thumb, targetSets: i.target.sets, done: shown(i.exercise.id).length }))}
          current={focusId}
          notes={notes}
          canDiscard={totalSets === 0}
          onPick={(id) => {
            setPicked(id === natural ? null : id);
            setSheet(false);
          }}
          onAdd={() => {
            setSheet(false);
            setPicker(true);
          }}
          onNotes={setNotes}
          onNotesBlur={() => void postSession(session.id, { op: 'notes', notes }, document.visibilityState === 'hidden')}
          onDiscard={discard}
          onFinish={() => void finish()}
          onClose={() => setSheet(false)}
        />
      )}

      <ExercisePicker
        exercises={exercises}
        open={picker}
        multiple={false}
        confirmLabel={t('addExerciseConfirm')}
        onClose={() => setPicker(false)}
        onConfirm={async (ids) => {
          if (ids[0]) {
            await addSessionExercise(session.id, ids[0]);
            setPicked(ids[0]);
          }
          setPicker(false);
          router.refresh();
        }}
      />

    </div>
  );
}
