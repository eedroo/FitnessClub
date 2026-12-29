import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACTION_LABEL, actionLabel, changeLine, sanitize } from './history';
import { broadcastHash } from './broadcast-hash';
import { BROADCAST_PAGES, gapProblem, localeOf, pagePath, type BroadcastContent } from './broadcast';
import { isRule, isSuspended, MODERATION_RULES, notSuspendedWhere, suspensionEnd } from '../moderation/rules';
import { adminTabFor } from './home';

const NOW = new Date('2026-12-29T12:00:00Z');
const H = 3_600_000;
const ADMIN_ACTIONS = readFileSync(join(process.cwd(), 'src/actions/admin.ts'), 'utf8');

/** Corpos das funções exportadas de um ficheiro: do `export async function` até ao próximo `export` do topo. */
function exportedBodies(src: string): { name: string; body: string }[] {
  const re = /^export async function (\w+)/gm;
  const hits = [...src.matchAll(re)];
  return hits.map((m, i) => {
    const end = src.slice(m.index! + 1).search(/^export /m);
    return { name: m[1]!, body: src.slice(m.index!, end < 0 ? undefined : m.index! + 1 + end) };
  });
}

describe('R85 segurança do admin', () => {
  const fns = exportedBodies(ADMIN_ACTIONS);

  it('encontra as ações do admin', () => {
    expect(fns.length).toBeGreaterThan(30);
    expect(fns.map((f) => f.name)).toEqual(expect.arrayContaining(['handleReport', 'liftSuspension', 'testBroadcast', 'sendBroadcast', 'cancelBroadcast', 'setFeatureRequestStatus']));
  });

  it.each(exportedBodies(ADMIN_ACTIONS).map((f) => [f.name, f.body] as const))('%s chama requireAdmin()', (_name, body) => {
    expect(body).toMatch(/await requireAdmin\(\)/);
  });

  it('só exporta funções assíncronas e tipos (um ficheiro de Server Actions)', () => {
    const other = ADMIN_ACTIONS.split('\n').filter((l) => l.startsWith('export ') && !/^export (async function|type) /.test(l));
    expect(other).toEqual([]);
  });

  it('cada ação que muda alguma coisa deixa registo, e cada registo tem nome', () => {
    const keys = [...ADMIN_ACTIONS.matchAll(/logAdmin\(\w+, (?:'([\w.-]+)'|`([^`]+)`)/g)].map((m) => m[1] ?? m[2]!);
    expect(keys.length).toBeGreaterThan(25);
    for (const k of keys.filter((x) => !x.includes('$'))) expect(ACTION_LABEL[k], k).toBeDefined();
    for (const d of ['dismiss', 'hide', 'warn', 'suspend', 'contact']) expect(ACTION_LABEL[`report.${d}`]).toBeDefined();
  });

  it('todas as páginas do admin chamam requireAdmin()', () => {
    const pages: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (f === 'page.tsx') pages.push(p);
      }
    };
    walk(join(process.cwd(), 'src/app/(admin)'));
    expect(pages.length).toBeGreaterThan(15);
    for (const p of pages) expect(readFileSync(p, 'utf8'), p).toMatch(/requireAdmin\(\)/);
  });

  it('o histórico conta como «Mais»', () => {
    expect(adminTabFor('/admin/history')).toBe('more');
  });
});

describe('R85 histórico do admin', () => {
  it('nunca guarda palavras-passe, ligações, emails nem textos', () => {
    const out = sanitize({ plan: 'PREMIUM', password: 'x', resetUrl: 'https://…', link: 'l', email: 'a@b.c', text: 'privado', bio: 'b', token: 't', apiKey: 'k', seats: 3 });
    expect(out).toEqual({ plan: 'PREMIUM', seats: 3 });
  });

  it('corta textos longos e não desce mais de dois níveis', () => {
    const out = sanitize({ nome: 'x'.repeat(300), a: { b: { c: 1 } } }) as Record<string, unknown>;
    expect((out.nome as string).length).toBeLessThanOrEqual(121);
    expect(out.a).toEqual({});
  });

  it('lê o antes e o depois', () => {
    expect(changeLine({ plano: 'FREE' }, { plano: 'PREMIUM' })).toBe('plano: Grátis → Premium');
    expect(changeLine(null, { alvo: 'COMMENT', regra: 'harassment', ate: '2027-01-05' })).toBe('alvo: comentário · regra: assédio · até: 2027-01-05');
    expect(changeLine(null, { vagas: 5 })).toBe('vagas: 5');
    expect(changeLine({ a: 1 }, { a: 1 })).toBe('');
    expect(changeLine({ ligado: false }, { ligado: true })).toBe('ligado: não → sim');
  });

  it('dá nome às ações desconhecidas sem rebentar', () => {
    expect(actionLabel('plan.set')).toBe('Plano alterado');
    expect(actionLabel('coisa.nova')).toBe('coisa.nova');
  });
});

describe('R85 suspensão da comunidade', () => {
  it('7 dias, 30 dias ou sem fim', () => {
    expect(suspensionEnd('d7', NOW)!.getTime() - NOW.getTime()).toBe(7 * 24 * H);
    expect(suspensionEnd('d30', NOW)!.getTime() - NOW.getTime()).toBe(30 * 24 * H);
    expect(suspensionEnd('forever', NOW)).toBeNull();
  });

  it('está suspensa até ao fim; sem fim fica suspensa; depois do fim volta', () => {
    const at = new Date(NOW.getTime() - H);
    expect(isSuspended({ communitySuspendedAt: null, communitySuspendedUntil: null }, NOW)).toBe(false);
    expect(isSuspended({ communitySuspendedAt: at, communitySuspendedUntil: null }, NOW)).toBe(true);
    expect(isSuspended({ communitySuspendedAt: at, communitySuspendedUntil: new Date(NOW.getTime() + H) }, NOW)).toBe(true);
    expect(isSuspended({ communitySuspendedAt: at, communitySuspendedUntil: new Date(NOW.getTime() - 1) }, NOW)).toBe(false);
  });

  it('o ranking deixa de fora quem está suspenso (e só esses)', () => {
    expect(notSuspendedWhere(NOW)).toEqual({ OR: [{ communitySuspendedAt: null }, { communitySuspendedUntil: { lt: NOW } }] });
  });

  it('só aceita as regras da lista', () => {
    expect(MODERATION_RULES).toContain('harassment');
    expect(isRule('spam')).toBe(true);
    expect(isRule('self_harm')).toBe(false);
  });

  it('todas as ações sociais verificam a suspensão no servidor', () => {
    const social = readFileSync(join(process.cwd(), 'src/actions/social.ts'), 'utf8');
    const bodies = new Map(exportedBodies(social).map((f) => [f.name, f.body]));
    for (const fn of ['createPost', 'addComment', 'toggleLike', 'requestFriend', 'setInRanking', 'sendCheer']) expect(bodies.get(fn), fn).toMatch(/communitySuspended\(/);
    const invites = new Map(exportedBodies(readFileSync(join(process.cwd(), 'src/actions/invites.ts'), 'utf8')).map((f) => [f.name, f.body]));
    for (const fn of ['createInvite', 'askToJoin']) expect(invites.get(fn), fn).toMatch(/communitySuspended\(/);
  });

  it('a mensagem da suspensão existe nas três línguas', () => {
    for (const l of ['pt-PT', 'pt-BR', 'en']) {
      const m = JSON.parse(readFileSync(join(process.cwd(), `messages/${l}.json`), 'utf8'));
      expect(m.social.errors.suspended, l).toBeTruthy();
      expect(m.moderation.suspended.title, l).toBeTruthy();
      for (const r of MODERATION_RULES) expect(m.moderation.rules[r], `${l} ${r}`).toBeTruthy();
    }
  });
});

describe('R85 escrever um aviso', () => {
  const content: BroadcastContent = {
    'pt-PT': { title: 'Olá', body: 'Novidade' },
    'pt-BR': { title: 'Oi', body: 'Novidade' },
    en: { title: 'Hi', body: 'News' },
  };

  it('a impressão digital muda com uma vírgula, a língua ou a página, não com espaços nas pontas', () => {
    const h = broadcastHash(content, 'today');
    expect(broadcastHash({ ...content, en: { title: 'Hi', body: 'News,' } }, 'today')).not.toBe(h);
    expect(broadcastHash(content, 'feed')).not.toBe(h);
    expect(broadcastHash({ ...content, 'pt-PT': { title: ' Olá ', body: 'Novidade ' } }, 'today')).toBe(h);
  });

  it('12 horas entre dois avisos, para trás e para a frente', () => {
    const gap = 12 * H;
    expect(gapProblem(NOW, [new Date(NOW.getTime() - 11 * H)], gap)).not.toBeNull();
    expect(gapProblem(NOW, [new Date(NOW.getTime() + 11 * H)], gap)).not.toBeNull();
    expect(gapProblem(NOW, [new Date(NOW.getTime() - 13 * H), new Date(NOW.getTime() + 12 * H)], gap)).toBeNull();
  });

  it('só abre páginas da lista, nunca endereços livres', () => {
    expect(pagePath('feed')).toBe('/feed');
    expect(pagePath('https://exemplo.com')).toBeNull();
    for (const p of BROADCAST_PAGES) expect(p.path.startsWith('/') && !p.path.startsWith('//')).toBe(true);
    expect(new Set(BROADCAST_PAGES.map((p) => p.key)).size).toBe(BROADCAST_PAGES.length);
  });

  it('escolhe a língua da conta', () => {
    expect(localeOf('PT_BR')).toBe('pt-BR');
    expect(localeOf('EN')).toBe('en');
    expect(localeOf('PT_PT')).toBe('pt-PT');
  });

  it('enviar exige o teste com o texto exato e passa de rascunho uma só vez', () => {
    const body = exportedBodies(ADMIN_ACTIONS).find((f) => f.name === 'sendBroadcast')!.body;
    expect(body).toMatch(/testedHash !== broadcastHash/);
    expect(body).toMatch(/updateMany\(\{ where: \{ id: b\.id, status: 'DRAFT' \}/);
    expect(body).toMatch(/BROADCAST_GAP_MS/);
  });
});
