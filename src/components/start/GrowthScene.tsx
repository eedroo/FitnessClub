import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { badgeArt } from '@/lib/gamification/art';

/** Onde aparece cada marca, em % da largura e da altura do gráfico (a linha está no SVG). */
const MARKS = [
  { id: 'a', x: 6, y: 84 },
  { id: 'b', x: 36, y: 64 },
  { id: 'c', x: 64, y: 40 },
  { id: 'd', x: 92, y: 12 },
] as const;

/** «Cada treino conta» (R80): a linha de um exercício desenha-se com o scroll, do primeiro treino ao recorde. */
export async function GrowthScene() {
  const t = await getTranslations('landing.growth');
  return (
    <section className="mg-growth" id="progress" data-scene="growth">
      <div className="mg-growth__pin">
        <header className="mg-growth__head">
          <h2 className="mg-clp__h2">{t('title')}</h2>
          <p className="mg-clp__lead">{t('lead')}</p>
        </header>
        <div className="mg-growth__chart">
          <svg viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
            <path className="mg-growth__area" d="M0 352 60 336 160 330 260 290 360 256 450 262 540 214 640 160 730 168 820 110 920 48 1000 48V400H0z" />
            <path className="mg-growth__line" vectorEffect="non-scaling-stroke" d="M0 352 60 336 160 330 260 290 360 256 450 262 540 214 640 160 730 168 820 110 920 48 1000 48" />
          </svg>
          <ol role="list">
            {MARKS.map(({ id, x, y }) => (
              <li key={id} className={`mg-growth__mark mg-growth__mark--${id}`} style={{ '--at': x / 100, left: `${x}%`, top: `${y}%` } as React.CSSProperties}>
                <span>
                  {id === 'd' && <Image src={badgeArt('first_pr')} width={72} height={72} alt="" />}
                  <strong className="mg-num">{t(`${id}.v`)}</strong>
                  <small>{t(`${id}.t`)}</small>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
