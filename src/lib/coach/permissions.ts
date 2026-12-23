import type { CoachLinkStatus, CoachStatus, FeatureRollout } from '@prisma/client';

/**
 * Regras de acesso do Módulo Coach, num só sítio e puras (testadas em permissions.test.ts).
 * As páginas e actions carregam os dados e perguntam aqui; nenhuma decide sozinha.
 */
export interface LinkFacts {
  coachId: string;
  studentId: string;
  status: CoachLinkStatus;
  consentAt: Date | null;
}

/** Vínculo que dá acesso: ACTIVE e com consentimento registado. */
export function linkGrantsAccess(link: LinkFacts | null | undefined): link is LinkFacts {
  return !!link && link.status === 'ACTIVE' && link.consentAt !== null;
}

/** O coach lê os dados deste aluno? Só com vínculo ativo entre os dois e consentimento. */
export function canCoachRead(viewerId: string, studentId: string, link: LinkFacts | null | undefined): boolean {
  return linkGrantsAccess(link) && link.coachId === viewerId && link.studentId === studentId && viewerId !== studentId;
}

/** Peso e meta só com o consentimento de dados de saúde do aluno. */
export function canCoachSeeWeight(viewerId: string, studentId: string, link: LinkFacts | null | undefined, studentHealthConsent: boolean): boolean {
  return canCoachRead(viewerId, studentId, link) && studentHealthConsent;
}

/** Chat 1:1: só entre coach e aluno com vínculo ativo (nunca entre duas pessoas comuns). */
export function canChat(a: string, b: string, link: LinkFacts | null | undefined): boolean {
  if (a === b || !linkGrantsAccess(link)) return false;
  return (link.coachId === a && link.studentId === b) || (link.coachId === b && link.studentId === a);
}

/** Arquivo do chat: depois de terminar, os dois leem mas ninguém escreve. */
export function canReadChatArchive(viewerId: string, link: LinkFacts | null | undefined): boolean {
  return !!link && link.status !== 'INVITED' && link.consentAt !== null && (link.coachId === viewerId || link.studentId === viewerId);
}

/**
 * Perfil de coach (bio, galeria): o próprio coach e quem tem ou teve vínculo com ele (com consentimento).
 * Quem só tem o convite vê os mesmos dados no ecrã do convite.
 */
export function canViewCoachProfile(viewerId: string, coachId: string, links: LinkFacts[]): boolean {
  if (viewerId === coachId) return true;
  return links.some((l) => l.coachId === coachId && l.studentId === viewerId && l.consentAt !== null && l.status !== 'INVITED');
}

/** Galeria do perfil de coach: só com plano pago, até `max` fotos, sem repetidas. */
export function galleryAllowed(paid: boolean, urls: string[], max: number): boolean {
  return paid ? urls.length <= max && new Set(urls).size === urls.length : urls.length === 0;
}

/**
 * Formulários do coach (criar modelos e enviá-los): só com plano pago e verificado. O aluno responde aos que recebeu
 * enquanto o vínculo estiver ativo.
 */
export function formsAllowed(coach: { paid: boolean; status: string } | null | undefined): boolean {
  return !!coach && coach.paid && coach.status === 'VERIFIED';
}

/**
 * Comentário de treino pela IA: só no plano avançado (`pro`), com o perfil verificado. O admin tem-no sempre (para
 * testar). Nem o plano pago de entrada o tem.
 */
export function aiCommentAllowed(coach: { pro: boolean; status: string } | null | undefined, isAdmin = false): boolean {
  return !!coach && coach.status === 'VERIFIED' && (coach.pro || isAdmin);
}

/** Modo coach (só interface): pedido nas Definições, com perfil de coach e o módulo visível para a pessoa. */
export function coachModeActive(pref: boolean, hasCoachProfile: boolean, moduleVisible: boolean): boolean {
  return pref && hasCoachProfile && moduleVisible;
}

export type InviteBlock = 'not_coach' | 'pending' | 'rejected' | 'full' | 'module_off';

/** Pode convidar alunos? Só verificado, com o módulo visível e com vagas livres. */
export function inviteBlock(
  profile: { status: CoachStatus; seats: number } | null,
  activeStudents: number,
  moduleVisible: boolean,
): InviteBlock | null {
  if (!profile) return 'not_coach';
  if (!moduleVisible) return 'module_off';
  if (profile.status === 'PENDING') return 'pending';
  if (profile.status === 'REJECTED') return 'rejected';
  if (activeStudents >= profile.seats) return 'full';
  return null;
}

/** Visibilidade do módulo: escondido (HIDDEN), beta (PREMIUM: só coaches beta e os alunos deles) ou todos (ALL). */
export function coachModuleVisible(rollout: FeatureRollout, who: { isBetaCoach: boolean; hasBetaCoach: boolean }): boolean {
  if (rollout === 'ALL') return true;
  if (rollout === 'PREMIUM') return who.isBetaCoach || who.hasBetaCoach;
  return false;
}

export interface ProgramFacts {
  userId: string; // dono
  authorId: string | null; // null = o próprio dono
  ownerCanEdit: boolean;
  coachDraft: boolean;
  coachLinkId: string | null;
}

export const programAuthor = (p: ProgramFacts): string => p.authorId ?? p.userId;

