import type { BadgeId } from './badges';
import type { StrengthTier } from './strength';

/** Imagens da gamificação (em `public/game/`, 256 px WebP): moldura do nível por faixa, emblemas e medalhas de força. */
/**
 * Selos próprios dos níveis 1 a 25 (`public/game/levels/level-<n>.webp`, desenhados pela dona do projecto, já com o
 * número); acima disso, a moldura da faixa com o número escrito pela app. 0 = desligado (voltar às molduras).
 */
export const PER_LEVEL_ART = 25;

/** O selo do nível já traz o número desenhado (então a app não o escreve por cima). */
export const levelArtHasNumber = (level: number) => level >= 1 && level <= PER_LEVEL_ART;

export function levelFrame(level: number): string {
  if (levelArtHasNumber(level)) return `/game/levels/level-${level}.webp`;
  const band = level >= 100 ? 100 : level >= 50 ? 50 : level >= 25 ? 25 : level >= 10 ? 10 : 1;
  return `/game/level-${band}.webp`;
}

export const badgeArt = (id: BadgeId) => `/game/badge-${id}.webp`;
export const tierArt = (tier: StrengthTier) => `/game/tier-${tier}.webp`;

/** Arte de uma conquista partilhada num post (emblema, selo do nível, medalha de força ou da liga). */
export function achievementArt(a: { kind: 'badge'; id: string } | { kind: 'level'; level: number } | { kind: 'tier' | 'league'; tier: string }): string {
  if (a.kind === 'badge') return `/game/badge-${a.id}.webp`;
  if (a.kind === 'level') return levelFrame(a.level);
  return `/game/tier-${a.tier}.webp`;
}

/**
 * Moldura do avatar por nível (feed e perfil). Faixas: 1–9 bronze, 10–24 prata, 25–49 ouro, 50–99 platina, 100+ diamante.
 * Por agora é desenhada em CSS; com `AVATAR_FRAME_ART` ligado, usa a imagem `public/game/frames/frame-<faixa>.webp`
 * (anel transparente de 512 px, avatar no centro a 78 % do diâmetro).
 */
export const AVATAR_FRAMES = ['bronze', 'silver', 'gold', 'platinum', 'diamond'] as const;
export type AvatarFrame = (typeof AVATAR_FRAMES)[number];
export const AVATAR_FRAME_ART = false;

export function avatarFrame(level: number): AvatarFrame {
  if (level >= 100) return 'diamond';
  if (level >= 50) return 'platinum';
  if (level >= 25) return 'gold';
  if (level >= 10) return 'silver';
  return 'bronze';
}

export const avatarFrameArt = (frame: AvatarFrame) => `/game/frames/frame-${frame}.webp`;
