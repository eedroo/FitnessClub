import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';
import { mergeConfig, type AppConfig } from './config';

export const CONFIG_KEY = 'config';
export const CONFIG_TAG = 'app-config';

// Lida em quase todos os pedidos (direitos): guardada em cache entre pedidos e invalidada quando o admin guarda.
const storedConfig = unstable_cache(
  async () => (await db.appSetting.findUnique({ where: { key: CONFIG_KEY } }))?.value ?? null,
  ['app-config'],
  { tags: [CONFIG_TAG], revalidate: 600 },
);

/** Configuração efetiva (uma leitura por pedido, e a base só de vez em quando). */
export const getConfig = cache(async (): Promise<AppConfig> => mergeConfig(await storedConfig()));
