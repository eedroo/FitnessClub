import 'server-only';
import { db } from '@/lib/db';
import { getConfig } from '@/lib/config/server';
import { coachSeats } from '@/lib/entitlements/limits';
import { COACH_FLAG } from './flag';
import { coachModuleVisible, inviteBlock, type InviteBlock } from './permissions';
import { newInviteCode, newInviteToken } from './invite-code';
import { displayName, notifyCoach } from './notify';

/** Alunos com vínculo ativo (as vagas ocupadas). */
export function activeStudentCount(coachId: string): Promise<number> {
  return db.coachLink.count({ where: { coachId, status: 'ACTIVE' } });
}

/** Pode este coach convidar agora? `null` = sim; senão o motivo (pendente, recusado, plano cheio, módulo desligado). */
export async function coachInviteBlock(coachId: string): Promise<InviteBlock | null> {
  const [profile, flag, students, cfg] = await Promise.all([
    db.coachProfile.findUnique({ where: { userId: coachId }, select: { status: true, seats: true, beta: true, paid: true } }),
    db.featureFlag.findUnique({ where: { key: COACH_FLAG }, select: { rollout: true } }),
    activeStudentCount(coachId),
    getConfig(),
  ]);
  const visible = coachModuleVisible(flag?.rollout ?? 'HIDDEN', { isBetaCoach: !!profile?.beta, hasBetaCoach: false });
  return inviteBlock(profile ? { ...profile, seats: coachSeats(profile, cfg) } : null, students, visible);
}

/** O convite atual do coach (cria um se não houver). Reutilizável até ser revogado. */
export async function currentInvite(coachId: string) {
  const existing = await db.coachInvite.findFirst({ where: { coachId, revokedAt: null }, orderBy: { createdAt: 'desc' } });
  if (existing) return existing;
  for (let i = 0; i < 5; i++) {
    try {
      return await db.coachInvite.create({ data: { coachId, code: newInviteCode(), token: newInviteToken() } });
    } catch {
      // colisão do código (rara): tenta outro
    }
  }
  throw new Error('invite code collision');
}

/** Revoga o convite atual e cria um novo (o link e o código antigos deixam de funcionar). */
export async function renewInvite(coachId: string) {
  await db.coachInvite.updateMany({ where: { coachId, revokedAt: null }, data: { revokedAt: new Date() } });
  return currentInvite(coachId);
}

export type InviteProblem = 'invalid' | 'self' | 'unavailable' | 'full' | 'same_coach';

/** O convite e o que impede aceitar (para o ecrã de consentimento). */
export async function inspectInvite(token: string, studentId: string) {
  const invite = await db.coachInvite.findUnique({
    where: { token },
    select: {
      id: true,
      revokedAt: true,
      coachId: true,
      coach: { select: { name: true, socialProfile: { select: { displayName: true, avatarUrl: true } }, coachProfile: { select: { status: true, bio: true, country: true, gallery: true } } } },
    },
  });
  if (!invite || invite.revokedAt) return { invite: null, problem: 'invalid' as InviteProblem, current: null };
  const current = await db.coachLink.findFirst({
    where: { studentId, status: 'ACTIVE' },
    select: { id: true, coachId: true, coach: { select: { name: true, socialProfile: { select: { displayName: true } } } } },
  });
  let problem: InviteProblem | null = null;
  if (invite.coachId === studentId) problem = 'self';
  else if (current?.coachId === invite.coachId) problem = 'same_coach';
  else {
    const block = await coachInviteBlock(invite.coachId);
    if (block === 'full') problem = 'full';
    else if (block) problem = 'unavailable';
  }
  return { invite, problem, current };
}

/**
 * O convite visto por quem ainda não tem conta (página pública `/invite/<token>`): o coach e se dá para aceitar.
 * Sem dados de nenhum aluno.
 */