/**
 * Ver o programa: o dono (exceto rascunhos do coach); o coach autor com o vínculo ativo; ou o coach atual do dono
 * (`ownerLink`: vínculo ativo entre os dois), que vê todos os programas do aluno, feitos por ele ou não.
 */
export function canViewProgram(
  viewerId: string,
  p: ProgramFacts,
  link: (LinkFacts & { id: string }) | null | undefined,
  ownerLink?: LinkFacts | null,
): boolean {
  if (p.userId === viewerId) return !p.coachDraft;
  return isCoachOfProgram(viewerId, p, link) || isCoachOfOwner(viewerId, p, ownerLink);
}

/**
 * Editar: o dono se puder editar (não prescrito e não rascunho); o coach autor enquanto o vínculo estiver ativo; o
 * coach atual do dono, também nos programas do próprio aluno (para acompanhar o treino que ele já faz).
 */
export function canEditProgram(
  viewerId: string,
  p: ProgramFacts,
  link: (LinkFacts & { id: string }) | null | undefined,
  ownerLink?: LinkFacts | null,
): boolean {
  if (p.userId === viewerId) return p.ownerCanEdit && !p.coachDraft;
  return isCoachOfProgram(viewerId, p, link) || isCoachOfOwner(viewerId, p, ownerLink);
}

/**
 * Pedir troca de exercício: o aluno dono de um programa feito pelo coach (não rascunho), com o vínculo desse programa
 * ativo. Programas próprios trocam-se diretamente; os do coach passam pela aprovação dele.
 */
export function canRequestSwap(viewerId: string, p: ProgramFacts, link: (LinkFacts & { id: string }) | null | undefined): boolean {
  return (
    p.userId === viewerId &&
    !p.coachDraft &&
    !!p.coachLinkId &&
    programAuthor(p) !== viewerId &&
    !!link &&
    link.id === p.coachLinkId &&
    link.studentId === viewerId &&
    link.coachId === programAuthor(p) &&
    linkGrantsAccess(link)
  );
}

function isCoachOfProgram(viewerId: string, p: ProgramFacts, link: (LinkFacts & { id: string }) | null | undefined): boolean {
  return (
    !!p.coachLinkId &&
    programAuthor(p) === viewerId &&
    !!link &&
    link.id === p.coachLinkId &&
    canCoachRead(viewerId, p.userId, link)
  );
}

/** Coach com vínculo ativo com o dono: todos os programas do aluno, menos os rascunhos (de outro coach). */
function isCoachOfOwner(viewerId: string, p: ProgramFacts, ownerLink: LinkFacts | null | undefined): boolean {
  return !p.coachDraft && canCoachRead(viewerId, p.userId, ownerLink);
}

/** Conteúdo gerado pela IA só chega ao aluno depois de o coach aprovar. */
export function aiVisibleToStudent(item: { approvedAt: Date | null; discardedAt?: Date | null }): boolean {
  return item.approvedAt !== null && !item.discardedAt;
}

/**
 * R48 — Coach em público: só quem tem o documento aprovado (VERIFIED) aparece como coach fora do vínculo (Sobre,
 * Equipa, visto). PENDING e REJECTED têm um perfil normal.
 */
export function isPublicCoach(status: CoachStatus | null | undefined): boolean {
  return status === 'VERIFIED';
}

export interface CoachProfileFacts {
  viewerId: string;
  coachId: string;
  status: CoachStatus | null | undefined;
  /** O módulo de coach está visível para quem vê (rollout). */
  moduleVisible: boolean;
  /** Há um bloqueio entre os dois (em qualquer sentido). */
  blocked: boolean;
  /** Vínculos entre quem vê (como aluno) e este coach. */
  links: LinkFacts[];
}

/** Sobre (bio e fotos): toda a app vê, exceto bloqueados; só coaches verificados e com o módulo visível para quem vê. */
export function canSeeCoachAbout(f: CoachProfileFacts): boolean {
  if (!isPublicCoach(f.status) || f.blocked) return false;
  return f.viewerId === f.coachId || f.moduleVisible;
}

/** Equipa: só o próprio coach e os alunos com vínculo ativo (e consentimento); nunca com bloqueio. */
export function canSeeCoachTeam(f: CoachProfileFacts): boolean {
  if (!isPublicCoach(f.status) || f.blocked) return false;
  if (f.viewerId === f.coachId) return true;
  return f.links.some((l) => l.coachId === f.coachId && l.studentId === f.viewerId && linkGrantsAccess(l));
}

/** Quem aparece na Equipa: alunos com vínculo ativo que escolheram aparecer. Sai sozinho quando a ligação termina. */
export function teamMembers<T extends LinkFacts & { showInTeam: boolean }>(links: T[]): T[] {
  return links.filter((l) => linkGrantsAccess(l) && l.showInTeam);
}

/**
 * `/coaches/[id]` passa para `/u/[handle]` só quando esse perfil abre para quem vê e mostra o Sobre (onde fica
 * «Terminar ligação»). Sem @, com bloqueio, sem verificação ou para o próprio coach (que vê a pré-visualização), fica a
 * página atual — assim «Terminar ligação» nunca deixa de estar acessível.
 */
export function coachProfileRedirect(f: CoachProfileFacts & { handle: string | null }): string | null {
  if (!f.handle || f.viewerId === f.coachId) return null;
  return canSeeCoachAbout(f) ? `/u/${f.handle}` : null;
}
