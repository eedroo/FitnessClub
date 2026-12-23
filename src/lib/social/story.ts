import type { EditorialContent } from './editorial';
import type { CoverStyle } from './styles';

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
  /** R47: o estilo da publicação (Clássico por defeito; Separado e sem foto já chegam como Clássico). */
  style?: CoverStyle;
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
  const style = input.style ?? 'CLASSIC';

  // Fundo: a foto a cobrir tudo, escurecida em cima e em baixo; sem foto, o grafite do app.
  ctx.fillStyle = token('--story-bg', '#131a25');
  ctx.fillRect(0, 0, STORY_W, STORY_H);
  const [bg, art] = await Promise.all([
    photo ? loadImage(photo).catch(() => null) : null,
    content?.art ? loadImage(content.art).catch(() => null) : null,
  ]);
  if (bg && content && style !== 'CLASSIC' && (style !== 'NUMBER' || content.hero)) {
    drawStyled(ctx, bg, art, content, style, { font, display, ink, shade, author, appName });
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'));
  }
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

/**
 * Story nos estilos Rodapé, Número e Vidro (R47): a foto inteira, a etiqueta e o nome do app em cima (abaixo da zona
 * livre do Instagram) e os dados juntos em baixo (acima da zona livre). Mesmos dados da publicação.
 */
