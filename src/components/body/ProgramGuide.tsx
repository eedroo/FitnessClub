import { getTranslations } from 'next-intl/server';
import { Compass, Layers, Repeat, Timer, TrendingUp, BarChart3, type LucideIcon } from 'lucide-react';
import { ChevronDown } from 'lucide-react';
import type { WeeklyVolume } from '@/lib/fitness/volume';
import { GUIDE_SECTIONS, type GuideSection, type ProgramGuide as Guide } from '@/lib/ai/program';
import { MuscleVolume } from './MuscleVolume';

const ICONS: Record<GuideSection, LucideIcon> = { overview: Compass, structure: Layers, overload: TrendingUp, volume: BarChart3, restWarmup: Timer, substitutions: Repeat };

/** Texto simples com linhas «- » como lista. */
function GuideText({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const list = /^[-•]\s+/.test(line);
    const value = line.replace(/^[-•]\s+/, '');
    const last = blocks[blocks.length - 1];
    if (last && last.list === list && list) last.lines.push(value);
    else blocks.push({ list, lines: [value] });
  }
  return (
    <>
      {blocks.map((b, i) =>
        b.list ? (
          <ul key={i} className="mg-guide__list">
            {b.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="mg-guide__text">
            {b.lines[0]}
          </p>
        ),
      )}
    </>
  );
}

/**
 * Guia do programa em cartões, antes dos treinos: visão geral, estrutura e lógica, sobrecarga progressiva, séries por
 * músculo (com o mapa e a tabela calculados a partir dos treinos), descanso e aquecimento, substituições.
 */
export async function ProgramGuide({
  guide,
  volume,
  byAi,
  collapsible = false,
}: {
  guide: Guide | null;
  volume: WeeklyVolume | null;
  byAi: boolean;
  /** Aluno: o guia começa fechado (um toque abre), para chegar logo aos treinos. */
  collapsible?: boolean;
}) {
  const t = await getTranslations('fitness.guide');
  const sections = GUIDE_SECTIONS.filter((k) => (guide?.[k] ?? '').trim() || (k === 'volume' && volume));
  if (!sections.length) return null;
  const cards = sections.map((k) => {
        const Icon = ICONS[k];
        return (
          <article key={k} className={`mg-guide__card mg-guide__card--${k}`}>
            <h3 className="mg-guide__title">
              <span className="mg-guide__icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              {t(`sections.${k}`)}
            </h3>
            {guide?.[k] ? <GuideText text={guide[k]} /> : null}
            {k === 'volume' && volume && <MuscleVolume volume={volume} />}
          </article>
        );
  });
  if (collapsible) {
    return (
      <details className="mg-guide mg-guide--collapsible">
        <summary className="mg-guide__summary">
          <span>{t('title')}</span>
          <span className="mg-guide__summary-meta">{t('sectionsCount', { n: sections.length })}</span>
          <ChevronDown className="mg-guide__chevron" size={18} aria-hidden="true" />
        </summary>
        {cards}
      </details>
    );
  }
  return (
    <section className="mg-guide" aria-label={t('label')}>
      <h2 className="mg-body-section-title">{t('title')}</h2>
      {byAi && <p className="mg-coach-hint">{t('byAi')}</p>}
      {cards}
    </section>
  );
}
