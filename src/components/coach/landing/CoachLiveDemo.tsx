'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Moon, Pause, Play, RotateCcw, Sun } from 'lucide-react';
import { DEMO_SCRIPT, DEMO_START, DEMO_STEPS, demoAtStep, demoLeft, demoReducer, demoStepFor, type DemoAction, type DemoState } from '@/lib/coach/landing-demo';
import { DemoPhone } from './DemoPhone';

const TYPE_MS = 26;
type Msg = DemoAction | { type: 'jump'; state: DemoState };
const reduce = (s: DemoState, a: Msg): DemoState => (a.type === 'jump' ? a.state : demoReducer(s, a));

/**
 * Demonstração do modo coach (R66): reproduz o guião sozinha enquanto está à vista, com um dedo a tocar no telemóvel.
 * Tocar no telemóvel (ou usar o teclado nele) para a reprodução e passa o comando à pessoa. Com movimento reduzido
 * não começa sozinha.
 */
export function CoachLiveDemo() {
  const t = useTranslations('coach.landing.demo');
  const tp = useTranslations('coach.landing.phone');
  const [state, dispatch] = useReducer(reduce, DEMO_START);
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

  const running = playing && visible && cue < DEMO_SCRIPT.length;
  useEffect(() => {
    if (!running) return;
    const c = DEMO_SCRIPT[cue]!;
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const next = () => {
      if (cue + 1 >= DEMO_SCRIPT.length) setPlaying(false);
      setCue(cue + 1);
    };
    if (c.write) {
      const field = c.write;
      const text = tp(field === 'comment' ? 'commentText' : 'qReply');
      dispatch({ type: 'write', field, text: '' });
      for (let i = 1; i <= text.length; i++) at(c.wait + i * TYPE_MS, () => dispatch({ type: 'write', field, text: text.slice(0, i) }));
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
        if (c.act) dispatch(c.act);
        next();
      });
    } else at(c.wait, next);
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [running, cue, tp]);

  const takeOver = useCallback(() => {
    started.current = true;
    setPlaying(false);
    setMine(true);
    setTap(null);
  }, []);
  const jump = (step: number) => {
    const { cue: c, state: s } = demoAtStep(step);
    started.current = true;
    dispatch({ type: 'jump', state: s });
    setCue(c);
    setTap(null);
    setMine(false);
    setPlaying(true);
  };
  const ended = cue >= DEMO_SCRIPT.length;
  const step = mine ? demoStepFor(state) : (DEMO_SCRIPT[Math.min(cue, DEMO_SCRIPT.length - 1)]!.step);
  const allDone = demoLeft(state) === 0;
  const toggle = () => {
    if (playing) return setPlaying(false);
    // Depois de a pessoa mexer (ou no fim), a reprodução volta ao princípio do passo em que ela está.
    if (mine || ended) return jump(ended ? 0 : step);
    setPlaying(true);
  };

  return (
    <div className="mg-demo" ref={box}>
      <ol className="mg-demo__steps" aria-label={t('steps')}>
        {DEMO_STEPS.map((s, i) => (
          <li key={s}>
            <button type="button" className="mg-demo__step" aria-current={i === step ? 'step' : undefined} onClick={() => jump(i)}>
              <span className="mg-demo__step-n" aria-hidden="true">
                {i < step ? <Check size={14} /> : i + 1}
              </span>
              <span className="mg-demo__step-body">
                <strong>{t(`s.${s}.t`)}</strong>
                <span>{t(`s.${s}.x`)}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <div className="mg-demo__stage" role="group" aria-label={t('phone')}>
        <div onPointerDownCapture={takeOver} onKeyDownCapture={(e) => (e.key === 'Enter' || e.key === ' ') && takeOver()}>
          <DemoPhone state={state} dispatch={dispatch} theme={theme} screenRef={screen}>
            {tap && running && <span className="mg-demo__finger" data-down={tap.down || undefined} style={{ transform: `translate(${tap.x}px, ${tap.y}px)` }} aria-hidden="true" />}
          </DemoPhone>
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
              {playing ? t(`s.${DEMO_STEPS[step]!}.t`) : t('yours')}
            </span>
          )}
        </div>
      </div>
      <div className="mg-demo__finish" data-on={allDone || undefined} aria-live="polite">
        {allDone && (
          <>
            <strong>{t('doneTitle')}</strong>
            <span>{t('doneText')}</span>
          </>
        )}
      </div>
    </div>
  );
}
