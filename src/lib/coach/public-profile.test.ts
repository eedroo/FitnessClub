import { describe, expect, it } from 'vitest';
import { canSeeCoachAbout, canSeeCoachTeam, coachProfileRedirect, teamMembers, type CoachProfileFacts, type LinkFacts } from './permissions';

const coachId = 'coach';
const link = (studentId: string, status: LinkFacts['status'], extra: Partial<LinkFacts & { showInTeam: boolean }> = {}) => ({
  coachId,
  studentId,
  status,
  consentAt: status === 'INVITED' ? null : new Date('2026-12-01'),
  showInTeam: false,
  ...extra,
});
const facts = (viewerId: string, extra: Partial<CoachProfileFacts> = {}): CoachProfileFacts => ({
  viewerId,
  coachId,
  status: 'VERIFIED',
  moduleVisible: true,
  blocked: false,
  links: [],
  ...extra,
});

describe('Sobre e Equipa do coach (R48)', () => {
  it('aluno ativo: vê Sobre e Equipa', () => {
    const f = facts('ana', { links: [link('ana', 'ACTIVE')] });
    expect(canSeeCoachAbout(f)).toBe(true);
    expect(canSeeCoachTeam(f)).toBe(true);
  });
  it('antigo aluno: vê o Sobre (como toda a app), não a Equipa', () => {
    const f = facts('rui', { links: [link('rui', 'ENDED')] });
    expect(canSeeCoachAbout(f)).toBe(true);
    expect(canSeeCoachTeam(f)).toBe(false);
  });
  it('desconhecido: Sobre só com o módulo visível; nunca a Equipa', () => {
    expect(canSeeCoachAbout(facts('x'))).toBe(true);
    expect(canSeeCoachAbout(facts('x', { moduleVisible: false }))).toBe(false);
    expect(canSeeCoachTeam(facts('x'))).toBe(false);
  });
  it('convidado sem consentimento: não vê a Equipa', () => {
    expect(canSeeCoachTeam(facts('ze', { links: [link('ze', 'INVITED')] }))).toBe(false);
  });
  it('aluno ativo bloqueado: nem Sobre nem Equipa', () => {
    const f = facts('ana', { links: [link('ana', 'ACTIVE')], blocked: true });
    expect(canSeeCoachAbout(f)).toBe(false);
    expect(canSeeCoachTeam(f)).toBe(false);
  });
  it('só VERIFIED é coach em público (PENDING e REJECTED não)', () => {
    for (const status of ['PENDING', 'REJECTED'] as const) {
      const f = facts('ana', { status, links: [link('ana', 'ACTIVE')] });
      expect(canSeeCoachAbout(f)).toBe(false);
      expect(canSeeCoachTeam(f)).toBe(false);
    }
  });
  it('o próprio coach vê tudo, mesmo sem o módulo', () => {
    const f = facts(coachId, { moduleVisible: false });
    expect(canSeeCoachAbout(f)).toBe(true);
    expect(canSeeCoachTeam(f)).toBe(true);
  });
  it('Equipa: só ativos que escolheram aparecer', () => {
    const list = [link('a', 'ACTIVE', { showInTeam: true }), link('b', 'ACTIVE'), link('c', 'ENDED', { showInTeam: true }), link('e', 'INVITED', { showInTeam: true })];
    expect(teamMembers(list).map((l) => l.studentId)).toEqual(['a']);
  });
});

describe('/coaches/[id] → /u/[handle] (R48)', () => {
  it('redireciona quando o perfil abre e mostra o Sobre', () => {
    expect(coachProfileRedirect({ ...facts('ana', { links: [link('ana', 'ACTIVE')] }), handle: 'andre' })).toBe('/u/andre');
  });
  it('aluno ativo bloqueado pelo coach: fica a página atual (Terminar ligação acessível)', () => {
    expect(coachProfileRedirect({ ...facts('ana', { links: [link('ana', 'ACTIVE')], blocked: true }), handle: 'andre' })).toBeNull();
  });
  it('coach que perdeu a verificação: fica a página atual', () => {
    expect(coachProfileRedirect({ ...facts('ana', { status: 'REJECTED', links: [link('ana', 'ACTIVE')] }), handle: 'andre' })).toBeNull();
  });
  it('sem @ ou o próprio coach: fica a página atual', () => {
    expect(coachProfileRedirect({ ...facts('ana', { links: [link('ana', 'ACTIVE')] }), handle: null })).toBeNull();
    expect(coachProfileRedirect({ ...facts(coachId), handle: 'andre' })).toBeNull();
  });
});
