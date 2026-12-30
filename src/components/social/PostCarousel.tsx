'use client';

import { Children, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';

/**
 * Carrossel de um post (deslizar para o lado): a foto na capa, o slide editorial e as outras fotos; pontos em baixo.
 * Com `counter` (estilo Separado, R47), mostra também «1/2» no canto. R87: também nas fotos do exercício, com
 * `label` (nome do carrossel para leitores de ecrã) e `className` próprios.
 */
export function PostCarousel({ children, counter = false, label, className }: { children: ReactNode; counter?: boolean; label?: string; className?: string }) {
  const t = useTranslations('social.editorial');
  const slides = Children.toArray(children);
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  return (
    <div className={className ? `mg-carousel ${className}` : 'mg-carousel'} role="region" aria-roledescription="carousel" aria-label={label ?? t('carousel')}>
      <div
        ref={track}
        className="mg-carousel__track"
        onScroll={(e) => {
          const el = e.currentTarget;
          setAt(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {slides.map((s, i) => (
          <div key={i} className="mg-carousel__slide" role="group" aria-roledescription="slide" aria-label={t('slide', { n: i + 1, total: slides.length })}>
            {s}
          </div>
        ))}
      </div>
      {counter && (
        <span className="mg-carousel__counter" aria-hidden="true">
          {at + 1}/{slides.length}
        </span>
      )}
      <div className="mg-carousel__dots" aria-hidden="true">
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            tabIndex={-1}
            className={i === at ? 'mg-carousel__dot mg-carousel__dot--on' : 'mg-carousel__dot'}
            onClick={() => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })}
          />
        ))}
      </div>
    </div>
  );
}
