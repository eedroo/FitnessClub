/** Regras do chat 1:1 (puras, testadas). Quem pode ler e escrever vem de `canChat`/`canReadChatArchive`. */
export type ChatSendBlock = 'no_access' | 'archived' | 'limit' | 'empty';

export function chatSendBlock(f: { canWrite: boolean; canRead: boolean; sentToday: number; perDay: number; hasText: boolean; hasPhoto: boolean }): ChatSendBlock | null {
  if (!f.canRead) return 'no_access';
  if (!f.canWrite) return 'archived';
  if (!f.hasText && !f.hasPhoto) return 'empty';
  if (f.sentToday >= f.perDay) return 'limit';
  return null;
}

/** Push agrupado: uma mensagem por ler mostra o texto; várias, só a contagem (o aviso seguinte substitui o anterior). */
export function chatPushKey(unreadFromSender: number): 'chat' | 'chatMany' {
  return unreadFromSender > 1 ? 'chatMany' : 'chat';
}