export async function inspectPublicInvite(token: string) {
  const invite = await db.coachInvite.findUnique({
    where: { token },
    select: {
      revokedAt: true,
      coachId: true,
      coach: { select: { name: true, socialProfile: { select: { displayName: true, avatarUrl: true } }, coachProfile: { select: { status: true, bio: true, gallery: true } } } },
    },
  });
  if (!invite || invite.revokedAt) return { coach: null, problem: 'invalid' as InviteProblem };
  const block = await coachInviteBlock(invite.coachId);
  const c = invite.coach;
  return {
    coach: {
      name: c.socialProfile?.displayName || c.name || '—',
      avatarUrl: c.socialProfile?.avatarUrl ?? null,
      verified: c.coachProfile?.status === 'VERIFIED',
      bio: c.coachProfile?.bio ?? null,
      gallery: c.coachProfile?.gallery ?? [],
    },
    problem: (block === 'full' ? 'full' : block ? 'unavailable' : null) as InviteProblem | null,
  };
}

/**
 * Aceitar e ligar: consentimento explícito (data e versão). Se o aluno já tinha coach, esse vínculo termina antes
 * (no máximo um coach ativo). Avisa o coach.
 */
export async function acceptInvite(token: string, studentId: string): Promise<{ ok: true; linkId: string } | { ok: false; problem: InviteProblem }> {
  const { invite, problem, current } = await inspectInvite(token, studentId);
  if (!invite || problem) return { ok: false, problem: problem ?? 'invalid' };
  if (current) await endLink(current.id, studentId);
  const cfg = await getConfig();
  const now = new Date();
  const link = await db.coachLink.create({
    data: { coachId: invite.coachId, studentId, inviteId: invite.id, status: 'ACTIVE', acceptedAt: now, consentAt: now, consentVersion: cfg.coach.consentVersion },
  });
  await notifyCoach(invite.coachId, 'accepted', `/coach/students/${studentId}`, { name: await displayName(studentId) }, undefined, { linkId: link.id });
  return { ok: true, linkId: link.id };
}

/**
 * Terminar o vínculo (qualquer dos lados). Tabela de fim:
 * - o aluno fica com tudo; os programas prescritos ficam com ele, só de leitura;
 * - o coach fica com uma cópia (arquivada) de cada programa que fez; rascunhos não enviados saem da conta do aluno;
 * - o acesso do coach e o Pro do vínculo terminam no mesmo instante (as regras leem o estado do vínculo);
 * - o chat passa a arquivo só de leitura; as notas privadas ficam com o coach; a vaga fica livre;
 * - a outra parte recebe um aviso.
 */
export async function endLink(linkId: string, byUserId: string): Promise<boolean> {
  const link = await db.coachLink.findUnique({ where: { id: linkId }, select: { id: true, coachId: true, studentId: true, status: true } });
  if (!link || link.status === 'ENDED' || (byUserId !== link.coachId && byUserId !== link.studentId)) return false;
  const programs = await db.fitnessProgram.findMany({
    where: { coachLinkId: link.id },
    select: {
      id: true, name: true, description: true, kind: true, notes: true, coachDraft: true,
      workouts: {
        where: { archivedAt: null },
        orderBy: { order: 'asc' },
        select: { name: true, notes: true, order: true, items: { orderBy: { order: 'asc' }, select: { exerciseId: true, order: true, targetSets: true, targetRepsMin: true, targetRepsMax: true, targetSec: true, restSec: true, notes: true } } },
      },
    },
  });
  const now = new Date();
  await db.$transaction(async (tx) => {
    const res = await tx.coachLink.updateMany({
      where: { id: link.id, status: { not: 'ENDED' } },
      data: { status: 'ENDED', endedAt: now, endedBy: byUserId === link.coachId ? 'COACH' : 'STUDENT' },
    });
    if (!res.count) return;
    for (const p of programs) {
      await tx.fitnessProgram.create({
        data: {
          userId: link.coachId, authorId: link.coachId, name: p.name, description: p.description, kind: p.kind, notes: p.notes, order: 0, archivedAt: now,
          workouts: {
            create: p.workouts.map((w) => ({ userId: link.coachId, name: w.name, notes: w.notes, order: w.order, items: { create: w.items } })),
          },
        },
      });
    }
    await tx.fitnessProgram.deleteMany({ where: { coachLinkId: link.id, coachDraft: true } });
  });
  const other = byUserId === link.coachId ? link.studentId : link.coachId;
  // R56: o fim pela parte do aluno fica também nos Avisos do coach.
  await notifyCoach(other, 'ended', byUserId === link.coachId ? '/corpo' : '/coach', { name: await displayName(byUserId) }, undefined, other === link.coachId ? { linkId: link.id } : undefined);
  return true;
}
