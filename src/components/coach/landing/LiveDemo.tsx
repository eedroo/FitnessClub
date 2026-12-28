'use client';

import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode, type Ref } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Moon, Pause, Play, RotateCcw, Sun } from 'lucide-react';
import { scriptAtStep, type Cue } from '@/lib/coach/demo-script';

const TYPE_MS = 26;

export interface LiveDemoPhone<S, A> {
  state: S;
  dispatch: (a: A) => void;
  theme: 'light' | 'dark';
  screenRef: Ref<HTMLDivElement>;
  children: ReactNode;
}

/** O guião e o estado de uma demonstração. Constante no módulo de quem a usa (não muda entre renders). */
export interface LiveDemoSpec<S, A> {
  start: S;
  script: Cue<A>[];
  reduce: (s: S, a: A) => S;
  steps: readonly string[];
  /** Passo a destacar quando é a pessoa a mexer. */
  stepFor: (s: S) => number;
  done: (s: S) => boolean;
  /** Ação que escreve num campo (as deixas `write`). */
  write: (field: string, text: string) => A;
}

/**
 * Demonstração ao vivo (R66, R67): reproduz o guião sozinha enquanto está à vista, com um dedo a tocar no telemóvel.
 * Tocar no telemóvel (ou usar o teclado nele) para a reprodução e passa o comando à pessoa. Com movimento reduzido
 * não começa sozinha.
 */
export function LiveDemo<S, A>({
  spec,
  label,
  text,
  written,
  done,
  phone,
}: {
  spec: LiveDemoSpec<S, A>;
  label: string;
  text: (step: string, part: 't' | 'x') => string;
  /** O que se escreve em cada campo. */
  written: Record<string, string>;
  done: { title: string; text: string };
  phone: (p: LiveDemoPhone<S, A>) => ReactNode;
}) {
  const t = useTranslations('coach.landing.demo');
  const { script, steps } = spec;
  const [state, dispatch] = useReducer((s: S, a: { act: A } | { jump: S }) => ('jump' in a ? a.jump : spec.reduce(s, a.act)), spec.start);
  const act = useCallback((a: A) => dispatch({ act: a }), []);
  const words = useRef(written);
  words.current = written;
  const [cue, setCue] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [mine, setMine] = useState(false); // a pessoa tomou o comando
  const [visible, setVisible] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [tap, setTap] = useState<{ x: number; y: number; down: boolean } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        setVisible(e!.isIntersecting);
        if (e!.isIntersecting && !started.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          started.current = true;
          setPlaying(true);
        }
      },
      { threshold: 0.45 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const running = playing && visible && cue < script.length;
  useEffect(() => {
    if (!running) return;
    const c = script[cue]!;
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const next = () => {
      if (cue + 1 >= script.length) setPlaying(false);
      setCue(cue + 1);
    };
    if (c.write) {
      const field = c.write;
      const text = words.current[field] ?? '';
      act(spec.write(field, ''));
      for (let i = 1; i <= text.length; i++) at(c.wait + i * TYPE_MS, () => act(spec.write(field, text.slice(0, i))));
      at(c.wait + text.length * TYPE_MS + 200, next);
    } else if (c.tap) {
      at(c.wait, () => {
        const area = screen.current?.getBoundingClientRect();
        const target = screen.current?.querySelector(`[data-tap="${c.tap}"]`);
        if (!area || !target) return;
        // Em ecrãs baixos o alvo pode estar por baixo da barra: a lista do telemóvel sobe até ele (nunca a página).
        const hidden = target.getBoundingClientRect().bottom - (area.bottom - 96);
        const view = target.closest('.mg-demo__view');
        if (view && hidden > 0) view.scrollTop += hidden;
        const to = target.getBoundingClientRect();
        setTap({ x: to.left - area.left + to.width / 2, y: to.top - area.top + to.height / 2, down: false });
      });
      at(c.wait + 600, () => setTap((p) => p && { ...p, down: true }));
      at(c.wait + 850, () => {
        setTap((p) => p && { ...p, down: false });
        if (c.act) act(c.act);
        next();
      });
    } else at(c.wait, next);
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [running, cue, script, spec, act]);

  const takeOver = useCallback(() => {
    started.current = true;
    setPlaying(false);
    setMine(true);
    setTap(null);
  }, []);
  const jump = (step: number) => {
    const { cue: c, state: s } = scriptAtStep(script, spec.reduce, spec.start, step);
    started.current = true;
    dispatch({ jump: s });
    setCue(c);
    setTap(null);
    setMine(false);
    setPlaying(true);
  };
  const ended = cue >= script.length;
  const step = mine ? spec.stepFor(state) : (script[Math.min(cue, script.length - 1)]!.step);
  const allDone = spec.done(state);
  const toggle = () => {
    if (playing) return setPlaying(false);
    // Depois de a pessoa mexer (ou no fim), a reprodução volta ao princípio do passo em que ela está.
    if (mine || ended) return jump(ended ? 0 : step);
    setPlaying(true);
  };

  return (
    <div className="mg-demo" ref={box}>
      <ol className="mg-demo__steps" aria-label={t('steps')}>
        {steps.map((s, i) => (
          <li key={s}>
            <button type="button" className="mg-demo__step" aria-current={i === step ? 'step' : undefined} onClick={() => jump(i)}>
              <span className="mg-demo__step-n" aria-hidden="true">
                {i < step ? <Check size={14} /> : i + 1}
              </span>
              <span className="mg-demo__step-body">
                <strong>{text(s, 't')}</strong>
                <span>{text(s, 'x')}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <div className="mg-demo__stage" role="group" aria-label={label}>
        <div onPointerDownCapture={takeOver} onKeyDownCapture={(e) => (e.key === 'Enter' || e.key === ' ') && takeOver()}>
          {phone({
            state,
            dispatch: act,
            theme,
            screenRef: screen,
            children: tap && running && <span className="mg-demo__finger" data-down={tap.down || undefined} style={{ transform: `translate(${tap.x}px, ${tap.y}px)` }} aria-hidden="true" />,
          })}
        </div>
        <div className="mg-demo__controls">
          <button type="button" className="mg-demo__control" aria-label={playing ? t('pause') : t('play')} onClick={toggle}>
            {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
          </button>
          <button type="button" className="mg-demo__control" aria-label={t('restart')} onClick={() => jump(0)}>
            <RotateCcw size={18} aria-hidden="true" />
          </button>
          <button type="button" className="mg-demo__control" aria-label={theme === 'dark' ? t('light') : t('dark')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          {(playing || mine) && (
            <span className="mg-demo__state" data-playing={playing || undefined}>
              {playing ? text(steps[step]!, 't') : t('yours')}
            </span>
          )}
        </div>
      </div>
      <div className="mg-demo__finish" data-on={allDone || undefined} aria-live="polite">
        {allDone && (
          <>
            <strong>{done.title}</strong>
            <span>{done.text}</span>
          </>
        )}
      </div>
    </div>
  );
}
