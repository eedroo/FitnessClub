import { describe, expect, it } from 'vitest';
import { settingsAnchorTarget, settingsGroups } from './rows';
import { saveOptimistic } from './optimistic';

describe('âncoras antigas das Definições', () => {
  it('cada secção antiga vai para a página nova', () => {
    expect(settingsAnchorTarget('#coach')).toBe('/settings/coach');
    expect(settingsAnchorTarget('#trainingProfile')).toBe('/training-profile');
    expect(settingsAnchorTarget('#privacy')).toBe('/settings/data');
    expect(settingsAnchorTarget('#ai')).toBe('/settings/data#ai');
    expect(settingsAnchorTarget('#danger')).toBe('/settings/account#delete');
    expect(settingsAnchorTarget('#preferences')).toBe('/settings/appearance');
    expect(settingsAnchorTarget('#requests')).toBe('/settings/request');
    expect(settingsAnchorTarget('#notifications')).toBe('/settings/notifications');
  });
  it('sem âncora ou desconhecida: fica na lista', () => {
    expect(settingsAnchorTarget('')).toBeNull();
    expect(settingsAnchorTarget('#')).toBeNull();
    expect(settingsAnchorTarget('#xpto')).toBeNull();
  });
});

describe('linhas por tipo de conta', () => {
  const keys = (a: Parameters<typeof settingsGroups>[0]) => settingsGroups(a).map((g) => `${g.key}:${g.rows.join(',')}`);
  it('atleta sem coach', () => {
    expect(keys({ admin: false, pro: true, coach: false, student: false })).toEqual([
      'training:trainingProfile,training,weighIn',
      'app:notifications,appearance,language',
      'privacy:data',
      'help:request,legal',
    ]);
  });
  it('atleta com coach e coach: grupo Coach a seguir à pessoa', () => {
    expect(keys({ admin: false, pro: true, coach: false, student: true })[0]).toBe('coach:coach');
    expect(keys({ admin: false, pro: true, coach: true, student: false })[0]).toBe('coach:coach');
  });
  it('admin: Administração é a primeira linha', () => {
    expect(keys({ admin: true, pro: true, coach: false, student: false })[0]).toBe('admin:admin');
  });
  it('sem pro: abre, sem as linhas de treino (o perfil de treino fica)', () => {
    expect(keys({ admin: false, pro: false, coach: false, student: false })[0]).toBe('training:trainingProfile');
  });
});

describe('guardar logo', () => {
  it('falha ao guardar: volta ao valor anterior e diz porquê', async () => {
    let v = false;
    const err = await saveOptimistic(true, false, (x) => (v = x), async () => ({ ok: false, error: 'common.errors.unauthorized' }));
    expect(v).toBe(false);
    expect(err).toBe('common.errors.unauthorized');
  });
  it('sem rede (exceção): volta e mostra o erro genérico', async () => {
    let v = 'DARK';
    const err = await saveOptimistic('LIGHT', 'DARK', (x) => (v = x), async () => {
      throw new Error('offline');
    });
    expect(v).toBe('DARK');
    expect(err).toBe('common.errors.generic');
  });
  it('correu bem: fica o novo', async () => {
    let v = 60;
    expect(await saveOptimistic(90, 60, (x) => (v = x), async () => ({ ok: true }))).toBeNull();
    expect(v).toBe(90);
  });
});

import { filterTimezones, tzCity, tzOffset } from './timezones';

describe('fusos', () => {
  it('cidade legível e desvio', () => {
    expect(tzCity('America/Sao_Paulo')).toBe('Sao Paulo');
    expect(tzOffset('Europe/Lisbon', new Date('2026-01-15T12:00:00Z'))).toBe('GMT+0');
    expect(tzOffset('America/Sao_Paulo', new Date('2026-01-15T12:00:00Z'))).toBe('GMT-3');
  });
  it('pesquisa sem acentos e com espaços', () => {
    const list = ['Europe/Lisbon', 'America/Sao_Paulo', 'Atlantic/Azores'];
    expect(filterTimezones(list, 'são paulo')).toEqual(['America/Sao_Paulo']);
    expect(filterTimezones(list, 'lis')).toEqual(['Europe/Lisbon']);
    expect(filterTimezones(list, '')).toHaveLength(3);
  });
});

describe('guardar sem rede', () => {
  it('diz que está sem rede', async () => {
    const orig = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
    let v = true;
    const err = await saveOptimistic(false, true, (x) => (v = x), async () => {
      throw new TypeError('Failed to fetch');
    });
    if (orig) Object.defineProperty(globalThis, 'navigator', orig);
    expect(v).toBe(true);
    expect(err).toBe('settings.list.saveOffline');
  });
});
