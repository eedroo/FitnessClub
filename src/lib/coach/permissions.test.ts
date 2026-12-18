import { describe, expect, it } from 'vitest';
import {
  coachModeActive,
  canViewCoachProfile,
  galleryAllowed,
  formsAllowed,
  aiCommentAllowed,
  aiVisibleToStudent,
  canChat,
  canCoachRead,
  canCoachSeeWeight,
  canEditProgram,
  canReadChatArchive,
  canRequestSwap,
  canViewProgram,
  coachModuleVisible,
  inviteBlock,
  type LinkFacts,
  type ProgramFacts,
} from './permissions';

const consent = new Date('2026-12-01T00:00:00Z');
const active: LinkFacts & { id: string } = { id: 'l1', coachId: 'coach', studentId: 'ana', status: 'ACTIVE', consentAt: consent };

describe('coach lê dados do aluno', () => {
  it('sem vínculo ativo ou sem consentimento não lê nada', () => {
    expect(canCoachRead('coach', 'ana', null)).toBe(false);
    expect(canCoachRead('coach', 'ana', { ...active, status: 'INVITED' })).toBe(false);
    expect(canCoachRead('coach', 'ana', { ...active, consentAt: null })).toBe(false);
    expect(canCoachRead('coach', 'ana', active)).toBe(true);
  });
  it('vínculo terminado corta o acesso no mesmo instante', () => {
    expect(canCoachRead('coach', 'ana', { ...active, status: 'ENDED' })).toBe(false);
  });
  it('o vínculo de outro aluno ou de outro coach não serve', () => {
    expect(canCoachRead('coach', 'bia', active)).toBe(false);
    expect(canCoachRead('outro', 'ana', active)).toBe(false);
    expect(canCoachRead('ana', 'ana', active)).toBe(false);
  });
  it('peso só com consentimento de saúde', () => {
    expect(canCoachSeeWeight('coach', 'ana', active, false)).toBe(false);
    expect(canCoachSeeWeight('coach', 'ana', active, true)).toBe(true);
  });
});

describe('chat', () => {
  it('impossível entre duas pessoas comuns', () => {
    expect(canChat('ana', 'bia', null)).toBe(false);
    expect(canChat('ana', 'bia', active)).toBe(false);
  });
  it('coach e aluno com vínculo ativo, nos dois sentidos', () => {
    expect(canChat('coach', 'ana', active)).toBe(true);
    expect(canChat('ana', 'coach', active)).toBe(true);
  });
  it('terminado: arquivo só de leitura para os dois', () => {
    const ended = { ...active, status: 'ENDED' as const };
    expect(canChat('coach', 'ana', ended)).toBe(false);
    expect(canReadChatArchive('ana', ended)).toBe(true);
    expect(canReadChatArchive('coach', ended)).toBe(true);
    expect(canReadChatArchive('bia', ended)).toBe(false);
  });
});

describe('programas', () => {
  const own: ProgramFacts = { userId: 'ana', authorId: null, ownerCanEdit: true, coachDraft: false, coachLinkId: null };
  const prescribed: ProgramFacts = { userId: 'ana', authorId: 'coach', ownerCanEdit: false, coachDraft: false, coachLinkId: 'l1' };
  it('o aluno edita os seus mas não um programa prescrito', () => {
    expect(canEditProgram('ana', own, null)).toBe(true);
    expect(canEditProgram('ana', prescribed, active)).toBe(false);
    expect(canViewProgram('ana', prescribed, active)).toBe(true);
  });
  it('pedir troca: só o aluno, num programa do coach, com o vínculo ativo', () => {
    expect(canRequestSwap('ana', prescribed, active)).toBe(true);
    expect(canRequestSwap('ana', own, null)).toBe(false);
    expect(canRequestSwap('coach', prescribed, active)).toBe(false);
    expect(canRequestSwap('ana', { ...prescribed, coachDraft: true }, active)).toBe(false);
    expect(canRequestSwap('ana', prescribed, { ...active, status: 'ENDED' })).toBe(false);
    expect(canRequestSwap('ana', prescribed, { ...active, id: 'outro' })).toBe(false);
  });
  it('rascunho do coach fica invisível ao aluno', () => {
    expect(canViewProgram('ana', { ...prescribed, coachDraft: true }, active)).toBe(false);
  });
  it('o coach autor edita só com vínculo ativo; depois o programa fica com o aluno', () => {
    expect(canEditProgram('coach', prescribed, active)).toBe(true);
    expect(canEditProgram('coach', prescribed, { ...active, status: 'ENDED' })).toBe(false);
    expect(canViewProgram('coach', prescribed, { ...active, status: 'ENDED' })).toBe(false);
    expect(canViewProgram('ana', prescribed, { ...active, status: 'ENDED' })).toBe(true);
    expect(canEditProgram('outro', prescribed, active)).toBe(false);
    expect(canViewProgram('coach', own, active)).toBe(false);
  });
  it('o coach atual vê e edita todos os programas do aluno, feitos por ele ou não', () => {
    const fromOldCoach: ProgramFacts = { userId: 'ana', authorId: 'antigo', ownerCanEdit: false, coachDraft: false, coachLinkId: 'l0' };
    expect(canViewProgram('coach', own, null, active)).toBe(true);
    expect(canEditProgram('coach', own, null, active)).toBe(true);
    expect(canViewProgram('coach', fromOldCoach, null, active)).toBe(true);
    expect(canEditProgram('coach', fromOldCoach, null, active)).toBe(true);
    // Rascunhos de outro coach, vínculo terminado ou de outra pessoa: nada.
    expect(canViewProgram('coach', { ...fromOldCoach, coachDraft: true }, null, active)).toBe(false);
    expect(canViewProgram('coach', own, null, { ...active, status: 'ENDED' })).toBe(false);
    expect(canViewProgram('coach', own, null, { ...active, consentAt: null })).toBe(false);
    expect(canViewProgram('outro', own, null, active)).toBe(false);
    expect(canViewProgram('coach', { ...own, userId: 'bia' }, null, active)).toBe(false);
  });
});

