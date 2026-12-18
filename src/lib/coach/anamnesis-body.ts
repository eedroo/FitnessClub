import type { BodySex } from '@/lib/body/bmi';

/** Corpo da anamnese no formulário do aluno (texto, como foi escrito) e a conversão para a Server Action. Puro. */
export type GoalDirection = 'GAIN' | 'MAINTAIN' | 'LOSE';

export interface AnamnesisBodyValue {
  heightCm: string;
  ageMode: 'year' | 'age';
  age: string;
  sex: BodySex | null;
  goal: GoalDirection | null;
  targetKg: string;
}

export interface AnamnesisBodyInitial {
  value: AnamnesisBodyValue;
  photos: { front: string | null; side: string | null };
}

export const EMPTY_BODY: AnamnesisBodyValue = {
  heightCm: '',
  ageMode: 'year',
  age: '',
  sex: null,
  goal: null,
  targetKg: '',
};

const int = (v: string) => {
  const n = Number(v.trim().replace(',', '.'));
  return v.trim() && Number.isFinite(n) ? Math.round(n) : null;
};

export function toBodyInput(v: AnamnesisBodyValue) {
  const n = int(v.age);
  return {
    heightCm: int(v.heightCm),
    birthYear: v.ageMode === 'year' ? n : null,
    age: v.ageMode === 'age' ? n : null,
    sex: v.sex,
    goal: v.goal,
    targetKg: v.goal && v.goal !== 'MAINTAIN' ? v.targetKg.trim() || null : null,
  };
}
