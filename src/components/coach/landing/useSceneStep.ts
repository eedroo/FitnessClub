import { useEffect, useRef, useState } from 'react';

/**
 * O passo de uma cena presa ao scroll (0 a `count` - 1), conforme o que já passou dela. `end`: com movimento reduzido a
 * cena não fica presa, por isso mostra logo o último passo.
 */
export function useSceneStep(count: number, end = false) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const el = ref.current;
      if (!el) return;
      if (end && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setActive(count - 1);
      const { top, height } = el.getBoundingClientRect();
      const p = -top / Math.max(1, height - window.innerHeight);
      setActive(Math.max(0, Math.min(count - 1, Math.floor(p * count))));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [count, end]);
  return { ref, active };
}
