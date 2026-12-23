import type { WorkoutSnapshot } from './rules';

/**
 * Estilos da publicação com foto e anexo (R47). Quatro põem o anexo por cima da 1.ª foto (a capa); o Separado deixa a
 * foto limpa e os dados por baixo. Ficam os cinco até se saber qual é o mais usado (cartão no admin).
 */
export const POST_STYLES = ['CLASSIC', 'FOOTER', 'NUMBER', 'GLASS', 'SEPARATE'] as const;
export type PostStyle = (typeof POST_STYLES)[number];
export const COVER_STYLES = ['CLASSIC', 'FOOTER', 'NUMBER', 'GLASS'] as const;
export type CoverStyle = (typeof COVER_STYLES)[number];

export function isPostStyle(v: unknown): v is PostStyle {
  return typeof v === 'string' && (POST_STYLES as readonly string[]).includes(v);
}

/** Conquistas (emblema, nível, medalha, vitória): a arte ocupa o lugar dos números, por isso não há estilo Número. */
export function isAchievement(w: WorkoutSnapshot | null | undefined): boolean {
  return !!w && (w.kind === 'badge' || w.kind === 'level' || w.kind === 'tier' || w.kind === 'league');
}

/** Estilos que se podem escolher para este anexo. */
export function allowedStyles(w: WorkoutSnapshot | null | undefined): PostStyle[] {
  return isAchievement(w) ? POST_STYLES.filter((s) => s !== 'NUMBER') : [...POST_STYLES];
}

/** Hash simples e estável (FNV-1a de 32 bits). */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * A ordem dos estilos para uma pessoa: os quatro da capa baralhados de forma estável pelo id (a mesma pessoa vê sempre
 * a mesma ordem; pessoas diferentes, ordens diferentes, para a contagem ser justa) e o Separado sempre no fim.
 */
export function styleOrder(userId: string): PostStyle[] {
  const cover: CoverStyle[] = [...COVER_STYLES];
  let seed = hash(userId) || 1;
  for (let i = cover.length - 1; i > 0; i--) {
    seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) >>> 0;
    const j = seed % (i + 1);
    [cover[i], cover[j]] = [cover[j]!, cover[i]!];
  }
  return [...cover, 'SEPARATE'];
}

/**
 * O estilo que aparece escolhido: o último que a pessoa usou ou, na primeira vez, o primeiro da ordem dela. Se esse não
 * servir para o anexo (Número numa conquista), o seguinte da ordem.
 */
export function initialStyle(userId: string, lastUsed: PostStyle | null, w: WorkoutSnapshot | null | undefined): PostStyle {
  const allowed = allowedStyles(w);
  if (lastUsed && allowed.includes(lastUsed)) return lastUsed;
  return styleOrder(userId).find((s) => allowed.includes(s)) ?? 'CLASSIC';
}

/**
 * O estilo com que se mostra uma publicação. Só há estilo com foto e anexo. Guardado: esse (Número numa conquista
 * passa a Clássico). Vazio (publicações antigas ou criadas antes desta versão): a regra do carrossel — Clássico se era
 * carrossel, Separado se não era.
 */
export function postStyle(p: { style: PostStyle | null; carousel: boolean; images: string[]; workout: WorkoutSnapshot | null }): PostStyle | null {
  if (!p.images.length || !p.workout) return null;
  if (p.style) return p.style === 'NUMBER' && isAchievement(p.workout) ? 'CLASSIC' : p.style;
  return p.carousel ? 'CLASSIC' : 'SEPARATE';
}

/** O estilo do Story: o da publicação; no Separado e sem foto, o Clássico. */
export function storyStyle(style: PostStyle | null): CoverStyle {
  return style && style !== 'SEPARATE' ? style : 'CLASSIC';
}

export interface StyleRow {
  authorId: string;
  style: PostStyle | null;
  styleShown: PostStyle | null;
  images: number;
  hasWorkout: boolean;
  isBot: boolean;
}

export interface StyleStats {
  total: number;
  switched: number;
  rows: { style: PostStyle; posts: number; people: number }[];
}

/**
 * Contagem para o admin (R47): só publicações novas (com o estilo que apareceu escolhido guardado) com foto e anexo, sem
 * bots. Por estilo: publicações e pessoas diferentes; e quantas trocaram o estilo que apareceu primeiro. Só totais.
 */
export function countStyles(rows: StyleRow[]): StyleStats {
  const valid = rows.filter((r) => !r.isBot && r.style && r.styleShown && r.images > 0 && r.hasWorkout);
  const out = POST_STYLES.map((style) => {
    const mine = valid.filter((r) => r.style === style);
    return { style, posts: mine.length, people: new Set(mine.map((r) => r.authorId)).size };
  }).sort((a, b) => b.posts - a.posts || POST_STYLES.indexOf(a.style) - POST_STYLES.indexOf(b.style));
  return { total: valid.length, switched: valid.filter((r) => r.style !== r.styleShown).length, rows: out };
}
