import { z } from 'zod';

/**
 * Formulários do coach (puro, testado): o coach monta os seus modelos (perguntas próprias ou a partir do modelo base)
 * e envia-os aos alunos. Só para coaches com plano pago (`formsAllowed` em permissions.ts).
 * Ao enviar, as perguntas ficam copiadas na resposta: mudar o modelo depois não mexe no que o aluno já recebeu.
 */
export const QUESTION_TYPES = ['text', 'long', 'number', 'yesno', 'single', 'multi', 'scale'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const FORM_LIMITS = { questions: 40, options: 10, label: 200, help: 300, name: 80, description: 500, text: 200, long: 2000 } as const;

const optionsTypes: QuestionType[] = ['single', 'multi'];

export const questionSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]{1,12}$/),
    type: z.enum(QUESTION_TYPES),
    label: z.string().trim().min(1).max(FORM_LIMITS.label),
    help: z.string().trim().max(FORM_LIMITS.help).optional().transform((v) => v || undefined),
    required: z.boolean(),
    options: z.array(z.string().trim().min(1).max(80)).max(FORM_LIMITS.options).optional(),
  })
  .transform((q) => (optionsTypes.includes(q.type) ? q : { ...q, options: undefined }))
  .refine((q) => !optionsTypes.includes(q.type) || ((q.options?.length ?? 0) >= 2 && new Set(q.options).size === q.options!.length), { message: 'options' });

export type FormQuestion = z.output<typeof questionSchema>;

export const formSchema = z
  .object({
    name: z.string().trim().min(1).max(FORM_LIMITS.name),
    description: z.string().trim().max(FORM_LIMITS.description).optional().transform((v) => v || undefined),
    questions: z.array(questionSchema).min(1).max(FORM_LIMITS.questions),
  })
  .refine((f) => new Set(f.questions.map((q) => q.id)).size === f.questions.length, { message: 'ids' });

export type FormDraft = z.input<typeof formSchema>;

/** Escala de 1 a 5 (ex.: sono, stress, energia). */
export const SCALE = { min: 1, max: 5 } as const;

export type Answer = string | number | boolean | string[] | null;

/** Valida as respostas contra as perguntas; devolve as respostas limpas ou os ids das perguntas com erro. */
export function validateAnswers(questions: FormQuestion[], raw: Record<string, unknown>): { ok: true; answers: Record<string, Answer> } | { ok: false; errors: string[] } {
  const answers: Record<string, Answer> = {};
  const errors: string[] = [];
  for (const q of questions) {
    const v = raw[q.id];
    const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
    if (empty) {
      if (q.required) errors.push(q.id);
      answers[q.id] = null;
      continue;
    }
    const ok = ((): Answer | undefined => {
      switch (q.type) {
        case 'text':
        case 'long': {
          if (typeof v !== 'string') return undefined;
          const s = v.trim();
          return s && s.length <= (q.type === 'text' ? FORM_LIMITS.text : FORM_LIMITS.long) ? s : undefined;
        }
        case 'number': {
          const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.')) : NaN;
          return Number.isFinite(n) && Math.abs(n) < 1e6 ? n : undefined;
        }
        case 'yesno':
          return typeof v === 'boolean' ? v : undefined;
        case 'scale':
          return typeof v === 'number' && Number.isInteger(v) && v >= SCALE.min && v <= SCALE.max ? v : undefined;
        case 'single':
          return typeof v === 'string' && q.options?.includes(v) ? v : undefined;
        case 'multi':
          return Array.isArray(v) && v.every((x) => typeof x === 'string' && q.options?.includes(x)) ? [...new Set(v as string[])] : undefined;
      }
    })();
    if (ok === undefined) errors.push(q.id);
    else answers[q.id] = ok;
  }
  return errors.length ? { ok: false, errors } : { ok: true, answers };
}

/** Id curto para uma pergunta nova (único no formulário). */
export function newQuestionId(existing: string[], random: () => number = Math.random): string {
  for (;;) {
    const id = Math.floor(random() * 36 ** 6).toString(36).padStart(6, '0');
    if (!existing.includes(id)) return id;
  }
}

/**
 * Modelo base (as perguntas da anamnese da plataforma e outras habituais). Os textos vêm das mensagens, na língua do
 * coach, e são copiados para um formulário dele, que pode mudar tudo.
 */
export const BASE_FORM: { key: string; type: QuestionType; required: boolean; options?: string[] }[] = [
  { key: 'goal', type: 'multi', required: true, options: ['strength', 'hypertrophy', 'fatLoss', 'health', 'performance'] },
  { key: 'experience', type: 'single', required: true, options: ['none', 'lessYear', 'oneToThree', 'moreThree'] },
  { key: 'daysPerWeek', type: 'number', required: true },
  { key: 'minutes', type: 'number', required: false },
  { key: 'place', type: 'single', required: false, options: ['gym', 'home', 'outdoor', 'mixed'] },
  { key: 'injuries', type: 'long', required: false },
  { key: 'limitations', type: 'long', required: false },
  { key: 'conditions', type: 'long', required: false },
  { key: 'medication', type: 'long', required: false },
  { key: 'clearance', type: 'yesno', required: false },
  { key: 'sleep', type: 'scale', required: false },
  { key: 'stress', type: 'scale', required: false },
  { key: 'nutrition', type: 'scale', required: false },
  { key: 'other', type: 'long', required: false },
];
