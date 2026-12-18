/**
 * Como se regista a carga com pesos livres (regra das medalhas de força): com **dois** halteres (ou kettlebells),
 * a soma dos dois (2 × 22,5 kg = 45 kg); com **um** só (unilateral, goblet, pullover…), o peso desse um.
 * Puro: decide pelo id da biblioteca e pelo nome (exercícios próprios).
 */
export type FreeWeightLoad = 'pair' | 'single';

const DUMBBELL_SINGLE =
  /one[-_ ]?(arm|leg)|single|concentration|goblet|pullover|side[-_ ]bend|seated[-_ ]triceps[-_ ]press|^standing[-_ ]dumbbell[-_ ]triceps[-_ ]extension$|plie|swing|calf[-_ ]raise[-_ ]on[-_ ]a[-_ ]dumbbell|unilateral|um[-_ ]bra[çc]o|um[-_ ]halter|1[-_ ]halter/i;
const KETTLEBELL_PAIR = /double|two|alternating|seesaw|see-saw|dois|duas/i;

export function freeWeightLoad(ex: { id: string; name?: string; equipment: string | null; measure?: string }): FreeWeightLoad | null {
  if (ex.measure && ex.measure !== 'REPS_WEIGHT') return null;
  const text = [ex.id, ex.name ?? ''];
  if (ex.equipment === 'dumbbell') return text.some((t) => DUMBBELL_SINGLE.test(t)) ? 'single' : 'pair';
  if (ex.equipment === 'kettlebells') return text.some((t) => KETTLEBELL_PAIR.test(t)) ? 'pair' : 'single';
  return null;
}
