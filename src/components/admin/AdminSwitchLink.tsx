'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import Link from '@/components/ui/Link';
import { MODE_TRANSITION_MS, MODE_TRANSITION_REDUCED_MS, ModeTransition } from '@/components/coach/ModeTransition';

/**
 * Entrar na administração (`to="admin"`) ou voltar à app (`to="app"`) com o mesmo ecrã da marca da troca pessoal ↔ coach.
 * O ecrã sai quando a página de destino abre (este link desmonta-se com a página de onde se sai).
 */
export function AdminSwitchLink({ to, className, children }: { to: 'admin' | 'app'; className?: string; children: ReactNode }) {
  const router = useRouter();
  const [going, setGoing] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const href = to === 'admin' ? '/admin' : '/';
  return (
    <>
      <Link
        href={href}
        className={className}
        onClick={(e) => {
          // Abrir noutro separador continua a ser do browser.
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          if (going) return;
          setGoing(true);
          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          timer.current = window.setTimeout(() => router.push(href), reduced ? MODE_TRANSITION_REDUCED_MS : MODE_TRANSITION_MS);
        }}
      >
        {children}
      </Link>
      {going && <ModeTransition mode={to} />}
    </>
  );
}