function drawStyled(
  ctx: CanvasRenderingContext2D,
  bg: HTMLImageElement,
  art: HTMLImageElement | null,
  content: EditorialContent,
  style: Exclude<CoverStyle, 'CLASSIC'>,
  o: { font: string; display: string; ink: string; shade: string; author: string; appName: string },
) {
  const scale = Math.max(STORY_W / bg.naturalWidth, STORY_H / bg.naturalHeight);
  ctx.drawImage(bg, (STORY_W - bg.naturalWidth * scale) / 2, (STORY_H - bg.naturalHeight * scale) / 2, bg.naturalWidth * scale, bg.naturalHeight * scale);
  // Escurecer só onde há texto: em cima (pouco) e em baixo (mais); no Vidro, o cartão trata do contraste.
  const top = ctx.createLinearGradient(0, 0, 0, TOP + 200);
  top.addColorStop(0, o.shade);
  top.addColorStop(1, 'transparent');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, STORY_W, TOP + 200);
  if (style !== 'GLASS') {
    const bottom = ctx.createLinearGradient(0, STORY_H * 0.4, 0, STORY_H);
    bottom.addColorStop(0, 'transparent');
    bottom.addColorStop(0.55, o.shade);
    bottom.addColorStop(1, o.shade);
    ctx.fillStyle = bottom;
    ctx.fillRect(0, STORY_H * 0.4, STORY_W, STORY_H * 0.6);
  }
  ctx.fillStyle = o.ink;
  ctx.textBaseline = 'top';

  // Topo: etiqueta à esquerda, o app à direita.
  ctx.font = `600 36px ${o.font}`;
  ctx.textAlign = 'left';
  ctx.fillText(content.kicker, SIDE, TOP - 80);
  ctx.textAlign = 'right';
  ctx.fillText(o.appName, STORY_W - SIDE, TOP - 80);
  ctx.textAlign = 'left';

  const pad = style === 'GLASS' ? 56 : 0;
  const left = SIDE + pad;
  const max = STORY_W - SIDE * 2 - pad * 2;
  const hero = style === 'NUMBER' ? content.hero : null;
  const stats = hero ? content.stats.filter((s) => !(s.value === hero.value && s.unit === hero.unit) && !s.value.startsWith(hero.value)) : content.stats;
  type Block = { h: number; draw: (y: number) => void };
  const blocks: Block[] = [];
  const lines = (s: string, size: number, weight: number, family: string, n: number) => {
    ctx.font = `${weight} ${size}px ${family}`;
    return wrap(ctx, s, max, n);
  };
  const text = (ls: string[], size: number, weight: number, family: string, lh: number, alpha: number, gap: number) =>
    blocks.push({
      h: ls.length * size * lh + gap,
      draw: (y) => {
        ctx.font = `${weight} ${size}px ${family}`;
        ctx.globalAlpha = alpha;
        ls.forEach((l, i) => ctx.fillText(l, left, y + i * size * lh));
        ctx.globalAlpha = 1;
      },
    });
  if (hero) {
    text(lines(hero.label, 44, 600, o.font, 2), 44, 600, o.font, 1.25, 1, 8);
    blocks.push({
      h: 230,
      draw: (y) => {
        ctx.font = `700 220px ${o.display}`;
        ctx.fillText(hero.value, left - 8, y);
        if (hero.unit) {
          const w = ctx.measureText(hero.value).width;
          ctx.font = `600 80px ${o.font}`;
          ctx.fillText(hero.unit, left + w + 16, y + 110);
        }
      },
    });
  } else {
    // Conquista: a arte por cima do título.
    if (art) blocks.push({ h: 300, draw: (y) => ctx.drawImage(art, left, y, 260, 260) });
    const size = style === 'GLASS' ? 100 : 120;
    text(lines(content.title, size, 700, o.display, 3), size, 700, o.display, 1.05, 1, 28);
  }
  if (stats.length) {
    // Os números em linha, distribuídos pelo espaço (como na publicação); se não couberem, em duas colunas.
    const val = (s: (typeof stats)[number]) => (s.unit ? `${s.value} ${s.unit}` : s.value);
    const widths = stats.map((s) => {
      ctx.font = `700 60px ${o.display}`;
      const v = ctx.measureText(val(s)).width;
      ctx.font = `500 32px ${o.font}`;
      return Math.max(v, ctx.measureText(s.label).width);
    });
    const gap = 40;
    const inline = widths.reduce((n, w) => n + w, 0) + gap * (stats.length - 1) <= max;
    const cols = inline ? stats.length : 2;
    const rows = Math.ceil(stats.length / cols);
    const xs = inline
      ? (() => {
          const free = stats.length > 1 ? (max - widths.reduce((n, w) => n + w, 0)) / (stats.length - 1) : 0;
          let x = left;
          return widths.map((w) => {
            const at = x;
            x += w + free;
            return at;
          });
        })()
      : stats.map((_, i) => left + (max / 2) * (i % 2));
    blocks.push({
      h: 32 + rows * 130,
      draw: (y) => {
        ctx.globalAlpha = 0.4;
        ctx.fillRect(left, y, max, 2);
        ctx.globalAlpha = 1;
        stats.forEach((s, i) => {
          const x = xs[i]!;
          const cy = y + 32 + Math.floor(i / cols) * 130;
          ctx.font = `500 32px ${o.font}`;
          ctx.globalAlpha = 0.8;
          ctx.fillText(s.label, x, cy);
          ctx.globalAlpha = 1;
          ctx.font = `700 60px ${o.display}`;
          ctx.fillText(val(s), x, cy + 42);
        });
      },
    });
  }
  if (content.list.length) text(lines(content.list.join(' · '), 38, 400, o.font, 2), 38, 400, o.font, 1.35, 0.9, 10);
  text([o.author], 34, 500, o.font, 1.3, 0.8, 0);

  const total = blocks.reduce((n, b) => n + b.h, 0);
  const bottomY = STORY_H - BOTTOM - 20;
  let y = bottomY - total;
  if (style === 'GLASS') {
    const r = 48;
    const x0 = SIDE;
    const y0 = y - pad;
    const w = STORY_W - SIDE * 2;
    const h = total + pad * 2;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0, y0, w, h, r);
    ctx.fillStyle = 'rgba(16, 20, 30, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = o.ink;
  }
  for (const b of blocks) {
    b.draw(y);
    y += b.h;
  }
}
