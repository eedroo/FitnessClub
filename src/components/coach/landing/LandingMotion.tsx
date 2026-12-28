'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Movimento da página do convite (R66). Um só ciclo de scroll escreve em cada `[data-scene]`:
 * `--enter` (0 → 1 enquanto a cena sobe do fundo ao topo do ecrã) e `--p` (0 → 1 enquanto está presa ao ecrã).
 * `[data-reveal]` recebe `data-in` quando aparece. Só com `data-live` (JavaScript ligado) é que o CSS esconde
 * alguma coisa; com movimento reduzido, `data-live` não se liga e a página fica inteira e parada.
 */
export function LandingMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const scenes = Array.from(root.querySelectorAll<HTMLElement>('[data-scene]'));
    let frame = 0;

    const paint = () => {
      frame = 0;
      const vh = window.innerHeight;
      const page = document.documentElement.scrollHeight - vh;
      root.style.setProperty('--page', String(page > 0 ? Math.min(1, window.scrollY / page) : 0));
      root.toggleAttribute('data-scrolled', window.scrollY > vh * 0.6);
      if (reduced.matches) return;
      for (const el of scenes) {
        const { top, height } = el.getBoundingClientRect();
        if (top > vh * 1.2 || top + height < -vh * 0.2) continue;
        const pinned = height - vh;
        el.style.setProperty('--enter', clamp(1 - top / vh).toFixed(4));
        el.style.setProperty('--p', clamp(pinned > 0 ? -top / pinned : -top / height).toFixed(4));
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.setAttribute('data-in', '');
          seen.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.1 },
    );
    const mode = () => root.toggleAttribute('data-live', !reduced.matches);
    root.querySelectorAll('[data-reveal]').forEach((el) => seen.observe(el));
    mode();
    paint();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    reduced.addEventListener('change', mode);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      reduced.removeEventListener('change', mode);
    };
  }, []);

  return (
    <div ref={ref} className="mg-clp" data-theme="dark">
      {children}
    </div>
  );
}

function clamp(n: number) {
  return Math.max(0, Math.min(1, n));
}
