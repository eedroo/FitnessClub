import { loadImage, token } from '@/lib/social/story';

/**
 * Imagem «antes e depois» (no browser, sem servidor): duas fotos de acompanhamento lado a lado, 1080×1350 (retrato
 * do feed), com a data e o peso de cada uma e uma linha de resumo em baixo. Vira a foto de uma publicação e, a partir
 * daí, o Story da publicação. As fotos vêm de links `/api/media/…` da mesma origem, por isso o canvas exporta.
 */
export interface ComparePhoto {
  url: string;
  label: string; // data
  sub: string | null; // peso (ou nada, se a pessoa não o quiser mostrar)
}

const W = 1080;
const H = 1350;
const GAP = 12;
const FOOT = 170;

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

export async function renderComparison(a: ComparePhoto, b: ComparePhoto, footer: string, brand: string): Promise<Blob> {
  const [ia, ib] = await Promise.all([loadImage(a.url), loadImage(b.url)]);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const font = getComputedStyle(document.body).fontFamily;
  const ink = token('--photo-text', '#FFFFFF');
  ctx.fillStyle = token('--story-bg', '#131a25');
  ctx.fillRect(0, 0, W, H);
  const pw = (W - GAP) / 2;
  const ph = H - FOOT;
  [
    [ia, a, 0],
    [ib, b, pw + GAP],
  ].forEach(([img, p, x]) => {
    const photo = p as ComparePhoto;
    const left = x as number;
    cover(ctx, img as HTMLImageElement, left, 0, pw, ph);
    // Sombra em baixo de cada foto para a legenda ler bem.
    const g = ctx.createLinearGradient(0, ph - 260, 0, ph);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, token('--photo-shade', 'rgba(0,0,0,0.6)'));
    ctx.fillStyle = g;
    ctx.fillRect(left, ph - 260, pw, 260);
    ctx.fillStyle = ink;
    ctx.font = `600 34px ${font}`;
    ctx.fillText(photo.label, left + 32, ph - (photo.sub ? 96 : 40));
    if (photo.sub) {
      ctx.font = `700 64px ${font}`;
      ctx.fillText(photo.sub, left + 32, ph - 32);
    }
  });
  ctx.fillStyle = ink;
  ctx.font = `700 44px ${font}`;
  ctx.textAlign = 'center';
  ctx.fillText(footer, W / 2, H - FOOT / 2 + 8);
  ctx.font = `600 24px ${font}`;
  ctx.globalAlpha = 0.6;
  ctx.fillText(brand, W / 2, H - 28);
  ctx.globalAlpha = 1;
  const webp = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', 0.9));
  const out = webp && webp.type === 'image/webp' ? webp : await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.9));
  if (!out) throw new Error('canvas');
  return out;
}
