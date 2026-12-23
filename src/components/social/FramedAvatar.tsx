import Link from '@/components/ui/Link';
import { useTranslations } from 'next-intl';
import { Avatar } from './Avatar';

/** Faixa do anel: 1–9, 10–24, 25–49, 50–99, 100+. */
export function frameBand(level: number): 1 | 2 | 3 | 4 | 5 {
  return level >= 100 ? 5 : level >= 50 ? 4 : level >= 25 ? 3 : level >= 10 ? 2 : 1;
}

/**
 * R48 — A foto de perfil e o nível num só elemento (no Eu): anel de cristal da faixa e uma placa em baixo com o
 * número, escrito pela app. Tocar abre as Conquistas. Mínimo 84 px.
 */
export function FramedAvatar({ name, url, level, size = 96, href = '/achievements' }: { name: string; url: string | null; level: number; size?: number; href?: string }) {
  const tg = useTranslations('game');
  const s = Math.max(84, size);
  return (
    <Link href={href} className={`mg-framed mg-framed--${frameBand(level)}`} style={{ width: s, height: s }} aria-label={tg('level', { n: level })}>
      <span className="mg-framed__photo">
        <Avatar name={name} url={url} size={Math.round(s * 0.86)} />
      </span>
      <span className="mg-framed__plate" aria-hidden="true">
        {level}
      </span>
    </Link>
  );
}
