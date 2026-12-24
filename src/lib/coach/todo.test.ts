import { describe, expect, it } from 'vitest';
import { buildTodo, type TodoInput, type TodoStudent } from './todo';

const d = (iso: string) => new Date(`${iso}T10:00:00Z`);
const student = (over: Partial<TodoStudent> = {}): TodoStudent => ({
  linkId: 'l1',
  studentId: 's1',
  name: 'Inês',
  avatarUrl: null,
  today: '2026-12-22',
  acceptedAt: d('2026-11-01'),
  alerts: [],
  daysSince: 1,
  lastDate: '2026-12-21',
  trainedToday: false,
  remindedToday: false,
  muted: false,
  photoRequestedAt: null,
  ...over,
});
const empty = (over: Partial<TodoInput> = {}): TodoInput => ({
  students: [student()],
  swaps: [],
  tickets: [],
  programs: [],
  reports: [],
  anamneses: [{ studentId: 's1', completedAt: d('2026-11-02'), updatedAt: d('2026-11-02'), updateRequestedAt: null, flags: false }],
  anamnesisSeen: {},
  weekPlans: [],
  forms: [],
  ...over,
});
const kinds = (i: TodoInput) => buildTodo(i).waiting.map((x) => x.kind);
const asks = (i: TodoInput) => buildTodo(i).fromStudent.map((x) => x.kind);

describe('Por tratar — À tua espera', () => {
  const swap = { id: 'w', linkId: 'l1', createdAt: d('2026-12-22'), from: 'Agachamento', to: 'Leg press', reason: null, workoutId: 'wk', workoutName: 'Pernas' };
  it('troca: aparece pendente, sai aprovada ou recusada', () => {
    expect(kinds(empty({ swaps: [{ ...swap, status: 'PENDING' }] }))).toEqual(['swap']);
    expect(kinds(empty({ swaps: [{ ...swap, status: 'APPROVED' }] }))).toEqual([]);
    expect(kinds(empty({ swaps: [{ ...swap, status: 'REJECTED' }] }))).toEqual([]);
  });

  const ticket = { id: 't', linkId: 'l1', createdAt: d('2026-12-21'), exercise: 'Remada', text: 'Sinto na lombar' };
  it('dúvida: aparece aberta, sai respondida ou resolvida', () => {
    expect(kinds(empty({ tickets: [{ ...ticket, status: 'OPEN' }] }))).toEqual(['ticket']);
    expect(kinds(empty({ tickets: [{ ...ticket, status: 'ANSWERED' }] }))).toEqual([]);
    expect(kinds(empty({ tickets: [{ ...ticket, status: 'RESOLVED' }] }))).toEqual([]);
  });

  const prog = { id: 'p', linkId: 'l1', name: 'Força', coachDraft: false, archived: false, createdAt: d('2026-11-01') };
  it('rever programa: aparece no prazo, sai ao mudar o prazo, ao retirá-lo ou ao arquivar (programa novo)', () => {
    expect(kinds(empty({ programs: [{ ...prog, reviewAt: '2026-12-22' }] }))).toEqual(['review']);
    expect(kinds(empty({ programs: [{ ...prog, reviewAt: '2026-12-20' }] }))).toEqual(['review']);
    expect(kinds(empty({ programs: [{ ...prog, reviewAt: '2027-01-19' }] }))).toEqual([]); // manter / ajustar com prazo novo
    expect(kinds(empty({ programs: [{ ...prog, reviewAt: null }] }))).toEqual([]);
    expect(kinds(empty({ programs: [{ ...prog, reviewAt: '2026-12-20', archived: true }] }))).toEqual([]);
  });

  it('programa por enviar: aparece rascunho, sai enviado ou apagado', () => {
    expect(kinds(empty({ programs: [{ ...prog, coachDraft: true, reviewAt: null }] }))).toEqual(['draft']);
    expect(kinds(empty({ programs: [{ ...prog, coachDraft: false, reviewAt: null }] }))).toEqual([]);
    expect(kinds(empty({ programs: [] }))).toEqual([]);
  });

  const report = { id: 'r', studentId: 's1', kind: 'COACH_RETRO' as const, at: d('2026-12-21') };
  it('relatório por rever: aparece com o rascunho da IA, sai enviado ou descartado', () => {
    expect(kinds(empty({ reports: [{ ...report, status: 'DONE', approved: false }] }))).toEqual(['report']);
    expect(kinds(empty({ reports: [{ ...report, kind: 'COACH_MONTHLY', status: 'DONE', approved: false }] }))).toEqual(['report']);
    expect(kinds(empty({ reports: [{ ...report, status: 'DONE', approved: true }] }))).toEqual([]);
    expect(kinds(empty({ reports: [{ ...report, status: 'DISCARDED', approved: false }] }))).toEqual([]);
    expect(kinds(empty({ reports: [{ ...report, status: 'PENDING', approved: false }] }))).toEqual([]);
  });

  it('anamnese com atenção: aparece preenchida ou atualizada com alertas, sai quando o coach a abre', () => {
    const a = { studentId: 's1', completedAt: d('2026-12-20'), updatedAt: d('2026-12-20'), updateRequestedAt: null, flags: true };
    expect(kinds(empty({ anamneses: [a] }))).toEqual(['anamnesis']);
    expect(kinds(empty({ anamneses: [{ ...a, flags: false }] }))).toEqual([]);
    expect(kinds(empty({ anamneses: [a], anamnesisSeen: { l1: d('2026-12-21') } }))).toEqual([]);
    // atualizada depois de aberta: volta
    expect(kinds(empty({ anamneses: [{ ...a, updatedAt: d('2026-12-22') }], anamnesisSeen: { l1: d('2026-12-21') } }))).toEqual(['anamnesis']);
  });

  it('aluno sem treinar: aparece com alertas, sai quando treina, e depois de «Lembrar» só volta no dia seguinte', () => {
    expect(kinds(empty({ students: [student({ alerts: ['inactive'], daysSince: 8 })] }))).toEqual(['inactive']);
    expect(kinds(empty({ students: [student({ alerts: ['drop'] })] }))).toEqual(['inactive']);
    expect(kinds(empty({ students: [student({ alerts: [] })] }))).toEqual([]);
    expect(kinds(empty({ students: [student({ alerts: ['inactive'], trainedToday: true })] }))).toEqual([]);
    expect(kinds(empty({ students: [student({ alerts: ['inactive'], remindedToday: true })] }))).toEqual([]);
  });

  it('lembretes silenciados: a linha pede «Mensagem» em vez de «Lembrar»', () => {
    const [row] = buildTodo(empty({ students: [student({ alerts: ['inactive'], muted: true })] })).waiting;
    expect(row?.kind === 'inactive' && row.muted).toBe(true);
  });

  it('ordem: pedidos do aluno (do mais antigo ao mais novo), programas, relatórios, sem treinar', () => {
    const items = buildTodo(
      empty({
        students: [student({ alerts: ['inactive'] })],
        reports: [{ ...report, status: 'DONE', approved: false }],
        programs: [{ ...prog, coachDraft: true, reviewAt: null }],
        swaps: [{ ...swap, status: 'PENDING' }],
        tickets: [{ ...ticket, status: 'OPEN' }],
      }),
    ).waiting;
    expect(items.map((x) => x.kind)).toEqual(['ticket', 'swap', 'draft', 'report', 'inactive']);
  });

  it('vínculos que não estão na lista (terminados) não contam', () => {
    expect(kinds(empty({ swaps: [{ ...swap, linkId: 'outro', status: 'PENDING' }] }))).toEqual([]);
  });
});

