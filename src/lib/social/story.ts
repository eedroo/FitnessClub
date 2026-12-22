import type { EditorialContent } from './editorial';

/**
 * Imagem para o Story do Instagram (1080×1920), desenhada no browser num canvas — sem servidor nem base de dados.
 * O mesmo desenho do slide editorial: a 1.ª foto de fundo (escurecida), a arte da conquista, o título, os números e a
 * assinatura. Deixa livres o topo e o fundo, onde o Instagram põe os seus botões. As cores vêm dos tokens do CSS.
 */
export const STORY_W = 1080;
export const STORY_H = 1920;
const SIDE = 96;
const TOP = 250;
const BOTTOM = 330;

export interface StoryInput {
  content: EditorialContent | null;
  /** Texto da publicação (usado quando não há treino nem conquista). */
  text: string | null;
  photo: string | null;
  author: string;
  appName: string;
}

/** Fotos externas (Vercel Blob) pelo otimizador de imagens do próprio app: mesma origem, o canvas não fica bloqueado. */
export function sameOrigin(src: string): string {
  return /^https?:\/\//.test(src) ? `/_next/image?url=${encodeURIComponent(src)}&w=1080&q=85` : src;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`imagem: ${src}`));
    img.src = sameOrigin(src);
  });
}

export function token(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/** Quebra o texto em linhas que cabem em `max` px (no máximo `lines`; a última leva "…"). */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width <= max || !cur) cur = next;
    else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  if (out.length <= lines) return out;
  const kept = out.slice(0, lines);
  let last = kept[lines - 1] ?? '';
  while (last.length > 1 && ctx.measureText(`${last}…`).width > max) last = last.slice(0, -1);
  kept[lines - 1] = `${last}…`;
  return kept;
}

function spaced(ctx: CanvasRenderingContext2D, em: number) {
  // Espaçamento entre letras (etiquetas em maiúsculas); browsers sem suporte ignoram.
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${em}em`;
}

export async function renderStory(input: StoryInput): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  await document.fonts?.ready;
  const font = getComputedStyle(document.body).fontFamily;
  const display = token('--font-display', font);
  const ink = token('--photo-text', '#FFFFFF');
  const shade = token('--photo-shade', 'rgba(0, 0, 0, 0.55)');
  const { content, text, photo, author, appName } = input;

  // Fundo: a foto a cobrir tudo, escurecida em cima e em baixo; sem foto, o grafite do app.
  ctx.fillStyle = token('--story-bg', '#131a25');
  ctx.fillRect(0, 0, STORY_W, STORY_H);
  const [bg, art] = await Promise.all([
    photo ? loadImage(photo).catch(() => null) : null,
    content?.art ? loadImage(content.art).catch(() => null) : null,
  ]);
  if (bg) {
    const scale = Math.max(STORY_W / bg.naturalWidth, STORY_H / bg.naturalHeight);
    const w = bg.naturalWidth * scale;
    const h = bg.naturalHeight * scale;
    ctx.drawImage(bg, (STORY_W - w) / 2, (STORY_H - h) / 2, w, h);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, STORY_W, STORY_H);
    const g = ctx.createLinearGradient(0, 0, 0, STORY_H);
    g.addColorStop(0, shade);
    g.addColorStop(0.45, 'transparent');
    g.addColorStop(1, shade);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STORY_W, STORY_H);
  }

  ctx.fillStyle = ink;
  ctx.textBaseline = 'top';
  const centered = !!art || !content;
  const x = centered ? STORY_W / 2 : SIDE;
  ctx.textAlign = centered ? 'center' : 'left';
  const max = STORY_W - SIDE * 2;

  // Medir os blocos primeiro para centrar o conjunto na vertical (entre as zonas livres).
  type Block = { h: number; draw: (y: number) => void };
  const blocks: Block[] = [];
  const textBlock = (lines: string[], size: number, weight: number, family: string, lh: number, alpha = 1, em = 0, gapAfter = 0) => {
    blocks.push({
      h: lines.length * size * lh + gapAfter,
      draw: (y) => {
        ctx.font = `${weight} ${size}px ${family}`;
        spaced(ctx, em);
        ctx.globalAlpha = alpha;
        lines.forEach((l, i) => ctx.fillText(l, x, y + i * size * lh));
        ctx.globalAlpha = 1;
        spaced(ctx, 0);
      },
    });
  };
  const lines = (s: string, size: number, weight: number, family: string, n: number, em = 0) => {
    ctx.font = `${weight} ${size}px ${family}`;
    spaced(ctx, em);
    const out = wrap(ctx, s, max, n);
    spaced(ctx, 0);
    return out;
  };

  if (content) {
    textBlock(lines(content.kicker.toUpperCase(), 34, 600, font, 2, 0.18), 34, 600, font, 1.3, 0.75, 0.18, 40);
    if (art) {
      const size = 500;
      blocks.push({ h: size + 40, draw: (y) => ctx.drawImage(art, (STORY_W - size) / 2, y, size, size) });
    }
    textBlock(lines(content.title, 112, 700, display, 3), 112, 700, display, 1.05, 1, 0, 56);
    if (content.stats.length) {
      const cols = content.stats.length === 1 ? 1 : 2;
      const rows = Math.ceil(content.stats.length / cols);
      const cell = max / cols;
      blocks.push({
        h: rows * 150 + 24,
        draw: (y) => {
          ctx.globalAlpha = 0.35;
          ctx.fillRect(SIDE, y, max, 2);
          ctx.globalAlpha = 1;
          content.stats.forEach((s, i) => {
            const cx = centered ? SIDE + cell * (i % cols) + cell / 2 : SIDE + cell * (i % cols);
            const cy = y + 28 + Math.floor(i / cols) * 150;
            ctx.textAlign = centered ? 'center' : 'left';
            ctx.font = `600 28px ${font}`;
            spaced(ctx, 0.12);
            ctx.globalAlpha = 0.65;
            ctx.fillText(s.label.toUpperCase(), cx, cy);
            spaced(ctx, 0);
            ctx.globalAlpha = 1;
            ctx.font = `700 84px ${display}`;
            ctx.fillText(s.unit ? `${s.value} ${s.unit}` : s.value, cx, cy + 38);
          });
          ctx.textAlign = centered ? 'center' : 'left';
        },
      });
    }
    if (content.list.length) textBlock(lines(content.list.join(' · '), 38, 400, font, 4), 38, 400, font, 1.4, 0.85, 0, 0);
  } else if (text) {
    textBlock(lines(text, 72, 700, display, 8), 72, 700, display, 1.2);
  }

  const total = blocks.reduce((sum, b) => sum + b.h, 0);
  let y = Math.max(TOP, TOP + (STORY_H - TOP - BOTTOM - total) / 2);
  for (const b of blocks) {
    b.draw(y);
    y += b.h;
  }

  // Assinatura, logo acima da zona livre de baixo.
  ctx.textAlign = 'center';
  ctx.font = `600 28px ${font}`;
  spaced(ctx, 0.14);
  ctx.globalAlpha = 0.7;
  ctx.fillText(`${author} · ${appName}`.toUpperCase(), STORY_W / 2, STORY_H - BOTTOM + 60);
  ctx.globalAlpha = 1;

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'));
}
