/**
 * R81 — Definições em lista (puro): que grupos e linhas vê cada conta, e para onde vão as âncoras antigas
 * (`/settings#coach`…), que o servidor não vê e o cliente reencaminha.
 */
export type SettingsRowKey =
  | 'admin'
  | 'coach'
  | 'trainingProfile'
  | 'training'
  | 'weighIn'
  | 'notifications'
  | 'appearance'
  | 'language'
  | 'privacy'
  | 'data'
  | 'request'
  | 'legal';

export type SettingsGroupKey = 'admin' | 'coach' | 'training' | 'app' | 'privacy' | 'help';

export interface SettingsAccount {
  admin: boolean;
  /** Recurso `pro` (treinos). Sem ele, as Definições abrem na mesma, sem as linhas de treino. */
  pro: boolean;
  /** Tem perfil de coach. */
  coach: boolean;
  /** Tem coach (vínculo ativo com consentimento). */
  student: boolean;
}

export const SETTINGS_HREF: Record<SettingsRowKey, string> = {
  admin: '/admin',
  coach: '/settings/coach',
  trainingProfile: '/training-profile',
  training: '/settings/training',
  weighIn: '/settings/training',
  notifications: '/settings/notifications',
  appearance: '/settings/appearance',
  language: '/settings/language',
  privacy: '/settings/privacy',
  data: '/settings/data',
  request: '/settings/request',
  legal: '/settings/data#legal',
};

/** Grupos pela ordem da lista; só os que têm linhas. «O que os outros veem» só com perfil na comunidade (R82). */
export function settingsGroups(a: SettingsAccount, opts: { privacyPage?: boolean } = {}): { key: SettingsGroupKey; rows: SettingsRowKey[] }[] {
  const groups: { key: SettingsGroupKey; rows: SettingsRowKey[] }[] = [
    { key: 'admin', rows: a.admin ? ['admin'] : [] },
    { key: 'coach', rows: a.coach || a.student ? ['coach'] : [] },
    // O perfil de treino já abria sem `pro`; descanso, aviso e pesagem são do treino.
    { key: 'training', rows: a.pro ? ['trainingProfile', 'training', 'weighIn'] : ['trainingProfile'] },
    { key: 'app', rows: ['notifications', 'appearance', 'language'] },
    { key: 'privacy', rows: opts.privacyPage ? ['privacy', 'data'] : ['data'] },
    { key: 'help', rows: ['request', 'legal'] },
  ];
  return groups.filter((g) => g.rows.length > 0);
}

/** Âncoras das Definições antigas (uma página só, com secções) → página nova. */
export const SETTINGS_ANCHORS: Record<string, string> = {
  admin: '/admin',
  coach: '/settings/coach',
  profile: '/settings/account',
  account: '/settings/account',
  sessions: '/settings/account',
  danger: '/settings/account#delete',
  preferences: '/settings/appearance',
  trainingProfile: '/training-profile',
  training: '/settings/training',
  notifications: '/settings/notifications',
  privacy: '/settings/data',
  ai: '/settings/data#ai',
  requests: '/settings/request',
};

/** `#coach` (ou `coach`) → `/settings/coach`; âncora desconhecida ou vazia → null (fica na lista). */
export function settingsAnchorTarget(hash: string): string | null {
  const key = hash.replace(/^#/, '').trim();
  return key ? (SETTINGS_ANCHORS[key] ?? null) : null;
}