describe('Por tratar — Do aluno', () => {
  it('dias, foto, formulários e anamnese: aparecem pedidos e saem quando chegam', () => {
    const i = empty({
      students: [student({ photoRequestedAt: d('2026-12-19') })],
      weekPlans: [{ id: 'wp', linkId: 'l1', askedAt: d('2026-12-20'), answered: false }],
      forms: [{ id: 'f', linkId: 'l1', name: 'Sono', sentAt: d('2026-12-18'), answered: false }],
      anamneses: [{ studentId: 's1', completedAt: d('2026-11-02'), updatedAt: d('2026-11-02'), updateRequestedAt: d('2026-12-21'), flags: false }],
    });
    expect(asks(i)).toEqual(['form', 'photo', 'weekPlan', 'anamnesis']);
    expect(
      asks({
        ...i,
        students: [student()],
        weekPlans: [{ id: 'wp', linkId: 'l1', askedAt: d('2026-12-20'), answered: true }],
        forms: [{ id: 'f', linkId: 'l1', name: 'Sono', sentAt: d('2026-12-18'), answered: true }],
        anamneses: [{ studentId: 's1', completedAt: d('2026-12-22'), updatedAt: d('2026-12-22'), updateRequestedAt: d('2026-12-21'), flags: false }],
      }),
    ).toEqual([]);
  });
  it('anamnese por preencher conta como pedida desde o início do acompanhamento', () => {
    expect(asks(empty({ anamneses: [] }))).toEqual(['anamnesis']);
  });
});
