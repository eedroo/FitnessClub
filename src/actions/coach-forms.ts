'use server';

import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { BASE_FORM, formSchema, newQuestionId, validateAnswers, type FormDraft, type FormQuestion } from '@/lib/coach/forms';
import { canCoachRead, formsAllowed } from '@/lib/coach/permissions';
import { displayName, notifyCoach } from '@/lib/coach/notify';

/** Formulários do coach (R14): modelos (criar, editar, duplicar, arquivar), envio ao aluno e resposta. */
type Result<T = undefined> = ({ ok: true } & (T extends undefined ? object : { data: T })) | { ok: false; error: string };
const fail = (error = 'common.errors.generic') => ({ ok: false as const, error });

const idSchema = z.string().min(1).max(40);

/** Coach com plano pago e verificado (senão, nada destas actions funciona). */
async function paidCoach(): Promise<string | null> {
  const uid = (await auth())?.user?.id;
  if (!uid) return null;
  const profile = await db.coachProfile.findUnique({ where: { userId: uid }, select: { paid: true, status: true } });
  return formsAllowed(profile) ? uid : null;
}

async function ownForm(coachId: string, id: string) {
  return db.coachForm.findFirst({ where: { id, coachId }, select: { id: true, name: true, description: true, questions: true } });
}

/** Novo modelo: a partir do modelo base (textos na língua do coach) ou em branco (uma pergunta para começar). */
export async function createCoachForm(mode: 'base' | 'blank'): Promise<Result<{ id: string }>> {
  const uid = await paidCoach();
  if (!uid) return fail('coach.forms.errors.paid');
  if (mode !== 'base' && mode !== 'blank') return fail();
  const t = await getTranslations('coach.forms');
  const ids: string[] = [];
  const nextId = () => {
    const id = newQuestionId(ids);
    ids.push(id);
    return id;
  };
  const questions: FormQuestion[] =
    mode === 'base'
      ? BASE_FORM.map((b) => ({
          id: nextId(),
          type: b.type,
          label: t(`base.${b.key}.label`),
          required: b.required,
          ...(b.options ? { options: b.options.map((o) => t(`base.${b.key}.options.${o}`)) } : {}),
        }))
      : [{ id: nextId(), type: 'text', label: t('blankQuestion'), required: false }];
  const form = await db.coachForm.create({
    data: { coachId: uid, name: mode === 'base' ? t('baseName') : t('blankName'), description: mode === 'base' ? t('baseDescription') : null, questions: questions as Prisma.InputJsonValue },
  });
  revalidatePath('/coach/programs');
  return { ok: true, data: { id: form.id } };
}

export async function saveCoachForm(id: string, draft: FormDraft): Promise<Result> {
  const uid = await paidCoach();
  if (!uid) return fail('coach.forms.errors.paid');
  const p = formSchema.safeParse(draft);
  if (!idSchema.safeParse(id).success || !p.success) return fail('coach.forms.errors.invalid');
  if (!(await ownForm(uid, id))) return fail();
  await db.coachForm.update({ where: { id }, data: { name: p.data.name, description: p.data.description ?? null, questions: p.data.questions as Prisma.InputJsonValue } });
  revalidatePath('/coach/programs');
  revalidatePath(`/coach/forms/${id}`);
  return { ok: true };
}

export async function duplicateCoachForm(id: string): Promise<Result<{ id: string }>> {
  const uid = await paidCoach();
  if (!uid) return fail('coach.forms.errors.paid');
  if (!idSchema.safeParse(id).success) return fail();
  const f = await ownForm(uid, id);
  if (!f) return fail();
  const t = await getTranslations('coach.forms');
  const copy = await db.coachForm.create({
    data: { coachId: uid, name: t('copyName', { name: f.name }).slice(0, 80), description: f.description, questions: f.questions as Prisma.InputJsonValue },
  });
  revalidatePath('/coach/programs');
  return { ok: true, data: { id: copy.id } };
}

export async function archiveCoachForm(id: string): Promise<Result> {
  const uid = await paidCoach();
  if (!uid) return fail('coach.forms.errors.paid');
  if (!idSchema.safeParse(id).success) return fail();
  const n = await db.coachForm.updateMany({ where: { id, coachId: uid }, data: { archivedAt: new Date() } });
  if (!n.count) return fail();
  revalidatePath('/coach/programs');
  return { ok: true };
}

/** Envia um modelo a um aluno: as perguntas ficam copiadas na resposta; o aluno é avisado. */
export async function sendCoachForm(formId: string, studentId: string): Promise<Result> {
  const uid = await paidCoach();
  if (!uid) return fail('coach.forms.errors.paid');
  if (!idSchema.safeParse(formId).success || !idSchema.safeParse(studentId).success) return fail();
  const [form, link] = await Promise.all([
    db.coachForm.findFirst({ where: { id: formId, coachId: uid, archivedAt: null }, select: { id: true, name: true, questions: true } }),
    db.coachLink.findFirst({ where: { coachId: uid, studentId, status: 'ACTIVE' }, select: { id: true, coachId: true, studentId: true, status: true, consentAt: true } }),
  ]);
  if (!form || !link || !canCoachRead(uid, studentId, link)) return fail();
  const r = await db.coachFormResponse.create({ data: { formId: form.id, linkId: link.id, name: form.name, questions: form.questions as Prisma.InputJsonValue } });
  await notifyCoach(studentId, 'formSent', `/forms/${r.id}`, { coach: await displayName(uid), form: form.name }, `coach-form-${r.id}`);
  revalidatePath(`/coach/students/${studentId}`);
  return { ok: true };
}

/** O aluno responde (uma vez, com o vínculo ativo); o coach é avisado. */
export async function answerCoachForm(responseId: string, raw: Record<string, unknown>): Promise<Result<{ errors?: string[] }>> {
  const uid = (await auth())?.user?.id;
  if (!uid) return fail('common.errors.unauthorized');
  if (!idSchema.safeParse(responseId).success || typeof raw !== 'object' || raw === null) return fail();
  const r = await db.coachFormResponse.findFirst({
    where: { id: responseId, answeredAt: null, link: { studentId: uid, status: 'ACTIVE', consentAt: { not: null } } },
    select: { id: true, questions: true, link: { select: { id: true, coachId: true } } },
  });
  if (!r) return fail('coach.forms.errors.closed');
  const v = validateAnswers(r.questions as FormQuestion[], raw);
  if (!v.ok) return { ok: true, data: { errors: v.errors } };
  await db.coachFormResponse.update({ where: { id: r.id }, data: { answers: v.answers as Prisma.InputJsonValue, answeredAt: new Date() } });
  await notifyCoach(r.link.coachId, 'formAnswered', `/coach/students/${uid}/forms/${r.id}`, { name: await displayName(uid) }, `coach-form-${r.id}`, { linkId: r.link.id });
  revalidatePath(`/forms/${r.id}`);
  revalidatePath('/corpo');
  revalidatePath('/'); // R49: os pedidos do coach vivem no Hoje
  return { ok: true, data: {} };
}
