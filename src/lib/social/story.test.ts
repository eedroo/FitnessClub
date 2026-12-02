import { describe, expect, it } from 'vitest';
import { sameOrigin } from './story';

describe('sameOrigin', () => {
  it('passa as fotos externas pelo otimizador do próprio app', () => {
    expect(sameOrigin('https://x.public.blob.vercel-storage.com/posts/a b.jpg')).toBe(
      '/_next/image?url=https%3A%2F%2Fx.public.blob.vercel-storage.com%2Fposts%2Fa%20b.jpg&w=1080&q=85',
    );
  });
  it('deixa os caminhos locais como estão', () => {
    expect(sameOrigin('/game/level-8.webp')).toBe('/game/level-8.webp');
  });
});
