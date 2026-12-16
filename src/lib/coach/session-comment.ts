import { z } from 'zod';
import type { ProgressionSuggestion } from '@/lib/fitness/progression';
import type { ExerciseReview } from './session-review';

/**
 * Comentário de um treino pela IA (puro, testado). A IA só rascunha: o texto vai para a caixa do comentário e o coach
 * revê antes de enviar. Factos sem nome nem dados de saúde: números do treino, alvos, o que a app sugeria e o que vai
 * sugerir. Estrutura pedida (como o coach faz à mão): abertura curta com os números do treino (séries, volume,
 * duração, descanso) e os recordes; depois uma linha por exercício com a direção para a próxima vez. Curto.
 */

const kgOf = (g: number | null | undefined) => (g == null ? null : Math.round(g / 100) / 10);
const plan = (p: ProgressionSuggestion | null) => (p ? { kind: p.kind, sets: p.sets.map((s) => ({ reps: s.reps, kg: kgOf(s.weightGrams) })) } : null);

export interface CommentFacts {
  workout: string | null;
  totals: { sets: number; reps: number; volumeKg: number; minutes: number; avgRestSec: number | null; records: number };
  previousSession: { volumeKg: number; sets: number } | null;
  exercises: {
    name: string;
    target: { sets: number | null; reps: string | null; restSec: number | null } | null;
    done: { reps: number | null; kg: number | null; sec: number | null }[];
    lastTime: { reps: number | null; kg: number | null }[] | null;
    appSuggested: ReturnType<typeof plan>;
    result: string | null; // in-range | below | above | mixed
    missingSets: number;
    records: number;
    appNext: ReturnType<typeof plan>;
  }[];
}

export function commentFacts(i: {
  workout: string | null;
  sets: number;
  reps: number;
  volumeGrams: number;
  durationSec: number;
  avgRestSec: number | null;
  previous: { volumeGrams: number; sets: number } | null;
  exercises: {
    name: string;
    sets: { reps: number | null; weightGrams: number | null; durationSec: number | null; prKinds: string[] }[];
    previous: { reps: number | null; weightGrams: number | null }[] | null;
    review: ExerciseReview;
  }[];
}): CommentFacts {
  const records = i.exercises.reduce((n, e) => n + e.sets.filter((s) => s.prKinds.length).length, 0);
  return {
    workout: i.workout,
    totals: { sets: i.sets, reps: i.reps, volumeKg: Math.round(i.volumeGrams / 1000), minutes: Math.round(i.durationSec / 60), avgRestSec: i.avgRestSec, records },
    previousSession: i.previous ? { volumeKg: Math.round(i.previous.volumeGrams / 1000), sets: i.previous.sets } : null,
    exercises: i.exercises.map((e) => {
      const t = e.review.target;
      const reps = t ? (t.repsMin && t.repsMax && t.repsMin !== t.repsMax ? `${t.repsMin}-${t.repsMax}` : t.repsMin ?? t.repsMax ? String(t.repsMin ?? t.repsMax) : null) : null;
      return {
        name: e.name,
        target: t ? { sets: t.sets, reps: t.sec ? `${t.sec}s` : reps, restSec: t.restSec } : null,
        done: e.sets.map((s) => ({ reps: s.reps, kg: kgOf(s.weightGrams), sec: s.durationSec })),
        lastTime: e.previous ? e.previous.map((s) => ({ reps: s.reps, kg: kgOf(s.weightGrams) })) : null,
        appSuggested: plan(e.review.planned),
        result: e.review.verdict,
        missingSets: e.review.missing,
        records: e.sets.filter((s) => s.prKinds.length).length,
        appNext: plan(e.review.next),
      };
    }),
  };
}

export const commentSchema = z.object({ text: z.string().trim().min(20).max(1000) });
export const COMMENT_RESPONSE_SCHEMA = { type: 'OBJECT', properties: { text: { type: 'STRING' } }, required: ['text'] } as const;

const LANGUAGE: Record<string, string> = { 'pt-PT': 'European Portuguese (Portugal), informal "tu"', 'pt-BR': 'Brazilian Portuguese, informal "você"', en: 'English' };

export const COMMENT_SYSTEM = [
  'You draft a short comment from a strength coach to their client about one finished workout. The coach reviews and edits it before sending.',
  'Write as the coach, warm and direct, in plain text (no markdown, no emojis, no headings). At most 900 characters.',
  'Structure: 1) one or two opening sentences using the workout totals (sets, volume, duration, average rest) and congratulate on records if any;',
  '2) then one short line per exercise that needs direction, starting with the exercise name and a colon. Compare what was done with the target and with what the app suggested:',
  'reps inside the range → keep the load and add one rep in the first set that can take it (follow appNext);',
  'reps below the range → suggest a smaller load jump (an intermediate weight) or staying at the bottom of the range until reaching it;',
  'reps above the range or all sets at the top → increase the load next time (follow appNext);',
  'missing sets → complete the target sets next time. Skip exercises with nothing worth saying, or group them in one sentence.',
  'Only use numbers that appear in FACTS. Never give medical, diet or supplement advice and never comment on body weight or appearance. Never invent exercises.',
].join(' ');

export function commentPrompt(facts: CommentFacts, locale: string): string {
  return `Language: ${LANGUAGE[locale] ?? LANGUAGE['pt-PT']}.\n\nFACTS:\n${JSON.stringify(facts, null, 1)}`;
}

export function checkComment(raw: unknown): { ok: true; value: { text: string } } | { ok: false; reason: string } {
  const p = commentSchema.safeParse(raw);
  return p.success ? { ok: true, value: p.data } : { ok: false, reason: 'formato inválido' };
}

/** Resposta falsa (sem chave da IA, para testar localmente). */
export function fakeComment(f: CommentFacts, locale: string): { text: string } {
  const en = locale === 'en';
  const head = en
    ? `Good session: ${f.totals.sets} sets, ${f.totals.volumeKg} kg of volume in ${f.totals.minutes} min${f.totals.records ? `, and ${f.totals.records} records` : ''}.`
    : `Bom treino: ${f.totals.sets} séries, ${f.totals.volumeKg} kg de volume em ${f.totals.minutes} min${f.totals.records ? ` e ${f.totals.records} recordes` : ''}.`;
  const lines = f.exercises
    .filter((e) => e.result && e.result !== 'in-range')
    .slice(0, 4)
    .map((e) => (en ? `${e.name}: reps outside the ${e.target?.reps ?? ''} range, adjust the load next time.` : `${e.name}: reps fora da faixa ${e.target?.reps ?? ''}, ajusta a carga na próxima.`));
  return { text: [head, ...lines].join('\n') };
}
