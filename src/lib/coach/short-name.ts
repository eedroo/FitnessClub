/** Primeiro nome, para os títulos grandes. Títulos e iniciais («Dr. Rui», «PT Ana», «J. Silva») ficam com o nome inteiro. */
export function shortName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return first.length < 3 || first.endsWith('.') ? name.trim() : first;
}
