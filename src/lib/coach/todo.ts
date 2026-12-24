/**
 * R56 — «Por tratar» do coach (puro, testado). Calcula-se dos dados que já existem (sem tabela de tarefas): cada linha
 * aparece enquanto o pedido está por fazer e sai quando fica feito. Usado no Hoje, na página Por tratar e na ficha.
 *
 * Duas listas independentes:
 * - «À tua espera» (`waiting`): o que pede uma ação ao coach.
 * - «Do aluno» (`fromStudent`): o que o coach pediu e ainda não chegou.
 */
import type { DateISO } from '@/lib/dates';
import { reviewDue } from './review';

export type TodoGroup = 'requests' | 'programs' | 'reports' | 'inactive';

interface Base {
  id: string;
  studentId: string;
  linkId: string;
  name: string;
  avatarUrl: string | null;
  at: Date; // quando o pedido chegou (ordena dentro do grupo)
}

export type TodoItem =
  | (Base & { kind: 'swap'; group: 'requests'; from: string; to: string; reason: string | null; workoutId: string; workoutName: string })
  | (Base & { kind: 'ticket'; group: 'requests'; ticketId: string; exercise: string; text: string })
  | (Base & { kind: 'anamnesis'; group: 'requests'; update: boolean })
  | (Base & { kind: 'review'; group: 'programs'; programId: string; programName: string; reviewAt: DateISO; today: DateISO })
  | (Base & { kind: 'draft'; group: 'programs'; programId: string; programName: string })
  | (Base & { kind: 'report'; group: 'reports'; requestId: string; monthly: boolean })
  | (Base & { kind: 'inactive'; group: 'inactive'; alert: 'inactive' | 'drop'; daysSince: number | null; lastDate: DateISO | null; muted: boolean });

export type FromStudentItem = Base & { kind: 'weekPlan' | 'photo' | 'form' | 'anamnesis'; formName?: string; formId?: string };

export interface TodoStudent {
  linkId: string;
  studentId: string;
  name: string;
  avatarUrl: string | null;
  today: DateISO;
  acceptedAt: Date | null;
  alerts: ('inactive' | 'drop')[];
  daysSince: number | null;
  lastDate: DateISO | null;
  trainedToday: boolean;
  remindedToday: boolean;
  muted: boolean;
  photoRequestedAt: Date | null;
}

export interface TodoInput {
  students: TodoStudent[];
  swaps: { id: string; linkId: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; createdAt: Date; from: string; to: string; reason: string | null; workoutId: string; workoutName: string }[];
  tickets: { id: string; linkId: string; status: 'OPEN' | 'ANSWERED' | 'RESOLVED'; createdAt: Date; exercise: string; text: string }[];
  programs: { id: string; linkId: string; name: string; coachDraft: boolean; archived: boolean; reviewAt: DateISO | null; createdAt: Date }[];
  reports: { id: string; studentId: string; kind: 'COACH_RETRO' | 'COACH_MONTHLY'; status: string; approved: boolean; at: Date }[];
  anamneses: { studentId: string; completedAt: Date | null; updatedAt: Date; updateRequestedAt: Date | null; flags: boolean }[];
  /** Quando o coach abriu a anamnese de cada vínculo (`CoachLink.anamnesisSeenAt`). */
  anamnesisSeen: Record<string, Date | null>;
  weekPlans: { id: string; linkId: string; askedAt: Date; answered: boolean }[];
  forms: { id: string; linkId: string; name: string; sentAt: Date; answered: boolean }[];
}

const GROUP_ORDER: TodoGroup[] = ['requests', 'programs', 'reports', 'inactive'];

