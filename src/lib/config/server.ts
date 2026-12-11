import 'server-only';
import { cache } from 'react';
import { db } from '@/lib/db';
import { mergeConfig, type AppConfig } from './config';

export const CONFIG_KEY = 'config';

/** Configuração efetiva (uma leitura por pedido). */
export const getConfig = cache(async (): Promise<AppConfig> => {
  const row = await db.appSetting.findUnique({ where: { key: CONFIG_KEY } });
  return mergeConfig(row?.value ?? null);
});