describe('convites e módulo', () => {
  it('pendente ou recusado não convida; plano cheio bloqueia', () => {
    expect(inviteBlock(null, 0, true)).toBe('not_coach');
    expect(inviteBlock({ status: 'PENDING', seats: 3 }, 0, true)).toBe('pending');
    expect(inviteBlock({ status: 'REJECTED', seats: 3 }, 0, true)).toBe('rejected');
    expect(inviteBlock({ status: 'VERIFIED', seats: 3 }, 3, true)).toBe('full');
    expect(inviteBlock({ status: 'VERIFIED', seats: 3 }, 2, true)).toBeNull();
    expect(inviteBlock({ status: 'VERIFIED', seats: 3 }, 0, false)).toBe('module_off');
  });
  it('beta: só coaches beta e os alunos deles', () => {
    expect(coachModuleVisible('HIDDEN', { isBetaCoach: true, hasBetaCoach: true })).toBe(false);
    expect(coachModuleVisible('PREMIUM', { isBetaCoach: false, hasBetaCoach: false })).toBe(false);
    expect(coachModuleVisible('PREMIUM', { isBetaCoach: true, hasBetaCoach: false })).toBe(true);
    expect(coachModuleVisible('PREMIUM', { isBetaCoach: false, hasBetaCoach: true })).toBe(true);
    expect(coachModuleVisible('ALL', { isBetaCoach: false, hasBetaCoach: false })).toBe(true);
  });
});

describe('IA', () => {
  it('nada da IA chega ao aluno sem aprovação do coach', () => {
    expect(aiVisibleToStudent({ approvedAt: null })).toBe(false);
    expect(aiVisibleToStudent({ approvedAt: consent, discardedAt: consent })).toBe(false);
    expect(aiVisibleToStudent({ approvedAt: consent })).toBe(true);
  });
});

describe('perfil de coach e galeria', () => {
  const at = new Date('2026-12-01');
  const link = (status: 'ACTIVE' | 'ENDED' | 'INVITED', consentAt: Date | null = at) => ({ coachId: 'c', studentId: 's', status, consentAt });
  it('o próprio coach e alunos (atuais ou antigos) veem o perfil', () => {
    expect(canViewCoachProfile('c', 'c', [])).toBe(true);
    expect(canViewCoachProfile('s', 'c', [link('ACTIVE')])).toBe(true);
    expect(canViewCoachProfile('s', 'c', [link('ENDED')])).toBe(true);
  });
  it('terceiros e convites sem consentimento não veem', () => {
    expect(canViewCoachProfile('x', 'c', [link('ACTIVE')])).toBe(false);
    expect(canViewCoachProfile('s', 'c', [link('INVITED', null)])).toBe(false);
    expect(canViewCoachProfile('s', 'c', [])).toBe(false);
  });
  it('galeria só no plano pago, até ao máximo e sem repetidas', () => {
    expect(galleryAllowed(false, ['a'], 4)).toBe(false);
    expect(galleryAllowed(false, [], 4)).toBe(true);
    expect(galleryAllowed(true, ['a', 'b', 'c', 'd'], 4)).toBe(true);
    expect(galleryAllowed(true, ['a', 'b', 'c', 'd', 'e'], 4)).toBe(false);
    expect(galleryAllowed(true, ['a', 'a'], 4)).toBe(false);
  });
});

describe('modo coach', () => {
  it('só com o pedido, perfil de coach e módulo visível', () => {
    expect(coachModeActive(true, true, true)).toBe(true);
    expect(coachModeActive(false, true, true)).toBe(false);
    expect(coachModeActive(true, false, true)).toBe(false);
    expect(coachModeActive(true, true, false)).toBe(false);
  });
});

describe('formsAllowed (R14)', () => {
  it('só coaches verificados com plano pago', () => {
    expect(formsAllowed({ paid: true, status: 'VERIFIED' })).toBe(true);
    expect(formsAllowed({ paid: false, status: 'VERIFIED' })).toBe(false);
    expect(formsAllowed({ paid: true, status: 'PENDING' })).toBe(false);
    expect(formsAllowed(null)).toBe(false);
  });
});

describe('aiCommentAllowed (R16)', () => {
  it('só no plano avançado ou para o admin, sempre verificado', () => {
    expect(aiCommentAllowed({ pro: true, status: 'VERIFIED' })).toBe(true);
    expect(aiCommentAllowed({ pro: false, status: 'VERIFIED' })).toBe(false);
    expect(aiCommentAllowed({ pro: false, status: 'VERIFIED' }, true)).toBe(true);
    expect(aiCommentAllowed({ pro: true, status: 'PENDING' }, true)).toBe(false);
    expect(aiCommentAllowed(null, true)).toBe(false);
  });
});