export function buildTodo(i: TodoInput): { waiting: TodoItem[]; fromStudent: FromStudentItem[] } {
  const byLink = new Map(i.students.map((s) => [s.linkId, s]));
  const byStudent = new Map(i.students.map((s) => [s.studentId, s]));
  const base = (s: TodoStudent, id: string, at: Date): Base => ({ id, studentId: s.studentId, linkId: s.linkId, name: s.name, avatarUrl: s.avatarUrl, at });
  const waiting: TodoItem[] = [];

  for (const w of i.swaps) {
    const s = byLink.get(w.linkId);
    if (s && w.status === 'PENDING') waiting.push({ ...base(s, `swap-${w.id}`, w.createdAt), kind: 'swap', group: 'requests', from: w.from, to: w.to, reason: w.reason, workoutId: w.workoutId, workoutName: w.workoutName });
  }
  for (const t of i.tickets) {
    const s = byLink.get(t.linkId);
    if (s && t.status === 'OPEN') waiting.push({ ...base(s, `ticket-${t.id}`, t.createdAt), kind: 'ticket', group: 'requests', ticketId: t.id, exercise: t.exercise, text: t.text });
  }
  for (const a of i.anamneses) {
    const s = byStudent.get(a.studentId);
    if (!s || !a.completedAt || !a.flags) continue;
    const seen = i.anamnesisSeen[s.linkId];
    if (seen && seen >= a.updatedAt) continue; // o coach já a abriu depois da última mudança
    waiting.push({ ...base(s, `anamnesis-${s.linkId}`, a.updatedAt), kind: 'anamnesis', group: 'requests', update: a.completedAt.getTime() < a.updatedAt.getTime() - 60_000 });
  }
  for (const p of i.programs) {
    const s = byLink.get(p.linkId);
    if (!s || p.archived) continue;
    if (p.coachDraft) waiting.push({ ...base(s, `draft-${p.id}`, p.createdAt), kind: 'draft', group: 'programs', programId: p.id, programName: p.name });
    else if (p.reviewAt && reviewDue(p.reviewAt, s.today))
      waiting.push({ ...base(s, `review-${p.id}`, new Date(`${p.reviewAt}T00:00:00Z`)), kind: 'review', group: 'programs', programId: p.id, programName: p.name, reviewAt: p.reviewAt, today: s.today });
  }
  for (const r of i.reports) {
    const s = byStudent.get(r.studentId);
    if (s && r.status === 'DONE' && !r.approved) waiting.push({ ...base(s, `report-${r.id}`, r.at), kind: 'report', group: 'reports', requestId: r.id, monthly: r.kind === 'COACH_MONTHLY' });
  }
  for (const s of i.students) {
    // Sem treinar: os alertas atuais; depois de «Lembrar», só volta no dia seguinte se ainda não treinou.
    if (!s.alerts.length || s.trainedToday || s.remindedToday) continue;
    waiting.push({
      ...base(s, `inactive-${s.linkId}`, new Date(`${s.lastDate ?? s.today}T00:00:00Z`)),
      kind: 'inactive',
      group: 'inactive',
      alert: s.alerts.includes('inactive') ? 'inactive' : 'drop',
      daysSince: s.daysSince,
      lastDate: s.lastDate,
      muted: s.muted,
    });
  }
  waiting.sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || a.at.getTime() - b.at.getTime());

  const fromStudent: FromStudentItem[] = [];
  for (const w of i.weekPlans) {
    const s = byLink.get(w.linkId);
    if (s && !w.answered) fromStudent.push({ ...base(s, `weekPlan-${w.id}`, w.askedAt), kind: 'weekPlan' });
  }
  for (const s of i.students) if (s.photoRequestedAt) fromStudent.push({ ...base(s, `photo-${s.linkId}`, s.photoRequestedAt), kind: 'photo' });
  for (const f of i.forms) {
    const s = byLink.get(f.linkId);
    if (s && !f.answered) fromStudent.push({ ...base(s, `form-${f.id}`, f.sentAt), kind: 'form', formName: f.name, formId: f.id });
  }
  for (const s of i.students) {
    const a = i.anamneses.find((x) => x.studentId === s.studentId);
    if (!a?.completedAt) fromStudent.push({ ...base(s, `anamnesisAsk-${s.linkId}`, s.acceptedAt ?? new Date(0)), kind: 'anamnesis' });
    else if (a.updateRequestedAt && a.updateRequestedAt > a.completedAt) fromStudent.push({ ...base(s, `anamnesisAsk-${s.linkId}`, a.updateRequestedAt), kind: 'anamnesis' });
  }
  fromStudent.sort((a, b) => a.at.getTime() - b.at.getTime());
  return { waiting, fromStudent };
}

/** Quantas linhas aparecem no Hoje antes de «Ver as N». */
export const TODO_VISIBLE = 3;
